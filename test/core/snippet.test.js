import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { extractSnippetFromFile } from '../../src/core/snippet.js';

describe('core/snippet', () => {
  it('reports true 1-based file line numbers accounting for frontmatter', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kefind-snippet-'));
    try {
      const filePath = join(dir, 'note.md');
      writeFileSync(
        filePath,
        [
          '---',             // line 1
          'title: Notes',    // line 2
          'date: 2026-01-01',// line 3
          '---',             // line 4
          '# Intro',         // line 5
          'First line',      // line 6
          'Café match here', // line 7
          'After line',      // line 8
        ].join('\n'),
      );

      const snippet = extractSnippetFromFile(filePath, ['cafe'], 1);
      assert.ok(snippet);
      assert.equal(snippet.line, 7);
      assert.deepEqual(snippet.lines, [
        { lineNumber: 6, text: 'First line', isMatch: false },
        { lineNumber: 7, text: 'Café match here', isMatch: true },
        { lineNumber: 8, text: 'After line', isMatch: false },
      ]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns null when context is 0 or file does not exist', () => {
    assert.equal(extractSnippetFromFile('/nonexistent.md', ['test'], 2), null);
    assert.equal(extractSnippetFromFile('/nonexistent.md', ['test'], 0), null);
  });
});
