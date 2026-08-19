const http = require('http');
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

// Local port of the policy-search edge function (backend/supabase/functions/policy-search/index.ts)
// so the frontend can run fully locally without a deployed Supabase edge function.

const PORT = Number(process.env.PORT) || 3001;
const INDEX_PATH = path.join(__dirname, 'supabase', 'functions', 'policy-search', 'policy-index.json');

const PROXY_SECRET = process.env.PROXY_SHARED_SECRET || '';
const MAX_CONTEXT_CHARS = 15000;
const MAX_CHUNKS_PER_DOC = 3;
const MAX_RESULTS = 10;
const GENERAL_PLATFORM = 'general';
// Absolute keyword floor applied only when the vector arm is unavailable
// (embedding failure / model still loading): stops weak-noise chunks from
// filling the context. With embeddings, the vecScore >= 0.2 gate does the work.
const KEYWORD_MIN_SCORE = 0.4;

// Resolve BGE embeddings from this package's node_modules first (Render/Railway
// deploys backend/ standalone), falling back to the frontend's node_modules
// (local dev) when this package has no node_modules of its own.
const backendRequire = createRequire(path.join(__dirname, 'package.json'));
const frontendRequire = createRequire(path.join(__dirname, '..', 'frontend', 'package.json'));
function loadTransformers() {
  try {
    return backendRequire('@xenova/transformers');
  } catch (e) {
    if (e && (e.code === 'MODULE_NOT_FOUND' || e.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED')) {
      return frontendRequire('@xenova/transformers');
    }
    throw e;
  }
}
let embedPipelinePromise = null;
async function getEmbedPipeline() {
  if (!embedPipelinePromise) {
    embedPipelinePromise = (async () => {
      const { pipeline } = loadTransformers();
      return pipeline('feature-extraction', 'Xenova/bge-small-en-v1.5');
    })();
  }
  return embedPipelinePromise;
}
async function embedQuery(text) {
  const extractor = await getEmbedPipeline();
  const out = await extractor(text, { pooling: 'mean', normalize: true });
  return Array.from(out.data);
}

const CACHE_TTL = 5 * 60 * 1000;
const internetCache = new Map();
const MAX_CACHE_SIZE = 50;

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Proxy-Secret',
  };
}

function constantTimeCompare(a, b) {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

const STOP_WORDS = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might',
  'shall', 'can', 'need', 'dare', 'ought', 'used', 'to', 'of', 'in', 'for', 'on', 'with', 'at',
  'by', 'from', 'as', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'between',
  'and', 'but', 'or', 'nor', 'not', 'so', 'yet', 'both', 'either', 'neither', 'each', 'every',
  'all', 'any', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'only', 'own', 'same',
  'than', 'too', 'very', 'just', 'about', 'up', 'out', 'if', 'while', 'because', 'until']);

const SYNONYM_MAP = {
  gig: ['platform'],
  worker: ['employee', 'driver', 'partner'],
  workers: ['employees', 'drivers', 'partners'],
  delivery: ['logistics'],
  driver: ['rider', 'partner'],
  drivers: ['riders', 'partners'],
  partner: ['driver', 'worker'],
  partners: ['drivers', 'workers'],
  rider: ['driver'],
  riders: ['drivers'],
  terms: ['conditions', 'agreement'],
  conditions: ['terms'],
  policies: ['rules'],
  agreement: ['contract'],
  policy: ['rules'],
  rights: ['entitlements', 'protections'],
  social: ['welfare'],
  security: ['insurance'],
  pay: ['payment', 'earnings', 'commission'],
  payment: ['pay', 'earnings'],
  earnings: ['pay', 'payment'],
  dispute: ['grievance', 'complaint'],
  grievance: ['complaint'],
  complaint: ['grievance'],
  deactivation: ['termination', 'suspension'],
  termination: ['deactivation'],
  suspension: ['deactivation'],
  arbitration: ['mediation'],
  rating: ['feedback'],
  ratings: ['feedback'],
  insurance: ['coverage'],
  registration: ['onboarding'],
  kyc: ['verification'],
};

const PLATFORMS = ['blinket', 'blinkit', 'ola', 'rapido', 'swiggy', 'uber', 'zepto', 'zomato'];
const PROXIMITY_WINDOW = 10;

