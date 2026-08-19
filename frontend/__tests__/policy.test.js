jest.mock('../src/config/api.js');

const api = require('../src/config/api.js');
const { answerFromPolicy } = require('../src/policy/index.js');

const MOCK_POLICY_RESPONSE = {
  success: true,
  context: '[Zomato terms.txt]\nZomato pays partners weekly on Mondays via bank transfer.\n\n',
  sources: [{ name: 'Zomato terms.txt', platforms: ['zomato'], type: 'policy' }],
  platformHint: 'The user is asking about: Zomato.',
};

beforeAll(() => {
  process.env.EXPO_PUBLIC_POLICY_SEARCH_URL = 'http://localhost:54321/functions/v1/policy-search';
  process.env.EXPO_PUBLIC_POLICY_INTERNET_FALLBACK = 'true';
});

beforeEach(() => {
  api.chatComplete.mockReset();
  global.fetch = jest.fn();
});

function mockSearchResponse(payload) {
  global.fetch.mockResolvedValue({
    ok: true,
    json: async () => payload,
  });
}

describe('answerFromPolicy', () => {
  test('empty question returns usage message without network calls', async () => {
    const result = await answerFromPolicy('');
    expect(result.sourceType).toBe('not_found');
    expect(result.answer).toContain('Please type a question');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('whitespace-only question returns usage message', async () => {
    const result = await answerFromPolicy('   ');
    expect(result.sourceType).toBe('not_found');
    expect(result.answer).toContain('Please type a question');
  });

  test('policy match returns answer with sourceType policy', async () => {
    mockSearchResponse(MOCK_POLICY_RESPONSE);
    api.chatComplete.mockResolvedValue({
      success: true,
      content: 'Zomato pays weekly on Mondays. This is not legal advice.',
    });

    const result = await answerFromPolicy('What is the payment schedule for Zomato?');
    expect(result.sourceType).toBe('policy');
    expect(result.sources.length).toBeGreaterThan(0);
    expect(result.sources[0].name).toContain('Zomato');
    expect(result.answer).toContain('weekly');
  });

  test('NOT_FOUND sentinel triggers internet fallback', async () => {
    global.fetch
      .mockResolvedValueOnce({ ok: true, json: async () => MOCK_POLICY_RESPONSE })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, internet: [] }) });

    api.chatComplete
      .mockResolvedValueOnce({ success: true, content: 'NOT_FOUND_IN_POLICY_DOCUMENTS' });

    const result = await answerFromPolicy('What is the weather in Mumbai today?');
    expect(result.sourceType).toBe('not_found');
    expect(result.answer).toContain('couldn');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('no context match returns not_found without an internet search', async () => {
    global.fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ success: true, context: '', sources: [] }) });

    api.chatComplete.mockResolvedValue({
      success: true,
      content: 'Based on internet search, gig workers have rights. This is not legal advice.',
    });

    const result = await answerFromPolicy('What are gig worker rights in India?');
    expect(result.sourceType).toBe('not_found');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('chat proxy error returns error sourceType', async () => {
    mockSearchResponse(MOCK_POLICY_RESPONSE);
    api.chatComplete.mockResolvedValue({ success: false, error: 'Proxy error' });

    const result = await answerFromPolicy('What are my rights?');
    expect(result.sourceType).toBe('error');
    expect(result.answer).toContain('Proxy error');
  });

  test('policy-search server error returns error sourceType', async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Unauthorized.' }),
    });

    const result = await answerFromPolicy('What are my rights?');
    expect(result.sourceType).toBe('error');
    expect(result.answer).toContain('Unauthorized');
  });

  test('policy-search request includes the question and needInternet flag', async () => {
    mockSearchResponse(MOCK_POLICY_RESPONSE);
    api.chatComplete.mockResolvedValue({ success: true, content: 'Answer.' });

    await answerFromPolicy('Zomato payment terms?');
    const [url, init] = global.fetch.mock.calls[0];
    expect(url).toContain('policy-search');
    const body = JSON.parse(init.body);
    expect(body.question).toBe('Zomato payment terms?');
    expect(body.needInternet).toBe(false);
  });
});
