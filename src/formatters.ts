import type { AuthorStats, HotspotStats, RepoSummary } from "./types.js";

const SPARK_CHARS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];

function makeColors(enabled: boolean) {
  const wrap = (code: string) => (text: string) => (enabled ? `\x1b[${code}m${text}\x1b[0m` : text);
  return {
    bold: wrap("1"),
    dim: wrap("2"),
    cyan: wrap("36"),
    green: wrap("32"),
    yellow: wrap("33"),
    magenta: wrap("35"),
    red: wrap("31"),
    blue: wrap("34"),
  };
}

export function renderSparkline(values: number[]): string {
  if (values.length === 0) return "";
  const max = Math.max(...values, 1);
  return values
    .map((v) => {
      if (v <= 0) return "·";
      const idx = Math.min(SPARK_CHARS.length - 1, Math.floor((v / max) * (SPARK_CHARS.length - 1)));
      return SPARK_CHARS[idx] ?? "▁";
    })
    .join("");
}

function renderBar(ratio: number, width = 14): string {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * width);
  return `${"█".repeat(filled)}${"░".repeat(width - filled)}`;
}

function padRight(text: string, width: number): string {
  if (text.length >= width) return text;
  return text + " ".repeat(width - text.length);
}

function padLeft(text: string, width: number): string {
  if (text.length >= width) return text;
  return " ".repeat(width - text.length) + text;
}

export function formatSummaryTerminal(summary: RepoSummary, useColor: boolean): string {
  const c = makeColors(useColor);
  const lines: string[] = [];

  const title = `gitpulse  ${summary.repoName} (${summary.branch})`;
  lines.push("");
  lines.push(`${c.bold(c.cyan(title))}`);
  if (summary.since) {
    lines.push(c.dim(`Filtered since: ${summary.since}`));
  }
  lines.push(c.dim("─".repeat(Math.max(46, title.length + 2))));

  const range =
    summary.firstCommitDate && summary.lastCommitDate
      ? `${summary.firstCommitDate} → ${summary.lastCommitDate}`
      : "No commits yet";

  lines.push(
    `  ${c.bold("Commits:")}       ${c.green(String(summary.totalCommits))}  ` +
      `${c.dim("|")}  ${c.bold("Contributors:")} ${c.magenta(String(summary.totalContributors))}  ` +
      `${c.dim("|")}  ${c.bold("Files:")} ${c.yellow(String(summary.totalFiles))}`
  );
  lines.push(`  ${c.bold("Active days:")}   ${summary.activeDays}  ${c.dim("|")}  ${c.bold("Streak:")} ${summary.currentStreakDays}d current / ${summary.longestStreakDays}d longest`);
  lines.push(`  ${c.bold("History span:")}  ${range}`);

  const spark = renderSparkline(summary.recentActivity.map((d) => d.commits));
  const recentTotal = summary.recentActivity.reduce((sum, d) => sum + d.commits, 0);
  lines.push(`  ${c.bold("Last 14 days:")}  ${c.cyan(spark)}  ${c.dim(`(${recentTotal} commits)`)}`);

  if (summary.languages.length > 0) {
    lines.push("");
    lines.push(c.bold("  Languages / File Types"));
    const labelWidth = Math.max(...summary.languages.map((l) => l.label.length), 8);
    for (const lang of summary.languages) {
      const bar = c.blue(renderBar(lang.sharePercent / 100, 12));
      lines.push(
        `    ${padRight(lang.label, labelWidth)}  ${bar}  ${padLeft(lang.sharePercent.toFixed(1), 5)}%  ${c.dim(`(${lang.files})`)}`
      );
    }
  }

  if (summary.topAuthors.length > 0) {
    lines.push("");
    lines.push(c.bold("  Top Contributors"));
    const nameWidth = Math.max(...summary.topAuthors.map((a) => a.name.length), 8);
    for (const author of summary.topAuthors.slice(0, 5)) {
      lines.push(
        `    ${padRight(author.name, nameWidth)}  ${padLeft(String(author.commits), 5)} commits  ${c.dim(`${author.sharePercent.toFixed(1)}%`)}  ${c.green(`+${author.added}`)} ${c.red(`-${author.deleted}`)}`
      );
    }
  }

  if (summary.topHotspots.length > 0) {
    lines.push("");
    lines.push(c.bold("  Churn Hotspots"));
    const fileWidth = Math.min(48, Math.max(...summary.topHotspots.map((h) => h.path.length), 8));
    for (const spot of summary.topHotspots.slice(0, 5)) {
      const displayPath =
        spot.path.length > 48 ? `...${spot.path.slice(spot.path.length - 45)}` : spot.path;
      lines.push(
        `    ${padRight(displayPath, fileWidth)}  ${padLeft(String(spot.changes), 4)}x  ${c.dim(`${spot.authors} author${spot.authors === 1 ? "" : "s"}`)}`
      );
    }
  }

  if (summary.recentCommits.length > 0) {
    lines.push("");
    lines.push(c.bold("  Recent Commits"));
    for (const commit of summary.recentCommits) {
      lines.push(
        `    ${c.yellow(commit.hash)} ${c.dim(commit.date)}  ${commit.subject} ${c.dim(`— ${commit.author}`)}`
      );
    }
  }

  lines.push("");
  return lines.join("\n");
}

