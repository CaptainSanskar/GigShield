import { chunkText, chunkPlainText } from './chunker.js';
import { embedTexts, embedText } from './embedder.js';
import { hybridSearch } from './searcher.js';
import { callPolicySearch } from './index.js';
import { SOURCE_TYPES } from './types.js';
import { chatComplete } from '../config/api.js';
import { createDocSession, clearDocSession } from '../local/docSessionStore.js';
import { deleteFile } from '../services/storage.js';

const MAX_CONTEXT_CHARS = 15000;
const MAX_CHUNKS = 24;

const NOT_FOUND_MESSAGE = "I couldn't find this information in the uploaded document/photo.";

const DOCUMENT_SYSTEM_PROMPT = `You are a document assistant for a gig worker who has uploaded a work or legal document.

Your task is to answer the user's question using ONLY the uploaded document text provided below.

RULES:
1. Answer ONLY using the information in the provided document. Never invent facts, clauses, laws, or rights.
2. When you use information from the document, mention the document name inside the answer.
3. If the document DOES NOT contain enough information to answer the question, respond with exactly: NOT_FOUND_IN_DOCUMENT
4. Use plain, simple language. Break into short paragraphs for mobile readability.
5. Always end every substantive answer with: "This is not legal advice. Check the app's policy page or talk to a lawyer."
6. Do NOT add information from your own training data. Only use the provided document.`;

const INTERNET_SYSTEM_PROMPT = `You are a document assistant for a gig worker.

The user uploaded a document and asked a question, but the answer was NOT found in the uploaded document, so an internet search was performed.

RULES:
1. Answer using the internet search results provided below.
2. Start your answer with exactly this sentence:
"This information was not found in the uploaded document/photo. The answer was retrieved from the internet."
3. Clearly cite the source URL or domain name where the information was found.
4. Use plain, simple language. Break into short paragraphs for mobile readability.
5. Always end with: "This is not legal advice. Check the app's policy page or talk to a lawyer."
6. If the internet search results also don't contain the answer, say so honestly.`;

// Build (or rebuild) the temporary RAG session for a document:
// text + chunks + embeddings, persisted in a single local session record.
export async function buildTempRag({ text, pages, type, title, file_url, file_path }) {
  const chunks =
    text && text.length > 0
      ? (pages && pages.length > 0 ? chunkText(text, { pages }) : chunkPlainText(text)).slice(
          0,
          MAX_CHUNKS
        )
      : [];

  const embeddings =
    chunks.length > 0
      ? await embedTexts(chunks.map(c => c.text)).catch(err => {
          console.warn(
            '[docRag] embeddings unavailable, using keyword-only retrieval:',
            err.message
          );
          return [];
        })
      : [];

  for (let i = 0; i < chunks.length; i++) {
    chunks[i].embedding = embeddings[i] || null;
  }

  return createDocSession({
    title: title || 'Uploaded document',
    type: type || 'document',
    text,
    pages: pages || null,
    chunks,
    file_url,
    file_path,
    savedToVault: false,
    vaultItemId: null,
  });
}

// Single-document index in the format expected by the shared hybridSearch.
function buildDocIndex(session) {
  return {
    [session.title]: {
      chunks: session.chunks || [],
      platforms: ['general'],
      sources: [session.title],
      type: session.type || 'document',
    },
  };
}

