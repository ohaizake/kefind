import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';

/**
 * Strip diacritics and lowercase text for accent- and case-insensitive matching.
 * @param {string} str
 * @returns {string}
 */
export function normalizeForMatch(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * MiniSearch term processor shared by indexing and querying.
 * @param {string} term
 * @returns {string}
 */
export const processTerm = (term) => normalizeForMatch(term);

export const MINISEARCH_OPTIONS = {
  fields: ['title', 'headings', 'date', 'text'],
  storeFields: ['title', 'description', 'date', 'path'],
  processTerm,
};

/**
 * Parse simple YAML-style frontmatter and return the line offset of body content.
 * @param {string} raw
 * @returns {{ data: Record<string, string>, content: string, contentLineOffset: number }}
 */
export function parseFrontMatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) {
    return { data: {}, content: raw, contentLineOffset: 0 };
  }

  /** @type {Record<string, string>} */
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      data[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }

  const newlineMatches = match[0].match(/\r?\n/g);
  const contentLineOffset = newlineMatches ? newlineMatches.length : 0;

  return {
    data,
    content: raw.slice(match[0].length),
    contentLineOffset,
  };
}

/**
 * Resolve document title from frontmatter, first H1/H2 heading, or filename stem.
 * @param {string} content
 * @param {Record<string, string>} data
 * @param {string} filePath
 * @returns {string}
 */
export function extractTitle(content, data, filePath) {
  if (data.title) return data.title;
  const heading = content.match(/^#{1,2}\s+(.+)$/m);
  if (heading) return heading[1].trim();
  return basename(filePath, extname(filePath));
}

/**
 * Extract a concise plain-text description from frontmatter or the first paragraph.
 * @param {string} content
 * @param {Record<string, string>} data
 * @returns {string}
 */
export function extractDescription(content, data) {
  if (data.description) return data.description;

  const lines = content.split(/\r?\n/);
  const paragraph = [];
  let started = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (started) break;
      continue;
    }
    if (trimmed.startsWith('#')) continue;
    started = true;
    paragraph.push(trimmed);
  }

  const text = paragraph
    .join(' ')
    .replace(/[*_`]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  return text.length > 200 ? `${text.slice(0, 197)}…` : text;
}

/**
 * Concatenate all markdown headings (# through ######) into a single searchable field.
 * @param {string} content
 * @returns {string}
 */
export function extractHeadings(content) {
  const matches = [...content.matchAll(/^#{1,6}\s+(.+)$/gm)];
  return matches.map((m) => m[1].trim()).join(' ');
}

/**
 * Read and parse a markdown file into an indexable document record.
 * Returns null if the file cannot be read.
 * @param {{ absolutePath: string, relativePath: string }} fileInfo
 * @param {number} id
 */
export function loadDocument(fileInfo, id) {
  let raw;
  try {
    raw = readFileSync(fileInfo.absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const { data, content } = parseFrontMatter(raw);
  const rawDate = data.created || data.published || data.date || data.scanned || data.timestamp || '';
  const date = typeof rawDate === 'string'
    ? rawDate.replace(/["']/g, '').split('T')[0].trim()
    : '';

  return {
    id,
    path: fileInfo.relativePath,
    title: extractTitle(content, data, fileInfo.absolutePath),
    description: extractDescription(content, data),
    headings: extractHeadings(content),
    date,
    text: content,
  };
}
