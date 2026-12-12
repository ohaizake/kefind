const INSTALL_METHODS = {
  tgz: {
    code: 'npm install -g https://github.com/ohaizake/kefind/releases/download/v1.0.0/ohaizake-kefind-1.0.0.tgz',
    note: 'Installs globally directly from the v1.0.0 release tarball without GitHub token configuration.',
  },
  packages: {
    code: [
      'echo "@ohaizake:registry=https://npm.pkg.github.com" >> ~/.npmrc',
      'npm install -g @ohaizake/kefind',
    ].join('\n'),
    note: 'Uses GitHub Packages npm registry (requires a GitHub PAT with read:packages in ~/.npmrc).',
  },
  source: {
    code: [
      'git clone https://github.com/ohaizake/kefind.git',
      'cd kefind',
      'npm install',
      'node ./bin/kefind.js --help',
    ].join('\n'),
    note: 'Requires Node.js >=20.0.0. Zero build step.',
  },
};

const SAMPLE_DOCS = [
  {
    path: 'llm-wiki.md',
    raw: [
      '---',
      'title: Karpathy LLM Wiki Workflow',
      'date: 2026-11-18',
      'description: Structured markdown wiki pattern maintained by an agent.',
      '---',
      '# What Is an LLM Wiki?',
      '',
      'An LLM wiki keeps synthesized markdown pages instead of re-searching raw files.',
      'Andrej Karpathy outlined three operations: ingest, query, and lint.',
      'Use kefind --llm-context to pass compact snippets to an agent workflow.',
    ].join('\n'),
  },
  {
    path: 'agent-ops.md',
    raw: [
      '---',
      'title: Agent Retrieval Best Practices',
      'date: 2026-12-01',
      'description: Field weights, exact phrase matching, and résumé indexing notes.',
      '---',
      '# Query Strategy',
      '',
      'A résumé wiki or technical handbook benefits from title boosts and --and filtering.',
      'Run kefind "agent workflow" --and to require every query token.',
      'Diacritics are normalized so "resume wiki" matches "résumé wiki".',
    ].join('\n'),
  },
  {
    path: 'cache-index.md',
    raw: [
      '---',
      'title: Index Cache Architecture',
      'date: 2026-12-10',
      'description: Deterministic SHA-256 signature invalidation in .kefind/.',
      '---',
      '# SHA-256 Index Signatures',
      '',
      'Each .kefind/meta.json stores a sorted file metadata digest plus extensions and ignore rules.',
      'Use kefind index ./docs to pre-build or kefind search "index" ./docs for literal queries.',
    ].join('\n'),
  },
  {
    path: 'config-guide.md',
    raw: [
      '# Configuration with kefind.json',
      '',
      'Place kefind.json at the project root to set search_dir, ignore, and output defaults.',
      'CLI flags always override values loaded from kefind.json.',
    ].join('\n'),
  },
];

function normalizeForMatch(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, content: raw, offset: 0 };

  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  const newlines = match[0].match(/\r?\n/g);
  return { data, content: raw.slice(match[0].length), offset: newlines ? newlines.length : 0 };
}

function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (let j = 1; j <= b.length; j += 1) {
    let prev = dp[0];
    dp[0] = j;
    for (let i = 1; i <= a.length; i += 1) {
      const next = dp[i];
      dp[i] = a[i - 1] === b[j - 1]
        ? prev
        : Math.min(prev, dp[i], dp[i - 1]) + 1;
      prev = next;
    }
  }
  return dp[a.length];
}

function tokenize(str) {
  return normalizeForMatch(str).split(/[^a-z0-9]+/).filter(Boolean);
}

function tokenMatches(queryToken, fieldTokens, opts) {
  for (const tok of fieldTokens) {
    if (tok === queryToken) return true;
    if (opts.prefix && tok.startsWith(queryToken)) return true;
    if (opts.fuzzy && queryToken.length > 2) {
      const maxDist = Math.max(1, Math.floor(queryToken.length * 0.25));
      if (editDistance(queryToken, tok) <= maxDist) return true;
    }
  }
  return false;
}