function tokenize(text) {
  return text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

function computeTF(tokens) {
  const tf = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
  const maxFreq = Math.max(...Object.values(tf), 1);
  for (const t in tf) tf[t] = tf[t] / maxFreq;
  return tf;
}

function computeProximity(queryTokens, docTokens) {
  if (queryTokens.length < 2 || docTokens.length < 2) return 0;
  const positions = {};
  for (let i = 0; i < docTokens.length; i++) {
    (positions[docTokens[i]] = positions[docTokens[i]] || []).push(i);
  }
  let total = 0;
  let pairs = 0;
  for (let i = 0; i < queryTokens.length; i++) {
    for (let j = i + 1; j < queryTokens.length; j++) {
      const t1 = queryTokens[i];
      const t2 = queryTokens[j];
      if (t1 === t2 || !positions[t1] || !positions[t2]) continue;
      let minDist = Infinity;
      for (const p1 of positions[t1]) {
        for (const p2 of positions[t2]) {
          const dist = Math.abs(p1 - p2);
          if (dist < minDist) minDist = dist;
        }
      }
      if (minDist <= PROXIMITY_WINDOW) {
        total += (PROXIMITY_WINDOW - minDist + 1) / PROXIMITY_WINDOW;
      }
      pairs++;
    }
  }
  return pairs > 0 ? total / pairs : 0;
}

function computeSynonymBonus(queryTokens, docTokens) {
  const docSet = new Set(docTokens);
  let bonus = 0;
  for (const q of queryTokens) {
    const syns = SYNONYM_MAP[q];
    if (syns) {
      for (const s of syns) {
        if (docSet.has(s)) bonus += 0.002;
      }
    }
  }
  return Math.min(bonus, 0.05);
}

function scoreChunk(queryTokens, chunkText) {
  if (!chunkText || chunkText.length === 0) return 0;
  const chunkTokens = tokenize(chunkText);
  if (chunkTokens.length === 0) return 0;
  const tf = computeTF(chunkTokens);
  let score = 0;
  for (const q of queryTokens) {
    if (tf[q]) {
      score += tf[q] * (1 + Math.log(1 + chunkTokens.filter((t) => t === q).length));
    }
  }
  return (score / chunkTokens.length) + computeProximity(queryTokens, chunkTokens) * 0.2 + computeSynonymBonus(queryTokens, chunkTokens);
}

function detectPlatforms(query) {
  const lower = query.toLowerCase();
  const detected = [];
  for (const p of PLATFORMS) {
    if (lower.includes(p)) detected.push(p === 'blinket' ? 'blinkit' : p);
  }
  return [...new Set(detected)];
}

function getPlatformPrompt(platforms) {
  const deduped = [...new Set(platforms.filter((p) => p !== GENERAL_PLATFORM))];
  if (deduped.length === 0) return '';
  const list = deduped.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  return `The user is asking about: ${list.join(', ')}.`;
}

function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

// ---------------------------------------------------------------------------
// Hybrid retrieval: local BGE vector similarity + keyword (TF-IDF / proximity
// / synonym) scoring, fused into a single rank. Returns up to MAX_RESULTS
// chunks, MAX_CHUNKS_PER_DOC per document. `embedder` is injectable for tests
// (defaults to the BGE pipeline); a null embedder skips the vector arm.
// ---------------------------------------------------------------------------
async function searchIndex(index, query, embedder) {
  const queryTokens = tokenize(query);
  const detectedPlatforms = detectPlatforms(query);
  if (queryTokens.length === 0) return [];

  let queryVec = null;
  try {
    queryVec = embedder ? await embedder(query) : null;
  } catch (e) {
    console.error('[policy-search] query embedding failed:', e.message);
  }

  const results = [];
  const docChunkCount = {};
  let maxKeywordScore = 0;

  for (const [filePath, entry] of Object.entries(index)) {
    if (!entry.chunks || entry.chunks.length === 0) continue;
    const platforms = entry.platforms || [];
    const isGeneral = platforms.includes(GENERAL_PLATFORM);

    let platformMatch = true;
    if (detectedPlatforms.length > 0) {
      platformMatch = isGeneral || platforms.some((p) => detectedPlatforms.includes(p));
    }
    if (!platformMatch) continue;

    const sourceText = entry.sources ? entry.sources.join(' ') : filePath;
    const filePathScore = scoreChunk(queryTokens, sourceText) * 3;
    // Only reward platform-matched docs when a platform was actually detected;
    // a blanket bonus for every doc would mask weak matches in general queries.
    const platformBoost = platformMatch && detectedPlatforms.length > 0 ? 0.25 : 0;
    const docLabel = (entry.sources ? entry.sources[0] : filePath).split(/[\\/]/).pop();

    for (const chunk of entry.chunks) {
      const chunkText = typeof chunk === 'string' ? chunk : (chunk && chunk.text) || '';
      if (!chunkText) continue;

      const keywordScore = scoreChunk(queryTokens, chunkText) + filePathScore + platformBoost;
      const vec = (chunk && Array.isArray(chunk.embedding)) ? chunk.embedding : null;
      const vecScore = (queryVec && vec) ? cosineSimilarity(queryVec, vec) : 0;

      // Two-tier gate:
      // - Chunks with a vector embedding: strong vec (≥0.4) alone passes,
      //   or moderate vec (≥0.2) + keyword support together.
      // - Chunks without an embedding: keyword-only with absolute floor.
      const hasVec = vecScore > 0;
      const passes = hasVec
        ? ((vecScore >= 0.2 && keywordScore > 0) || vecScore >= 0.4)
        : keywordScore >= KEYWORD_MIN_SCORE;
      if (!passes) continue;

      const count = (docChunkCount[docLabel] = (docChunkCount[docLabel] || 0) + 1);
      if (count > MAX_CHUNKS_PER_DOC) continue;

      if (keywordScore > maxKeywordScore) maxKeywordScore = keywordScore;
      results.push({
        text: chunkText,
        page: chunk && chunk.page ? chunk.page : null,
        section: chunk && chunk.section ? chunk.section : null,
        docLabel,
        platforms,
        vecScore,
        keywordScore,
      });
    }
  }

  // Fuse: normalize keyword to 0..1, blend with vector similarity.
  const fused = results.map((r) => ({
    ...r,
    score: 0.6 * r.vecScore + 0.4 * (maxKeywordScore > 0 ? r.keywordScore / maxKeywordScore : 0),
  }));

  fused.sort((a, b) => b.score - a.score);
  return fused.slice(0, MAX_RESULTS);
}

function buildContext(results) {
  let context = '';
  const sources = [];
  const seenDocs = new Set();

  for (const r of results) {
    const seen = seenDocs.has(r.docLabel);
    if (!seen) {
      seenDocs.add(r.docLabel);
      const pageList = r.page ? [r.page] : [];
      sources.push({ name: r.docLabel, platforms: r.platforms, type: 'policy', pages: pageList });
    } else {
      const src = sources.find((s) => s.name === r.docLabel);
      if (src && r.page && !src.pages.includes(r.page)) src.pages.push(r.page);
    }
  }

  for (const r of results) {
    const loc = r.page ? `p.${r.page}` : (r.section ? r.section : r.docLabel);
    const candidate = `[${r.docLabel} — ${loc}]\n${r.text}\n\n`;
    if (context.length + candidate.length > MAX_CONTEXT_CHARS) break;
    context += candidate;
  }

  return { context, sources };
}

async function searchSerpAPI(query, maxResults) {
  const key = process.env.SERPAPI_KEY;
  if (!key) return [];
  const params = new URLSearchParams({ q: query, api_key: key, num: String(maxResults), safe: 'active' });
  const res = await fetch(`https://serpapi.com/search.json?${params}`);
  if (!res.ok) throw new Error(`SerpAPI error: ${res.status}`);
  const data = await res.json();
  return (data.organic_results || []).slice(0, maxResults).map((r) => ({
    title: r.title, url: r.link, snippet: r.snippet || '', source: r.displayed_link || r.link,
  }));
}

async function searchTavily(query, maxResults) {
  const key = process.env.TAVILY_API_KEY;
  if (!key) return [];
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: key, query, max_results: maxResults, search_depth: 'basic', include_answer: false }),
  });
  if (!res.ok) throw new Error(`Tavily error: ${res.status}`);
  const data = await res.json();
  return (data.results || []).slice(0, maxResults).map((r) => ({
    title: r.title, url: r.url, snippet: r.content || '', source: r.url,
  }));
}

