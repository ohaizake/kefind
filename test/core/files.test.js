import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  computeSignature,
  findMarkdownFiles,
  normalizeExtensions,
  normalizeIgnore,
  signaturesMatch,
} from '../../src/core/files.js';

describe('core/files', () => {
  it('normalizes extensions with or without leading dot', () => {
    assert.deepEqual(normalizeExtensions(['md', '.MDX', ' txt ']), ['.md', '.mdx', '.txt']);
    assert.deepEqual(normalizeExtensions([]), ['.md']);
  });

  it('normalizes ignore patterns cleanly', () => {
    assert.deepEqual(normalizeIgnore(['./drafts/', 'archive\\old/']), ['archive/old', 'drafts']);
  });

  it('skips hidden dirs, node_modules, ignore rules, non-dot cacheDir, and broken symlinks', () => {
    const root = mkdtempSync(join(tmpdir(), 'kefind-files-'));
    try {
      mkdirSync(join(root, '.hidden'));
      mkdirSync(join(root, 'node_modules'));
      mkdirSync(join(root, 'drafts'));
      mkdirSync(join(root, 'archive', 'old'), { recursive: true });
      mkdirSync(join(root, 'archive', 'keep'), { recursive: true });
      mkdirSync(join(root, 'custom-cache'));

      writeFileSync(join(root, 'keep.md'), '# Keep');
      writeFileSync(join(root, 'doc.mdx'), '# MDX');
      writeFileSync(join(root, '.hidden', 'secret.md'), '# Hidden');
      writeFileSync(join(root, 'node_modules', 'pkg.md'), '# Pkg');
      writeFileSync(join(root, 'drafts', 'wip.md'), '# WIP');
      writeFileSync(join(root, 'archive', 'old', 'stale.md'), '# Old');
      writeFileSync(join(root, 'archive', 'keep', 'good.md'), '# Good');
      writeFileSync(join(root, 'custom-cache', 'cached.md'), '# Cache');
      symlinkSync(join(root, 'does-not-exist.md'), join(root, 'broken.md'));

      const files = findMarkdownFiles(root, {
        extensions: ['md', '.mdx'],
        ignore: ['drafts', 'archive/old'],
        cacheDir: 'custom-cache',
      });

      const relPaths = files.map((f) => f.relativePath.replace(/\\/g, '/'));
      assert.deepEqual(relPaths, ['archive/keep/good.md', 'doc.mdx', 'keep.md']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('invalidates SHA-256 signature on edits to older files and option changes', () => {
    const root = mkdtempSync(join(tmpdir(), 'kefind-sig-'));
    try {
      const older = join(root, 'older.md');
      const newer = join(root, 'newer.md');
      writeFileSync(older, 'v1');
      writeFileSync(newer, 'newest');

      const oldTime = new Date('2025-01-01T00:00:00Z');
      const newTime = new Date('2026-01-01T00:00:00Z');
      utimesSync(older, oldTime, oldTime);
      utimesSync(newer, newTime, newTime);

      const filesBefore = findMarkdownFiles(root);
      const sigBefore = computeSignature(filesBefore, { extensions: ['.md'], ignore: [] });

      // Edit the older file while keeping its mtime earlier than newer.md
      writeFileSync(older, 'v1 updated with more content');
      const midTime = new Date('2025-06-01T00:00:00Z');
      utimesSync(older, midTime, midTime);

      const filesAfter = findMarkdownFiles(root);
      const sigAfter = computeSignature(filesAfter, { extensions: ['.md'], ignore: [] });
      assert.equal(signaturesMatch(sigBefore, sigAfter), false);

      // Same files, different ignore config -> different signature
      const sigDiffConfig = computeSignature(filesAfter, { extensions: ['.md'], ignore: ['drafts'] });
      assert.equal(signaturesMatch(sigAfter, sigDiffConfig), false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