const PARSED_DOCS = SAMPLE_DOCS.map((doc) => {
  const { data, content, offset } = parseFrontMatter(doc.raw);
  const headings = [...content.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => m[1]).join(' ');
  const title = data.title || headings.split(' ')[0] || doc.path;
  const description = data.description || content.split('\n').find((l) => l.trim() && !l.startsWith('#')) || '';
  return {
    path: doc.path,
    title,
    description,
    date: data.date || null,
    headings,
    content,
    offset,
    titleTokens: tokenize(title),
    headingTokens: tokenize(headings),
    bodyTokens: tokenize(content),
  };
});

function runDemoSearch(query, opts) {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return [];

  const normPhrase = normalizeForMatch(query.trim());
  const scored = [];

  for (const doc of PARSED_DOCS) {
    let score = 0;
    const matchedTerms = new Set();

    for (const qt of qTokens) {
      let termHit = false;
      if (tokenMatches(qt, doc.titleTokens, opts)) {
        score += 3;
        termHit = true;
      }
      if (tokenMatches(qt, doc.headingTokens, opts)) {
        score += 2;
        termHit = true;
      }
      if (tokenMatches(qt, doc.bodyTokens, opts)) {
        score += 1;
        termHit = true;
      }
      if (termHit) matchedTerms.add(qt);
    }

    if (score === 0) continue;
    if (opts.and && matchedTerms.size < qTokens.length) continue;

    if (opts.phrase) {
      const inTitle = normalizeForMatch(doc.title).includes(normPhrase);
      const inBody = normalizeForMatch(doc.content).includes(normPhrase);
      if (!inTitle && !inBody) continue;
    }

    const lines = doc.content.split(/\r?\n/);
    const searchTerms = [...matchedTerms];
    let matchIdx = lines.findIndex((line) => {
      const norm = normalizeForMatch(line);
      return searchTerms.some((t) => norm.includes(t));
    });
    if (matchIdx === -1) matchIdx = 0;

    const start = Math.max(0, matchIdx - 1);
    const end = Math.min(lines.length - 1, matchIdx + 1);
    const snippetLines = [];
    for (let i = start; i <= end; i += 1) {
      snippetLines.push({
        lineNumber: i + 1 + doc.offset,
        text: lines[i],
        isMatch: i === matchIdx,
      });
    }

    scored.push({
      title: doc.title,
      description: doc.description,
      date: doc.date,
      path: doc.path,
      line: matchIdx + 1 + doc.offset,
      rawScore: score,
      snippetLines,
    });
  }

  scored.sort((a, b) => b.rawScore - a.rawScore);
  const maxScore = scored.length > 0 ? scored[0].rawScore : 1;
  return scored.map((item) => ({
    ...item,
    score: item.rawScore / maxScore,
  }));
}

function renderSnippetText(snippetLines) {
  return snippetLines
    .map((l) => `line ${l.lineNumber}: ${l.isMatch ? '→ ' : '  '}${l.text}`)
    .join('\n');
}

function formatDemoOutput(query, results, format) {
  if (format === 'json') {
    return JSON.stringify(
      {
        query,
        execution_time_ms: 4,
        total_results: results.length,
        results: results.map((r) => ({
          title: r.title,
          description: r.description,
          date: r.date,
          path: r.path,
          line: r.line,
          score: Number(r.score.toFixed(2)),
          snippet: renderSnippetText(r.snippetLines),
        })),
      },
      null,
      2,
    );
  }

  if (format === 'llm') {
    const header = `---\nquery: "${query}"\nexecution_time_ms: 4\nformat: markdown\n---`;
    if (results.length === 0) return `${header}\n\n(no relevant results found in notes)`;
    const blocks = results.map((r) => {
      const body = r.snippetLines.map((l) => l.text).join('\n');
      return `### ${r.title}\nSource: ${r.path}\nConfidence: ${r.score.toFixed(2)}\n\n${body}`;
    });
    return `${header}\n\n${blocks.join('\n\n---\n\n')}`;
  }

  if (results.length === 0) return 'No results.';
  const out = [`<!-- METADATA: ${JSON.stringify({ query, execution_time_ms: 4 })} -->`];
  for (const r of results) {
    out.push(`• ${r.title}`);
    out.push(`  ${r.description}`);
    out.push(`  ${r.path}  (score: ${r.score.toFixed(2)})`);
    out.push('');
    for (const line of renderSnippetText(r.snippetLines).split('\n')) {
      out.push(`  ${line}`);
    }
    out.push('');
  }
  return out.join('\n').trimEnd();
}

