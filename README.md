# gitpulse

> Fast, zero-dependency CLI for instant Git repository insights, contributor stats, churn hotspots, and Markdown/JSON reports.

[![CI](https://github.com/build123456767-creator/gitpulse/actions/workflows/ci.yml/badge.svg)](https://github.com/build123456767-creator/gitpulse/actions/workflows/ci.yml)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](#)

```text
gitpulse  my-app (main)
──────────────────────────────────────────────
  Commits:       142  |  Contributors: 4  |  Files: 38
  Active days:   27  |  Streak: 5d current / 9d longest
  History span:  2026-08-12 → 2026-12-30
  Last 14 days:  ·▂▄█▂·▁▃▆█▄▂▅▇  (31 commits)

  Languages / File Types
    TypeScript   ███████░░░░░   57.9%  (22)
    Markdown     ██░░░░░░░░░░   15.8%  (6)
    JSON         ██░░░░░░░░░░   13.2%  (5)

  Top Contributors
    Alice Dev    84 commits  59.2%  +4210 -980
    Bob Builder  39 commits  27.5%  +1840 -412

  Churn Hotspots
    src/cli.ts            19x  3 authors
    src/analyzer.ts       14x  2 authors
```

## Features

- **Zero runtime dependencies** — pure TypeScript using only Node.js built-ins.
- **Instant repo overview** — commit count, contributors, tracked files, streaks, and a 14-day activity sparkline.
- **Contributor leaderboard** — commit count, share percentage, line churn (`+`/`-`), and last active date.
- **Churn hotspot detection** — spot the most frequently modified files across your history to guide refactors and code reviews.
- **Language / file-type breakdown** — visual Unicode bar chart of your tracked files.
- **Multiple output formats** — clean ANSI terminal UI, structured `--json`, or ready-to-paste `--md` reports.
- **Date filtering** — analyze any window with `--since 30d`, `--since 6m`, `--since 1y`, or an ISO date.
- **Programmatic API** — import analyzers and formatters directly in Node.js/TypeScript.

## Quick Start

### Clone & run locally

```bash
git clone https://github.com/build123456767-creator/gitpulse.git
cd gitpulse
npm install
npm run build
node dist/cli.js
```

### Link globally as `gitpulse`

```bash
npm link
gitpulse
```

## Usage

```bash
gitpulse [command] [directory] [options]
```

### Commands

| Command | Description |
| --- | --- |
| `summary` | Show repo overview, sparkline, languages, top authors, hotspots, and recent commits *(default)* |
| `authors` | Show full contributor leaderboard with commit share and line churn |
| `hotspots` | Show most frequently modified files |
| `report` | Generate a Markdown or JSON report (defaults to `--format md`) |

### Options

| Option | Description |
| --- | --- |
| `--since <period>` | Filter commits (e.g. `30d`, `2w`, `6m`, `1y`, `2026-01-01`) |
| `--limit <n>` | Maximum rows per section (default: `10`) |
| `--format <fmt>` | Output format: `terminal` \| `json` \| `md` |
| `--json` | Shorthand for `--format json` |
| `--md` | Shorthand for `--format md` |
| `--no-color` | Disable ANSI colors (also respects `NO_COLOR`) |
| `-h, --help` | Show help message |
| `-v, --version` | Show version number |

### Examples

```bash
# Summary of the current repository
gitpulse

# Contributors in the last 90 days
gitpulse authors --since 90d

# Top 15 churn hotspots in another repo
gitpulse hotspots ../my-other-repo --limit 15

# Export a Markdown report
gitpulse report --format md > PULSE.md

# Pipe JSON into jq
gitpulse --json | jq '.topHotspots'
```

## Programmatic API

```ts
import {
  analyzeRepository,
  formatSummaryMarkdown,
  getCommitHistory,
  getCurrentBranch,
  getTrackedFiles,
} from "gitpulse-cli";

const summary = analyzeRepository({
  repoName: "my-app",
  branch: getCurrentBranch(process.cwd()),
  commits: getCommitHistory(process.cwd()),
  trackedFiles: getTrackedFiles(process.cwd()),
});

console.log(formatSummaryMarkdown(summary));
```

## Development

```bash
npm run typecheck   # Type-check with strict TypeScript
npm run build       # Compile src/ -> dist/
npm test            # Run unit tests with node:test
```

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request.

## License

[MIT](./LICENSE)
