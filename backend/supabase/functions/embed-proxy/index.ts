import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

// ---------------------------------------------------------------------------
// embed-proxy — Supabase Edge Function
//
// Runs Xenova/bge-small-en-v1.5 server-side (in Deno) to produce 384-dim
// embeddings that match the vectors stored in rag_chunks (migration 005).
//
// The app client cannot run @xenova/transformers in Expo Go (ONNX Runtime
// native modules are unavailable), so we expose the same model via this
// edge function. The chat-proxy already follows the same pattern for
// OpenRouter chat completions.
//
// Request:  POST { texts: string[] }
// Response: 200 { embeddings: number[][] }   (each inner array is 384 floats)
// ---------------------------------------------------------------------------

const MODEL_NAME = "Xenova/bge-small-en-v1.5";
const MAX_TEXTS = 32;
const MAX_TEXT_LENGTH = 8000;
const PROXY_SECRET = Deno.env.get("PROXY_SHARED_SECRET");

// Cached globally across invocations — Deno keeps the isolate warm.
let _pipeline: any = null;
let _loading: Promise<any> | null = null;

async function getPipeline(): Promise<any> {
  if (_pipeline) return _pipeline;
  if (_loading) return _loading;

  _loading = (async () => {
    const transformers = await import(
      "npm:@xenova/transformers@2.17.2"
    );
    _pipeline = await transformers.pipeline(
      "feature-extraction",
      MODEL_NAME,
    );
    return _pipeline;
  })();

  return _loading;
}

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
  // CORS preflight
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
    const body = await req.json();
    const texts: string[] = body?.texts;

    if (!Array.isArray(texts) || texts.length === 0) {
      return new Response(
        JSON.stringify({ error: "Request body must include a non-empty 'texts' array." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders() } },
      );
    }

    if (texts.length > MAX_TEXTS) {
      return new Response(
        JSON.stringify({ error: `Too many texts (${texts.length}). Maximum is ${MAX_TEXTS}.` }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders() } },
      );
    }

    // Validate each text is a non-empty string within length limits
    const cleaned = texts.map((t, i) => {
      if (typeof t !== "string" || t.trim().length === 0) {
        throw new Error(`Text at index ${i} is empty or not a string.`);
      }
      if (t.length > MAX_TEXT_LENGTH) {
        throw new Error(`Text at index ${i} exceeds ${MAX_TEXT_LENGTH} characters.`);
      }
      return t;
    });

    // Load model (cached after first call)
    const extractor = await getPipeline();

    // Generate embeddings with mean pooling + normalization
    const embeddings: number[][] = [];
    for (const text of cleaned) {
      const output = await extractor(text, { pooling: "mean", normalize: true });
      embeddings.push(Array.from(output.data as Float32Array));
    }

    return new Response(
      JSON.stringify({ embeddings }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders(),
        },
      },
    );
  } catch (error) {
    console.error("[embed-proxy] Error:", error?.message || error);
    return new Response(
      JSON.stringify({ error: error?.message || "Internal server error." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders() },
      },
    );
  }
});