function buildCliPreview(query, opts, format) {
  const needsSearchCmd = query.trim() === 'index' || query.trim() === 'list';
  const parts = ['kefind'];
  if (needsSearchCmd) parts.push('search');
  parts.push(`"${query}"`, './notes');
  if (!opts.fuzzy) parts.push('--no-fuzzy');
  if (opts.and) parts.push('--and');
  if (opts.phrase) parts.push('--phrase');
  if (opts.prefix) parts.push('--prefix');
  if (format === 'json') parts.push('--json');
  if (format === 'llm') parts.push('--llm-context');
  return parts.join(' ');
}

function setupInstallTabs() {
  const tabs = document.querySelectorAll('[data-install-tab]');
  const codeEl = document.getElementById('install-code');
  const noteEl = document.getElementById('install-note');

  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      const key = tab.getAttribute('data-install-tab');
      const spec = INSTALL_METHODS[key];
      if (!spec) return;

      for (const t of tabs) {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      }

      codeEl.textContent = spec.code;
      noteEl.textContent = spec.note;
    });
  }
}

function setupCopyButtons() {
  const buttons = document.querySelectorAll('[data-copy-target]');
  for (const btn of buttons) {
    btn.addEventListener('click', async () => {
      const targetId = btn.getAttribute('data-copy-target');
      const target = document.getElementById(targetId);
      if (!target || !navigator.clipboard) return;

      try {
        await navigator.clipboard.writeText(target.textContent || '');
        const original = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(() => {
          btn.textContent = original;
        }, 1200);
      } catch {
        // Ignore clipboard errors in restricted contexts.
      }
    });
  }
}

function setupPlayground() {
  const queryInput = document.getElementById('query-input');
  const fuzzyCheck = document.getElementById('flag-fuzzy');
  const andCheck = document.getElementById('flag-and');
  const phraseCheck = document.getElementById('flag-phrase');
  const prefixCheck = document.getElementById('flag-prefix');
  const cliPreview = document.getElementById('cli-preview');
  const outputPane = document.getElementById('playground-output');
  const formatBtns = document.querySelectorAll('[data-format]');
  const presetBtns = document.querySelectorAll('[data-preset]');

  let activeFormat = 'text';

  function update() {
    const query = queryInput.value;
    const opts = {
      fuzzy: fuzzyCheck.checked,
      and: andCheck.checked,
      phrase: phraseCheck.checked,
      prefix: prefixCheck.checked,
    };

    cliPreview.textContent = buildCliPreview(query, opts, activeFormat);
    const results = runDemoSearch(query, opts);
    outputPane.textContent = formatDemoOutput(query, results, activeFormat);
  }

  for (const el of [queryInput, fuzzyCheck, andCheck, phraseCheck, prefixCheck]) {
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  }

  for (const btn of formatBtns) {
    btn.addEventListener('click', () => {
      activeFormat = btn.getAttribute('data-format') || 'text';
      for (const b of formatBtns) b.classList.toggle('is-active', b === btn);
      update();
    });
  }

  for (const btn of presetBtns) {
    btn.addEventListener('click', () => {
      queryInput.value = btn.getAttribute('data-preset') || '';
      fuzzyCheck.checked = btn.getAttribute('data-fuzzy') === 'true' || !btn.hasAttribute('data-phrase');
      andCheck.checked = btn.getAttribute('data-and') === 'true';
      phraseCheck.checked = btn.getAttribute('data-phrase') === 'true';
      prefixCheck.checked = false;
      update();
    });
  }

  update();
}

setupInstallTabs();
setupCopyButtons();
setupPlayground();
