import path from "node:path";
import type {
  AuthorStats,
  CommitRecord,
  DailyBucket,
  HotspotStats,
  LanguageStats,
  RepoSummary,
} from "./types.js";

const EXTENSION_LABELS: Record<string, string> = {
  ".ts": "TypeScript",
  ".tsx": "TypeScript (JSX)",
  ".js": "JavaScript",
  ".jsx": "JavaScript (JSX)",
  ".mjs": "JavaScript (ESM)",
  ".cjs": "JavaScript (CJS)",
  ".py": "Python",
  ".rs": "Rust",
  ".go": "Go",
  ".java": "Java",
  ".kt": "Kotlin",
  ".cs": "C#",
  ".cpp": "C++",
  ".c": "C",
  ".h": "C/C++ Header",
  ".rb": "Ruby",
  ".php": "PHP",
  ".swift": "Swift",
  ".sh": "Shell",
  ".ps1": "PowerShell",
  ".md": "Markdown",
  ".json": "JSON",
  ".yaml": "YAML",
  ".yml": "YAML",
  ".toml": "TOML",
  ".html": "HTML",
  ".css": "CSS",
  ".scss": "SCSS",
  ".sql": "SQL",
  ".xml": "XML",
};

export function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function normalizeSince(input: string): string {
  const trimmed = input.trim();
  const relMatch = trimmed.match(/^(\d+)([dwmy])$/i);
  if (!relMatch) return trimmed;

  const amount = Number.parseInt(relMatch[1] ?? "0", 10);
  const unit = (relMatch[2] ?? "d").toLowerCase();

  if (unit === "d") return `${amount} days ago`;
  if (unit === "w") return `${amount} weeks ago`;
  if (unit === "m") return `${amount} months ago`;
  if (unit === "y") return `${amount} years ago`;
  return trimmed;
}

export function computeStreaks(
  sortedDateKeys: string[],
  now: Date = new Date()
): { longest: number; current: number } {
  if (sortedDateKeys.length === 0) {
    return { longest: 0, current: 0 };
  }

  const dayMs = 24 * 60 * 60 * 1000;
  const timestamps = sortedDateKeys.map((d) => Date.parse(`${d}T00:00:00Z`));

  let longest = 1;
  let run = 1;
  for (let i = 1; i < timestamps.length; i++) {
    const prev = timestamps[i - 1]!;
    const curr = timestamps[i]!;
    const diffDays = Math.round((curr - prev) / dayMs);
    if (diffDays === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }

  const todayMs = Date.parse(`${toDateKey(now)}T00:00:00Z`);
  const lastMs = timestamps[timestamps.length - 1]!;
  const gapFromToday = Math.round((todayMs - lastMs) / dayMs);

  let current = 0;
  if (gapFromToday <= 1) {
    current = 1;
    for (let i = timestamps.length - 2; i >= 0; i--) {
      const next = timestamps[i + 1]!;
      const curr = timestamps[i]!;
      if (Math.round((next - curr) / dayMs) === 1) {
        current += 1;
      } else {
        break;
      }
    }
  }

  return { longest, current };
}

export function computeAuthors(commits: CommitRecord[], limit?: number): AuthorStats[] {
  const map = new Map<
    string,
    {
      name: string;
      email: string;
      commits: number;
      added: number;
      deleted: number;
      firstMs: number;
      lastMs: number;
    }
  >();

  for (const commit of commits) {
    const key = (commit.authorEmail || commit.authorName).toLowerCase();
    const existing = map.get(key);
    const ms = commit.date.getTime();
    const added = commit.files.reduce((sum, f) => sum + f.added, 0);
    const deleted = commit.files.reduce((sum, f) => sum + f.deleted, 0);

    if (existing) {
      existing.commits += 1;
      existing.added += added;
      existing.deleted += deleted;
      if (ms < existing.firstMs) existing.firstMs = ms;
      if (ms > existing.lastMs) existing.lastMs = ms;
    } else {
      map.set(key, {
        name: commit.authorName,
        email: commit.authorEmail,
        commits: 1,
        added,
        deleted,
        firstMs: ms,
        lastMs: ms,
      });
    }
  }

  const total = commits.length || 1;
  const stats: AuthorStats[] = Array.from(map.values())
    .sort((a, b) => b.commits - a.commits || b.added - a.added)
    .map((entry) => ({
      name: entry.name,
      email: entry.email,
      commits: entry.commits,
      sharePercent: Math.round((entry.commits / total) * 1000) / 10,
      added: entry.added,
      deleted: entry.deleted,
      firstCommit: toDateKey(new Date(entry.firstMs)),
      lastCommit: toDateKey(new Date(entry.lastMs)),
    }));

  return typeof limit === "number" ? stats.slice(0, limit) : stats;
}

export function computeHotspots(commits: CommitRecord[], limit?: number): HotspotStats[] {
  const map = new Map<
    string,
    { changes: number; added: number; deleted: number; authors: Set<string> }
  >();

  for (const commit of commits) {
    const authorKey = (commit.authorEmail || commit.authorName).toLowerCase();
    for (const file of commit.files) {
      const existing = map.get(file.path);
      if (existing) {
        existing.changes += 1;
        existing.added += file.added;
        existing.deleted += file.deleted;
        existing.authors.add(authorKey);
      } else {
        map.set(file.path, {
          changes: 1,
          added: file.added,
          deleted: file.deleted,
          authors: new Set([authorKey]),
        });
      }
    }
  }

  const hotspots: HotspotStats[] = Array.from(map.entries())
    .map(([filePath, entry]) => ({
      path: filePath,
      changes: entry.changes,
      added: entry.added,
      deleted: entry.deleted,
      authors: entry.authors.size,
    }))
    .sort((a, b) => b.changes - a.changes || b.added + b.deleted - (a.added + a.deleted));

  return typeof limit === "number" ? hotspots.slice(0, limit) : hotspots;
}

export function computeLanguages(files: string[], limit = 8): LanguageStats[] {
  if (files.length === 0) return [];
  const counts = new Map<string, number>();

  for (const file of files) {
    const base = path.basename(file);
    let ext = path.extname(base).toLowerCase();
    if (!ext) {
      ext = base.startsWith(".") ? base.toLowerCase() : "(no ext)";
    }
    counts.set(ext, (counts.get(ext) ?? 0) + 1);
  }

  const total = files.length;
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([extension, count]) => ({
      extension,
      label: EXTENSION_LABELS[extension] ?? extension,
      files: count,
      sharePercent: Math.round((count / total) * 1000) / 10,
    }));
}

