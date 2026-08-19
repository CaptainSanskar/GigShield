-- READ-ONLY verification — run this in the Supabase SQL Editor.
-- It will NOT modify anything; it just tells us what already exists.

-- 1. Which app tables exist?
SELECT tablename AS existing_table
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('evidence_items', 'timelines', 'letters', 'user_contacts')
ORDER BY tablename;

-- 2. Does the evidence_items table have the columns the app writes to?
SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'evidence_items'
ORDER BY ordinal_position;

-- 3. Which storage buckets already exist?
SELECT id, name, public FROM storage.buckets ORDER BY name;

-- 4. Which RLS policies already exist on storage.objects?
SELECT polname AS policy_name
FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects'
ORDER BY polname;
