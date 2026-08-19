-- Migration 007: RAG RLS Hardening
-- Drops all anon DML policies from migration 004 (anon should never write to RAG tables)
-- Keeps: authenticated SELECT, service_role ALL

-- Drop all 004 policies (anon + authenticated DML)
DROP POLICY IF EXISTS "Allow insert to rag_documents" ON rag_documents;
DROP POLICY IF EXISTS "Allow insert to rag_chunks" ON rag_chunks;
DROP POLICY IF EXISTS "Allow update to rag_documents" ON rag_documents;
DROP POLICY IF EXISTS "Allow delete to rag_documents" ON rag_documents;
DROP POLICY IF EXISTS "Allow delete to rag_chunks" ON rag_chunks;
DROP POLICY IF EXISTS "Allow authenticated insert to rag_documents" ON rag_documents;
DROP POLICY IF EXISTS "Allow authenticated insert to rag_chunks" ON rag_chunks;
DROP POLICY IF EXISTS "Allow authenticated update to rag_documents" ON rag_documents;
DROP POLICY IF EXISTS "Allow authenticated delete to rag_documents" ON rag_documents;
DROP POLICY IF EXISTS "Allow authenticated delete to rag_chunks" ON rag_chunks;

-- Keep: authenticated SELECT (from 003)
-- Keep: service_role ALL (from 003)
-- No new policies added — RAG tables are read-only for authenticated users,
-- full-access for service_role only.
