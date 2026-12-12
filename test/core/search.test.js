import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { searchDocuments } from '../../src/core/search.js';

describe('core/search', () => {
  it('supports fuzzy, no-fuzzy, --and, normalized --phrase, and --prefix', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kefind-search-'));
    try {
      writeFileSync(
        join(dir, 'karpathy.md'),
        '---\ntitle: Karpathy LLM Wiki\n---\n\nAndrej Karpathy describes a résumé wiki workflow for agents.',
      );
      writeFileSync(
        join(dir, 'wiki-only.md'),
        '# Local Wiki\n\nA standalone wiki without mention of agents.',
      );

      // Fuzzy match (default 0.2) tolerates misspelling
      const fuzzyRes = searchDocuments(dir, 'karpaty');
      assert.equal(fuzzyRes.totalResults, 1);
      assert.equal(fuzzyRes.results[0].path, 'karpathy.md');
      assert.equal(fuzzyRes.results[0].score, 1);

      // Disabled fuzzy rejects misspelling
      const exactRes = searchDocuments(dir, 'karpaty', { fuzzy: false });
      assert.equal(exactRes.totalResults, 0);

      // Default OR matches both files; AND requires both terms
      const orRes = searchDocuments(dir, 'karpathy wiki', { fuzzy: false });
      assert.equal(orRes.totalResults, 2);

      const andRes = searchDocuments(dir, 'karpathy wiki', { fuzzy: false, and: true });
      assert.equal(andRes.totalResults, 1);
      assert.equal(andRes.results[0].path, 'karpathy.md');

      // Normalized phrase matching works across accents and in titles
      const phraseBody = searchDocuments(dir, 'resume wiki', { phrase: true });
      assert.equal(phraseBody.totalResults, 1);
      assert.equal(phraseBody.results[0].path, 'karpathy.md');

      const phraseTitle = searchDocuments(dir, 'karpathy llm', { phrase: true });
      assert.equal(phraseTitle.totalResults, 1);
      assert.equal(phraseTitle.results[0].path, 'karpathy.md');

      // Prefix search
      const prefixRes = searchDocuments(dir, 'standal', { fuzzy: false, prefix: true });
      assert.equal(prefixRes.totalResults, 1);
      assert.equal(prefixRes.results[0].path, 'wiki-only.md');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
