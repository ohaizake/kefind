import { readFileSync } from 'node:fs';
import { DEFAULT_BOOST, DEFAULT_CONTEXT, DEFAULT_FUZZY, DEFAULT_LIMIT } from '../constants.js';
import { loadOrBuildIndex } from './indexer.js';
import { normalizeForMatch, parseFrontMatter } from './markdown.js';
import { extractSnippetFromFile } from './snippet.js';

/**
 * Verify that an exact normalized phrase appears in the document's title or body.
 * @param {string} absolutePath
 * @param {string} title
 * @param {string} normalizedPhrase
 * @returns {boolean}
 */
function matchesExactPhrase(absolutePath, title, normalizedPhrase) {
  if (title && normalizeForMatch(title).includes(normalizedPhrase)) {
    return true;
  }

  let raw;
  try {
    raw = readFileSync(absolutePath, 'utf-8');
  } catch {
    return false;
  }

  const { content } = parseFrontMatter(raw);
  return normalizeForMatch(content).includes(normalizedPhrase);
}

/**
 * Search indexed markdown documents and return normalized results with structured snippets.
 * @param {string} folder
 * @param {string} query
 * @param {{
 *   cacheDir?: string,
 *   reindex?: boolean,
 *   extensions?: string[],
 *   ignore?: string[],
 *   fuzzy?: number | false | null,
 *   prefix?: boolean,
 *   phrase?: boolean,
 *   and?: boolean,
 *   limit?: number,
 *   context?: number,
 *   boost?: Partial<{ title: number, headings: number, text: number, date: number }>,
 * }} [options]
 */
export function searchDocuments(folder, query, options = {}) {
  const startTime = performance.now();

  const { miniSearch, meta, rebuilt } = loadOrBuildIndex(folder, {
    cacheDir: options.cacheDir,
    reindex: options.reindex,
    extensions: options.extensions,
    ignore: options.ignore,
  });

  const boost = {
    ...DEFAULT_BOOST,
    ...options.boost,
  };

  /** @type {Record<string, unknown>} */
  const searchOptions = {
    boost,
    combineWith: options.and ? 'AND' : 'OR',
  };

  const fuzzy = options.fuzzy === undefined ? DEFAULT_FUZZY : options.fuzzy;
  if (typeof fuzzy === 'number' && !Number.isNaN(fuzzy) && fuzzy > 0) {
    searchOptions.fuzzy = fuzzy;
  }
  if (options.prefix) {
    searchOptions.prefix = true;
  }

  let rawResults = miniSearch.search(query, searchOptions);

  if (options.phrase) {
    const normalizedPhrase = normalizeForMatch(query);
    rawResults = rawResults.filter((result) => {
      const fileMeta = meta.files[result.id];
      if (!fileMeta) return false;
      return matchesExactPhrase(fileMeta.absolutePath, result.title || '', normalizedPhrase);
    });
  }

  const limit = options.limit ?? DEFAULT_LIMIT;
  if (limit >= 0) {
    rawResults = rawResults.slice(0, limit);
  }

  const contextLines = options.context ?? DEFAULT_CONTEXT;
  const maxScore = rawResults.length > 0 ? rawResults[0].score : 1;

  const results = rawResults.map((result) => {
    const fileMeta = meta.files[result.id];
    const snippet = fileMeta
      ? extractSnippetFromFile(fileMeta.absolutePath, result.terms, contextLines)
      : null;

    return {
      title: result.title || '',
      description: result.description || '',
      date: result.date || null,
      path: result.path || '',
      line: snippet ? snippet.line : null,
      score: maxScore > 0 ? result.score / maxScore : 0,
      snippet,
      terms: result.terms,
    };
  });

  const executionTimeMs = Math.round(performance.now() - startTime);

  return {
    query,
    executionTimeMs,
    rebuilt,
    indexedCount: meta.signature.count,
    totalResults: results.length,
    results,
  };
}
