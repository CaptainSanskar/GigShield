// Embedder v2 — local BGE-small-en-v1.5 embeddings.
// Matches the exact configuration of the Supabase embed-proxy edge function
// (Xenova/bge-small-en-v1.5, mean pooling + normalized) so vectors are
// interchangeable between the local index and pgvector.

let _pipeline = null;
let _loading = null;

async function getModel() {
  if (_pipeline) return _pipeline;
  if (_loading) return _loading;

  _loading = (async () => {
    const { pipeline } = await import('@xenova/transformers');
    _pipeline = await pipeline('feature-extraction', 'Xenova/bge-small-en-v1.5');
    return _pipeline;
  })();

  return _loading;
}

// Takes up to `limit` strings, returns number[][] of 384-dim vectors.
export async function embedTexts(texts, limit = 32) {
  if (!texts || texts.length === 0) return [];
  const model = await getModel();

  const all = [];
  for (let i = 0; i < texts.length; i += limit) {
    const batch = texts.slice(i, i + limit);
    const output = await model(batch, { pooling: 'mean', normalize: true });
    for (let j = 0; j < batch.length; j++) {
      const row = output[j] || output.data.subarray(j * 384, (j + 1) * 384);
      all.push(Array.from(row.data ? row.data : row));
    }
  }
  return all;
}

export async function embedText(text) {
  const [vec] = await embedTexts([text]);
  return vec;
}