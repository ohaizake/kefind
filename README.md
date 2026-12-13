# kefind

Local full-text search CLI and ESM library for Markdown directories (`Node.js >=20`, `minisearch`).

- **Live Preview & Docs:** https://ohaizake.github.io/kefind/
- **Releases:** https://github.com/ohaizake/kefind/releases
- **Packages:** `@ohaizake/kefind` on GitHub Packages
- **Wiki:** https://github.com/ohaizake/kefind/wiki

## Install

### Release Tarball (No Token Required)

```bash
npm install -g https://github.com/ohaizake/kefind/releases/download/v1.0.0/ohaizake-kefind-1.0.0.tgz
```

### GitHub Packages

Add `@ohaizake` registry (requires a GitHub PAT with `read:packages` in `~/.npmrc`):

```bash
echo "@ohaizake:registry=https://npm.pkg.github.com" >> ~/.npmrc
npm install -g @ohaizake/kefind
```

### From Source

```bash
git clone https://github.com/ohaizake/kefind.git
cd kefind
npm install
node ./bin/kefind.js --help
```

## CLI Usage

```bash
kefind "query"                        # search current directory (fuzzy=0.2)
kefind "query" ./docs                 # search a directory
kefind search "index" ./docs          # explicit subcommand for literal "index"/"list"
kefind "agent workflow" ./docs --and  # require all terms
kefind "exact phrase" ./docs --phrase # accent-normalized phrase in title or body
kefind "query" ./docs --json          # JSON output
kefind "query" ./docs --llm-context   # Markdown + YAML frontmatter for LLM prompts
kefind index ./docs                   # build/rebuild .kefind/ cache
kefind list ./docs                    # list indexed files
```

## Options

| Flag | Default | Description |
| --- | --- | --- |
| `-h`, `--help` | `false` | Show help |
| `-v`, `--version` | `false` | Show version |
| `--fuzzy <n>` | `0.2` | Fuzzy tolerance (`0` disables) |
| `--no-fuzzy` | `false` | Exact token matching only |
| `--prefix` | `false` | Prefix matching |
| `--phrase` | `false` | Accent-normalized exact phrase match |
| `--and` | `false` | Require all terms (default: `OR`) |
| `--limit <n>` | `10` | Max results |
| `--context <n>` | `2` | Snippet context lines (`0` disables) |
| `--boost-title <n>` | `3` | Title weight (`headings=2`, `text=1`, `date=1`) |
| `--json` | `false` | JSON output |
| `--llm-context`, `--md` | `false` | LLM Markdown output |
| `--reindex` | `false` | Force cache rebuild |
| `--list` | `false` | Shorthand for `kefind list` |
| `--cache-dir <dir>` | `.kefind` | Cache directory name |
| `--ext <ext>` | `.md` | Extensions to index (repeatable) |
| `--ignore <path>` | `[]` | Folder or relative path to skip (repeatable) |

## Configuration (`kefind.json`)

Optional file placed in the target folder or cwd. CLI flags override `kefind.json`. See [`kefind.json.example`](./kefind.json.example).

- `search_dir` resolves relative to `kefind.json`.
- `.kefind/` stores `index.json` and `meta.json` (SHA-256 signature over sorted file metadata, `extensions`, and `ignore`).

## ESM API

```js
import { buildAndSaveIndex, searchDocuments, formatJson } from '@ohaizake/kefind';

buildAndSaveIndex('./docs', { extensions: ['.md', '.mdx'], ignore: ['drafts'] });
const result = searchDocuments('./docs', 'architecture', { and: true, context: 3, limit: 5 });
console.log(formatJson(result));
```

## Development

```bash
npm test
npm run lint
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [SECURITY.md](./SECURITY.md). License: [MIT](./LICENSE).
