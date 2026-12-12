# Contributing

## Requirements

- Node.js `>=20.0.0`

## Setup

```bash
git clone https://github.com/ohaizake/kefind.git
cd kefind
npm install
```

## Verification

Run before opening a pull request:

```bash
npm test
npm run lint
```

## Guidelines

- Keep pure ESM (`.js`, `"type": "module"`) with zero build steps.
- Use explicit `node:` specifiers for built-in modules (`node:fs`, `node:path`, `node:util`, `node:test`).
- Preserve Node `>=20.0.0` compatibility (do not use `parseArgs` `allowNegative`, added in Node `22.4`).
- Keep `minisearch` as the only runtime dependency unless approved in an issue.
- Bump `SCHEMA_VERSION` in `src/constants.js` whenever index fields or signature logic change.
- Add tests under `test/` for bug fixes and new features.
- Scope one topic per branch and keep commits atomic using Conventional Commits.
