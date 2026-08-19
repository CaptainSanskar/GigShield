import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import policyIndex from "./policy-index.json" with { type: "json" };

// ---------------------------------------------------------------------------
// policy-search — Supabase Edge Function
//
// Server-side hybrid chunk retrieval over the v4 policy index (local BGE
// vector similarity + keyword scoring, fused) plus optional internet search
// fallback. Same algorithm as backend/policy-search-local.js. Keeps the
// index and all search work off the device.
//
// Request:  POST { question: string, needInternet?: boolean }
// Response: 200 { success, context?, sources?, platformHint?, internet? }
// ---------------------------------------------------------------------------

const PROXY_SECRET = Deno.env.get("PROXY_SHARED_SECRET");
const MAX_CONTEXT_CHARS = 15000;
const MAX_CHUNKS_PER_DOC = 3;
const MAX_RESULTS = 10;
const GENERAL_PLATFORM = "general";
const MODEL_NAME = "Xenova/bge-small-en-v1.5";
// Absolute keyword floor applied only when the vector arm is unavailable
// (embedding failure / model still loading): stops weak-noise chunks from
// filling the context. With embeddings, the vecScore >= 0.2 gate does the work.
const KEYWORD_MIN_SCORE = 0.4;

const CACHE_TTL = 5 * 60 * 1000;
const internetCache = new Map<string, { results: SearchResult[]; timestamp: number }>();
const MAX_CACHE_SIZE = 50;

// Cached BGE pipeline across invocations (Deno keeps the isolate warm).
let _pipeline: any = null;
let _loading: Promise<any> | null = null;
async function getPipeline(): Promise<any> {
  if (_pipeline) return _pipeline;
  if (_loading) return _loading;
  _loading = (async () => {
    const transformers = await import("npm:@xenova/transformers@2.17.2");
    _pipeline = await transformers.pipeline("feature-extraction", MODEL_NAME);
    return _pipeline;
  })();
  return _loading;
}
async function embedQuery(text: string): Promise<number[]> {
  const extractor = await getPipeline();
  const output = await extractor(text, { pooling: "mean", normalize: true });
  return Array.from(output.data as Float32Array);
}

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

interface ChunkEntry {
  text: string;
  page?: number | null;
  section?: string | null;
  embedding?: number[];
}

interface DocEntry {
  platforms?: string[];
  sources?: string[];
  type?: string;
  chunks?: (string | ChunkEntry)[];
}

type IndexFile = Record<string, DocEntry>;

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Proxy-Secret",
  };
}

function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

const STOP_WORDS = new Set(["the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
  "have", "has", "had", "do", "does", "did", "will", "would", "could", "should", "may", "might",
  "shall", "can", "need", "dare", "ought", "used", "to", "of", "in", "for", "on", "with", "at",
  "by", "from", "as", "into", "through", "during", "before", "after", "above", "below", "between",
  "and", "but", "or", "nor", "not", "so", "yet", "both", "either", "neither", "each", "every",
  "all", "any", "few", "more", "most", "other", "some", "such", "no", "only", "own", "same",
  "than", "too", "very", "just", "about", "up", "out", "if", "while", "because", "until"]);

const SYNONYM_MAP: Record<string, string[]> = {
  gig: ["platform"],
  worker: ["employee", "driver", "partner"],
  workers: ["employees", "drivers", "partners"],
  delivery: ["logistics"],
  driver: ["rider", "partner"],
  drivers: ["riders", "partners"],
  partner: ["driver", "worker"],
  partners: ["drivers", "workers"],
  rider: ["driver"],
  riders: ["drivers"],
  terms: ["conditions", "agreement"],
  conditions: ["terms"],
  policies: ["rules"],
  agreement: ["contract"],
  policy: ["rules"],
  rights: ["entitlements", "protections"],
  social: ["welfare"],
  security: ["insurance"],
  pay: ["payment", "earnings", "commission"],
  payment: ["pay", "earnings"],
  earnings: ["pay", "payment"],
  dispute: ["grievance", "complaint"],
  grievance: ["complaint"],
  complaint: ["grievance"],
  deactivation: ["termination", "suspension"],
  termination: ["deactivation"],
  suspension: ["deactivation"],
  arbitration: ["mediation"],
  rating: ["feedback"],
  ratings: ["feedback"],
  insurance: ["coverage"],
  registration: ["onboarding"],
  kyc: ["verification"],
};

const PLATFORMS = ["blinket", "blinkit", "ola", "rapido", "swiggy", "uber", "zepto", "zomato"];
const PROXIMITY_WINDOW = 10;

