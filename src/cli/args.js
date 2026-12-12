import { parseArgs } from 'node:util';
import {
  DEFAULT_BOOST,
  DEFAULT_CACHE_DIR,
  DEFAULT_CONTEXT,
  DEFAULT_FUZZY,
  DEFAULT_LIMIT,
} from '../constants.js';

export const HELP_TEXT = `Usage:
  kefind <query> [folder] [options]
  kefind search <query> [folder] [options]
  kefind index [folder] [options]
  kefind list [folder] [options]

Commands:
  search <query> [folder]  Search markdown files (use for literal "index" or "list" queries)
  index [folder]           Build or rebuild the search index for a folder
  list [folder]            List all indexed files (auto-builds cache if missing)

Options:
  -h, --help               Show this help message
  -v, --version            Show version number
  --fuzzy <n>              Fuzzy search tolerance (default: ${DEFAULT_FUZZY}, 0 = disabled)
  --no-fuzzy               Disable fuzzy search (exact match only)
  --prefix                 Enable prefix matching
  --phrase                 Enable exact phrase matching (accent-insensitive)
  --and                    Require all query terms to match (default: OR)
  --limit <n>              Maximum results to return (default: ${DEFAULT_LIMIT})
  --context <n>            Snippet context lines around match (default: ${DEFAULT_CONTEXT}, 0 = off)
  --boost-title <n>        Title field weight (default: ${DEFAULT_BOOST.title})
  --boost-headings <n>     Headings field weight (default: ${DEFAULT_BOOST.headings})
  --boost-text <n>         Body text weight (default: ${DEFAULT_BOOST.text})
  --boost-date <n>         Frontmatter date weight (default: ${DEFAULT_BOOST.date})
  --json                   Output results as JSON
  --llm-context, --md      Compact Markdown output ready for LLM prompts
  --reindex                Force index rebuild even if cache is fresh
  --list                   List all indexed files (shorthand for "kefind list")
  --cache-dir <dir>        Cache directory name (default: ${DEFAULT_CACHE_DIR})
  --ext <ext>              File extension to index (repeatable, e.g. --ext .md --ext .mdx)
  --ignore <path>          Folder or relative path to exclude (repeatable)
`;

const CLI_OPTIONS = {
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
  fuzzy: { type: 'string' },
  'no-fuzzy': { type: 'boolean' },
  prefix: { type: 'boolean' },
  phrase: { type: 'boolean' },
  and: { type: 'boolean' },
  limit: { type: 'string' },
  context: { type: 'string' },
  'boost-title': { type: 'string' },
  'boost-headings': { type: 'string' },
  'boost-text': { type: 'string' },
  'boost-date': { type: 'string' },
  json: { type: 'boolean' },
  'llm-context': { type: 'boolean' },
  md: { type: 'boolean' },
  reindex: { type: 'boolean' },
  list: { type: 'boolean' },
  'cache-dir': { type: 'string' },
  ext: { type: 'string', multiple: true },
  ignore: { type: 'string', multiple: true },
};

/**
 * Parse a non-negative finite number option.
 * @param {string | undefined} raw
 * @param {string} flagName
 * @returns {number | undefined}
 */
function parseNonNegativeNumber(raw, flagName) {
  if (raw === undefined) return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid value for ${flagName}: "${raw}". Expected a non-negative number.`);
  }
  return num;
}

/**
 * Parse a non-negative integer option.
 * @param {string | undefined} raw
 * @param {string} flagName
 * @returns {number | undefined}
 */
function parseNonNegativeInt(raw, flagName) {
  if (raw === undefined) return undefined;
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) {
    throw new Error(`Invalid value for ${flagName}: "${raw}". Expected a non-negative integer.`);
  }
  return num;
}

/**
 * Parse and validate CLI arguments using Node.js official node:util parseArgs.
 * Compatible with Node.js >=20.0.0.
 * @param {string[]} argv
 */
export function parseCliArgs(argv) {
  const { values, positionals, tokens } = parseArgs({
    args: argv,
    options: CLI_OPTIONS,
    strict: true,
    allowPositionals: true,
    tokens: true,
  });

  if (values.json && (values['llm-context'] || values.md)) {
    throw new Error('Cannot combine --json with --llm-context/--md.');
  }

  let fuzzy;
  if (values['no-fuzzy']) {
    fuzzy = false;
  } else if (values.fuzzy !== undefined) {
    const parsedFuzzy = parseNonNegativeNumber(values.fuzzy, '--fuzzy');
    fuzzy = parsedFuzzy === 0 ? false : parsedFuzzy;
  }

  const limit = parseNonNegativeInt(values.limit, '--limit');
  const context = parseNonNegativeInt(values.context, '--context');
  const boostTitle = parseNonNegativeNumber(values['boost-title'], '--boost-title');
  const boostHeadings = parseNonNegativeNumber(values['boost-headings'], '--boost-headings');
  const boostText = parseNonNegativeNumber(values['boost-text'], '--boost-text');
  const boostDate = parseNonNegativeNumber(values['boost-date'], '--boost-date');

  const firstPositionalToken = tokens.find((t) => t.kind === 'positional');
  const terminatorIndex = tokens.findIndex((t) => t.kind === 'option-terminator');
  const firstPositionalIndex = firstPositionalToken ? tokens.indexOf(firstPositionalToken) : -1;
  const isAfterTerminator = terminatorIndex !== -1 && firstPositionalIndex > terminatorIndex;

  let command;
  let query;
  let folder;

  if (values.list) {
    command = 'list';
    folder = positionals[0];
  } else if (!isAfterTerminator && positionals[0] === 'index') {
    command = 'index';
    folder = positionals[1];
  } else if (!isAfterTerminator && positionals[0] === 'list') {
    command = 'list';
    folder = positionals[1];
  } else if (!isAfterTerminator && positionals[0] === 'search') {
    command = 'search';
    query = positionals[1];
    folder = positionals[2];
  } else {
    command = 'search';
    query = positionals[0];
    folder = positionals[1];
  }

  let output;
  if (values.json) output = 'json';
  else if (values['llm-context'] || values.md) output = 'llm-context';

  return {
    command,
    query,
    folder,
    help: Boolean(values.help),
    version: Boolean(values.version),
    fuzzy,
    prefix: Boolean(values.prefix),
    phrase: Boolean(values.phrase),
    and: Boolean(values.and),
    limit,
    context,
    boost: {
      title: boostTitle,
      headings: boostHeadings,
      text: boostText,
      date: boostDate,
    },
    output,
    reindex: Boolean(values.reindex),
    cacheDir: values['cache-dir'],
    extensions: values.ext,
    ignore: values.ignore,
  };
}
