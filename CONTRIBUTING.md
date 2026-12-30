# Contributing to gitpulse

Thanks for your interest in improving `gitpulse`!

## Development Setup

1. Fork and clone the repository.
2. Make sure you have Node.js `>= 20.0.0` and Git installed.
3. Install dev dependencies:
   ```bash
   npm install
   ```
4. Verify everything passes:
   ```bash
   npm run typecheck
   npm run build
   npm test
   ```

## Guidelines

- Keep **zero runtime dependencies** — use Node.js built-ins only.
- Use strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- Add or update tests in `test/` for any behavioral changes.
- Keep commit messages clear and concise (e.g. `feat: ...`, `fix: ...`, `docs: ...`).
