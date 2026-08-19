import { PLATFORM_MAP, GENERAL_PLATFORM } from './types.js';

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

const PROXIMITY_WINDOW = 10;
// Absolute keyword floor applied only when the vector arm is unavailable
// (embedding failure / model still loading): stops weak-noise chunks from
// filling the context. With embeddings, the vecScore >= 0.2 gate does the work.
const KEYWORD_MIN_SCORE = 0.4;

function tokenize(text) {
  return text.toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 2 && !STOP_WORDS.has(t));
}

function computeTF(tokens) {
  const tf = {};
  for (const t of tokens) {
    tf[t] = (tf[t] || 0) + 1;
  }
  const maxFreq = Math.max(...Object.values(tf), 1);
  for (const t in tf) {
    tf[t] = tf[t] / maxFreq;
  }
  return tf;
}

function scoreChunk(queryTokens, chunkText) {
  if (!chunkText || chunkText.length === 0) return 0;
  const chunkTokens = tokenize(chunkText);
  if (chunkTokens.length === 0) return 0;

  const tf = computeTF(chunkTokens);
  let score = 0;
  for (const q of queryTokens) {
    if (tf[q]) {
      score += tf[q] * (1 + Math.log(1 + chunkTokens.filter(t => t === q).length));
    }
  }

  const proximityBonus = computeProximity(queryTokens, chunkTokens) * 0.2;
  const synonymBonus = computeSynonymBonus(queryTokens, chunkTokens);
  return (score / chunkTokens.length) + proximityBonus + synonymBonus;
}

