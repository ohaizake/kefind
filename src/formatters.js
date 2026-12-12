/**
 * Render structured snippet lines into the standard numbered text format.
 * @param {{ line: number, lines: Array<{ lineNumber: number, text: string, isMatch: boolean }> } | null | undefined} snippet
 * @returns {string | null}
 */
export function formatSnippetLines(snippet) {
  if (!snippet || !Array.isArray(snippet.lines) || snippet.lines.length === 0) {
    return null;
  }

  return snippet.lines
    .map(({ lineNumber, text, isMatch }) => `line ${lineNumber}: ${isMatch ? '→ ' : '  '}${text}`)
    .join('\n');
}

/**
 * Format search results as structured JSON.
 * @param {{
 *   query: string,
 *   executionTimeMs: number,
 *   totalResults: number,
 *   results: Array<{
 *     title: string,
 *     description: string,
 *     date: string | null,
 *     path: string,
 *     line: number | null,
 *     score: number,
 *     snippet: { line: number, lines: Array<{ lineNumber: number, text: string, isMatch: boolean }> } | null,
 *   }>,
 * }} searchResult
 * @returns {string}
 */
export function formatJson(searchResult) {
  return JSON.stringify(
    {
      query: searchResult.query,
      execution_time_ms: searchResult.executionTimeMs,
      total_results: searchResult.totalResults,
      results: searchResult.results.map((r) => ({
        title: r.title,
        description: r.description,
        date: r.date || null,
        path: r.path,
        line: r.line,
        score: Number(r.score.toFixed(2)),
        snippet: formatSnippetLines(r.snippet),
      })),
    },
    null,
    2,
  );
}

/**
 * Format search results as compact YAML-frontmatter + Markdown blocks for LLM prompts.
 * @param {{
 *   query: string,
 *   executionTimeMs: number,
 *   results: Array<{
 *     title: string,
 *     description: string,
 *     path: string,
 *     score: number,
 *     snippet: { line: number, lines: Array<{ lineNumber: number, text: string, isMatch: boolean }> } | null,
 *   }>,
 * }} searchResult
 * @returns {string}
 */
export function formatLlm(searchResult) {
  const escapedQuery = searchResult.query.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const header = [
    '---',
    `query: "${escapedQuery}"`,
    `execution_time_ms: ${searchResult.executionTimeMs}`,
    'format: markdown',
    '---',
  ].join('\n');

  if (searchResult.results.length === 0) {
    return `${header}\n\n(no relevant results found in notes)`;
  }

  const blocks = searchResult.results.map((r) => {
    const body = r.snippet && r.snippet.lines.length > 0
      ? r.snippet.lines.map((l) => l.text).join('\n')
      : r.description;
    return `### ${r.title}\nSource: ${r.path}\nConfidence: ${r.score.toFixed(2)}\n\n${body}`;
  });

  return `${header}\n\n${blocks.join('\n\n---\n\n')}`;
}

/**
 * Format human-readable terminal search output.
 * @param {{
 *   query: string,
 *   executionTimeMs: number,
 *   results: Array<{
 *     title: string,
 *     description: string,
 *     path: string,
 *     score: number,
 *     snippet: { line: number, lines: Array<{ lineNumber: number, text: string, isMatch: boolean }> } | null,
 *   }>,
 * }} searchResult
 * @returns {string}
 */
export function formatText(searchResult) {
  if (searchResult.results.length === 0) {
    return 'No results.';
  }

  const lines = [
    `<!-- METADATA: ${JSON.stringify({ query: searchResult.query, execution_time_ms: searchResult.executionTimeMs })} -->`,
  ];

  for (const r of searchResult.results) {
    lines.push(`• ${r.title}`);
    if (r.description) {
      lines.push(`  ${r.description}`);
    }
    lines.push(`  ${r.path}  (score: ${r.score.toFixed(2)})`);

    const formattedSnippet = formatSnippetLines(r.snippet);
    if (formattedSnippet) {
      lines.push('');
      for (const snippetLine of formattedSnippet.split('\n')) {
        lines.push(`  ${snippetLine}`);
      }
    }
    lines.push('');
  }

  return lines.join('\n').trimEnd();
}

/**
 * Format cache status message written to stderr in text mode.
 * @param {{ rebuilt: boolean, indexedCount: number }} searchResult
 * @returns {string}
 */
export function formatStatusBanner(searchResult) {
  const action = searchResult.rebuilt ? 'index (re)built' : 'index loaded from cache';
  return `(${action} — ${searchResult.indexedCount} files)\n`;
}
