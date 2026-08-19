import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import fs from 'fs/promises';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadEnv(file) {
  try {
    const content = fs.readFileSync(file, 'utf8');
    for (const line of content.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/);
      if (m && !(m[1] in process.env)) {
        process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
      }
    }
  } catch {
    /* .env is optional */
  }
}

loadEnv(resolve(__dirname, '../frontend/.env'));

const { rebuildIndex, loadIndex, getPolicyRoot } = await import('../frontend/src/policy/extractor.js');
const { embedTexts } = await import('../frontend/src/policy/embedder.js');

const embedOnly = process.argv.includes('--embed-only');

if (embedOnly) {
  console.log('[PolicyIndex] Embedding pass only (files already extracted).');
} else {
  console.log('[PolicyIndex] Building v4 index (extraction + chunking)...');
  await rebuildIndex();
}

// ---------------------------------------------------------------------------
// Embeddings pass: embed chunks that have no embedding yet (new docs or a
// previously interrupted build). Documents with embeddings are skipped, so
// rebuilds stay cheap.
// ---------------------------------------------------------------------------
const index = JSON.parse(await fs.readFile(resolve(getPolicyRoot(), '.policy-index.json'), 'utf8'));
const files = index.files || {};

let embedded = 0;
let skippedReuse = 0;
let failed = 0;

for (const [filePath, entry] of Object.entries(files)) {
  const chunks = entry.chunks || [];
  const missing = chunks.filter(c => !(typeof c === 'object' && Array.isArray(c.embedding)));
  if (missing.length === 0) {
    skippedReuse++;
    continue;
  }

  const texts = missing.map(c => (typeof c === 'string' ? c : c.text));
  try {
    const vectors = await embedTexts(texts, 32);
    let vi = 0;
    for (const c of chunks) {
      if (typeof c === 'object' && Array.isArray(c.embedding)) continue;
      if (vectors[vi]) c.embedding = vectors[vi];
      vi++;
    }
    embedded++;
    console.log(`[PolicyIndex] Embedded ${filePath} (${texts.length} chunks)`);
  } catch (err) {
    failed++;
    console.error(`[PolicyIndex] Embedding failed for ${filePath}: ${err.message}`);
  }
}

index.builtAt = new Date().toISOString();
index.embeddingModel = 'Xenova/bge-small-en-v1.5';
index.embeddingDim = 384;

const fullJson = JSON.stringify(index);
await fs.writeFile(resolve(getPolicyRoot(), '.policy-index.json'), fullJson);
console.log(`[PolicyIndex] Index saved (${(fullJson.length / 1024 / 1024).toFixed(1)} MB). Embeds: ${embedded}, reused: ${skippedReuse}, failed: ${failed}`);

// ---------------------------------------------------------------------------
// Publish copy:
//   Edge function (full index with embeddings — used by local server + Edge).
// The old client copy (frontend/src/policy/policy-index.json) was removed —
// no runtime code imports it; retrieval happens in the policy-search service.
// ---------------------------------------------------------------------------
const srcPath = resolve(getPolicyRoot(), '.policy-index.json');
const edgePath = resolve(__dirname, '../backend/supabase/functions/policy-search/policy-index.json');

await fs.mkdir(resolve(__dirname, '../backend/supabase/functions/policy-search'), { recursive: true });
await fs.copyFile(srcPath, edgePath);
console.log(`[PolicyIndex] Copied full index (with embeddings) to edge function: ${edgePath}`);

// ---------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------
const platforms = {};
for (const entry of Object.values(files)) {
  for (const p of (entry.platforms || [])) {
    platforms[p] = (platforms[p] || 0) + 1;
  }
}

let totalChunks = 0;
let pagesWithNumbers = 0;
let chunksWithSection = 0;
for (const entry of Object.values(files)) {
  for (const c of (entry.chunks || [])) {
    totalChunks++;
    if (typeof c === 'object') {
      if (c.page) pagesWithNumbers++;
      if (c.section) chunksWithSection++;
    }
  }
}

console.log('\n=== Index Stats ===');
console.log(`Version: ${index.version}`);
console.log(`Built at: ${index.builtAt}`);
console.log(`Embedding model: ${index.embeddingModel} (${index.embeddingDim}d)`);
console.log(`Unique docs: ${Object.keys(files).length}`);
console.log(`By platform: ${JSON.stringify(platforms)}`);
console.log(`Total chunks: ${totalChunks}`);
console.log(`Chunks with page number: ${pagesWithNumbers} (${((pagesWithNumbers / totalChunks) * 100).toFixed(1)}%)`);
console.log(`Chunks with section heading: ${chunksWithSection} (${((chunksWithSection / totalChunks) * 100).toFixed(1)}%)`);

console.log(JSON.stringify({ embedded, skippedReuse, failed }, null, 2));
if (failed > 0) process.exit(1);