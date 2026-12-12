# kefind

Fast, local full-text search CLI and JavaScript ESM library for Markdown knowledge bases, Obsidian vaults, and documentation repositories. Powered by [MiniSearch](https://github.com/lucaong/minisearch) with automatic SHA-256 cache invalidation, fuzzy matching, exact phrase and `AND`/`OR` queries, true-line-number contextual snippets, and LLM-ready output.

## Requirements

- Node.js `>=20.0.0`

## Installation

### Global CLI

```bash
npm install -g kefind
```

### Run from source

```bash
git clone https://github.com/ohaizake/kefind.git
cd kefind
npm install
node ./bin/kefind.js --help
```

## CLI Usage

```bash
# Search the current directory (fuzzy=0.2 by default)
kefind "knowledge base"

# Search a specific folder
kefind "knowledge base" ./docs

# Explicit subcommand (useful when searching literal "index", "list", or "search")
kefind search "index" ./docs
kefind -- "index" ./docs

# Require all terms (--and), exact phrase (--phrase), prefix (--prefix), or exact only (--no-fuzzy)
kefind "agent workflow" ./docs --and
kefind "agent workflow" ./docs --phrase
kefind "minis" ./docs --prefix
kefind "exact term" ./docs --no-fuzzy

# Output formats
kefind "architecture" ./docs --json
kefind "architecture" ./docs --llm-context --context 4

# Custom extensions and ignore patterns
kefind "guide" ./docs --ext .md --ext .mdx --ignore drafts --ignore archive/old

# Index management
kefind index ./docs
kefind list ./docs
kefind "architecture" ./docs --reindex
```

## Options

| Flag | Type | Default | Description |
| --- | --- | --- | --- |
| `-h, --help` | boolean | `false` | Show help message |
| `-v, --version` | boolean | `false` | Show version number |
| `--fuzzy <n>` | number | `0.2` | Fuzzy tolerance (`0` disables fuzzy search) |
| `--no-fuzzy` | boolean | `false` | Disable fuzzy search (exact match only) |
| `--prefix` | boolean | `false` | Enable prefix matching |
| `--phrase` | boolean | `false` | Exact phrase match (accent-insensitive, checks title & body) |
| `--and` | boolean | `false` | Require all query terms to match (default is `OR`) |
| `--limit <n>` | number | `10` | Maximum number of results |
| `--context <n>` | number | `2` | Context lines before/after match (`0` disables snippets) |
| `--boost-title <n>` | number | `3` | Weight multiplier for title matches |
| `--boost-headings <n>` | number | `2` | Weight multiplier for heading matches |
| `--boost-text <n>` | number | `1` | Weight multiplier for body text matches |
| `--boost-date <n>` | number | `1` | Weight multiplier for frontmatter date matches |
| `--json` | boolean | `false` | Structured JSON output |
| `--llm-context`, `--md` | boolean | `false` | Compact Markdown output with YAML frontmatter for LLM prompts |
| `--reindex` | boolean | `false` | Force rebuild of the `.kefind/` index cache |
| `--list` | boolean | `false` | Shorthand for `kefind list` |
| `--cache-dir <dir>` | string | `.kefind` | Custom cache directory name |
| `--ext <ext>` | string | `.md` | File extension to index (repeatable; leading dot optional) |
| `--ignore <path>` | string | `[]` | Folder name or relative path to exclude (repeatable) |

## Configuration (`kefind.json`)

Drop an optional `kefind.json` in your target folder or current working directory to set project defaults. Explicit CLI flags always override `kefind.json`. See [`kefind.json.example`](./kefind.json.example):

```json
{
  "search_dir": "docs",
  "context": 2,
  "limit": 10,
  "fuzzy": 0.2,
  "boost": {
    "title": 3,
    "headings": 2,
    "text": 1,
    "date": 1
  },
  "ignore": ["drafts", "archive/old"],
  "extensions": [".md", ".mdx"],
  "output": "text",
  "cache_dir": ".kefind"
}
```

- `search_dir` is resolved relative to the directory containing `kefind.json`.
- Set `"fuzzy": false` or `0` to disable fuzzy search by default.
- Valid `output` values: `"text"`, `"json"`, `"llm-context"`.

## Cache Structure

`.kefind/` stores:
- `index.json` — serialized MiniSearch index
- `meta.json` — schema version, deterministic SHA-256 signature (sorted file metadata + `extensions` + `ignore`), and document path table

Whenever a file is added, modified, renamed, removed, or your `extensions`/`ignore` options change, `kefind` automatically rebuilds the index.

## Programmatic JavaScript API

```js
import { searchDocuments, buildAndSaveIndex, formatJson } from 'kefind';

buildAndSaveIndex('./docs', {
  extensions: ['.md', '.mdx'],
  ignore: ['drafts'],
});

const result = searchDocuments('./docs', 'architecture', {
  and: true,
  context: 3,
  limit: 5,
});

console.log(formatJson(result));
```

## Project Architecture

```text
kefind/
├── bin/
│   └── kefind.js          # Thin CLI entry point
├── src/
│   ├── index.js           # Public ESM library API
│   ├── constants.js       # Defaults & schema version
│   ├── config.js          # kefind.json discovery & validation
│   ├── formatters.js      # text, json, and llm-context formatters
│   ├── cli/
│   │   ├── args.js        # node:util parseArgs parser & help text
│   │   └── run.js         # Command runner with injectable IO
│   └── core/
│       ├── files.js       # Directory walk, ignore rules & SHA-256 signature
│       ├── markdown.js    # Frontmatter (+ line offsets), metadata & normalization
│       ├── snippet.js     # Structured snippet extractor with true line numbers
│       ├── indexer.js     # MiniSearch cache build/load/recovery
│       └── search.js      # Query execution, AND/OR, phrase filter & scoring
├── test/                  # Official node:test unit & CLI integration tests
├── AGENTS.md              # Workspace rules for AI coding agents
└── .agents/skills/        # On-demand workspace development skills
```

## Development

```bash
npm test      # Run all unit and CLI integration tests (node --test)
npm run lint  # Run ESLint across the repository
```

## License

MIT
