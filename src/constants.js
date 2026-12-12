export const CONFIG_FILENAME = 'kefind.json';
export const DEFAULT_CACHE_DIR = '.kefind';
export const DEFAULT_EXTENSIONS = ['.md'];
export const DEFAULT_LIMIT = 10;
export const DEFAULT_CONTEXT = 2;
export const DEFAULT_OUTPUT = 'text';
export const DEFAULT_FUZZY = 0.2;

export const DEFAULT_BOOST = Object.freeze({
  title: 3,
  headings: 2,
  text: 1,
  date: 1,
});

export const VALID_OUTPUT_FORMATS = new Set(['text', 'json', 'llm-context']);

// node_modules has no leading dot and should always be excluded.
// Dot-prefixed directories (.git, .obsidian, .kefind, etc.) are excluded automatically.
export const EXTRA_IGNORED_DIRS = new Set(['node_modules']);

// Bump whenever indexed fields or signature structure change so stale caches rebuild.
export const SCHEMA_VERSION = 4;
