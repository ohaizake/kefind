import { readFileSync } from 'node:fs';
import { normalizeForMatch, parseFrontMatter } from './markdown.js';

/**
 * Find the first line index containing any normalized query term.
 * @param {string[]} lines
 * @param {string[]} terms
 * @returns {number}
 */
function findMatchingLineIndex(lines, terms) {
  const normalizedTerms = terms.map(normalizeForMatch).filter(Boolean);
  if (normalizedTerms.length === 0) return -1;

  for (let i = 0; i < lines.length; i++) {
    const normalizedLine = normalizeForMatch(lines[i]);
    if (normalizedTerms.some((term) => normalizedLine.includes(term))) {
      return i;
    }
  }
  return -1;
}

/**
 * Extract a structured snippet around the first matching line using true 1-based file line numbers.
 * @param {string} absolutePath
 * @param {string[]} terms
 * @param {number} contextLines
 * @returns {{ line: number, lines: Array<{ lineNumber: number, text: string, isMatch: boolean }> } | null}
 */
export function extractSnippetFromFile(absolutePath, terms, contextLines) {
  if (!contextLines || contextLines <= 0) return null;

  let raw;
  try {
    raw = readFileSync(absolutePath, 'utf-8');
  } catch {
    return null;
  }

  const { content, contentLineOffset } = parseFrontMatter(raw);
  const bodyLines = content.split(/\r?\n/);

  const matchIndex = findMatchingLineIndex(bodyLines, terms);
  if (matchIndex === -1) return null;

  const start = Math.max(0, matchIndex - contextLines);
  const end = Math.min(bodyLines.length - 1, matchIndex + contextLines);

  const lines = [];
  for (let i = start; i <= end; i++) {
    lines.push({
      lineNumber: i + 1 + contentLineOffset,
      text: bodyLines[i],
      isMatch: i === matchIndex,
    });
  }

  return {
    line: matchIndex + 1 + contentLineOffset,
    lines,
  };
}
