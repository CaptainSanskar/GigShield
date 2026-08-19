# Deploy RAG backend: migration 007 + edge functions + secrets
# Usage:
#   $env:SUPABASE_ACCESS_TOKEN = "<your token>"   (https://supabase.com/dashboard/account/tokens)
#   .\scripts\deploy-edge-functions.ps1
#
# Requires: npx (Supabase CLI), project ref allkuqzucanjieqwwdbu

$ErrorActionPreference = "Stop"
$PROJECT_REF = "allkuqzucanjieqwwdbu"

if (-not $env:SUPABASE_ACCESS_TOKEN) {
    Write-Error "SUPABASE_ACCESS_TOKEN is not set. Create one at https://supabase.com/dashboard/account/tokens and run: `$env:SUPABASE_ACCESS_TOKEN = '<token>'"
    exit 1
}

# 1. Rebuild the index (v3) so the edge function copy is fresh
Write-Host "`n[1/5] Rebuilding policy index v3..." -ForegroundColor Cyan
npm run policy:index

# 2. Link the project
Write-Host "`n[2/5] Linking project $PROJECT_REF..." -ForegroundColor Cyan
npx supabase link --project-ref $PROJECT_REF

# 3. Push migration 007 (revoke anon RLS DML)
Write-Host "`n[3/5] Pushing migration 007_rag_rls_hardening.sql..." -ForegroundColor Cyan
npx supabase db push

# 4. Generate + set shared secret, deploy functions
Write-Host "`n[4/5] Setting secrets + deploying functions..." -ForegroundColor Cyan
$SECRET = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ })
npx supabase secrets set "PROXY_SHARED_SECRET=$SECRET" "ALLOWED_MODELS=nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"

npx supabase functions deploy chat-proxy
npx supabase functions deploy embed-proxy
npx supabase functions deploy policy-search

# 5. Print the .env lines to add
Write-Host "`n[5/5] DONE. Add these lines to your .env (restart Expo after):" -ForegroundColor Green
Write-Host "EXPO_PUBLIC_CHAT_PROXY_URL=https://$PROJECT_REF.supabase.co/functions/v1/chat-proxy"
Write-Host "EXPO_PUBLIC_POLICY_SEARCH_URL=https://$PROJECT_REF.supabase.co/functions/v1/policy-search"
Write-Host "EXPO_PUBLIC_CHAT_PROXY_SECRET=$SECRET"
Write-Host "`nThen verify with: npm run policy:test"
