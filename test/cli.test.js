import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { runCli } from '../src/cli/run.js';

function invoke(argv, cwd) {
  let stdout = '';
  let stderr = '';
  const exitCode = runCli(argv, {
    cwd,
    stdout: (chunk) => { stdout += chunk; },
    stderr: (chunk) => { stderr += chunk; },
  });
  return { exitCode, stdout, stderr };
}

describe('cli', () => {
  it('prints version and help text', () => {
    const ver = invoke(['--version']);
    assert.equal(ver.exitCode, 0);
    assert.match(ver.stdout.trim(), /^\d+\.\d+\.\d+$/);

    const help = invoke(['--help']);
    assert.equal(help.exitCode, 0);
    assert.match(help.stdout, /Usage:/);
    assert.match(help.stdout, /kefind index \[folder\]/);
  });

  it('executes bin/kefind.js directly as a Node subprocess', () => {
    const binPath = resolve('bin/kefind.js');
    const out = execFileSync(process.execPath, [binPath, '--version'], { encoding: 'utf-8' });
    assert.match(out.trim(), /^\d+\.\d+\.\d+$/);
  });

  it('supports index, list, --and, --phrase, --ignore, and literal "index" queries', () => {
    const dir = mkdtempSync(join(tmpdir(), 'kefind-cli-'));
    try {
      mkdirSync(join(dir, 'drafts'));
      writeFileSync(
        join(dir, 'guide.md'),
        '---\ntitle: Index Architecture\n---\n\nFast search index with fuzzy matching.',
      );
      writeFileSync(
        join(dir, 'other.md'),
        '# Other Note\n\nMentions search only.',
      );
      writeFileSync(
        join(dir, 'drafts', 'secret.md'),
        '# Draft\n\nFast search index draft.',
      );

      // Build index for explicit folder (verifies fixed folder argument handling)
      const idx = invoke(['index', dir, '--ignore', 'drafts']);
      assert.equal(idx.exitCode, 0);
      assert.match(idx.stdout, /Index built: 2 files indexed/);
      assert.equal(existsSync(join(dir, '.kefind', 'index.json')), true);

      // List indexed files
      const listed = invoke(['list', dir, '--ignore', 'drafts']);
      assert.equal(listed.exitCode, 0);
      assert.deepEqual(listed.stdout.trim().split('\n'), ['guide.md', 'other.md']);

      // Search literal "index" via explicit "search" subcommand and "--" terminator
      const litSearch = invoke(['search', 'index', dir, '--json', '--ignore', 'drafts']);
      assert.equal(litSearch.exitCode, 0);
      const litData = JSON.parse(litSearch.stdout);
      assert.equal(litData.total_results, 1);
      assert.equal(litData.results[0].path, 'guide.md');

      const termSearch = invoke(['--json', '--ignore', 'drafts', '--', 'index', dir]);
      assert.equal(termSearch.exitCode, 0);
      assert.equal(JSON.parse(termSearch.stdout).total_results, 1);

      // --and narrows OR matches
      const andRes = invoke(['search fuzzy', dir, '--and', '--no-fuzzy', '--json', '--ignore', 'drafts']);
      assert.equal(andRes.exitCode, 0);
      assert.equal(JSON.parse(andRes.stdout).total_results, 1);

      // --llm-context output
      const llmRes = invoke(['fuzzy matching', dir, '--phrase', '--llm-context', '--ignore', 'drafts']);
      assert.equal(llmRes.exitCode, 0);
      assert.match(llmRes.stdout, /### Index Architecture/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns clear errors and exit code 1 on invalid flags or missing folder', () => {
    const badLimit = invoke(['query', '--limit', 'not-a-number']);
    assert.equal(badLimit.exitCode, 1);
    assert.match(badLimit.stderr, /Invalid value for --limit/);

    const conflict = invoke(['query', '--json', '--md']);
    assert.equal(conflict.exitCode, 1);
    assert.match(conflict.stderr, /Cannot combine --json/);

    const missingFolder = invoke(['query', '/path/that/does/not/exist/kefind-404']);
    assert.equal(missingFolder.exitCode, 1);
    assert.match(missingFolder.stderr, /does not exist/);

    const noArgs = invoke([]);
    assert.equal(noArgs.exitCode, 1);
    assert.match(noArgs.stderr, /Usage: kefind/);
  });
});
