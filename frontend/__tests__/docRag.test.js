import { SOURCE_TYPES } from '../src/policy/types.js';

jest.mock('../src/config/api.js', () => ({
  chatComplete: jest.fn(),
}));
jest.mock('../src/policy/index.js', () => ({
  callPolicySearch: jest.fn(),
}));
jest.mock('../src/policy/embedder.js', () => ({
  embedTexts: jest.fn(async (texts) => texts.map(() => [1, 0, 0, 0])),
  embedText: jest.fn(async () => [1, 0, 0, 0]),
}));
jest.mock('../src/local/docSessionStore.js', () => {
  let stored = null;
  return {
    createDocSession: jest.fn(async (meta) => {
      stored = { id: 'mock-session', chat: [], ...meta };
      return stored;
    }),
    getDocSession: jest.fn(async () => stored),
    saveDocSession: jest.fn(async (session) => {
      stored = session;
      return session;
    }),
    clearDocSession: jest.fn(async () => { stored = null; }),
    appendDocChat: jest.fn(async (id, messages) => {
      if (stored && stored.id === id) stored.chat = [...(stored.chat || []), ...messages];
      return stored;
    }),
  };
});
jest.mock('../src/services/storage.js', () => ({
  deleteFile: jest.fn(async () => ({ success: true })),
}));
jest.mock('../src/local/database.js', () => ({
  deleteItem: jest.fn(async () => true),
  COLLECTIONS: { EVIDENCE: 'evidence_items' },
}));

const { buildTempRag, answerDocumentQuestion, deleteDocSession } = require('../src/policy/docRag.js');
const { chatComplete } = require('../src/config/api.js');
const { callPolicySearch } = require('../src/policy/index.js');
const { deleteFile } = require('../src/services/storage.js');
const { deleteItem, COLLECTIONS } = require('../src/local/database.js');
const { clearDocSession, getDocSession } = require('../src/local/docSessionStore.js');

const DOC_TEXT = [
  'Delivery partner agreement for Zomato partners.',
  'Payments are settled weekly every Monday via bank transfer.',
  'Partners can be deactivated for violating the non-poaching clause.',
  'Grievance redressal must be raised within 30 days of the incident.',
].join('\n\n');

const OFF_DOC_QUESTION = 'What is the minimum wage for gig workers in India?';

async function makeSession() {
  return buildTempRag({ text: DOC_TEXT, pages: null, type: 'document', title: 'agreement.txt', file_url: null, file_path: null });
}

beforeEach(() => {
  jest.clearAllMocks();
  clearDocSession();
});

describe('temp RAG build', () => {
  test('chunks the document and attaches embeddings', async () => {
    const session = await makeSession();
    expect(session).toBeTruthy();
    expect(session.chunks.length).toBeGreaterThan(0);
    expect(session.chunks[0].embedding).toEqual([1, 0, 0, 0]);
    expect(session.text).toContain('Payment');
  });

  test('keeps the session keyword-only when embeddings fail to load', async () => {
    const { embedTexts } = require('../src/policy/embedder.js');
    embedTexts.mockRejectedValueOnce(new Error('model download failed'));
    const session = await buildTempRag({
      text: DOC_TEXT,
      pages: null,
      type: 'document',
      title: 'agreement.txt',
      file_url: null,
      file_path: null,
    });
    expect(session).toBeTruthy();
    expect(session.chunks.length).toBeGreaterThan(0);
    expect(session.chunks.every(c => c.embedding === null)).toBe(true);

    chatComplete.mockResolvedValue({
      success: true,
      content: 'Payments are settled every Monday. (agreement.txt)',
    });
    const result = await answerDocumentQuestion(session, 'When are payments settled?');
    expect(result.sourceType).toBe(SOURCE_TYPES.DOCUMENT);
    expect(result.answer).toContain('Monday');
  });
});

