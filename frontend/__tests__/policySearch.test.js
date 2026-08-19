import { callPolicySearch } from '../src/policy/index.js';

// Backend searchIndex integration: the module guards server startup behind
// require.main, so importing it here runs the pure search functions against
// the real policy index.
const backend = require('../../backend/policy-search-local.js');

const SEARCH_URL = 'http://policy-search.test';

function mockFetch(impl) {
  global.fetch = jest.fn(impl);
}

afterEach(() => {
  delete global.fetch;
  delete process.env.EXPO_PUBLIC_POLICY_SEARCH_URL;
  jest.restoreAllMocks();
});

describe('callPolicySearch error mapping', () => {
  test('returns configError when no endpoint is configured', async () => {
    const result = await callPolicySearch('question', false);
    expect(result.success).toBe(false);
    expect(result.configError).toBe(true);
    expect(result.error).toMatch(/Policy Search Setup Required/);
  });

  test('maps a network failure to a server-reachability error (not "no internet")', async () => {
    process.env.EXPO_PUBLIC_POLICY_SEARCH_URL = SEARCH_URL;
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    const result = await callPolicySearch('question', false);
    expect(result.success).toBe(false);
    expect(result.offline).toBe(true);
    expect(result.error).toMatch(/not reachable/);
    expect(result.error).not.toMatch(/No internet connection/);
  });

  test('maps a fetch abort to a timeout message', async () => {
    process.env.EXPO_PUBLIC_POLICY_SEARCH_URL = SEARCH_URL;
    const abortError = new Error('The operation was aborted.');
    abortError.name = 'AbortError';
    mockFetch(() => Promise.reject(abortError));
    const result = await callPolicySearch('question', false);
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/timed out/);
  });

  test('passes through the server error message on non-2xx responses', async () => {
    process.env.EXPO_PUBLIC_POLICY_SEARCH_URL = SEARCH_URL;
    mockFetch(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Internal server error.' }),
      })
    );
    const result = await callPolicySearch('question', false);
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/Internal server error/);
  });

  test('returns the payload on success', async () => {
    process.env.EXPO_PUBLIC_POLICY_SEARCH_URL = SEARCH_URL;
    mockFetch(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            success: true,
            context: 'policy text',
            sources: [{ name: 'Zomato/Terms', platforms: ['zomato'], pages: [3] }],
          }),
      })
    );
    const result = await callPolicySearch('question', false);
    expect(result.success).toBe(true);
    expect(result.context).toBe('policy text');
    expect(result.sources[0].name).toBe('Zomato/Terms');
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toBe(SEARCH_URL);
    expect(JSON.parse(init.body).question).toBe('question');
  });
});

describe('backend policy-search retrieval (real index, keyword arm)', () => {
  const indexFiles = () => backend.getIndexFiles();

  // Keyword-only (embedder = null) so the test never downloads the BGE model.
  test('Zomato delivery-terms query returns scored chunks with context', async () => {
    const results = await backend.searchIndex(indexFiles(), 'What are the delivery terms for Zomato partners?', null);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].score).toBeGreaterThan(0);
  });

  test('buildContext produces a sources list with the matched platform', async () => {
    const results = await backend.searchIndex(indexFiles(), 'How does Swiggy handle grievances?', null);
    expect(results.length).toBeGreaterThan(0);
    const { context, sources } = backend.buildContext(results);
    expect(context.length).toBeGreaterThan(50);
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.some((s) => (s.platforms || []).includes('swiggy'))).toBe(true);
  });

  test('irrelevant query returns no results (keyword floor)', async () => {
    const results = await backend.searchIndex(indexFiles(), 'what is the weather like in mumbai today', null);
    expect(results.length).toBe(0);
  });

  test('no-platform query ranks general law docs without platform noise', async () => {
    const results = await backend.searchIndex(indexFiles(), 'gig worker social security rights india', null);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].docLabel).toMatch(/Social Security/i);
  });
});