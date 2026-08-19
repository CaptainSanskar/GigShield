  -- Migration 006: platform as TEXT[] for shared-law multi-platform docs + file_hash for fast skip
  --
  -- Background: Same government law (e.g. aA2020-36.pdf, the Code on Social Security) is stored
  -- across multiple platform folders (uber, Swiggy, Ola). We want to store the text ONCE but tag
  -- it as belonging to multiple platforms so retrieval by any platform filter returns it.
  -- Also adds a file_hash column to support the fast (buffer-hash) incremental skip tier.

  -- Step 1: platform TEXT -> TEXT[] (move any existing single value into a one-element array)
  ALTER TABLE rag_documents
    ALTER COLUMN platform DROP DEFAULT;

  ALTER TABLE rag_documents
    ALTER COLUMN platform TYPE TEXT[]
    USING CASE
      WHEN platform IS NULL THEN ARRAY[]::TEXT[]
      ELSE ARRAY[platform]
    END;

  -- Step 2: file_hash column for fast (no-extraction) incremental skip
  ALTER TABLE rag_documents
    ADD COLUMN IF NOT EXISTS file_hash TEXT;

  CREATE INDEX IF NOT EXISTS idx_rag_documents_file_hash ON rag_documents(file_hash);

  -- Step 3: GIN index over the platform array for efficient ANY() filtering
  DROP INDEX IF EXISTS idx_rag_documents_platform;
  CREATE INDEX IF NOT EXISTS idx_rag_documents_platform
    ON rag_documents USING gin (platform);

  -- Step 4: Drop + recreate match_chunks (return type changed: platform TEXT -> TEXT[])
  --         PostgreSQL rejects CREATE OR REPLACE when the return row type differs.
  DROP FUNCTION IF EXISTS match_chunks(vector, double precision, integer, text, text) CASCADE;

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
    platform TEXT[],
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
      AND (category_filter IS NULL OR d.category = category_filter)
      AND (platform_filter IS NULL OR platform_filter = ANY(d.platform))
    ORDER BY c.embedding <=> query_embedding
    LIMIT match_count;
  END;
  $$;

  -- Step 5: Drop + recreate keyword_search_chunks (same return-type issue)
  DROP FUNCTION IF EXISTS keyword_search_chunks(text, integer, text, text) CASCADE;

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
    platform TEXT[],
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
      AND (category_filter IS NULL OR d.category = category_filter)
      AND (platform_filter IS NULL OR platform_filter = ANY(d.platform))
    ORDER BY rank DESC
    LIMIT match_count;
  END;
  $$;