function tokenize(text: string): string[] {
  return text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

function computeTF(tokens: string[]): Record<string, number> {
  const tf: Record<string, number> = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
  const maxFreq = Math.max(...Object.values(tf), 1);
  for (const t in tf) tf[t] = tf[t] / maxFreq;
  return tf;
}

function computeProximity(queryTokens: string[], docTokens: string[]): number {
  if (queryTokens.length < 2 || docTokens.length < 2) return 0;
  const positions: Record<string, number[]> = {};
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

function computeSynonymBonus(queryTokens: string[], docTokens: string[]): number {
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

function scoreChunk(queryTokens: string[], chunkText: string): number {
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

function detectPlatforms(query: string): string[] {
  const lower = query.toLowerCase();
  const detected: string[] = [];
  for (const p of PLATFORMS) {
    if (lower.includes(p)) detected.push(p === "blinket" ? "blinkit" : p);
  }
  return [...new Set(detected)];
}

function getPlatformPrompt(platforms: string[]): string {
  const deduped = [...new Set(platforms.filter((p) => p !== GENERAL_PLATFORM))];
  if (deduped.length === 0) return "";
  const list = deduped.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  return `The user is asking about: ${list.join(", ")}.`;
}

interface ScoredChunk {
  text: string;
  docLabel: string;
  platforms: string[];
  page: number | null;
  section: string | null;
  vecScore: number;
  keywordScore: number;
  score: number;
}

function cosineSimilarity(a: number[], b: number[]): number {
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

// Hybrid retrieval: local BGE vector similarity + keyword scoring, fused.
async function searchIndex(index: IndexFile, query: string): Promise<ScoredChunk[]> {
  const queryTokens = tokenize(query);
  const detectedPlatforms = detectPlatforms(query);
  if (queryTokens.length === 0) return [];

  let queryVec: number[] | null = null;
  try {
    queryVec = await embedQuery(query);
  } catch (e) {
    console.error("[policy-search] query embedding failed:", e?.message);
  }

  const results: ScoredChunk[] = [];
  const docChunkCount: Record<string, number> = {};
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

    const sourceText = entry.sources ? entry.sources.join(" ") : filePath;
    const filePathScore = scoreChunk(queryTokens, sourceText) * 3;
    // Only reward platform-matched docs when a platform was actually detected;
    // a blanket bonus for every doc would mask weak matches in general queries.
    const platformBoost = platformMatch && detectedPlatforms.length > 0 ? 0.25 : 0;
    const docLabel = (entry.sources ? entry.sources[0] : filePath).split(/[\\/]/).pop();

    for (const chunk of entry.chunks) {
      const chunkText = typeof chunk === "string" ? chunk : chunk?.text || "";
      if (!chunkText) continue;

      const keywordScore = scoreChunk(queryTokens, chunkText) + filePathScore + platformBoost;
      const vec = chunk && Array.isArray((chunk as ChunkEntry).embedding) ? (chunk as any).embedding as number[] : null;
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
        docLabel,
        platforms,
        page: chunk && typeof chunk === "object" ? chunk.page || null : null,
        section: chunk && typeof chunk === "object" ? chunk.section || null : null,
        vecScore,
        keywordScore,
        score: 0,
      });
    }
  }

  const fused = results.map((r) => ({
    ...r,
    score: 0.6 * r.vecScore + 0.4 * (maxKeywordScore > 0 ? r.keywordScore / maxKeywordScore : 0),
  }));

  fused.sort((a, b) => b.score - a.score);
  return fused.slice(0, MAX_RESULTS);
}

function buildContext(results: ScoredChunk[]): { context: string; sources: { name: string; platforms: string[]; type: string; pages: number[] }[] } {
  let context = "";
  const sources: { name: string; platforms: string[]; type: string; pages: number[] }[] = [];
  const seenDocs = new Set<string>();

  for (const r of results) {
    const seen = seenDocs.has(r.docLabel);
    if (!seen) {
      seenDocs.add(r.docLabel);
      sources.push({ name: r.docLabel, platforms: r.platforms, type: "policy", pages: r.page ? [r.page] : [] });
    } else {
      const src = sources.find((s) => s.name === r.docLabel);
      if (src && r.page && !src.pages.includes(r.page)) src.pages.push(r.page);
    }
  }

  for (const r of results) {
    const loc = r.page ? `p.${r.page}` : (r.section || r.docLabel);
    const candidate = `[${r.docLabel} — ${loc}]\n${r.text}\n\n`;
    if (context.length + candidate.length > MAX_CONTEXT_CHARS) break;
    context += candidate;
  }
  return { context, sources };
}

// ----------------------------- Internet search -----------------------------

async function searchSerpAPI(query: string, maxResults: number): Promise<SearchResult[]> {
  const key = Deno.env.get("SERPAPI_KEY");
  if (!key) return [];
  const params = new URLSearchParams({ q: query, api_key: key, num: String(maxResults), safe: "active" });
  const res = await fetch(`https://serpapi.com/search.json?${params}`);
  if (!res.ok) throw new Error(`SerpAPI error: ${res.status}`);
  const data = await res.json();
  return (data.organic_results || []).slice(0, maxResults).map((r: Record<string, string>) => ({
    title: r.title, url: r.link, snippet: r.snippet || "", source: r.displayed_link || r.link,
  }));
}

async function searchTavily(query: string, maxResults: number): Promise<SearchResult[]> {
  const key = Deno.env.get("TAVILY_API_KEY");
  if (!key) return [];
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: key, query, max_results: maxResults, search_depth: "basic", include_answer: false }),
  });
  if (!res.ok) throw new Error(`Tavily error: ${res.status}`);
  const data = await res.json();
  return (data.results || []).slice(0, maxResults).map((r: Record<string, string>) => ({
    title: r.title, url: r.url, snippet: r.content || "", source: r.url,
  }));
}

