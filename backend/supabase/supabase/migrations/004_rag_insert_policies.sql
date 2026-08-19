-- Add INSERT/UPDATE/DELETE policies for RAG tables
-- Allows both anon (server-side indexing) and authenticated users to manage data

CREATE POLICY "Allow insert to rag_documents"
  ON rag_documents FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow insert to rag_chunks"
  ON rag_chunks FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow update to rag_documents"
  ON rag_documents FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow delete to rag_documents"
  ON rag_documents FOR DELETE
  TO anon
  USING (true);

CREATE POLICY "Allow delete to rag_chunks"
  ON rag_chunks FOR DELETE
  TO anon
  USING (true);

CREATE POLICY "Allow authenticated insert to rag_documents"
  ON rag_documents FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated insert to rag_chunks"
  ON rag_chunks FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated update to rag_documents"
  ON rag_documents FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated delete to rag_documents"
  ON rag_documents FOR DELETE
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated delete to rag_chunks"
  ON rag_chunks FOR DELETE
  TO authenticated
  USING (true);

