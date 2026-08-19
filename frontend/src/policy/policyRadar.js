// Policy Change Radar — core detection + LLM call.
// One unified line diff → ONE LLM call with the exact system prompt from the spec
// → JSON alert card with severity/category/summary/action. Fully local except
// the single LLM call; no embeddings, no chunking, no live fetch.

/* global setTimeout */

import { chatComplete } from '../config/api.js';
import { makeUnifiedDiff, textsIdentical } from './policyDiff.js';

const RETRY_DELAY_MS = 6000;

/** chatComplete with one retry for rate-limited free-model responses. */
async function chatCompleteWithRetry(messages, opts) {
  let result = await chatComplete(messages, opts);
  if (!result.success && result.retryable) {
    await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
    result = await chatComplete(messages, opts);
  }
  return result;
}

/**
 * Parse the LLM's JSON defensively: strip code fences, grab the outermost object.
 */
export function parseJsonLoose(content) {
  const raw = String(content || '').trim();
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// THE EXACT SYSTEM PROMPT FROM THE SPEC (verbatim)
// ──────────────────────────────────────────────────────────────────────────

const SPEC_SYSTEM_PROMPT = `You are the Policy Radar module inside GigShield AI, an assistant that
helps gig workers (Zomato, Swiggy, Uber delivery/driver partners)
understand changes to platform policies.

You will be given:
- platform: the platform name
- doc_name: the policy document name
- diff: a text diff showing lines added/removed between the old and new
  version

Read the diff and decide whether this is a change a worker actually needs
to know about, then explain it in plain language.

Rules:
- Ignore purely cosmetic changes (formatting, typos, renumbering,
  rephrasing with no change in meaning).
- If the change affects pay, penalties, deactivation/termination criteria,
  safety obligations, working hours, or dispute processes, it is
  worker-relevant.
- Write the summary the way you'd explain it to a friend, not a lawyer.
  One or two sentences, concrete numbers where possible.
- Never invent numbers or clauses that aren't in the diff.

Respond with ONLY valid JSON, no preamble, in this exact shape:

{
  "worker_relevant": true | false,
  "category": "pay" | "cancellation" | "deactivation" | "safety" | "arbitration" | "other",
  "severity": "low" | "medium" | "high",
  "summary": "one or two sentence plain-language explanation",
  "suggested_action": "short next step for the worker, or null if none needed"
}

If worker_relevant is false, still return the JSON with a brief summary
explaining why it doesn't matter, category "other", severity "low".`;

/**
 * Detect policy change between two versions of a document.
 * Returns null if the texts are identical (fast path, no LLM call).
 * Otherwise runs a unified diff + one LLM call with the spec prompt and
 * returns the parsed record — worker_relevant true or false alike.
 */
export async function detectPolicyChange(oldText, newText, platform, docName) {
  // Fast path: identical (after trim) → no change, no LLM call
  if (textsIdentical(oldText, newText)) {
    return null;
  }

  // Unified diff with 1 line of context (per spec)
  const diff = makeUnifiedDiff(oldText, newText, { context: 1 });

  // Single LLM call with the exact spec prompt
  const userMessage = [
    `Platform: ${platform}`,
    `Document: ${docName}`,
    '',
    `UNIFIED DIFF (context=1):`,
    '```diff',
    diff,
    '```',
  ].join('\n');

  const result = await chatCompleteWithRetry(
    [
      { role: 'system', content: SPEC_SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ],
    { title: 'GigShield Policy Radar', temperature: 0.1, maxTokens: 600 }
  );

  if (!result.success) {
    throw new Error(result.error || 'LLM classification failed');
  }

  const parsed = parseJsonLoose(result.content);
  if (!parsed) {
    throw new Error('The AI returned an unreadable analysis. Please try again.');
  }

  // Build the alert record (worker_relevant false included, per spec)
  const pairKey = `${platform}|${docName}`;
  return {
    platform,
    doc_name: docName,
    worker_relevant: parsed.worker_relevant === true,
    category: parsed.category || 'other',
    severity: parsed.severity || 'low',
    summary: String(parsed.summary || 'Policy change detected.').trim(),
    suggested_action: parsed.suggested_action ? String(parsed.suggested_action).trim() : null,
    diff,
    detected_at: new Date().toISOString(),
    pairKey,
  };
}

/**
 * Build the prefilled question for the AI Legal Advisor chat.
 * Format: "<Platform> changed its <doc_name>: <summary> — how does this affect me and what should I do?"
 */
export function buildAdvisorQuestion(record) {
  return `${record.platform} changed its ${record.doc_name}: ${record.summary} — how does this affect me and what should I do?`;
}

/**
 * Format a change brief for the Letter Generator prefill (kept for integration).
 * Kept simple — the Letter Generator already knows how to use this.
 */
export function formatChangeBrief(record) {
  const lines = [
    `POLICY CHANGE DETECTED — ${record.platform} (${new Date(record.detected_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })})`,
    `Category: ${record.category}`,
    `Severity: ${record.severity}`,
    '',
    `What changed: ${record.summary}`,
    '',
  ];
  if (record.suggested_action) {
    lines.push('Suggested action:', record.suggested_action, '');
  }
  lines.push('--- Diff (context=1) ---', record.diff);
  return lines.join('\n');
}
