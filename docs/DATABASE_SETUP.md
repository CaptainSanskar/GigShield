# Database Setup Guide - Fix Evidence Vault Error

## 🔴 Problem
Evidence Vault shows: **"Something went wrong. An unexpected error occurred."**

**Root Cause:** The Supabase database tables don't exist yet.

---

## ✅ Quick Fix (5 minutes)

### Option 1: Via Supabase Dashboard (Easiest)

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard
   - Select your project: `allkuqzucanjieqwwdbu`

2. **Open SQL Editor**
   - Click "SQL Editor" in the left sidebar
   - Click "New query"

3. **Copy & Paste the Migration**
   - Open the file: `supabase/migrations/001_initial_schema.sql`
   - Copy ALL the SQL content
   - Paste it into the SQL Editor

4. **Run the Migration**
   - Click "Run" (or press Ctrl+Enter)
   - Wait for "Success" message (~5 seconds)

5. **Verify Tables Created**
   - Click "Table Editor" in the left sidebar
   - You should see these new tables:
     - ✅ evidence_items
     - ✅ timelines
     - ✅ letters
     - ✅ user_contacts

6. **Refresh Your App**
   - Go back to http://localhost:8000
   - Navigate to Evidence Vault
   - ✅ **It should now work!** (shows "No evidence yet" instead of error)

---

### Option 2: Via Supabase CLI (Advanced)

If you have Supabase CLI installed:

```bash
cd C:\Users\Captain\Desktop\GigApp
supabase db push
```

This will apply the migration from `supabase/migrations/001_initial_schema.sql`.

---

## 📊 What Gets Created

### Tables
1. **evidence_items** - Stores photos, videos, documents, chat screenshots, audio
2. **timelines** - Stores generated timelines from evidence
3. **letters** - Stores generated letters/documents
4. **user_contacts** - Stores emergency contacts

### Security
- ✅ Row Level Security (RLS) enabled on all tables
- ✅ Users can only see/edit their own data
- ✅ Proper authentication required for all operations

### Performance
- ✅ Indexes on user_id, type, dates for fast queries
- ✅ Automatic updated_at timestamp triggers

---

## 🎯 Verification Steps

After running the migration:

1. **Check the app at http://localhost:8000**
2. Log in (or sign up if you haven't)
3. Click the menu button (☰)
4. Click "Evidence Vault"
5. ✅ **Should show:** "No evidence yet" with a + button
6. ❌ **Should NOT show:** "Something went wrong"

### Test Adding Evidence
1. Click the **+** button (bottom right)
2. Take a photo or upload a file
3. It should save successfully
4. You should see it in the vault

---

## 🐛 Troubleshooting

### Error: "relation 'evidence_items' does not exist"
- **Cause:** Migration didn't run successfully
- **Fix:** Re-run the SQL migration in Supabase Dashboard

### Error: "new row violates row-level security policy"
- **Cause:** RLS policies issue or not logged in
- **Fix:** 
  1. Make sure you're logged in to the app
  2. Try logging out and back in
  3. Check that the RLS policies were created (re-run migration)

### Still shows "Something went wrong"
- **Cause:** Browser cache or other error
- **Fix:**
  1. Hard refresh the page (Ctrl+Shift+R)
  2. Open browser console (F12) and check for errors
  3. Share the error message for further help

---

## 🗂️ Storage Buckets (Optional - For File Uploads)

The Evidence Vault will work without this, but to upload actual files (photos, videos):

1. **Go to Supabase Dashboard → Storage**
2. **Create Bucket:** `evidence-files`
   - Public: ❌ No (keep private)
   - Allowed MIME types: image/*, video/*, application/pdf, etc.
3. **Create Bucket:** `evidence-thumbnails`
   - Public: ❌ No

4. **Set Bucket Policies:**
   - Click the bucket → "Policies" tab
   - Add policy: "Users can upload their own files"
   ```sql
   CREATE POLICY "Users can upload their own evidence files"
   ON storage.objects FOR INSERT
   WITH CHECK (bucket_id = 'evidence-files' AND auth.uid()::text = (storage.foldername(name))[1]);
   ```

---

## 📝 Summary

**Before:** Evidence Vault crashed with "Something went wrong"
**After:** Evidence Vault works, shows empty state, ready to add evidence

**Time to fix:** ~5 minutes
**Difficulty:** Easy (just copy & paste SQL)

**Next Steps:**
1. Run the SQL migration (Option 1 above)
2. Refresh your app
3. Test the Evidence Vault
4. ✅ Done!
