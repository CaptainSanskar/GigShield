import { chatComplete, getProxySecret } from '../config/api.js';
import { SOURCE_TYPES } from './types.js';

/* global AbortController, setTimeout, clearTimeout */

const NOT_FOUND_MESSAGE = "I couldn't find this information in the available policies.";

const SYSTEM_PROMPT = `You are Gig Advisor, a legal assistant for Indian gig workers (delivery/ride-hailing drivers).

Your task is to answer the user's question using ONLY the policy documents provided below.

RULES:
1. Answer ONLY using the information in the provided documents. Never invent laws, rules, policies, or rights.
2. Each policy chunk is prefixed with its source, e.g. [Filename — p.14]. When you use information from a chunk, cite it by mentioning the document name and page number inside the answer, e.g. (Filename, p.14).
3. If the documents DO NOT contain enough information to answer the question, respond with exactly: NOT_FOUND_IN_POLICY_DOCUMENTS
4. Use plain, simple language. Break into short paragraphs for mobile readability.
5. Always end every substantive answer with: "This is not legal advice. Check the app's policy page or talk to a lawyer."
6. Do NOT add information from your own training data. Only use the provided documents.`;

const INTERNET_SYSTEM_PROMPT = `You are Gig Advisor, a legal assistant for Indian gig workers.

The user's question could not be answered from the local policy documents, so I searched the internet for information.

RULES:
1. Answer using the internet search results provided below.
2. Clearly label the response as coming from internet sources.
3. Cite the source URL or domain name where the information was found.
4. Use plain, simple language. Break into short paragraphs for mobile readability.
5. Always end with: "This is not legal advice. Check the app's policy page or talk to a lawyer."
6. If the internet search results also don't contain the answer, say so honestly.`;

// Env resolution: `inlineValue` comes from a static process.env.EXPO_PUBLIC_*
// reference, which Expo's compiler replaces with the build-time value.
// (Dynamic process.env[name] lookups are NOT inlined and stay undefined in
// production exports.) The window override allows post-build injection.
function getEnv(name, inlineValue) {
  if (inlineValue) return inlineValue;
  if (typeof window !== 'undefined' && window?.location) {
    const globalVar = window[`__EXPO_ENV_${name}`];
    if (globalVar) return globalVar;
  }
  return '';
}

function getSearchUrl() {
  return (getEnv('EXPO_PUBLIC_POLICY_SEARCH_URL', process.env.EXPO_PUBLIC_POLICY_SEARCH_URL) || '').trim() || null;
}

// Internet fallback is OFF by default for strict grounding. Opt in via
// EXPO_PUBLIC_POLICY_INTERNET_FALLBACK=true if internet answers are wanted.
function internetFallbackEnabled() {
  return (getEnv('EXPO_PUBLIC_POLICY_INTERNET_FALLBACK', process.env.EXPO_PUBLIC_POLICY_INTERNET_FALLBACK) || '').trim().toLowerCase() === 'true';
}

export async function callPolicySearch(question, needInternet) {
  const url = getSearchUrl();
  if (!url) {
    return {
      success: false,
      configError: true,
      error:
        '🔧 Policy Search Setup Required\n\nNo policy-search endpoint configured.\n\nTechnical: Set EXPO_PUBLIC_POLICY_SEARCH_URL to your deployed policy-search edge function.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    const secret = getProxySecret();
    if (secret) headers['X-Proxy-Secret'] = secret;

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ question, needInternet }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const data = await response.json();
    if (!response.ok) {
      return { success: false, error: data?.error || `Search server error (${response.status}).` };
    }
    return data;
  } catch (error) {
    clearTimeout(timeoutId);
    console.error('[Policy] policy-search failed:', error);
    if (error?.name === 'AbortError') {
      return { success: false, error: 'Policy search timed out. Please try again.' };
    }
    const isNetworkError =
      error instanceof TypeError ||
      error?.name === 'TypeError' ||
      /network|fetch|failed|Failed to fetch/i.test(error?.message || '');
    if (isNetworkError) {
      return {
        success: false,
        error:
          'Policy search is not reachable right now. If you are on a dev build, start it with: node backend/policy-search-local.js',
        offline: true,
      };
    }
    return {
      success: false,
      error: 'Policy search failed. Please try again.',
    };
  }
}