// Answer with the exact priority: uploaded document first, internet search
// only when the document does not contain the answer. Internet answers are
// clearly labeled and never attributed to the document.
export async function answerDocumentQuestion(session, question) {
  if (!question || !question.trim()) {
    return {
      answer: 'Please type a question about the uploaded document.',
      sourceType: SOURCE_TYPES.NOT_FOUND,
      sources: [],
    };
  }
  if (!session || !session.chunks || session.chunks.length === 0) {
    return { answer: NOT_FOUND_MESSAGE, sourceType: SOURCE_TYPES.NOT_FOUND, sources: [] };
  }

  // 1. Retrieve the most relevant chunks from the uploaded document.
  let results = [];
  try {
    results = await hybridSearch(buildDocIndex(session), question, embedText, {
      maxResults: 6,
      maxPerDoc: 6,
      vectorWeight: 0.6,
      minVectorScore: 0.2,
    });
  } catch (err) {
    console.warn('[docRag] retrieval failed:', err.message);
  }

  if (results.length === 0) {
    return answerWithInternet(question);
  }

  const context = results
    .map(r => `[${session.title}${r.page ? ` — p.${r.page}` : ''}]\n${r.text}`)
    .join('\n\n');

  // 2. Grounded LLM answer — document only. No internet yet.
  const grounded = await chatComplete(
    [
      { role: 'system', content: DOCUMENT_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `UPLOADED DOCUMENT:\n${context.slice(0, MAX_CONTEXT_CHARS)}\n---\n\nUSER QUESTION: ${question}\n\nIf the answer is in the document above, answer using only the document. If not, respond with NOT_FOUND_IN_DOCUMENT.`,
      },
    ],
    { title: 'Gig Shield Document Chat' }
  );

  if (grounded.success) {
    const responseText = grounded.content.trim();
    if (!responseText.includes('NOT_FOUND_IN_DOCUMENT')) {
      return {
        answer: responseText,
        sourceType: SOURCE_TYPES.DOCUMENT,
        sources: [
          {
            name: session.title,
            pages: results.filter(r => r.page).map(r => r.page),
            type: 'document',
          },
        ],
      };
    }
  }

  // 3. Answer not found in the document → internet search, clearly labeled.
  return answerWithInternet(question);
}

async function answerWithInternet(question) {
  const internetResult = await callPolicySearch(question, true);
  const internetResults = internetResult.success ? internetResult.internet || [] : [];

  if (internetResults.length === 0) {
    return {
      answer: internetResult.success
        ? NOT_FOUND_MESSAGE
        : `The answer was not found in the uploaded document, and internet search is not available right now (${internetResult.error || 'search failed'}).`,
      sourceType: SOURCE_TYPES.NOT_FOUND,
      sources: [],
    };
  }

  const context = internetResults
    .map((r, i) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.snippet}`)
    .join('\n\n---\n\n');

  const llmResult = await chatComplete(
    [
      { role: 'system', content: INTERNET_SYSTEM_PROMPT },
      {
        role: 'user',
        content: `INTERNET SEARCH RESULTS:\n${context}\n\n---\n\nUSER QUESTION: ${question}\n\nAnswer based on the internet search results above.`,
      },
    ],
    { title: 'Gig Shield Document Internet' }
  );

  const internetSources = internetResults.map(r => ({
    name: r.title,
    url: r.url,
    type: 'internet',
  }));

  if (!llmResult.success) {
    return {
      answer: NOT_FOUND_MESSAGE,
      sourceType: SOURCE_TYPES.NOT_FOUND,
      sources: internetSources,
    };
  }

  const responseText = llmResult.content.trim();
  const hasLabel = /not found in the uploaded document/i.test(responseText);
  const answer = hasLabel
    ? responseText
    : `This information was not found in the uploaded document/photo. The answer was retrieved from the internet.\n\n${responseText}`;

  return { answer, sourceType: SOURCE_TYPES.INTERNET, sources: internetSources };
}

// Remove everything associated with the temporary RAG session: the local
// session record (text, chunks, embeddings, chat) and, for unsaved sessions,
// the uploaded file in Supabase storage. If the user saved this document to
// the vault, the file and the vault item belong to the vault now — they are
// intentionally left intact and can be deleted from the Evidence Vault.
export async function deleteDocSession(session) {
  if (!session) return;
  if (session.savedToVault && session.vaultItemId) {
    await clearDocSession();
    return;
  }
  try {
    if (
      session.file_path &&
      !String(session.file_path).startsWith('http') &&
      !String(session.file_path).startsWith('data:')
    ) {
      await deleteFile('evidence-file', session.file_path);
    }
  } catch (err) {
    console.warn('[docRag] storage file cleanup failed:', err.message);
  }
  await clearDocSession();
}
