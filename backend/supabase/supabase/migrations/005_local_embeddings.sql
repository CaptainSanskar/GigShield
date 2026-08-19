-- Migration: Switch from OpenRouter 1536-dim embeddings to local 384-dim embeddings
-- Model: Xenova/bge-small-en-v1.5 → 384 dimensions

-- Step 1: Clear old incompatible embeddings (1536-dim vectors can't be cast to 384)
DELETE FROM rag_chunks;
DELETE FROM rag_documents;

-- Step 2: Drop the old HNSW index (depends on vector dimension)
DROP INDEX IF EXISTS idx_rag_chunks_embedding;

-- Step 3: Alter the vector column to new dimension
ALTER TABLE rag_chunks ALTER COLUMN embedding TYPE vector(384);

-- Step 4: Update the match_chunks function signature and body
CREATE OR REPLACE FUNCTION match_chunks(
  query_embedding VECTOR(384),
  match_threshold FLOAT DEFAULT 0.5,
  match_count INT DEFAULT 30,
  platform_filter TEXT DEFAULT NULL,
  category_filter TEXT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  document_id UUID,
  chunk_index INT,
  content TEXT,
  token_count INT,
  page_number INT,
  section_number TEXT,
  section_title TEXT,
  hierarchy_path TEXT[],
  chunk_type TEXT,
  similarity FLOAT,
  platform TEXT,
  category TEXT,
  file_name TEXT,
  source_path TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.document_id,
    c.chunk_index,
    c.content,
    c.token_count,
    c.page_number,
    c.section_number,
    c.section_title,
    c.hierarchy_path,
    c.chunk_type,
    1 - (c.embedding <=> query_embedding) AS similarity,
    d.platform,
    d.category,
    d.file_name,
    d.source_path
  FROM rag_chunks c
  JOIN rag_documents d ON c.document_id = d.id
  WHERE 1 - (c.embedding <=> query_embedding) > match_threshold
    AND (platform_filter IS NULL OR d.platform = platform_filter)
    AND (category_filter IS NULL OR d.category = category_filter)
  ORDER BY c.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Step 5: Rebuild the HNSW index with new dimension
CREATE INDEX IF NOT EXISTS idx_rag_chunks_embedding ON rag_chunks
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 200);
