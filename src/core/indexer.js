import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import MiniSearch from 'minisearch';
import { DEFAULT_CACHE_DIR, SCHEMA_VERSION } from '../constants.js';
import { computeSignature, findMarkdownFiles, signaturesMatch } from './files.js';
import { loadDocument, MINISEARCH_OPTIONS } from './markdown.js';

/**
 * Build a fresh MiniSearch index for a folder and persist it to disk.
 * @param {string} folder
 * @param {{ cacheDir?: string, extensions?: string[], ignore?: string[] }} [options]
 */
export function buildAndSaveIndex(folder, options = {}) {
  const rootDir = resolve(folder);
  const cacheDirName = options.cacheDir || DEFAULT_CACHE_DIR;
  const cacheDir = resolve(rootDir, cacheDirName);

  const files = findMarkdownFiles(rootDir, {
    extensions: options.extensions,
    ignore: options.ignore,
    cacheDir: cacheDirName,
  });

  const signature = computeSignature(files, {
    extensions: options.extensions,
    ignore: options.ignore,
  });

  const documents = [];
  /** @type {Record<number, { path: string, absolutePath: string }>} */
  const indexedFiles = {};

  for (const file of files) {
    const id = documents.length;
    const doc = loadDocument(file, id);
    if (!doc) continue;
    documents.push(doc);
    indexedFiles[id] = {
      path: file.relativePath,
      absolutePath: file.absolutePath,
    };
  }

  const miniSearch = new MiniSearch(MINISEARCH_OPTIONS);
  miniSearch.addAll(documents);

  mkdirSync(cacheDir, { recursive: true });

  const meta = {
    rootDir,
    builtAt: new Date().toISOString(),
    schemaVersion: SCHEMA_VERSION,
    signature,
    files: indexedFiles,
  };

  writeFileSync(join(cacheDir, 'index.json'), JSON.stringify(miniSearch.toJSON()));
  writeFileSync(join(cacheDir, 'meta.json'), JSON.stringify(meta, null, 2));

  return {
    fileCount: documents.length,
    cacheDir,
    miniSearch,
    meta,
  };
}

/**
 * Load a fresh index from cache, or rebuild it when missing, stale, or corrupted.
 * @param {string} folder
 * @param {{ cacheDir?: string, reindex?: boolean, extensions?: string[], ignore?: string[] }} [options]
 */
export function loadOrBuildIndex(folder, options = {}) {
  const rootDir = resolve(folder);
  const cacheDirName = options.cacheDir || DEFAULT_CACHE_DIR;
  const cacheDir = resolve(rootDir, cacheDirName);
  const indexPath = join(cacheDir, 'index.json');
  const metaPath = join(cacheDir, 'meta.json');

  if (!options.reindex && existsSync(indexPath) && existsSync(metaPath)) {
    const currentFiles = findMarkdownFiles(rootDir, {
      extensions: options.extensions,
      ignore: options.ignore,
      cacheDir: cacheDirName,
    });
    const currentSignature = computeSignature(currentFiles, {
      extensions: options.extensions,
      ignore: options.ignore,
    });

    try {
      const meta = JSON.parse(readFileSync(metaPath, 'utf-8'));
      const isFresh =
        meta.schemaVersion === SCHEMA_VERSION &&
        signaturesMatch(meta.signature, currentSignature);

      if (isFresh) {
        const indexJson = readFileSync(indexPath, 'utf-8');
        const miniSearch = MiniSearch.loadJSON(indexJson, MINISEARCH_OPTIONS);
        return { miniSearch, meta, rebuilt: false };
      }
    } catch {
      // Corrupted or unreadable cache -> rebuild below.
    }
  }

  const { miniSearch, meta } = buildAndSaveIndex(rootDir, {
    cacheDir: cacheDirName,
    extensions: options.extensions,
    ignore: options.ignore,
  });

  return { miniSearch, meta, rebuilt: true };
}
