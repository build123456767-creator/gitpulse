#!/usr/bin/env node
import path from "node:path";
import { analyzeRepository, computeAuthors, computeHotspots, normalizeSince } from "./analyzer.js";
import {
  formatAuthorsTerminal,
  formatHotspotsTerminal,
  formatSummaryMarkdown,
  formatSummaryTerminal,
} from "./formatters.js";
import {
  getCommitHistory,
  getCurrentBranch,
  getRepoRoot,
  getTrackedFiles,
  isGitRepository,
} from "./git.js";
import type { CliOptions, CommandName, OutputFormat } from "./types.js";

const VERSION = "1.0.0";

const COMMANDS = new Set<CommandName>(["summary", "authors", "hotspots", "report"]);

export function printHelp(): string {
  return `gitpulse v${VERSION} — Fast, zero-dependency Git repository insights

Usage:
  gitpulse [command] [directory] [options]

Commands:
  summary     Show repository overview, activity sparkline, languages & recent commits (default)
  authors     Show contributor leaderboard with commit share and line churn
  hotspots    Show most frequently modified files (churn hotspots)
  report      Generate a Markdown or JSON report

Options:
  --since <period>   Filter commits (e.g. 30d, 6m, 1y, 2026-01-01)
  --limit <n>        Max rows per section (default: 10)
  --format <fmt>     Output format: terminal | json | md
  --json             Shorthand for --format json
  --md               Shorthand for --format md
  --no-color         Disable ANSI colors
  -h, --help         Show this help message
  -v, --version      Show version number

Examples:
  gitpulse
  gitpulse authors --since 90d
  gitpulse hotspots --limit 15
  gitpulse report --format md > PULSE.md
  gitpulse summary ./my-project --json
`;
}

export function parseArgs(argv: string[]): CliOptions {
  let command: CommandName = "summary";
  let targetDir = process.cwd();
  let since: string | undefined;
  let limit = 10;
  let format: OutputFormat = "terminal";
  let noColor = Boolean(process.env["NO_COLOR"]) || !process.stdout.isTTY;
  let help = false;
  let version = false;
  let commandSet = false;
  let dirSet = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;

    if (arg === "-h" || arg === "--help") {
      help = true;
    } else if (arg === "-v" || arg === "--version") {
      version = true;
    } else if (arg === "--no-color") {
      noColor = true;
    } else if (arg === "--json") {
      format = "json";
    } else if (arg === "--md") {
      format = "md";
    } else if (arg === "--since" && i + 1 < argv.length) {
      since = argv[++i]!;
    } else if (arg.startsWith("--since=")) {
      since = arg.slice("--since=".length);
    } else if (arg === "--limit" && i + 1 < argv.length) {
      const parsed = Number.parseInt(argv[++i]!, 10);
      if (Number.isFinite(parsed) && parsed > 0) limit = parsed;
    } else if (arg.startsWith("--limit=")) {
      const parsed = Number.parseInt(arg.slice("--limit=".length), 10);
      if (Number.isFinite(parsed) && parsed > 0) limit = parsed;
    } else if (arg === "--format" && i + 1 < argv.length) {
      const val = argv[++i]!;
      if (val === "terminal" || val === "json" || val === "md") {
        format = val;
      } else {
        throw new Error(`Invalid format "${val}". Use terminal, json, or md.`);
      }
    } else if (arg.startsWith("--format=")) {
      const val = arg.slice("--format=".length);
      if (val === "terminal" || val === "json" || val === "md") {
        format = val;
      } else {
        throw new Error(`Invalid format "${val}". Use terminal, json, or md.`);
      }
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (!commandSet && COMMANDS.has(arg as CommandName)) {
      command = arg as CommandName;
      commandSet = true;
    } else if (!dirSet) {
      targetDir = path.resolve(arg);
      dirSet = true;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }

  if (command === "report" && format === "terminal") {
    format = "md";
  }

  const options: CliOptions = {
    command,
    targetDir,
    limit,
    format,
    noColor,
    help,
    version,
  };
  if (since) {
    options.since = since;
  }

  return options;
}

export function runCli(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    console.error("Run `gitpulse --help` for usage information.");
    return 1;
  }

  if (options.help) {
    process.stdout.write(printHelp());
    return 0;
  }

  if (options.version) {
    process.stdout.write(`${VERSION}\n`);
    return 0;
  }

  if (!isGitRepository(options.targetDir)) {
    console.error(`Error: "${options.targetDir}" is not a Git repository.`);
    return 1;
  }

  const repoRoot = getRepoRoot(options.targetDir);
  const repoName = path.basename(repoRoot);
  const branch = getCurrentBranch(repoRoot);
  const normalizedSince = options.since ? normalizeSince(options.since) : undefined;
  const commits = getCommitHistory(repoRoot, normalizedSince);
  const trackedFiles = getTrackedFiles(repoRoot);

  const summary = analyzeRepository({
    repoName,
    branch,
    commits,
    trackedFiles,
    limit: options.limit,
    ...(options.since ? { since: options.since } : {}),
  });

  if (options.format === "json") {
    if (options.command === "authors") {
      process.stdout.write(
        `${JSON.stringify(computeAuthors(commits, options.limit), null, 2)}\n`
      );
    } else if (options.command === "hotspots") {
      process.stdout.write(
        `${JSON.stringify(computeHotspots(commits, options.limit), null, 2)}\n`
      );
    } else {
      process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    }
    return 0;
  }

  if (options.format === "md") {
    process.stdout.write(formatSummaryMarkdown(summary));
    return 0;
  }

  const useColor = !options.noColor;
  if (options.command === "authors") {
    process.stdout.write(
      formatAuthorsTerminal(computeAuthors(commits, options.limit), repoName, useColor)
    );
  } else if (options.command === "hotspots") {
    process.stdout.write(
      formatHotspotsTerminal(computeHotspots(commits, options.limit), repoName, useColor)
    );
  } else {
    process.stdout.write(formatSummaryTerminal(summary, useColor));
  }

  return 0;
}

const isMain =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));

if (isMain) {
  process.exitCode = runCli(process.argv.slice(2));
}