export function formatAuthorsTerminal(authors: AuthorStats[], repoName: string, useColor: boolean): string {
  const c = makeColors(useColor);
  const lines: string[] = ["", c.bold(c.cyan(`gitpulse authors  ${repoName}`)), c.dim("─".repeat(52))];

  if (authors.length === 0) {
    lines.push("  No commits found.");
    lines.push("");
    return lines.join("\n");
  }

  const nameWidth = Math.max(...authors.map((a) => a.name.length), 6);
  lines.push(
    c.dim(`  ${padRight("Author", nameWidth)}  ${padLeft("Commits", 7)}  ${padLeft("Share", 6)}  ${padLeft("Lines +/-", 13)}  Last Active`)
  );

  for (const a of authors) {
    const churn = `${c.green(`+${a.added}`)} ${c.red(`-${a.deleted}`)}`;
    lines.push(
      `  ${padRight(a.name, nameWidth)}  ${padLeft(String(a.commits), 7)}  ${padLeft(`${a.sharePercent.toFixed(1)}%`, 6)}  ${padLeft(churn, 13 + (useColor ? 18 : 0))}  ${c.dim(a.lastCommit)}`
    );
  }

  lines.push("");
  return lines.join("\n");
}

export function formatHotspotsTerminal(hotspots: HotspotStats[], repoName: string, useColor: boolean): string {
  const c = makeColors(useColor);
  const lines: string[] = ["", c.bold(c.cyan(`gitpulse hotspots  ${repoName}`)), c.dim("─".repeat(52))];

  if (hotspots.length === 0) {
    lines.push("  No file changes found.");
    lines.push("");
    return lines.join("\n");
  }

  const pathWidth = Math.min(50, Math.max(...hotspots.map((h) => h.path.length), 4));
  lines.push(c.dim(`  ${padRight("File", pathWidth)}  ${padLeft("Changes", 7)}  ${padLeft("Authors", 7)}  Churn`));

  for (const h of hotspots) {
    const displayPath = h.path.length > 50 ? `...${h.path.slice(h.path.length - 47)}` : h.path;
    lines.push(
      `  ${padRight(displayPath, pathWidth)}  ${padLeft(`${h.changes}x`, 7)}  ${padLeft(String(h.authors), 7)}  ${c.green(`+${h.added}`)} ${c.red(`-${h.deleted}`)}`
    );
  }

  lines.push("");
  return lines.join("\n");
}

export function formatSummaryMarkdown(summary: RepoSummary): string {
  const lines: string[] = [
    `# Repository Pulse: \`${summary.repoName}\``,
    "",
    `- **Branch:** \`${summary.branch}\``,
    `- **Total commits:** ${summary.totalCommits}`,
    `- **Contributors:** ${summary.totalContributors}`,
    `- **Tracked files:** ${summary.totalFiles}`,
    `- **Active days:** ${summary.activeDays}`,
    `- **Streak:** ${summary.currentStreakDays}d current / ${summary.longestStreakDays}d longest`,
  ];

  if (summary.firstCommitDate && summary.lastCommitDate) {
    lines.push(`- **History span:** ${summary.firstCommitDate} to ${summary.lastCommitDate}`);
  }
  if (summary.since) {
    lines.push(`- **Filter:** since \`${summary.since}\``);
  }

  if (summary.languages.length > 0) {
    lines.push("", "## Languages / File Types", "", "| Type | Files | Share |", "| --- | ---: | ---: |");
    for (const lang of summary.languages) {
      lines.push(`| ${lang.label} | ${lang.files} | ${lang.sharePercent.toFixed(1)}% |`);
    }
  }

  if (summary.topAuthors.length > 0) {
    lines.push(
      "",
      "## Top Contributors",
      "",
      "| Author | Commits | Share | Lines Added | Lines Deleted | Last Commit |",
      "| --- | ---: | ---: | ---: | ---: | --- |"
    );
    for (const a of summary.topAuthors) {
      lines.push(
        `| ${a.name} | ${a.commits} | ${a.sharePercent.toFixed(1)}% | +${a.added} | -${a.deleted} | ${a.lastCommit} |`
      );
    }
  }

  if (summary.topHotspots.length > 0) {
    lines.push(
      "",
      "## Churn Hotspots",
      "",
      "| File | Changes | Authors | Churn |",
      "| --- | ---: | ---: | --- |"
    );
    for (const h of summary.topHotspots) {
      lines.push(`| \`${h.path}\` | ${h.changes} | ${h.authors} | +${h.added} / -${h.deleted} |`);
    }
  }

  lines.push("");
  return lines.join("\n");
}
