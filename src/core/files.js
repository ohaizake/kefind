import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { DEFAULT_EXTENSIONS, EXTRA_IGNORED_DIRS } from '../constants.js';

/**
 * Normalize file extensions to lowercase strings with a leading dot.
 * @param {string[] | undefined} extensions
 * @returns {string[]}
 */
export function normalizeExtensions(extensions) {
  const list = Array.isArray(extensions) && extensions.length > 0
    ? extensions
    : DEFAULT_EXTENSIONS;

  const normalized = new Set();
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) continue;
    normalized.add(trimmed.startsWith('.') ? trimmed : `.${trimmed}`);
  }

  return normalized.size > 0 ? [...normalized].sort() : [...DEFAULT_EXTENSIONS];
}

/**
 * Normalize ignore patterns into clean POSIX-style relative paths or segment names.
 * @param {string[] | undefined} ignore
 * @returns {string[]}
 */
export function normalizeIgnore(ignore) {
  if (!Array.isArray(ignore) || ignore.length === 0) return [];

  const normalized = new Set();
  for (const raw of ignore) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw
      .trim()
      .replace(/\\/g, '/')
      .replace(/^\.\/+/, '')
      .replace(/\/+$/, '');
    if (cleaned) normalized.add(cleaned);
  }

  return [...normalized].sort();
}

/**
 * Convert an OS-native relative path into POSIX slashes for consistent matching.
 * @param {string} relPath
 * @returns {string}
 */
function toPosixPath(relPath) {
  return sep === '/' ? relPath : relPath.split(sep).join('/');
}

/**
 * Check whether a directory or file entry should be excluded from indexing.
 * @param {string} entryName
 * @param {string} relPosixPath
 * @param {string[]} ignorePatterns
 * @returns {boolean}
 */
function isIgnoredEntry(entryName, relPosixPath, ignorePatterns) {
  if (entryName.startsWith('.') || EXTRA_IGNORED_DIRS.has(entryName)) {
    return true;
  }

  for (const pattern of ignorePatterns) {
    if (pattern.includes('/')) {
      if (relPosixPath === pattern || relPosixPath.startsWith(`${pattern}/`)) {
        return true;
      }
    } else if (entryName === pattern || relPosixPath === pattern) {
      return true;
    }
  }

  return false;
}

/**
 * Recursively find all matching markdown files under rootDir.
 * @param {string} rootDir
 * @param {{ extensions?: string[], ignore?: string[], cacheDir?: string }} [options]
 * @returns {Array<{ absolutePath: string, relativePath: string, size: number, mtimeMs: number }>}
 */
export function findMarkdownFiles(rootDir, options = {}) {
  const absRoot = resolve(rootDir);
  const extSet = new Set(normalizeExtensions(options.extensions));
  const ignorePatterns = normalizeIgnore(options.ignore);
  const resolvedCacheDir = options.cacheDir ? resolve(absRoot, options.cacheDir) : null;

  /** @type {Array<{ absolutePath: string, relativePath: string, size: number, mtimeMs: number }>} */
  const results = [];

  /** @param {string} dir */
  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (resolvedCacheDir && fullPath === resolvedCacheDir) {
        continue;
      }

      const relPath = relative(absRoot, fullPath);
      const relPosix = toPosixPath(relPath);

      if (isIgnoredEntry(entry.name, relPosix, ignorePatterns)) {
        continue;
      }

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && extSet.has(extname(entry.name).toLowerCase())) {
        let stats;
        try {
          stats = statSync(fullPath);
        } catch {
          continue;
        }
        results.push({
          absolutePath: fullPath,
          relativePath: relPath,
          size: stats.size,
          mtimeMs: stats.mtimeMs,
        });
      }
    }
  }

  walk(absRoot);
  results.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  return results;
}

/**
 * Compute a deterministic SHA-256 signature from file metadata and filter options.
 * Detects edits, renames, additions, deletions, and extension/ignore config changes
 * without reading file contents.
 * @param {Array<{ relativePath: string, size: number, mtimeMs: number }>} files
 * @param {{ extensions?: string[], ignore?: string[] }} [options]
 * @returns {{ count: number, hash: string }}
 */
export function computeSignature(files, options = {}) {
  const hash = createHash('sha256');
  const extensions = normalizeExtensions(options.extensions);
  const ignore = normalizeIgnore(options.ignore);

  hash.update(`ext:${extensions.join(',')}\n`);
  hash.update(`ign:${ignore.join(',')}\n`);

  const sorted = [...files].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  for (const file of sorted) {
    hash.update(`${toPosixPath(file.relativePath)}\0${file.size}\0${file.mtimeMs}\n`);
  }

  return {
    count: sorted.length,
    hash: hash.digest('hex'),
  };
}

/**
 * Check whether two computed folder signatures match.
 * @param {{ count: number, hash: string } | null | undefined} a
 * @param {{ count: number, hash: string } | null | undefined} b
 * @returns {boolean}
 */
export function signaturesMatch(a, b) {
  return Boolean(a && b && a.count === b.count && a.hash && a.hash === b.hash);
}
