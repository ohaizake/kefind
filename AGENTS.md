# kefind — Agent Guidelines

`kefind` is a fast, local full-text search CLI and ESM library for Markdown knowledge bases built on Node.js `>=20.0.0` and `minisearch`.

## Architecture Map

| Path | Responsibility |
| --- | --- |
| `bin/kefind.js` | Thin executable entry point; delegates to `runCli` |
| `src/index.js` | Public programmatic ESM API (`package.json` `exports`) |
| `src/constants.js` | Single source of truth for defaults, `SCHEMA_VERSION`, ignore defaults |
| `src/config.js` | `kefind.json` discovery, validation, and relative `search_dir` resolution |
| `src/formatters.js` | Pure output renderers (`formatText`, `formatJson`, `formatLlm`) |
| `src/cli/args.js` | Official `node:util` `parseArgs` parser, validation, and `HELP_TEXT` |
| `src/cli/run.js` | Injectable CLI command runner (`search`, `index`, `list`) |
| `src/core/files.js` | Directory scan, `ignore`/cache exclusion, SHA-256 folder signature |
| `src/core/markdown.js` | Frontmatter (+ line offset), title/description/headings, accent normalization |
| `src/core/snippet.js` | Structured snippet extractor using true 1-based file line numbers |
| `src/core/indexer.js` | Build, persist, validate, and recover `.kefind` MiniSearch cache |
| `src/core/search.js` | Query execution, `AND`/`OR`, normalized phrase filter, score normalization |
| `test/` | Official `node:test` unit and end-to-end CLI test suite |

## Verification Commands

Always run these after any code modification before claiming completion:

```bash
npm test
npm run lint
```

Optional CLI smoke checks (clean up `.kefind/` if generated in the repo root):

```bash
node ./bin/kefind.js --version
node ./bin/kefind.js --help
```

## Dos and Don'ts

- **Do** keep pure ESM JavaScript (`.js`, `"type": "module"`) with JSDoc annotations and zero build step.
- **Do** use explicit `node:` specifiers for all Node.js built-ins (`node:fs`, `node:path`, `node:crypto`, `node:util`, `node:test`).
- **Do** maintain strict Node.js `>=20.0.0` compatibility (do not use `parseArgs` `allowNegative`, which requires Node `>=22.4`).
- **Do** keep `minisearch` as the sole runtime dependency unless new dependencies are explicitly approved.
- **Do** bump `SCHEMA_VERSION` in `src/constants.js` whenever indexed fields or cache signature format change.
- **Do** keep functions small, cohesive, and easy to read; add or update tests in `test/` for every bug fix or feature.
- **Don't** refactor unrelated modules or introduce unnecessary abstractions.
- **Don't** swallow CLI flag validation errors silently; throw clear errors and return exit code `1`.
- **Don't** commit `.kefind/` cache directories or personal `kefind.json` files.

## Git Workflow

- Work on a dedicated topic branch per task context (`feat/...`, `fix/...`, `refactor/...`, `test/...`, `docs/...`, `chore/...`).
- Make small, atomic Conventional Commits (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`) rather than bulk commits so individual changes can be rolled back safely.
- Merge topic branches into `main` with `git merge --no-ff`.
- Keep commit messages clean and human-authored without automated AI tool banners or trailers.

## Project Skills

For multi-step development runbooks (syncing CLI flags/config/docs, bumping index schema, verification and release checks), load the workspace skill at `.agents/skills/kefind-dev/SKILL.md`.
