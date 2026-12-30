import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  analyzeRepository,
  computeAuthors,
  computeHotspots,
  computeLanguages,
  computeStreaks,
  formatSummaryMarkdown,
  normalizeSince,
  parseGitLog,
  renderSparkline,
} from "../dist/index.js";

const SAMPLE_LOG = `---GITPULSE_COMMIT---
abc1234567890\x1fAlice Dev\x1falice@example.com\x1f2026-12-28T10:00:00Z\x1ffeat: add CLI parser
42\t5\tsrc/cli.ts
10\t0\tREADME.md
---GITPULSE_COMMIT---
def9876543210\x1fBob Builder\x1fbob@example.com\x1f2026-12-29T12:00:00Z\x1ffix: handle empty repo
8\t3\tsrc/cli.ts
15\t2\tsrc/analyzer.ts
---GITPULSE_COMMIT---
ghi5555555555\x1fAlice Dev\x1falice@example.com\x1f2026-12-30T09:00:00Z\x1fdocs: update examples
20\t4\tREADME.md
`;

describe("parseGitLog", () => {
  it("parses commit metadata and numstat changes", () => {
    const commits = parseGitLog(SAMPLE_LOG);
    assert.equal(commits.length, 3);
    assert.equal(commits[0].hash, "abc1234");
    assert.equal(commits[0].authorName, "Alice Dev");
    assert.equal(commits[0].files.length, 2);
    assert.deepEqual(commits[0].files[0], { path: "src/cli.ts", added: 42, deleted: 5 });
  });

  it("handles binary file numstat dashes as zero", () => {
    const raw = `---GITPULSE_COMMIT---
aaa1111111\x1fAlice\x1falice@example.com\x1f2026-12-30T09:00:00Z\x1fadd logo
-\t-\tassets/logo.png
`;
    const commits = parseGitLog(raw);
    assert.equal(commits.length, 1);
    assert.deepEqual(commits[0].files[0], { path: "assets/logo.png", added: 0, deleted: 0 });
  });
});

describe("normalizeSince", () => {
  it("expands shorthand relative durations", () => {
    assert.equal(normalizeSince("30d"), "30 days ago");
    assert.equal(normalizeSince("2w"), "2 weeks ago");
    assert.equal(normalizeSince("6m"), "6 months ago");
    assert.equal(normalizeSince("1y"), "1 years ago");
  });

  it("passes ISO dates through untouched", () => {
    assert.equal(normalizeSince("2026-01-01"), "2026-01-01");
  });
});

describe("computeStreaks", () => {
  it("calculates longest and current consecutive day streaks", () => {
    const dates = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-28", "2026-12-29", "2026-12-30"];
    const result = computeStreaks(dates, new Date("2026-12-30T12:00:00Z"));
    assert.equal(result.longest, 4);
    assert.equal(result.current, 3);
  });

  it("returns zero current streak when last commit is older than yesterday", () => {
    const result = computeStreaks(["2026-12-01", "2026-12-02"], new Date("2026-12-30T12:00:00Z"));
    assert.equal(result.longest, 2);
    assert.equal(result.current, 0);
  });
});

describe("computeAuthors and computeHotspots", () => {
  const commits = parseGitLog(SAMPLE_LOG);

  it("aggregates author stats sorted by commit count", () => {
    const authors = computeAuthors(commits);
    assert.equal(authors.length, 2);
    assert.equal(authors[0].name, "Alice Dev");
    assert.equal(authors[0].commits, 2);
    assert.equal(authors[0].added, 72);
    assert.equal(authors[0].deleted, 9);
    assert.equal(authors[1].name, "Bob Builder");
    assert.equal(authors[1].commits, 1);
  });

  it("identifies churn hotspots sorted by modification frequency", () => {
    const hotspots = computeHotspots(commits);
    assert.equal(hotspots[0].path, "src/cli.ts");
    assert.equal(hotspots[0].changes, 2);
    assert.equal(hotspots[0].authors, 2);
  });
});

describe("computeLanguages", () => {
  it("counts tracked files by extension", () => {
    const langs = computeLanguages(["src/a.ts", "src/b.ts", "README.md", "package.json"]);
    assert.equal(langs[0].label, "TypeScript");
    assert.equal(langs[0].files, 2);
    assert.equal(langs[0].sharePercent, 50);
  });
});

describe("formatters", () => {
  it("renders a sparkline with dots for zero activity", () => {
    const spark = renderSparkline([0, 1, 0, 4]);
    assert.equal(spark.length, 4);
    assert.equal(spark[0], "·");
    assert.equal(spark[2], "·");
    assert.equal(spark[3], "█");
  });

  it("formats a complete Markdown report", () => {
    const summary = analyzeRepository({
      repoName: "demo",
      branch: "main",
      commits: parseGitLog(SAMPLE_LOG),
      trackedFiles: ["src/cli.ts", "src/analyzer.ts", "README.md"],
      now: new Date("2026-12-30T12:00:00Z"),
    });
    const md = formatSummaryMarkdown(summary);
    assert.match(md, /# Repository Pulse: `demo`/);
    assert.match(md, /\| Alice Dev \| 2 \|/);
    assert.match(md, /\| `src\/cli\.ts` \| 2 \| 2 \|/);
  });
});