describe('answer priority: document first, internet only as fallback', () => {
  test('answers from the document when it contains the answer, without calling the internet', async () => {
    chatComplete.mockResolvedValue({
      success: true,
      content: 'Payments are settled every Monday. (agreement.txt)',
    });

    const session = await makeSession();
    const result = await answerDocumentQuestion(session, 'When are payments settled?');

    expect(callPolicySearch).not.toHaveBeenCalled();
    expect(result.sourceType).toBe(SOURCE_TYPES.DOCUMENT);
    expect(result.answer).toContain('Monday');
    expect(result.answer).not.toContain('retrieved from the internet');
  });

  test('falls back to the internet with a clear disclosure when the document lacks the answer', async () => {
    chatComplete
      .mockResolvedValueOnce({ success: true, content: 'NOT_FOUND_IN_DOCUMENT' })
      .mockResolvedValueOnce({
        success: true,
        content: 'There is no national minimum wage floor; gig wages vary by state platform codes.',
      });

    callPolicySearch.mockResolvedValue({
      success: true,
      internet: [
        { title: 'Gig workers and wages', url: 'https://example.com/gig-wages', snippet: 'Wages vary by state.' },
      ],
    });

    const session = await makeSession();
    const result = await answerDocumentQuestion(session, OFF_DOC_QUESTION);

    expect(callPolicySearch).toHaveBeenCalledWith(OFF_DOC_QUESTION, true);
    expect(result.sourceType).toBe(SOURCE_TYPES.INTERNET);
    expect(result.answer).toContain('This information was not found in the uploaded document/photo. The answer was retrieved from the internet.');
    expect(result.sources[0].type).toBe('internet');
  });

  test('does not duplicate the disclosure when the LLM already includes it', async () => {
    chatComplete
      .mockResolvedValueOnce({ success: true, content: 'NOT_FOUND_IN_DOCUMENT' })
      .mockResolvedValueOnce({
        success: true,
        content: 'This information was not found in the uploaded document/photo. The answer was retrieved from the internet.\n\nSome facts from example.com.',
      });
    callPolicySearch.mockResolvedValue({
      success: true,
      internet: [{ title: 'Facts', url: 'https://example.com/facts', snippet: 'Facts here.' }],
    });

    const session = await makeSession();
    const result = await answerDocumentQuestion(session, OFF_DOC_QUESTION);

    const occurrences = result.answer.split('This information was not found in the uploaded document').length - 1;
    expect(occurrences).toBe(1);
  });

  test('returns not-found when the document lacks the answer and internet search yields nothing', async () => {
    chatComplete.mockResolvedValue({ success: true, content: 'NOT_FOUND_IN_DOCUMENT' });
    callPolicySearch.mockResolvedValue({ success: true, internet: [] });

    const session = await makeSession();
    const result = await answerDocumentQuestion(session, OFF_DOC_QUESTION);

    expect(result.sourceType).toBe(SOURCE_TYPES.NOT_FOUND);
    expect(result.answer).toContain('uploaded document');
  });

  test('never fabricates an answer when the model refuses', async () => {
    chatComplete.mockResolvedValue({ success: true, content: 'NOT_FOUND_IN_DOCUMENT' });
    callPolicySearch.mockResolvedValue({
      success: false,
      error: 'Search server error (500).',
    });

    const session = await makeSession();
    const result = await answerDocumentQuestion(session, OFF_DOC_QUESTION);

    expect(result.sourceType).toBe(SOURCE_TYPES.NOT_FOUND);
    expect(result.answer).not.toContain('retrieved from the internet');
  });
});

describe('delete / cleanup', () => {
  test('keeps the saved vault copy but clears the session record', async () => {
    const session = await makeSession();
    await deleteDocSession({ ...session, file_path: 'user-abc/documents/file.pdf', savedToVault: true, vaultItemId: 'vault-1' });

    // The file and vault item belong to the Evidence Vault now — untouched.
    expect(deleteFile).not.toHaveBeenCalled();
    expect(deleteItem).not.toHaveBeenCalled();
    expect(await getDocSession()).toBeNull();
  });

  test('removes storage file and session record for unsaved sessions', async () => {
    const session = await makeSession();
    await deleteDocSession({ ...session, file_path: 'user-abc/documents/file.pdf' });

    expect(deleteFile).toHaveBeenCalledWith('evidence-file', 'user-abc/documents/file.pdf');
    expect(deleteItem).not.toHaveBeenCalled();
    expect(await getDocSession()).toBeNull();
  });

  test('skips storage cleanup when the file lives only locally (data URL)', async () => {
    const session = await makeSession();
    await deleteDocSession({ ...session, file_url: 'data:image/jpeg;base64,xxx', file_path: 'data:image/jpeg;base64,xxx' });

    expect(deleteFile).not.toHaveBeenCalled();
    expect(await getDocSession()).toBeNull();
  });
});