async function searchDuckDuckGo(query, maxResults) {
  const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
  });
  if (!res.ok) throw new Error(`DuckDuckGo error: ${res.status}`);
  const html = await res.text();

  const results = [];
  const titleRe = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gs;
  const snippetRe = /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>(.*?)<\/a>/gs;
  const titleMatches = [...html.matchAll(titleRe)];
  const snippetMatches = [...html.matchAll(snippetRe)];

  for (let i = 0; i < titleMatches.length && results.length < maxResults; i++) {
    const [, href, rawTitle] = titleMatches[i];
    const title = rawTitle.replace(/<[^>]+>/g, '').trim();
    if (!title) continue;
    const url = href.startsWith('//') ? 'https:' + href : href;
    const snippet = snippetMatches[i]
      ? snippetMatches[i][1].replace(/<[^>]+>/g, '').trim()
      : '';
    results.push({ title, url, snippet, source: url });
  }
  return results;
}

async function searchInternet(query) {
  const normalized = query.toLowerCase().trim();
  const cached = internetCache.get(normalized);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.results;

  const maxResults = 5;
  let results = [];
  try { results = await searchSerpAPI(query, maxResults); } catch (e) { console.error('[policy-search] SerpAPI failed:', e.message); }
  if (results.length === 0) { try { results = await searchTavily(query, maxResults); } catch (e) { console.error('[policy-search] Tavily failed:', e.message); } }
  if (results.length === 0) { try { results = await searchDuckDuckGo(query, maxResults); } catch (e) { console.error('[policy-search] DuckDuckGo failed:', e.message); } }

  if (results.length > 0) {
    if (internetCache.size >= MAX_CACHE_SIZE) internetCache.delete(internetCache.keys().next().value);
    internetCache.set(normalized, { results, timestamp: Date.now() });
  }
  return results;
}

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...corsHeaders() });
  res.end(JSON.stringify(payload));
}

