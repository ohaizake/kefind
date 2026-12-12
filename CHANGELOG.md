# Changelog

## [1.0.0] - 2026-12-13

Initial release of `kefind` (`@ohaizake/kefind`).

### Features

- CLI (`kefind`) and public ESM API (`src/index.js`) built for Node.js `>=20.0.0`.
- Commands: `<query> [folder]`, `search <query> [folder]`, `index [folder]`, and `list [folder]`.
- Query modes: fuzzy search (`0.2` default, `--no-fuzzy`), `--prefix`, `--and` / `OR`, and accent-normalized `--phrase`.
- Weighted fields: `title` (`3`), `headings` (`2`), `text` (`1`), and `date` (`1`).
- Contextual snippets with true 1-based file line numbers accounting for YAML frontmatter.
- Output formats: `text`, `json`, and `llm-context` (`--md`).
- Deterministic `.kefind/` cache invalidation using a SHA-256 signature over file metadata, extensions, and ignore rules.
- Optional `kefind.json` discovery with relative `search_dir` resolution and CLI flag overrides.
