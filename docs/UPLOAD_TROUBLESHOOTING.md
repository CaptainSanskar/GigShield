# Upload Troubleshooting Steps

## Step 1: Check browser console for errors

1. **Open your browser** with http://localhost:8000 loaded
2. Press **F12** to open Developer Tools
3. Click the **Console** tab
4. **Clear it** (trash icon or Ctrl+L)
5. Now try **Upload Document** again and pick a file
6. Watch for **red error messages** in the console

Look for errors containing:
- `"new row violates row-level security policy"` → storage bucket missing RLS policies
- `"Bucket not found"` → bucket name mismatch
- `"relation 'evidence_items' does not exist"` → table not created
- `"Not authenticated"` → user not logged in
- Any other error message

**Copy the EXACT error message** and send it to me.

---

## Step 2: Check if you're logged in

In the app:
- Do you see a **Login screen** or the **Evidence Vault**?
- If you see Evidence Vault, you're logged in ✅
- If you see Login, you need to sign up/log in first

---

## Step 3: Verify storage bucket has RLS policies

1. **Supabase Dashboard** → **Storage** → click `evidence-file` bucket
2. Click **Configuration** or **Policies** tab
3. **Do you see 3 policies listed** (for SELECT, INSERT, DELETE)?

If **NO policies exist**, that's the problem — add them:

### Add these 3 policies:

**Policy 1 - SELECT (read):**
- Name: `Users can read their own evidence files`
- Allowed operation: **SELECT**
- Target roles: **authenticated**
- USING expression:
  ```sql
  bucket_id = 'evidence-file' AND (storage.foldername(name))[1] = auth.uid()::text
  ```

**Policy 2 - INSERT (upload):**
- Name: `Users can upload their own evidence files`
- Allowed operation: **INSERT**
- Target roles: **authenticated**
- WITH CHECK expression:
  ```sql
  bucket_id = 'evidence-file' AND (storage.foldername(name))[1] = auth.uid()::text
  ```

**Policy 3 - DELETE:**
- Name: `Users can delete their own evidence files`
- Allowed operation: **DELETE**
- Target roles: **authenticated**
- USING expression:
  ```sql
  bucket_id = 'evidence-file' AND (storage.foldername(name))[1] = auth.uid()::text
  ```

---

## Step 4: Send me the results

Tell me:
1. **The exact error from the browser console** (Step 1)
2. Whether you're logged in (Step 2)
3. Whether the bucket has policies (Step 3)

Once I see the error, I'll know exactly what to fix.