export async function answerFromPolicy(question) {
  if (!question || !question.trim()) {
    return {
      answer: 'Please type a question after /gig',
      sourceType: SOURCE_TYPES.NOT_FOUND,
      sources: [],
    };
  }

  const searchUrl = getSearchUrl();
  if (!searchUrl) {
    return {
      answer:
        '🔧 Policy Search Setup Required\n\nNo policy-search endpoint configured.\n\nTechnical: Set EXPO_PUBLIC_POLICY_SEARCH_URL to your deployed policy-search edge function.',
      sourceType: SOURCE_TYPES.ERROR,
      sources: [],
    };
  }

  const searchResult = await callPolicySearch(question, false);
  if (!searchResult.success) {
    return {
      answer: searchResult.error || 'An error occurred.',
      sourceType: SOURCE_TYPES.ERROR,
      sources: [],
    };
  }

  const localSources = (searchResult.sources || []).map(s => ({
    name: s.name,
    platforms: s.platforms || [],
    pages: s.pages || [],
    type: 'policy',
  }));

  if (!searchResult.context) {
    // No relevant chunks found above the retrieval threshold.
    return { answer: NOT_FOUND_MESSAGE, sourceType: SOURCE_TYPES.NOT_FOUND, sources: [] };
  }

  const platformHint = searchResult.platformHint || '';
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `${platformHint ? platformHint + '\n\n' : ''}POLICY DOCUMENTS:\n${searchResult.context}\n---\n\nUSER QUESTION: ${question}\n\nIf the answer is in the documents above, answer using only the documents, citing the document name and page number. If not, respond with NOT_FOUND_IN_POLICY_DOCUMENTS.`,
    },
  ];

  const result = await chatComplete(messages, { title: 'Gig Advisor Policy' });

  if (!result.success) {
    return {
      answer: result.error || 'An error occurred.',
      sourceType: SOURCE_TYPES.ERROR,
      sources: [],
    };
  }

  const responseText = result.content.trim();
  if (!responseText.includes('NOT_FOUND_IN_POLICY_DOCUMENTS')) {
    return { answer: responseText, sourceType: SOURCE_TYPES.POLICY, sources: localSources };
  }

  // Grounded answer not found in the retrieved policy content.
  if (!internetFallbackEnabled()) {
    return { answer: NOT_FOUND_MESSAGE, sourceType: SOURCE_TYPES.NOT_FOUND, sources: localSources };
  }

  return answerWithInternetFallback(question, localSources);
}

async function answerWithInternetFallback(question, localSources) {
  const fallbackMessage =
    localSources.length > 0
      ? 'The policy documents do not contain enough information to answer this question. Searching internet...'
      : 'No matching policy documents found. Searching internet...';

  const internetResult = await callPolicySearch(question, true);
  const internetResults = internetResult.success ? internetResult.internet || [] : [];

  if (internetResults.length === 0) {
    return {
      answer: NOT_FOUND_MESSAGE,
      sourceType: SOURCE_TYPES.NOT_FOUND,
      sources: localSources,
    };
  }

  const context = internetResults
    .map((r, i) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.snippet}`)
    .join('\n\n---\n\n');

  const messages = [
    { role: 'system', content: INTERNET_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `INTERNET SEARCH RESULTS:\n${context}\n\n---\n\nUSER QUESTION: ${question}\n\nAnswer based on the internet search results above.`,
    },
  ];

  const llmResult = await chatComplete(messages, { title: 'Gig Advisor Internet' });

  if (!llmResult.success) {
    return { answer: NOT_FOUND_MESSAGE, sourceType: SOURCE_TYPES.ERROR, sources: localSources };
  }

  const internetSources = internetResults.map(r => ({
    name: r.title,
    url: r.url,
    type: 'internet',
  }));
  const responseText = llmResult.content.trim();
  const label = responseText.includes('NOT_FOUND')
    ? '\n\nNote: The internet search results also did not contain a clear answer to your question.'
    : '\n\n---\nSource: Internet Search\nThe information above was retrieved from internet search results, not from the local policy documents.';

  return {
    answer: responseText + label,
    sourceType: SOURCE_TYPES.INTERNET,
    sources: [...localSources, ...internetSources],
  };
}
