import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { buildAndSaveIndex, loadOrBuildIndex } from '../../src/core/indexer.js';

describe('core/indexer', () => {
  it('builds cache, reuses fresh cache, rebuilds on edit, and recovers from corruption', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kefind-idx-'));
    try {
      writeFileSync(join(dir, 'a.md'), '# Alpha\nHello world');

      const built = buildAndSaveIndex(dir);
      assert.equal(built.fileCount, 1);

      const cached = loadOrBuildIndex(dir);
      assert.equal(cached.rebuilt, false);
      assert.equal(cached.meta.signature.count, 1);

      // Adding a new file triggers automatic rebuild
      writeFileSync(join(dir, 'b.md'), '# Beta\nAnother note');
      const updated = loadOrBuildIndex(dir);
      assert.equal(updated.rebuilt, true);
      assert.equal(updated.meta.signature.count, 2);

      // Corrupted cache recovers cleanly
      writeFileSync(join(dir, '.kefind', 'index.json'), '{not valid json');
      const recovered = loadOrBuildIndex(dir);
      assert.equal(recovered.rebuilt, true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
