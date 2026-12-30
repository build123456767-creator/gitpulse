import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { CommitRecord, FileChange } from "./types.js";

const COMMIT_MARKER = "---GITPULSE_COMMIT---";

let cachedGitBinary: string | null = null;

function resolveGitBinary(): string {
  if (cachedGitBinary) return cachedGitBinary;

  if (process.platform === "win32") {
    const candidates = [
      process.env["LOCALAPPDATA"]
        ? path.join(process.env["LOCALAPPDATA"], "Programs", "Git", "cmd", "git.exe")
        : "",
      "C:\\Program Files\\Git\\cmd\\git.exe",
      "C:\\Program Files (x86)\\Git\\cmd\\git.exe",
    ].filter(Boolean);

    try {
      execFileSync("git", ["--version"], { stdio: "ignore" });
      cachedGitBinary = "git";
      return cachedGitBinary;
    } catch {
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) {
          cachedGitBinary = candidate;
          return cachedGitBinary;
        }
      }
    }
  }

  cachedGitBinary = "git";
  return cachedGitBinary;
}

function runGit(args: string[], cwd: string): string {
  return execFileSync(resolveGitBinary(), args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function isGitRepository(cwd: string): boolean {
  try {
    const out = runGit(["rev-parse", "--is-inside-work-tree"], cwd).trim();
    return out === "true";
  } catch {
    return false;
  }
}

export function getRepoRoot(cwd: string): string {
  return runGit(["rev-parse", "--show-toplevel"], cwd).trim();
}

export function getCurrentBranch(cwd: string): string {
  try {
    const branch = runGit(["rev-parse", "--abbrev-ref", "HEAD"], cwd).trim();
    return branch || "HEAD";
  } catch {
    return "HEAD";
  }
}

export function getTrackedFiles(cwd: string): string[] {
  try {
    const output = runGit(["ls-files"], cwd);
    return output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  } catch {
    return [];
  }
}

export function parseGitLog(raw: string): CommitRecord[] {
  const commits: CommitRecord[] = [];
  const chunks = raw.split(COMMIT_MARKER);

  for (const chunk of chunks) {
    const trimmed = chunk.trim();
    if (!trimmed) continue;

    const lines = trimmed.split(/\r?\n/);
    const header = lines[0];
    if (!header) continue;

    const parts = header.split("\x1f");
    if (parts.length < 5) continue;

    const [hash, authorName, authorEmail, isoDate, subject] = parts;
    if (!hash || !isoDate) continue;

    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) continue;

    const files: FileChange[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i]?.trim();
      if (!line) continue;
      const match = line.match(/^(\d+|-)\t(\d+|-)\t(.+)$/);
      if (!match) continue;
      const added = match[1] === "-" ? 0 : Number.parseInt(match[1] ?? "0", 10);
      const deleted = match[2] === "-" ? 0 : Number.parseInt(match[2] ?? "0", 10);
      const filePath = match[3] ?? "";
      if (filePath) {
        files.push({ path: filePath, added, deleted });
      }
    }

    commits.push({
      hash: hash.slice(0, 7),
      authorName: authorName || "Unknown",
      authorEmail: authorEmail || "",
      date,
      subject: subject || "",
      files,
    });
  }

  return commits;
}

export function getCommitHistory(cwd: string, since?: string): CommitRecord[] {
  const args = [
    "log",
    `--pretty=format:${COMMIT_MARKER}%n%H%x1f%aN%x1f%aE%x1f%aI%x1f%s`,
    "--numstat",
  ];
  if (since) {
    args.push(`--since=${since}`);
  }

  try {
    const raw = runGit(args, cwd);
    return parseGitLog(raw);
  } catch {
    return [];
  }
}
