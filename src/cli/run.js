import { existsSync, readFileSync } from 'node:fs';
import { loadConfig, resolveSearchDir } from '../config.js';
import { buildAndSaveIndex, loadOrBuildIndex } from '../core/indexer.js';
import { searchDocuments } from '../core/search.js';
import { formatJson, formatLlm, formatStatusBanner, formatText } from '../formatters.js';
import { HELP_TEXT, parseCliArgs } from './args.js';

function readPackageVersion() {
  const pkgPath = new URL('../../package.json', import.meta.url);
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
  return pkg.version;
}

/**
 * Execute the kefind CLI with injectable IO streams for clean testing.
 * @param {string[]} argv
 * @param {{
 *   stdout?: (text: string) => void,
 *   stderr?: (text: string) => void,
 *   cwd?: string,
 * }} [io]
 * @returns {number} Process exit code (0 on success, 1 on error)
 */
export function runCli(argv, io = {}) {
  const stdout = io.stdout || ((text) => process.stdout.write(text));
  const stderr = io.stderr || ((text) => process.stderr.write(text));
  const cwd = io.cwd || process.cwd();

  let parsed;
  try {
    parsed = parseCliArgs(argv);
  } catch (err) {
    stderr(`Error: ${err.message}\nTry "kefind --help" for usage.\n`);
    return 1;
  }

  if (parsed.version) {
    stdout(`${readPackageVersion()}\n`);
    return 0;
  }

  if (parsed.help) {
    stdout(HELP_TEXT);
    return 0;
  }

  const loaded = loadConfig(parsed.folder, cwd, (msg) => stderr(`${msg}\n`));
  const { config } = loaded;
  const rootDir = resolveSearchDir(parsed.folder, loaded, cwd);

  const cacheDir = parsed.cacheDir ?? config.cache_dir;
  const extensions = parsed.extensions ?? config.extensions;
  const ignore = parsed.ignore ?? config.ignore;
  const fuzzy = parsed.fuzzy !== undefined ? parsed.fuzzy : config.fuzzy;
  const limit = parsed.limit ?? config.limit;
  const context = parsed.context ?? config.context;
  const output = parsed.output ?? config.output;
  const boost = {
    title: parsed.boost.title ?? config.boost.title,
    headings: parsed.boost.headings ?? config.boost.headings,
    text: parsed.boost.text ?? config.boost.text,
    date: parsed.boost.date ?? config.boost.date,
  };

  if (parsed.command === 'search' && !parsed.query && !parsed.reindex) {
    stderr('Usage: kefind <query> [folder] [options]\nTry "kefind --help" for details.\n');
    return 1;
  }

  if (!existsSync(rootDir)) {
    stderr(`Error: folder "${parsed.folder || config.search_dir}" does not exist (${rootDir}).\n`);
    return 1;
  }

  if (parsed.command === 'index' || (parsed.command === 'search' && !parsed.query && parsed.reindex)) {
    const start = performance.now();
    const { fileCount, cacheDir: savedCacheDir } = buildAndSaveIndex(rootDir, {
      cacheDir,
      extensions,
      ignore,
    });
    const elapsedMs = Math.round(performance.now() - start);
    stdout(`Index built: ${fileCount} files indexed in ${elapsedMs}ms\n`);
    stdout(`Cache saved to: ${savedCacheDir}\n`);
    return 0;
  }

  if (parsed.command === 'list') {
    const { meta } = loadOrBuildIndex(rootDir, {
      cacheDir,
      reindex: parsed.reindex,
      extensions,
      ignore,
    });
    const paths = Object.values(meta.files)
      .map((f) => f.path)
      .sort((a, b) => a.localeCompare(b));
    if (paths.length > 0) {
      stdout(`${paths.join('\n')}\n`);
    }
    return 0;
  }

  const searchResult = searchDocuments(rootDir, parsed.query, {
    cacheDir,
    reindex: parsed.reindex,
    extensions,
    ignore,
    fuzzy,
    prefix: parsed.prefix,
    phrase: parsed.phrase,
    and: parsed.and,
    limit,
    context,
    boost,
  });

  if (output === 'json') {
    stdout(`${formatJson(searchResult)}\n`);
    return 0;
  }

  if (output === 'llm-context') {
    stdout(`${formatLlm(searchResult)}\n`);
    return 0;
  }

  stderr(`${formatStatusBanner(searchResult)}\n`);
  stdout(`${formatText(searchResult)}\n`);
  return 0;
}