let policyIndex = null;
try {
  policyIndex = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
  console.log(`[policy-search] Loaded index: ${Object.keys(policyIndex.files || {}).length} documents from ${INDEX_PATH}`);
} catch (e) {
  console.error(`[policy-search] Failed to load index at ${INDEX_PATH}:`, e.message);
  process.exit(1);
}

if (require.main === module) {
  http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(200, corsHeaders());
    res.end('ok');
    return;
  }
  if (req.method !== 'POST') {
    json(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  if (PROXY_SECRET) {
    const provided = req.headers['x-proxy-secret'] || '';
    if (!constantTimeCompare(provided, PROXY_SECRET)) {
      json(res, 401, { error: 'Unauthorized.' });
      return;
    }
  }

  let body;
  try {
    body = await new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (c) => { data += c; if (data.length > 1e6) { reject(new Error('Body too large')); req.destroy(); } });
      req.on('end', () => resolve(data));
      req.on('error', reject);
    });
    body = JSON.parse(body);
  } catch (e) {
    json(res, 400, { error: 'Request body must be valid JSON.' });
    return;
  }

  try {
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const needInternet = body.needInternet === true;

    if (!question) {
      json(res, 400, { error: "Request body must include a non-empty 'question' string." });
      return;
    }

    const payload = { success: true };

    if (!needInternet) {
      const files = (policyIndex && policyIndex.files) || {};
      const results = await searchIndex(files, question, embedQuery);
      if (results.length > 0) {
        const { context, sources } = buildContext(results);
        payload.context = context;
        payload.sources = sources;
        const platforms = sources.flatMap((s) => s.platforms || []);
        payload.platformHint = getPlatformPrompt(platforms);
      }
    } else {
      const internet = await searchInternet(question);
      payload.internet = internet;
    }

    json(res, 200, payload);
  } catch (error) {
    console.error('[policy-search] Error:', error && error.message ? error.message : error);
    json(res, 500, { error: (error && error.message) || 'Internal server error.' });
  }
}).listen(PORT, '0.0.0.0', () => {
    console.log(`[policy-search] Local policy-search server running at http://localhost:${PORT}`);
  });

  // Warm the BGE pipeline in the background so the first query is fast.
  getEmbedPipeline().catch((e) => {
    console.error('[policy-search] Embedding pipeline preload failed (will retry lazily):', e.message);
  });
} else {
  module.exports = {
    searchIndex,
    buildContext,
    embedQuery,
    getEmbedPipeline,
    getIndexFiles: () => (policyIndex && policyIndex.files) || {},
  };
}
