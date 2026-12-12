import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatJson, formatLlm, formatSnippetLines, formatText } from '../src/formatters.js';

const sampleSearchResult = {
  query: 'kefind guide',
  executionTimeMs: 12,
  rebuilt: false,
  indexedCount: 3,
  totalResults: 1,
  results: [
    {
      title: 'Kefind Architecture',
      description: 'Overview of modules.',
      date: '2026-12-13',
      path: 'docs/arch.md',
      line: 7,
      score: 1,
      snippet: {
        line: 7,
        lines: [
          { lineNumber: 6, text: 'Before line', isMatch: false },
          { lineNumber: 7, text: 'Kefind guide details', isMatch: true },
          { lineNumber: 8, text: 'After line', isMatch: false },
        ],
      },
    },
  ],
};

describe('formatters', () => {
  it('formats structured snippet lines with line numbers and match marker', () => {
    const formatted = formatSnippetLines(sampleSearchResult.results[0].snippet);
    assert.equal(
      formatted,
      [
        'line 6:   Before line',
        'line 7: → Kefind guide details',
        'line 8:   After line',
      ].join('\n'),
    );
    assert.equal(formatSnippetLines(null), null);
  });

  it('formats valid JSON with formatted snippet strings', () => {
    const parsed = JSON.parse(formatJson(sampleSearchResult));
    assert.equal(parsed.query, 'kefind guide');
    assert.equal(parsed.execution_time_ms, 12);
    assert.equal(parsed.total_results, 1);
    assert.equal(parsed.results[0].line, 7);
    assert.equal(parsed.results[0].score, 1);
    assert.match(parsed.results[0].snippet, /line 7: → Kefind guide details/);
  });

  it('formats LLM markdown output without line-number prefixes', () => {
    const llm = formatLlm(sampleSearchResult);
    assert.match(llm, /^---\nquery: "kefind guide"\nexecution_time_ms: 12\nformat: markdown\n---/);
    assert.match(llm, /### Kefind Architecture\nSource: docs\/arch\.md\nConfidence: 1\.00/);
    assert.match(llm, /Before line\nKefind guide details\nAfter line/);
    assert.doesNotMatch(llm, /line 7:/);
  });

  it('formats text output and handles empty results across all formats', () => {
    const text = formatText(sampleSearchResult);
    assert.match(text, /<!-- METADATA:/);
    assert.match(text, /• Kefind Architecture/);

    const empty = { ...sampleSearchResult, totalResults: 0, results: [] };
    assert.equal(formatText(empty), 'No results.');
    assert.match(formatLlm(empty), /\(no relevant results found in notes\)/);
    assert.equal(JSON.parse(formatJson(empty)).total_results, 0);
  });
});
