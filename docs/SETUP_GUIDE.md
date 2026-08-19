# Gig Shield - Setup Guide

## 🔧 Fixing "localhost refused to connect" Error

If you're seeing **ERR_CONNECTION_REFUSED** or **localhost connection errors**, it's because the AI chat proxy isn't configured yet. This guide will help you fix it permanently.

---

## 🎯 Quick Fix Overview

The chat feature needs a backend proxy server to work. You have two options:

### Option 1: Set Up Supabase Edge Function (Recommended)
- ✅ Secure (API keys stay on server)
- ✅ Scalable
- ✅ Free tier available
- ⏱️ Setup time: 10-15 minutes

### Option 2: Disable Chat Feature Temporarily
- ✅ Quick (2 minutes)
- ⚠️ Chat won't work, but app won't crash

---

## 📋 Option 1: Set Up Supabase Edge Function

### Step 1: Install Supabase CLI

```bash
# Windows (PowerShell)
npm install -g supabase

# Or using scoop
scoop install supabase
```

### Step 2: Create the Edge Function

Navigate to your project directory and run:

```bash
cd C:\Users\Captain\Desktop\GigApp
supabase login
supabase init
supabase functions new chat-proxy
```

### Step 3: Add the Function Code

Create/edit `supabase/functions/chat-proxy/index.ts`:

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY')

serve(async (req) => {
  // CORS headers
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    })
  }

  try {
    const { messages, title, temperature, maxTokens } = await req.json()

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://gigshield.app',
        'X-Title': title || 'Gig Shield',
      },
      body: JSON.stringify({
        model: 'anthropic/claude-3.5-sonnet',
        messages,
        temperature: temperature || 0.7,
        max_tokens: maxTokens || 1024,
      }),
    })

    const data = await response.json()

    return new Response(JSON.stringify(data), {
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    })
  }
})
```

### Step 4: Get OpenRouter API Key

1. Go to [OpenRouter.ai](https://openrouter.ai)
2. Sign up/login
3. Go to Keys section
4. Create a new API key
5. Copy the key

### Step 5: Set the Secret

```bash
supabase secrets set OPENROUTER_API_KEY=your-key-here
```

### Step 6: Deploy the Function

```bash
supabase functions deploy chat-proxy
```

After deployment, you'll see a URL like:
```
https://allkuqzucanjieqwwdbu.supabase.co/functions/v1/chat-proxy
```

### Step 7: Update Your .env File

Open `.env` and update:

```env
EXPO_PUBLIC_CHAT_PROXY_URL=https://allkuqzucanjieqwwdbu.supabase.co/functions/v1/chat-proxy
```

### Step 8: Restart Your App

```bash
# Stop the current dev server (Ctrl+C)
npm start
```

---

## 🚫 Option 2: Disable Chat Temporarily

If you want to use other features without setting up the proxy:

### The app now handles missing proxy gracefully!

With the fix applied, when chat proxy is not configured:
- ✅ App won't crash
- ✅ No more "localhost refused to connect" errors  
- ℹ️ Users see a clear message: "AI Chat Setup Required"
- ✅ All other features work normally

**You can use the app immediately** - just skip the chat feature until you set up the proxy.

---

## ✅ Verification

After setting up the proxy, test it:

### Test 1: Direct API Test

```bash
curl -X POST "YOUR_PROXY_URL" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hello"}],"title":"Test"}'
```

You should get a JSON response with AI-generated content.

### Test 2: In-App Test

1. Open the app
2. Go to Chat screen
3. Send a message like "Hello"
4. You should get an AI response

---

## 🐛 Troubleshooting

### Error: "Proxy not configured"
- ✅ **FIXED** - This is now handled gracefully
- Check `.env` file has the correct URL
- Restart dev server after changing `.env`

### Error: "localhost refused to connect"  
- ✅ **FIXED** - This should no longer happen
- The app now prevents connection attempts when proxy is missing

### Error: "Server error (500)"
- Check OpenRouter API key is set correctly
- Verify you have credits on OpenRouter
- Check Edge Function logs: `supabase functions logs chat-proxy`

### Error: "Network error"
- Check your internet connection
- Verify the proxy URL is accessible
- Try testing with curl (see Verification section)

---

## 💰 Cost Estimates

### OpenRouter (AI API)
- Claude 3.5 Sonnet: ~$3 per 1M input tokens, ~$15 per 1M output tokens
- Average chat message: ~100 tokens in, ~200 tokens out
- Cost per message: ~$0.003 (less than a penny)
- 1000 messages: ~$3

### Supabase
- Edge Functions: 500K invocations/month free
- After that: $2 per 1M invocations
- For typical usage: FREE

---

## 📚 Additional Resources

- [Supabase Edge Functions Docs](https://supabase.com/docs/guides/functions)
- [OpenRouter Docs](https://openrouter.ai/docs)
- [Expo Environment Variables](https://docs.expo.dev/guides/environment-variables/)

---

## 🎉 Summary

**The Fix Applied:**
1. ✅ Improved error handling to prevent localhost connection attempts
2. ✅ Added clear user-friendly error messages
3. ✅ App works for all features except chat when proxy is missing
4. ✅ No more confusing "connection refused" errors

**What You Need to Do:**
- To enable chat: Follow Option 1 above (10-15 minutes)
- Or: Just use the app without chat - everything else works!

**Questions?** Check the troubleshooting section or open an issue.
