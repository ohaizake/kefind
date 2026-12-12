import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULTS, loadConfig, resolveSearchDir } from '../src/config.js';

describe('config', () => {
  it('returns defaults when kefind.json is not present', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kefind-cfg-empty-'));
    try {
      const loaded = loadConfig(undefined, dir);
      assert.equal(loaded.configDir, null);
      assert.equal(loaded.configPath, null);
      assert.deepEqual(loaded.config, DEFAULTS);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('merges kefind.json and resolves search_dir relative to configDir', () => {
    const root = mkdtempSync(join(tmpdir(), 'kefind-cfg-'));
    const projectDir = join(root, 'project');
    const docsDir = join(projectDir, 'docs');
    const otherCwd = join(root, 'elsewhere');

    mkdirSync(docsDir, { recursive: true });
    mkdirSync(otherCwd, { recursive: true });

    try {
      writeFileSync(
        join(projectDir, 'kefind.json'),
        JSON.stringify({
          search_dir: 'docs',
          context: 4,
          limit: 5,
          fuzzy: false,
          ignore: ['drafts'],
          extensions: ['.md', '.mdx'],
          output: 'json',
          cache_dir: '.custom-cache',
          boost: { title: 5 },
        }),
      );

      const loaded = loadConfig(undefined, projectDir);
      assert.equal(loaded.configDir, projectDir);
      assert.equal(loaded.config.fuzzy, false);
      assert.equal(loaded.config.limit, 5);
      assert.equal(loaded.config.context, 4);
      assert.equal(loaded.config.output, 'json');
      assert.equal(loaded.config.cache_dir, '.custom-cache');
      assert.deepEqual(loaded.config.ignore, ['drafts']);
      assert.deepEqual(loaded.config.extensions, ['.md', '.mdx']);
      assert.deepEqual(loaded.config.boost, { title: 5, headings: 2, text: 1, date: 1 });

      // search_dir resolves against configDir even when cwd differs
      assert.equal(resolveSearchDir(undefined, loaded, otherCwd), docsDir);
      // explicit CLI folder resolves against cwd
      assert.equal(resolveSearchDir('sub', loaded, otherCwd), join(otherCwd, 'sub'));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('warns and falls back safely on malformed JSON or invalid output format', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kefind-cfg-bad-'));
    try {
      const warnings = [];
      writeFileSync(join(dir, 'kefind.json'), '{ invalid');
      const broken = loadConfig(undefined, dir, (msg) => warnings.push(msg));
      assert.deepEqual(broken.config, DEFAULTS);
      assert.equal(warnings.length, 1);

      warnings.length = 0;
      writeFileSync(join(dir, 'kefind.json'), JSON.stringify({ output: 'xml' }));
      const invalidOutput = loadConfig(undefined, dir, (msg) => warnings.push(msg));
      assert.equal(invalidOutput.config.output, 'text');
      assert.equal(warnings.length, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
