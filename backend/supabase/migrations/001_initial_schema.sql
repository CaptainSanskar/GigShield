-- Gig Shield - Initial Database Schema
-- This migration creates all the tables needed for the Evidence Vault and related features

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- EVIDENCE ITEMS TABLE
-- ============================================================================
-- Stores evidence captured by users (photos, videos, documents, etc.)
CREATE TABLE IF NOT EXISTS public.evidence_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Evidence metadata
    type TEXT NOT NULL CHECK (type IN ('photo', 'video', 'document', 'chat_screenshot', 'audio')),
    title TEXT,
    description TEXT,
    notes TEXT,

    -- File information
    file_url TEXT,
    file_size BIGINT,
    file_type TEXT,
    thumbnail_url TEXT,

    -- Location data
    gps_location JSONB, -- {latitude, longitude, accuracy}
    location_name TEXT,

    -- Timestamps
    captured_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Additional metadata
    metadata JSONB DEFAULT '{}'::jsonb,
    tags TEXT[] DEFAULT ARRAY[]::TEXT[]
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_evidence_user_id ON public.evidence_items(user_id);
CREATE INDEX IF NOT EXISTS idx_evidence_type ON public.evidence_items(type);
CREATE INDEX IF NOT EXISTS idx_evidence_created_at ON public.evidence_items(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_evidence_captured_at ON public.evidence_items(captured_at DESC);

-- Idempotent column guards: the app writes `note`, `file_path`, and `source`.
-- Older partial builds of this table may be missing them, so add if absent.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
        WHERE table_schema='public' AND table_name='evidence_items' AND column_name='note') THEN
        ALTER TABLE public.evidence_items ADD COLUMN note TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
        WHERE table_schema='public' AND table_name='evidence_items' AND column_name='file_path') THEN
        ALTER TABLE public.evidence_items ADD COLUMN file_path TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
        WHERE table_schema='public' AND table_name='evidence_items' AND column_name='source') THEN
        ALTER TABLE public.evidence_items ADD COLUMN source TEXT DEFAULT 'upload';
    END IF;
END $$;

-- ============================================================================
-- TIMELINES TABLE
-- ============================================================================
-- Stores generated timelines from evidence
CREATE TABLE IF NOT EXISTS public.timelines (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    title TEXT NOT NULL,
    description TEXT,
    content TEXT, -- Generated timeline content

    -- Related evidence
    evidence_ids UUID[] DEFAULT ARRAY[]::UUID[],

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Additional data
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_timelines_user_id ON public.timelines(user_id);
CREATE INDEX IF NOT EXISTS idx_timelines_created_at ON public.timelines(created_at DESC);

-- ============================================================================
-- LETTERS TABLE
-- ============================================================================
-- Stores generated letters/documents
CREATE TABLE IF NOT EXISTS public.letters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    title TEXT NOT NULL,
    recipient TEXT,
    content TEXT NOT NULL, -- Generated letter content
    letter_type TEXT, -- e.g., 'complaint', 'request', 'notice'

    -- Related evidence
    evidence_ids UUID[] DEFAULT ARRAY[]::UUID[],

    -- Status
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'final', 'sent')),

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Additional data
    metadata JSONB DEFAULT '{}'::jsonb
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_letters_user_id ON public.letters(user_id);
CREATE INDEX IF NOT EXISTS idx_letters_created_at ON public.letters(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_letters_status ON public.letters(status);

-- ============================================================================
-- USER CONTACTS TABLE
-- ============================================================================
-- Stores emergency contacts and other important contacts
CREATE TABLE IF NOT EXISTS public.user_contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    name TEXT NOT NULL,
    relationship TEXT,
    email TEXT,
    phone TEXT,
    address TEXT,

    contact_type TEXT DEFAULT 'emergency' CHECK (contact_type IN ('emergency', 'legal', 'support', 'other')),
    is_favorite BOOLEAN DEFAULT FALSE,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Additional data
    notes TEXT,
    metadata JSONB DEFAULT '{}'::jsonb
);

-- If the table pre-existed from an earlier (older) migration that lacked the
-- contact_type column, add it now. Idempotent: no-op if it already exists.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'user_contacts' AND column_name = 'contact_type'
    ) THEN
        ALTER TABLE public.user_contacts
        ADD COLUMN contact_type TEXT DEFAULT 'emergency'
        CHECK (contact_type IN ('emergency', 'legal', 'support', 'other'));
    END IF;
END $$;

