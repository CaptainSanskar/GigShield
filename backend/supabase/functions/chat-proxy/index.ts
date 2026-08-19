import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const OPENROUTER_API_KEY = Deno.env.get("OPENROUTER_API_KEY");
const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";
const PROXY_SECRET = Deno.env.get("PROXY_SHARED_SECRET");
const ALLOWED_MODELS = (Deno.env.get("ALLOWED_MODELS") || "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free").split(",").map(m => m.trim());
const DEFAULT_MODEL = ALLOWED_MODELS[0];
const MAX_TOKENS_CAP = 2048;
const UPSTREAM_TIMEOUT_MS = 60000;

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Proxy-Secret",
  };
}

function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed. Use POST." }),
      { status: 405, headers: { "Content-Type": "application/json", ...corsHeaders() } },
    );
  }

  // Auth check
  if (PROXY_SECRET) {
    const provided = req.headers.get("X-Proxy-Secret") || "";
    if (!constantTimeCompare(provided, PROXY_SECRET)) {
      return new Response(
        JSON.stringify({ error: "Unauthorized." }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders() } },
      );
    }
  }

  try {
    const { messages, title, temperature, maxTokens, model } = await req.json();

    if (!OPENROUTER_API_KEY) {
      return new Response(
        JSON.stringify({ error: "Server configuration error: API key not set." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ error: "Request body must include a non-empty 'messages' array." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders() } },
      );
    }

    const selectedModel = (model && ALLOWED_MODELS.includes(model)) ? model : DEFAULT_MODEL;
    const cappedTokens = Math.min(maxTokens || 1024, MAX_TOKENS_CAP);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://gigshield.app",
        "X-Title": title || "Gig Shield",
      },
      body: JSON.stringify({
        model: selectedModel,
        messages,
        temperature: temperature || 0.7,
        max_tokens: cappedTokens,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const data = await response.json();

    if (!response.ok) {
      const msg = data?.error?.message || `Server error (${response.status}).`;
      return new Response(
        JSON.stringify({ error: msg }),
        { status: response.status, headers: { "Content-Type": "application/json", ...corsHeaders() } }
      );
    }

    return new Response(JSON.stringify(data), {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    const msg = error?.name === "AbortError"
      ? "Upstream request timed out."
      : `Proxy error: ${error?.message || "unknown"}`;
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders() } }
    );
  }
});