export function buildRecentActivity(
  commits: CommitRecord[],
  days = 14,
  now: Date = new Date()
): DailyBucket[] {
  const counts = new Map<string, number>();
  for (const commit of commits) {
    const key = toDateKey(commit.date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const buckets: DailyBucket[] = [];
  const dayMs = 24 * 60 * 60 * 1000;
  const endMs = Date.parse(`${toDateKey(now)}T00:00:00Z`);

  for (let i = days - 1; i >= 0; i--) {
    const dateKey = toDateKey(new Date(endMs - i * dayMs));
    buckets.push({ date: dateKey, commits: counts.get(dateKey) ?? 0 });
  }

  return buckets;
}

export function analyzeRepository(params: {
  repoName: string;
  branch: string;
  commits: CommitRecord[];
  trackedFiles: string[];
  limit?: number;
  since?: string;
  now?: Date;
}): RepoSummary {
  const { repoName, branch, commits, trackedFiles, limit = 10, since, now = new Date() } = params;

  const sortedDates = Array.from(new Set(commits.map((c) => toDateKey(c.date)))).sort();
  const streaks = computeStreaks(sortedDates, now);
  const allAuthors = computeAuthors(commits);

  const summary: RepoSummary = {
    repoName,
    branch,
    totalCommits: commits.length,
    totalFiles: trackedFiles.length,
    totalContributors: allAuthors.length,
    firstCommitDate: sortedDates[0] ?? null,
    lastCommitDate: sortedDates[sortedDates.length - 1] ?? null,
    activeDays: sortedDates.length,
    longestStreakDays: streaks.longest,
    currentStreakDays: streaks.current,
    recentActivity: buildRecentActivity(commits, 14, now),
    topAuthors: allAuthors.slice(0, limit),
    topHotspots: computeHotspots(commits, limit),
    languages: computeLanguages(trackedFiles, Math.min(limit, 8)),
    recentCommits: commits.slice(0, 5).map((c) => ({
      hash: c.hash,
      date: toDateKey(c.date),
      author: c.authorName,
      subject: c.subject,
    })),
  };

  if (since) {
    summary.since = since;
  }

  return summary;
}
