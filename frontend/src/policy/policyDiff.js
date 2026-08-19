// Policy Change Radar — unified line diff.
// Thin wrapper around the `diff` npm package to produce a unified diff string
// with 1 line of context, suitable for feeding into the LLM prompt.

import { createTwoFilesPatch } from 'diff';

/**
 * Check if two texts are identical after trimming.
 * Used as a fast-path to avoid an unnecessary LLM call.
 */
export function textsIdentical(a, b) {
  const ta = (a ?? '').trim();
  const tb = (b ?? '').trim();
  return ta === tb;
}

/**
 * Generate a unified diff string between oldText and newText.
 * @param {string} oldText - The original text
 * @param {string} newText - The new text
 * @param {object} options - Options object
 * @param {number} options.context - Lines of context (default: 1 per spec)
 * @returns {string} Unified diff string with - / + / context lines
 */
export function makeUnifiedDiff(oldText, newText, { context = 1 } = {}) {
  return createTwoFilesPatch(
    'old',
    'new',
    String(oldText ?? ''),
    String(newText ?? ''),
    undefined,
    undefined,
    { context }
  );
}
