export {
  CONFIG_FILENAME,
  DEFAULT_BOOST,
  DEFAULT_CACHE_DIR,
  DEFAULT_CONTEXT,
  DEFAULT_EXTENSIONS,
  DEFAULT_FUZZY,
  DEFAULT_LIMIT,
  DEFAULT_OUTPUT,
  SCHEMA_VERSION,
} from './constants.js';
export { DEFAULTS, loadConfig, resolveSearchDir } from './config.js';
export {
  computeSignature,
  findMarkdownFiles,
  normalizeExtensions,
  normalizeIgnore,
  signaturesMatch,
} from './core/files.js';
export {
  extractDescription,
  extractHeadings,
  extractTitle,
  loadDocument,
  MINISEARCH_OPTIONS,
  normalizeForMatch,
  parseFrontMatter,
  processTerm,
} from './core/markdown.js';
export { buildAndSaveIndex, loadOrBuildIndex } from './core/indexer.js';
export { searchDocuments } from './core/search.js';
export { extractSnippetFromFile } from './core/snippet.js';
export {
  formatJson,
  formatLlm,
  formatSnippetLines,
  formatStatusBanner,
  formatText,
} from './formatters.js';
export { parseCliArgs } from './cli/args.js';
export { runCli } from './cli/run.js';
