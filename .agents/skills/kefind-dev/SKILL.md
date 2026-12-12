---
name: kefind-dev
description: >-
  Runbook for developing, debugging, and verifying changes in the kefind repository.
  Use when adding or modifying CLI flags, kefind.json config options, MiniSearch index
  fields, cache signature logic, output formatters, or preparing atomic commits and merges.
---

# kefind Development Runbook

Follow these procedures when modifying `kefind` so CLI behavior, configuration, cache integrity, tests, and documentation stay in sync.

## 1. Adding or Modifying a CLI Flag or Config Option

1. Update defaults in `src/constants.js` (if a new default constant is needed).
2. Update `src/config.js`:
   - Add the default value to `DEFAULTS`.
   - Validate and merge the field in `loadConfig`.
3. Update `src/cli/args.js`:
   - Declare the flag in `CLI_OPTIONS` (keep Node `>=20.0.0` compatibility; declare `--no-*` booleans explicitly instead of `allowNegative`).
   - Validate numeric/string inputs cleanly with clear error messages.
   - Document the flag in `HELP_TEXT`.
4. Wire the option in `src/cli/run.js` so priority remains: `CLI flag > kefind.json > DEFAULTS`.
5. Update `kefind.json.example` and the options tables in `README.md`.
6. Add unit and CLI tests in `test/config.test.js` and `test/cli.test.js`.

## 2. Changing Indexed Fields or Cache Signature Logic

1. Edit `src/core/markdown.js` (`MINISEARCH_OPTIONS` / `loadDocument`) or `src/core/files.js` (`computeSignature`).
2. Increment `SCHEMA_VERSION` in `src/constants.js` so existing `.kefind/` caches automatically invalidate and rebuild cleanly.
3. Verify cache hit, stale invalidation, and corrupt-cache recovery in `test/core/indexer.test.js` and `test/core/files.test.js`.

## 3. Modifying Output Formats

1. Keep `src/core/snippet.js` returning structured data (`{ line, lines: [{ lineNumber, text, isMatch }] }`) with true 1-based file line numbers.
2. Render format-specific output only inside `src/formatters.js` (`formatText`, `formatJson`, `formatLlm`).
3. Verify empty-result handling and formatting contracts in `test/formatters.test.js`.

## 4. Mandatory Pre-Commit Verification

Run both checks and inspect the diff before committing:

```bash
npm test
npm run lint
git diff --stat
```

Ensure:
- All `node:test` suites pass with zero failures.
- `eslint .` passes with zero errors or warnings.
- No temporary `.kefind/` folder or stray files remain in `git status`.
- Each commit is atomic, scoped to one context branch, uses Conventional Commits, and contains no automated AI banners or trailers.