-- Indexes (created after the column exists, so they can't fail the run)
CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON public.user_contacts(user_id);
CREATE INDEX IF NOT EXISTS idx_contacts_type ON public.user_contacts(contact_type);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.evidence_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_contacts ENABLE ROW LEVEL SECURITY;

-- Evidence Items Policies
DROP POLICY IF EXISTS "Users can view their own evidence" ON public.evidence_items;
CREATE POLICY "Users can view their own evidence"
    ON public.evidence_items FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own evidence" ON public.evidence_items;
CREATE POLICY "Users can insert their own evidence"
    ON public.evidence_items FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own evidence" ON public.evidence_items;
CREATE POLICY "Users can update their own evidence"
    ON public.evidence_items FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own evidence" ON public.evidence_items;
CREATE POLICY "Users can delete their own evidence"
    ON public.evidence_items FOR DELETE
    USING (auth.uid() = user_id);

-- Timelines Policies
DROP POLICY IF EXISTS "Users can view their own timelines" ON public.timelines;
CREATE POLICY "Users can view their own timelines"
    ON public.timelines FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own timelines" ON public.timelines;
CREATE POLICY "Users can insert their own timelines"
    ON public.timelines FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own timelines" ON public.timelines;
CREATE POLICY "Users can update their own timelines"
    ON public.timelines FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own timelines" ON public.timelines;
CREATE POLICY "Users can delete their own timelines"
    ON public.timelines FOR DELETE
    USING (auth.uid() = user_id);

-- Letters Policies
DROP POLICY IF EXISTS "Users can view their own letters" ON public.letters;
CREATE POLICY "Users can view their own letters"
    ON public.letters FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own letters" ON public.letters;
CREATE POLICY "Users can insert their own letters"
    ON public.letters FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own letters" ON public.letters;
CREATE POLICY "Users can update their own letters"
    ON public.letters FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own letters" ON public.letters;
CREATE POLICY "Users can delete their own letters"
    ON public.letters FOR DELETE
    USING (auth.uid() = user_id);

-- User Contacts Policies
DROP POLICY IF EXISTS "Users can view their own contacts" ON public.user_contacts;
CREATE POLICY "Users can view their own contacts"
    ON public.user_contacts FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own contacts" ON public.user_contacts;
CREATE POLICY "Users can insert their own contacts"
    ON public.user_contacts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own contacts" ON public.user_contacts;
CREATE POLICY "Users can update their own contacts"
    ON public.user_contacts FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own contacts" ON public.user_contacts;
CREATE POLICY "Users can delete their own contacts"
    ON public.user_contacts FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================================================
-- FUNCTIONS AND TRIGGERS
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers to automatically update updated_at (drop-if-exists so re-runs don't error)
DROP TRIGGER IF EXISTS set_evidence_updated_at ON public.evidence_items;
CREATE TRIGGER set_evidence_updated_at
    BEFORE UPDATE ON public.evidence_items
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_timelines_updated_at ON public.timelines;
CREATE TRIGGER set_timelines_updated_at
    BEFORE UPDATE ON public.timelines
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_letters_updated_at ON public.letters;
CREATE TRIGGER set_letters_updated_at
    BEFORE UPDATE ON public.letters
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_contacts_updated_at ON public.user_contacts;
CREATE TRIGGER set_contacts_updated_at
    BEFORE UPDATE ON public.user_contacts
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- STORAGE BUCKETS (for file uploads) — DO NOT MANAGE VIA SQL
-- ============================================================================
-- In Supabase the `storage.objects` table is owned by the internal system
-- role, so `ALTER TABLE storage.objects ...` raises:
--   ERROR: 42501: must be owner of table objects
-- The bucket and its RLS policies CANNOT be created via the SQL editor.
-- They must be set up in the Supabase Dashboard instead:
--
--   1. Dashboard → Storage → "New bucket" → name: `evidence-files`, Private
--   2. Dashboard → Storage → evidence-files → Policies (or Configuration)
--      Add these three policies (use the visual editor, or "SQL editor" for
--      the bucket's policies page which runs in the right context):
--
--      • SELECT (read):   allow auth'd users to read objects whose first
--                         folder = their auth.uid()
--      • INSERT (upload): allow auth'd users to upload to their own folder
--      • DELETE:          allow auth'd users to delete their own files
--
-- See README below for the exact policy expressions this app expects.
--
-- Reference policy expressions (per-user folder isolation) the app relies on,
-- where storagePath = `${user.id}/upload/${fileName}`:
--
--   INSERT  WITH CHECK: bucket_id = 'evidence-files'
--                      AND (storage.foldername(name))[1] = auth.uid()::text
--   SELECT  USING:      bucket_id = 'evidence-files'
--                      AND (storage.foldername(name))[1] = auth.uid()::text
--   DELETE  USING:      bucket_id = 'evidence-files'
--                      AND (storage.foldername(name))[1] = auth.uid()::text

