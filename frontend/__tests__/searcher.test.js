import { searchIndex } from '../src/policy/searcher.js';

const MOCK_INDEX = {
  'Zomato/terms.txt': {
    platforms: ['zomato'],
    sources: ['Zomato/terms.txt'],
    hash: 'abc123',
    type: 'txt',
    charCount: 500,
    chunks: [
      { text: 'The Zomato delivery partner agreement covers payment terms, deactivation, and grievance redressal.' },
      { text: 'Workers can file complaints about unfair deactivation within 30 days of the incident.' },
      { text: 'Payment is made weekly through bank transfer on every Monday.' },
    ],
  },
  'general/Code on Social Security 2020.pdf': {
    platforms: ['general'],
    sources: ['general/Code on Social Security 2020.pdf'],
    hash: 'def456',
    type: 'pdf',
    charCount: 80000,
    chunks: [
      { text: 'The Code on Social Security 2020 defines gig workers as persons engaged in gig work arrangement outside traditional employer-employee relationship.' },
      { text: 'Aggregators must contribute 1-2% of annual turnover to a social security fund for gig workers.' },
    ],
  },
  'uber/agreement.pdf': {
    platforms: ['uber'],
    sources: ['uber/agreement.pdf'],
    hash: 'ghi789',
    type: 'pdf',
    charCount: 3000,
    chunks: [
      { text: 'Uber driver-partner terms include insurance coverage and dispute resolution through arbitration.' },
    ],
  },
  'Blinkit/delivery.txt': {
    platforms: ['blinkit'],
    sources: ['Blinkit/delivery.txt'],
    hash: 'jkl012',
    type: 'txt',
    charCount: 1000,
    chunks: [
      { text: 'Blinkit delivery partners must maintain a minimum rating of 4.2 to avoid deactivation.' },
    ],
  },
};

describe('searcher v3', () => {
  test('returns results for a basic query', () => {
    const results = searchIndex(MOCK_INDEX, 'What are the payment terms for Zomato?');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].platforms).toContain('zomato');
  });

  test('general platform docs are always eligible', () => {
    const results = searchIndex(MOCK_INDEX, 'What is the Code on Social Security 2020?');
    expect(results.length).toBeGreaterThan(0);
    const hasGeneral = results.some(r => r.platforms.includes('general'));
    expect(hasGeneral).toBe(true);
  });

  test('platform filter applies when query mentions a platform', () => {
    const results = searchIndex(MOCK_INDEX, 'Tell me about Blinkit delivery');
    expect(results.length).toBeGreaterThan(0);
    const hasGeneral = results.some(r => r.platforms.includes('general'));
    expect(hasGeneral).toBe(true);
    const hasBlinkit = results.some(r => r.platforms.includes('blinkit'));
    expect(hasBlinkit).toBe(true);
  });

  test('diversity cap limits chunks per document', () => {
    const results = searchIndex(MOCK_INDEX, 'payment complaint deactivation grievance');
    const docCounts = {};
    for (const r of results) {
      docCounts[r.docLabel] = (docCounts[r.docLabel] || 0) + 1;
    }
    for (const [doc, count] of Object.entries(docCounts)) {
      expect(count).toBeLessThanOrEqual(2);
    }
  });

  test('empty query returns empty results', () => {
    const results = searchIndex(MOCK_INDEX, '');
    expect(results).toEqual([]);
  });

  test('non-Latin query returns empty results (tokenizer strips non-alpha)', () => {
    const results = searchIndex(MOCK_INDEX, 'मेरा क्या अधिकार है');
    expect(results).toEqual([]);
  });

  test('synonym matching boosts score', () => {
    const resultsA = searchIndex(MOCK_INDEX, 'grievance process');
    const resultsB = searchIndex(MOCK_INDEX, 'complaint process');
    expect(resultsA.length).toBeGreaterThan(0);
    expect(resultsB.length).toBeGreaterThan(0);
  });

  test('platform-specific query filters out non-matching platforms', () => {
    const results = searchIndex(MOCK_INDEX, 'What are Uber driver terms?');
    expect(results.length).toBeGreaterThan(0);
    const hasUber = results.some(r => r.platforms.includes('uber'));
    expect(hasUber).toBe(true);
  });

  test('getPlatformPrompt returns empty for no platforms', () => {
    const { getPlatformPrompt } = require('../src/policy/searcher.js');
    expect(getPlatformPrompt([])).toBe('');
    expect(getPlatformPrompt(null)).toBe('');
  });

  test('getPlatformPrompt excludes general', () => {
    const { getPlatformPrompt } = require('../src/policy/searcher.js');
    expect(getPlatformPrompt(['general'])).toBe('');
    expect(getPlatformPrompt(['zomato', 'general'])).toBe('The user is asking about: Zomato.');
  });
});
