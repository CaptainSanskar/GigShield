-- RAG System Schema for Gig Advisor
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Documents table (tracks source files from AllPolicy/)
CREATE TABLE IF NOT EXISTS rag_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_path TEXT NOT NULL UNIQUE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  platform TEXT,
  category TEXT,
  language TEXT DEFAULT 'English',
  content_hash TEXT NOT NULL,
  page_count INT,
  total_chunks INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chunks table (vector storage with metadata)
CREATE TABLE IF NOT EXISTS rag_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES rag_documents(id) ON DELETE CASCADE,
  chunk_index INT NOT NULL,
  content TEXT NOT NULL,
  token_count INT,
  embedding VECTOR(1536),
  page_number INT,
  section_number TEXT,
  section_title TEXT,
  hierarchy_path TEXT[],
  chunk_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast retrieval
CREATE INDEX IF NOT EXISTS idx_rag_chunks_embedding ON rag_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_document ON rag_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_rag_chunks_section ON rag_chunks(section_number);
CREATE INDEX IF NOT EXISTS idx_rag_documents_platform ON rag_documents(platform);
CREATE INDEX IF NOT EXISTS idx_rag_documents_category ON rag_documents(category);
CREATE INDEX IF NOT EXISTS idx_rag_documents_hash ON rag_documents(content_hash);

-- Full-text search index for keyword search
CREATE INDEX IF NOT EXISTS idx_rag_chunks_fts ON rag_chunks USING gin(to_tsvector('english', content));

-- Function for hybrid search (vector + keyword)
CREATE OR REPLACE FUNCTION match_chunks(
  query_embedding VECTOR(1536),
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

-- Function for keyword search
CREATE OR REPLACE FUNCTION keyword_search_chunks(
  search_query TEXT,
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
  rank FLOAT,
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
    ts_rank_cd(to_tsvector('english', c.content), plainto_tsquery('english', search_query)) AS rank,
    d.platform,
    d.category,
    d.file_name,
    d.source_path
  FROM rag_chunks c
  JOIN rag_documents d ON c.document_id = d.id
  WHERE to_tsvector('english', c.content) @@ plainto_tsquery('english', search_query)
    AND (platform_filter IS NULL OR d.platform = platform_filter)
    AND (category_filter IS NULL OR d.category = category_filter)
  ORDER BY rank DESC
  LIMIT match_count;
END;
$$;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_rag_documents_updated_at
  BEFORE UPDATE ON rag_documents
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies (allow authenticated users to read)
ALTER TABLE rag_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_chunks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow authenticated read access to rag_documents"
  ON rag_documents FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated read access to rag_chunks"
  ON rag_chunks FOR SELECT
  TO authenticated
  USING (true);

-- Service role can do everything (for indexing)
CREATE POLICY "Service role full access to rag_documents"
  ON rag_documents FOR ALL
  TO service_role
  USING (true);

CREATE POLICY "Service role full access to rag_chunks"
  ON rag_chunks FOR ALL
  TO service_role
  USING (true);
