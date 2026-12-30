export interface CommitRecord {
  hash: string;
  authorName: string;
  authorEmail: string;
  date: Date;
  subject: string;
  files: FileChange[];
}

export interface FileChange {
  path: string;
  added: number;
  deleted: number;
}

export interface AuthorStats {
  name: string;
  email: string;
  commits: number;
  sharePercent: number;
  added: number;
  deleted: number;
  firstCommit: string;
  lastCommit: string;
}

export interface HotspotStats {
  path: string;
  changes: number;
  added: number;
  deleted: number;
  authors: number;
}

export interface LanguageStats {
  extension: string;
  label: string;
  files: number;
  sharePercent: number;
}

export interface DailyBucket {
  date: string;
  commits: number;
}

export interface RepoSummary {
  repoName: string;
  branch: string;
  totalCommits: number;
  totalFiles: number;
  totalContributors: number;
  firstCommitDate: string | null;
  lastCommitDate: string | null;
  activeDays: number;
  longestStreakDays: number;
  currentStreakDays: number;
  recentActivity: DailyBucket[];
  topAuthors: AuthorStats[];
  topHotspots: HotspotStats[];
  languages: LanguageStats[];
  recentCommits: Array<{
    hash: string;
    date: string;
    author: string;
    subject: string;
  }>;
  since?: string;
}

export type CommandName = "summary" | "authors" | "hotspots" | "report";
export type OutputFormat = "terminal" | "json" | "md";

export interface CliOptions {
  command: CommandName;
  targetDir: string;
  since?: string;
  limit: number;
  format: OutputFormat;
  noColor: boolean;
  help: boolean;
  version: boolean;
}