async function searchDuckDuckGo(query: string, maxResults: number): Promise<SearchResult[]> {
  const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" },
  });
  if (!res.ok) throw new Error(`DuckDuckGo error: ${res.status}`);
  const html = await res.text();

  const results: SearchResult[] = [];
  const titleRe = /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gs;
  const snippetRe = /<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>(.*?)<\/a>/gs;
  const titleMatches = [...html.matchAll(titleRe)];
  const snippetMatches = [...html.matchAll(snippetRe)];

  for (let i = 0; i < titleMatches.length && results.length < maxResults; i++) {
    const [, href, rawTitle] = titleMatches[i];
    const title = rawTitle.replace(/<[^>]+>/g, "").trim();
    if (!title) continue;
    const url = href.startsWith("//") ? "https:" + href : href;
    const snippet = snippetMatches[i]
      ? snippetMatches[i][1].replace(/<[^>]+>/g, "").trim()
      : "";
    results.push({ title, url, snippet, source: url });
  }
  return results;
}

async function searchInternet(query: string): Promise<SearchResult[]> {
  const normalized = query.toLowerCase().trim();
  const cached = internetCache.get(normalized);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) return cached.results;

  const maxResults = 5;
  let results: SearchResult[] = [];
  try { results = await searchSerpAPI(query, maxResults); } catch (e) { console.error("[policy-search] SerpAPI failed:", e.message); }
  if (results.length === 0) { try { results = await searchTavily(query, maxResults); } catch (e) { console.error("[policy-search] Tavily failed:", e.message); } }
  if (results.length === 0) { try { results = await searchDuckDuckGo(query, maxResults); } catch (e) { console.error("[policy-search] DuckDuckGo failed:", e.message); } }

  if (results.length > 0) {
    if (internetCache.size >= MAX_CACHE_SIZE) internetCache.delete(internetCache.keys().next().value as string);
    internetCache.set(normalized, { results, timestamp: Date.now() });
  }
  return results;
}

// -------------------------------- Handler --------------------------------

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }
  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed. Use POST." }),
      { status: 405, headers: { "Content-Type": "application/json", ...corsHeaders() } },
    );
  }

  if (PROXY_SECRET) {
    const provided = req.headers.get("X-Proxy-Secret") || "";
    if (!constantTimeCompare(provided, PROXY_SECRET)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized." }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders() } },
      );
    }
  }

  try {
    const body = await req.json();
    const question = typeof body?.question === "string" ? body.question.trim() : "";
    const needInternet = body?.needInternet === true;

    if (!question) {
      return new Response(
        JSON.stringify({ error: "Request body must include a non-empty 'question' string." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders() } },
      );
    }

    const payload: Record<string, unknown> = { success: true };

    if (!needInternet) {
      const files = (policyIndex as { files?: IndexFile }).files || {};
      const results = await searchIndex(files, question);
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

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders() },
    });
  } catch (error) {
    console.error("[policy-search] Error:", error?.message || error);
    return new Response(
      JSON.stringify({ error: error?.message || "Internal server error." }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders() } },
    );
  }
});