function computeProximity(queryTokens, docTokens) {
  if (queryTokens.length < 2 || docTokens.length < 2) return 0;
  const positions = {};
  for (let i = 0; i < docTokens.length; i++) {
    (positions[docTokens[i]] = positions[docTokens[i]] || []).push(i);
  }
  let total = 0, pairs = 0;
  for (let i = 0; i < queryTokens.length; i++) {
    for (let j = i + 1; j < queryTokens.length; j++) {
      const t1 = queryTokens[i], t2 = queryTokens[j];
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

function detectPlatforms(query) {
  const lower = query.toLowerCase();
  const detected = [];
  for (const [folder, platform] of Object.entries(PLATFORM_MAP)) {
    if (folder === GENERAL_PLATFORM) continue;
    if (lower.includes(folder) || lower.includes(platform)) {
      detected.push(platform);
    }
  }
  return [...new Set(detected)];
}

export function getChunkText(chunk) {
  if (typeof chunk === 'string') return chunk;
  if (chunk && typeof chunk.text === 'string') return chunk.text;
  return '';
}

export function getChunkPage(chunk) {
  if (chunk && typeof chunk === 'object') {
    return chunk.page || null;
  }
  return null;
}

export function getChunkSection(chunk) {
  if (chunk && typeof chunk === 'object') {
    return chunk.section || null;
  }
  return null;
}

export function getChunkEmbedding(chunk) {
  if (chunk && typeof chunk === 'object' && Array.isArray(chunk.embedding)) {
    return chunk.embedding;
  }
  return null;
}

export function cosineSimilarity(a, b) {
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

// Keyword-only search (kept for tests / client-side fallback). Accepts the
// old v3 string chunk format and new v4 object chunks.
export function searchIndex(index, query, opts = {}) {
  const maxResults = opts.maxResults || 10;
  const maxPerDoc = opts.maxPerDoc || 2;
  const queryTokens = tokenize(query);
  const detectedPlatforms = detectPlatforms(query);
  if (queryTokens.length === 0) return [];

  const results = [];
  const docChunkCount = {};

  for (const [filePath, entry] of Object.entries(index)) {
    if (!entry.chunks || entry.chunks.length === 0) continue;
    const isGeneral = entry.platforms && entry.platforms.includes(GENERAL_PLATFORM);

    let platformMatch = true;
    if (detectedPlatforms.length > 0) {
      platformMatch = isGeneral || (entry.platforms || []).some(p => detectedPlatforms.includes(p));
    }
    if (!platformMatch) continue;

    const sourceText = entry.sources ? entry.sources.join(' ') : filePath;
    const filePathScore = scoreChunk(queryTokens, sourceText) * 3;
    // Only reward platform-matched docs when a platform was actually detected;
    // a blanket bonus for every doc would mask weak matches in general queries.
    const platformBoost = platformMatch && detectedPlatforms.length > 0 ? 0.25 : 0;
    const docLabel = sourceText.split(/[\\/]/).pop();

    for (let ci = 0; ci < entry.chunks.length; ci++) {
      const chunk = entry.chunks[ci];
      const chunkText = getChunkText(chunk);
      if (!chunkText) continue;
      const chunkScore = scoreChunk(queryTokens, chunkText);
      const totalScore = chunkScore + filePathScore + platformBoost;
      if (totalScore <= 0) continue;

      docChunkCount[docLabel] = (docChunkCount[docLabel] || 0) + 1;
      if (docChunkCount[docLabel] > maxPerDoc) continue;

      results.push({
        chunkIndex: ci,
        text: chunkText,
        page: getChunkPage(chunk),
        section: getChunkSection(chunk),
        filePath,
        platforms: entry.platforms || [],
        type: entry.type,
        score: totalScore,
        chunkScore,
        filePathScore,
        platformMatched: platformMatch,
        docLabel,
      });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, maxResults);
}

// Hybrid retrieval: local BGE vector similarity fused with keyword scoring.
// queryEmbedder must be an async function (text) => number[384].
// Returns up to `maxResults` chunks (max `maxPerDoc` per document).
export async function hybridSearch(index, query, queryEmbedder, opts = {}) {
  const maxResults = opts.maxResults || 10;
  const maxPerDoc = opts.maxPerDoc || 3;
  const vectorWeight = opts.vectorWeight === undefined ? 0.6 : opts.vectorWeight;
  const minVectorScore = opts.minVectorScore === undefined ? 0.2 : opts.minVectorScore;

  const queryTokens = tokenize(query);
  const detectedPlatforms = detectPlatforms(query);

  // Vector arm: embed the query and score all chunks with an embedding.
  let queryVec = null;
  try {
    queryVec = queryEmbedder ? await queryEmbedder(query) : null;
  } catch (e) {
    console.warn('[searcher] query embedding failed:', e.message);
  }

  const candidates = [];
  const docChunkCount = {};
  let maxKeywordScore = 0;

  for (const [filePath, entry] of Object.entries(index)) {
    if (!entry.chunks || entry.chunks.length === 0) continue;
    const platforms = entry.platforms || [];
    const isGeneral = platforms.includes(GENERAL_PLATFORM);

    let platformMatch = true;
    if (detectedPlatforms.length > 0) {
      platformMatch = isGeneral || platforms.some(p => detectedPlatforms.includes(p));
    }
    if (!platformMatch) continue;

    const sourceText = entry.sources ? entry.sources.join(' ') : filePath;
    const filePathScore = scoreChunk(queryTokens, sourceText) * 3;
    // Only reward platform-matched docs when a platform was actually detected;
    // a blanket bonus for every doc would mask weak matches in general queries.
    const platformBoost = platformMatch && detectedPlatforms.length > 0 ? 0.25 : 0;
    const docLabel = sourceText.split(/[\\/]/).pop();

    for (let ci = 0; ci < entry.chunks.length; ci++) {
      const chunk = entry.chunks[ci];
      const chunkText = getChunkText(chunk);
      if (!chunkText) continue;

      const keywordScore = scoreChunk(queryTokens, chunkText) + filePathScore + platformBoost;
      const vec = getChunkEmbedding(chunk);
      const vecScore = (queryVec && vec) ? cosineSimilarity(queryVec, vec) : 0;

      // Two-tier gate:
      // - Chunks with a vector embedding: strong vec (≥0.4) alone passes,
      //   or moderate vec (≥0.2) + keyword support together.
      // - Chunks without an embedding: keyword-only with any match.
      const hasVec = vecScore > 0;
      const passes = hasVec
        ? ((vecScore >= 0.2 && keywordScore > 0) || vecScore >= 0.4)
        : keywordScore > 0;
      if (!passes) continue;

      docChunkCount[docLabel] = (docChunkCount[docLabel] || 0) + 1;
      if (docChunkCount[docLabel] > maxPerDoc) continue;

      candidates.push({
        chunkIndex: ci,
        text: chunkText,
        page: getChunkPage(chunk),
        section: getChunkSection(chunk),
        filePath,
        platforms,
        type: entry.type,
        docLabel,
        vecScore,
        keywordScore,
        hasVec: vecScore > 0,
      });
      if (keywordScore > maxKeywordScore) maxKeywordScore = keywordScore;
    }
  }

  if (candidates.length === 0) return [];

  // Fuse: normalize keyword scores to 0..1 against the max, then blend.
  const fused = candidates.map(c => ({
    ...c,
    score: vectorWeight * c.vecScore + (1 - vectorWeight) * (maxKeywordScore > 0 ? c.keywordScore / maxKeywordScore : 0),
  }));

  fused.sort((a, b) => b.score - a.score);
  return fused.slice(0, maxResults);
}

export function getPlatformPrompt(platforms) {
  if (!platforms || platforms.length === 0) return '';
  const deduped = [...new Set(platforms.filter(p => p !== GENERAL_PLATFORM))];
  if (deduped.length === 0) return '';
  const list = deduped.map(p => p.charAt(0).toUpperCase() + p.slice(1));
  return `The user is asking about: ${list.join(', ')}.`;
}