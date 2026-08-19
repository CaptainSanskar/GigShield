/* eslint-env node */
// Central API config — chat goes through a Supabase Edge Function proxy
// (EXPO_PUBLIC_CHAT_PROXY_URL) so the real OpenRouter key never leaves the
// server. The proxy URL is safe to expose. When the proxy is unavailable the
// app falls back to calling OpenRouter directly from the client (key is in
// EXPO_PUBLIC_OPENROUTER_KEY and will be visible in the bundle — acceptable
// for demos / prototypes only).

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';

function getEnv(name, inlineValue) {
  // `inlineValue` comes from a static process.env.EXPO_PUBLIC_* reference,
  // which Expo's compiler replaces with the build-time value. Dynamic
  // process.env[name] lookups are NOT inlined and are undefined in
  // production exports. The window override allows post-build injection.
  if (inlineValue) return inlineValue;
  if (typeof window !== 'undefined' && window?.location) {
    const globalVar = window[`__EXPO_ENV_${name}`];
    if (globalVar) return globalVar;
  }
  return '';
}

let _resolved = false;
let _PROXY_URL = null;
let _PROXY_SECRET = null;
let _OPENROUTER_KEY = null;

function resolveEnvVars() {
  if (_resolved) return;
  _resolved = true;
  _PROXY_URL = getEnv('EXPO_PUBLIC_CHAT_PROXY_URL', process.env.EXPO_PUBLIC_CHAT_PROXY_URL).trim() || null;
  _PROXY_SECRET = getEnv('EXPO_PUBLIC_CHAT_PROXY_SECRET', process.env.EXPO_PUBLIC_CHAT_PROXY_SECRET).trim() || null;
  _OPENROUTER_KEY = getEnv('EXPO_PUBLIC_OPENROUTER_KEY', process.env.EXPO_PUBLIC_OPENROUTER_KEY).trim() || null;
}

export function getProxyUrl() {
  resolveEnvVars();
  return _PROXY_URL;
}
export function getProxySecret() {
  resolveEnvVars();
  return _PROXY_SECRET;
}
export const isProxyConfigured = () => {
  resolveEnvVars();
  return _PROXY_URL !== null && _PROXY_URL !== '';
};
const hasOpenRouterKey = () => {
  resolveEnvVars();
  return _OPENROUTER_KEY !== null && _OPENROUTER_KEY !== '';
};

async function callOpenRouterDirect(messages, opts) {
  const { temperature = 0.7, maxTokens = 1536, title } = opts;
  const model = opts.model || DEFAULT_MODEL;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 65000);

  const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${_OPENROUTER_KEY}`,
      'HTTP-Referer': 'https://gigshield.app',
      'X-Title': title || 'Gig Shield',
    },
    body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
    signal: controller.signal,
  });
  clearTimeout(timeoutId);

  const data = await response.json();
  if (!response.ok)
    throw new Error(data?.error?.message || `OpenRouter error (${response.status})`);
  if (!data.choices?.[0]?.message?.content) throw new Error('No response received from AI.');
  return data.choices[0].message.content;
}

async function* callOpenRouterStream(messages, opts) {
  const { temperature = 0.7, maxTokens = 1536, title } = opts;
  const model = opts.model || DEFAULT_MODEL;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${_OPENROUTER_KEY}`,
        'HTTP-Referer': 'https://gigshield.app',
        'X-Title': title || 'Gig Shield',
      },
      body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens, stream: true }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.error?.message || `OpenRouter error (${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === '[DONE]') return;
        try {
          const chunk = JSON.parse(payload);
          const delta = chunk.choices?.[0]?.delta?.content;
          if (delta) yield delta;
        } catch {}
      }
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callProxy(messages, opts) {
  const { temperature = 0.7, maxTokens = 1536 } = opts;

  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (_PROXY_SECRET) headers['X-Proxy-Secret'] = _PROXY_SECRET;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 65000);

  const response = await fetch(_PROXY_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ messages, temperature, maxTokens }),
    signal: controller.signal,
  });
  clearTimeout(timeoutId);

  const contentType = response.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    throw new Error('Server returned an invalid response.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data?.error || `Server error (${response.status}).`);
  if (!data.choices?.[0]?.message?.content) throw new Error('No response received from AI.');
  return data.choices[0].message.content;
}

/**
 * Generic chat-completions call.
 * Prefers the Supabase Edge Function proxy; falls back to direct OpenRouter
 * when the proxy isn't configured but an OpenRouter key is available.
 */
export async function chatComplete(messages, opts = {}) {
  resolveEnvVars();

  if (isProxyConfigured()) {
    try {
      const content = await callProxy(messages, opts);
      return { success: true, content };
    } catch (error) {
      // Proxy failed — if we have a direct key, fall through below
      if (!hasOpenRouterKey()) {
        return handleChatError(error);
      }
    }
  }

  if (hasOpenRouterKey()) {
    try {
      const content = await callOpenRouterDirect(messages, opts);
      return { success: true, content };
    } catch (error) {
      return handleChatError(error);
    }
  }

  return {
    success: false,
    error:
      '🔧 AI Chat Setup Required\n\nNo chat proxy or API key configured.\n\nPlease set EXPO_PUBLIC_OPENROUTER_KEY or EXPO_PUBLIC_CHAT_PROXY_URL.',
    offline: false,
    configError: true,
  };
}

/**
 * Streaming chat-completions call.
 * Returns an async generator that yields text chunks as they arrive.
 * Prefers the proxy; falls back to direct OpenRouter.
 */
export async function* chatCompleteStream(messages, opts = {}) {
  resolveEnvVars();

  if (isProxyConfigured()) {
    try {
      // Proxy doesn't support streaming yet — fall through to direct
    } catch {}
  }

  if (hasOpenRouterKey()) {
    yield* callOpenRouterStream(messages, opts);
    return;
  }

  throw new Error('No chat proxy or API key configured.');
}

function handleChatError(error) {
  console.error('Chat API error:', error);

  if (error?.name === 'AbortError') {
    return { success: false, error: 'Request timed out. Please try again.', offline: false };
  }

  const msg = error?.message || '';
  const isNetworkError =
    error instanceof TypeError ||
    error?.name === 'TypeError' ||
    /network|fetch|failed|Network request|Failed to fetch/i.test(msg);

  if (isNetworkError) {
    return {
      success: false,
      error: 'No internet connection. Please check your network and try again.',
      offline: true,
    };
  }

  // Map upstream provider errors (rate limits, overloaded free pools) to friendly messages
  if (/provider returned error|429|rate.?limit|temporarily unavailable/i.test(msg)) {
    return {
      success: false,
      error: 'The AI service is temporarily busy. Please try again in a moment.',
      offline: false,
      retryable: true,
    };
  }

  return { success: false, error: msg || 'Unknown error occurred', offline: false };
}
