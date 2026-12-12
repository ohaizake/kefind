import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  extractDescription,
  extractHeadings,
  extractTitle,
  loadDocument,
  normalizeForMatch,
  parseFrontMatter,
} from '../../src/core/markdown.js';

describe('core/markdown', () => {
  it('normalizes diacritics and case consistently', () => {
    assert.equal(normalizeForMatch('Café Résumé NAÏVE'), 'cafe resume naive');
  });

  it('parses frontmatter and reports accurate content line offset', () => {
    const raw = [
      '---',
      'title: "Hello World"',
      "date: '2026-01-15'",
      'description: Custom summary',
      '---',
      '# Heading',
      'Body line',
    ].join('\n');

    const parsed = parseFrontMatter(raw);
    assert.deepEqual(parsed.data, {
      title: 'Hello World',
      date: '2026-01-15',
      description: 'Custom summary',
    });
    assert.equal(parsed.contentLineOffset, 5);
    assert.equal(parsed.content, '# Heading\nBody line');
  });

  it('returns zero line offset when frontmatter is absent', () => {
    const parsed = parseFrontMatter('# Plain Note\nHello');
    assert.deepEqual(parsed.data, {});
    assert.equal(parsed.contentLineOffset, 0);
  });

  it('resolves title from frontmatter, heading, or filename without any extension', () => {
    assert.equal(extractTitle('# H1', { title: 'FM Title' }, '/notes/file.md'), 'FM Title');
    assert.equal(extractTitle('# Heading Title\nText', {}, '/notes/file.md'), 'Heading Title');
    assert.equal(extractTitle('No heading here', {}, '/notes/my-guide.mdx'), 'my-guide');
    assert.equal(extractTitle('Plain text', {}, '/notes/readme.txt'), 'readme');
  });

  it('extracts description and strips inline markdown formatting', () => {
    const content = '# Title\n\nThis is **bold** with a [link](https://example.com) and `code`.\n\nSecond paragraph.';
    assert.equal(
      extractDescription(content, {}),
      'This is bold with a link and code.',
    );
  });

  it('extracts all heading levels', () => {
    const content = '# One\nText\n## Two\n### Three\n###### Six';
    assert.equal(extractHeadings(content), 'One Two Three Six');
  });

  it('loads valid markdown documents and returns null for unreadable files', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kefind-md-'));
    try {
      const filePath = join(dir, 'sample.md');
      writeFileSync(filePath, '---\ncreated: 2026-05-01T10:00:00Z\n---\n# Sample\n\nBody text.');
      const doc = loadDocument({ absolutePath: filePath, relativePath: 'sample.md' }, 0);
      assert.ok(doc);
      assert.equal(doc.title, 'Sample');
      assert.equal(doc.date, '2026-05-01');
      assert.equal(doc.description, 'Body text.');

      const missing = loadDocument({ absolutePath: join(dir, 'missing.md'), relativePath: 'missing.md' }, 1);
      assert.equal(missing, null);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
