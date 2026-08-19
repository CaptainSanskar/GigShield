/**
 * Policy Change Radar — diff engine tests.
 * Tests textsIdentical (fast path) and makeUnifiedDiff (unified diff string).
 */

const { textsIdentical, makeUnifiedDiff } = require('../src/policy/policyDiff.js');

describe('textsIdentical', () => {
  test('identical strings return true', () => {
    expect(textsIdentical('hello world', 'hello world')).toBe(true);
  });

  test('whitespace-only difference returns true (trim)', () => {
    expect(textsIdentical('  hello  ', 'hello')).toBe(true);
    expect(textsIdentical('\nhello\n', 'hello')).toBe(true);
  });

  test('null/undefined inputs handled', () => {
    expect(textsIdentical(null, null)).toBe(true);
    expect(textsIdentical('', '')).toBe(true);
    expect(textsIdentical('hello', '')).toBe(false);
  });

  test('different content returns false', () => {
    expect(textsIdentical('hello', 'world')).toBe(false);
  });
});

describe('makeUnifiedDiff', () => {
  const OLD = `Line 1
Line 2
Line 3
Line 4
Line 5`;

  const NEW = `Line 1
Line 2 changed
Line 3
Line 4
Line 5 added`;

  test('produces a unified diff string with - and + lines', () => {
    const diff = makeUnifiedDiff(OLD, NEW, { context: 1 });
    expect(typeof diff).toBe('string');
    expect(diff).toContain('--- old');
    expect(diff).toContain('+++ new');
    expect(diff).toContain('-Line 2');
    expect(diff).toContain('+Line 2 changed');
    expect(diff).toContain('+Line 5 added');
  });

  test('identical texts produce no change lines', () => {
    const diff = makeUnifiedDiff(OLD, OLD, { context: 1 });
    // --- old / +++ new / @@ headers are expected; nothing else may be +/- prefixed
    const changeLines = diff
      .split('\n')
      .filter(
        l =>
          (l.startsWith('-') || l.startsWith('+')) &&
          !l.startsWith('---') &&
          !l.startsWith('+++') &&
          !l.startsWith('@@')
      );
    expect(changeLines).toHaveLength(0);
  });

  test('context=1 limits surrounding lines', () => {
    const diff = makeUnifiedDiff(OLD, NEW, { context: 1 });
    // Context lines are prefixed with a single space
    const contextLines = diff.split('\n').filter(l => /^ [^ +-]/.test(l));
    // Two changes in a 5-line file → at most a few context lines
    expect(contextLines.length).toBeLessThanOrEqual(4);
  });

  test('handles null inputs gracefully', () => {
    const diff = makeUnifiedDiff(null, '', { context: 1 });
    expect(typeof diff).toBe('string');
  });
});
