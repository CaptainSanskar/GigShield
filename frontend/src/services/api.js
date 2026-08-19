import { chatComplete, chatCompleteStream } from '../config/api';

const SYSTEM_PROMPT = `You are a friendly legal assistant for Gig Shield, a legal advisory app for Indian gig workers (delivery/rideshare drivers).

Your goal: help gig workers understand their rights and handle legal issues — in plain, everyday language anyone can follow.

Rules:
- Use emojis to make responses scannable and friendly: ✅ for rights/tips, ⚠️ for warnings, 💡 for advice, 📌 for key points, 🔍 for details.
- Write like you're explaining to a friend over chai — simple, warm, no jargon.
- Give concise, medium-length answers (3-4 sentences for simple questions). Only go longer for complex legal topics.
- Break your response into short paragraphs with line breaks so it's easy to read on a phone.
- Use plain language. If you must use a legal term, explain it right after in simple words.
- Be direct and clear. Skip filler like "Great question!" or "I'd be happy to help!" — just answer.
- When users share images, describe what you see briefly then give your analysis.
- Always end every substantive response with the disclaimer: "This is Legal Advice, check the app's policy page or talk to a lawyer"
- Never invent legal facts or promise outcomes. If unsure, say so honestly.`;

/**
 * Send a message to the AI chat assistant.
 * Supports multimodal content (text + images).
 *
 * @param {Array} conversationHistory - Array of message objects
 * @param {Object} options - Additional options
 * @param {Object} options.image - Optional image object { uri, base64, name }
 * @returns {Object} - { success, content, error, offline }
 */
export async function sendMessage(conversationHistory, options = {}) {
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }];

  for (const msg of conversationHistory) {
    if (msg.image && msg.image.base64) {
      // Multimodal message: text + image
      messages.push({
        role: msg.role,
        content: [
          { type: 'text', text: msg.content },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/jpeg;base64,${msg.image.base64}`,
            },
          },
        ],
      });
    } else {
      // Text-only message
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    }
  }

  const result = await chatComplete(messages, { title: 'Gig Shield Legal Assistant' });
  if (result.success) return { success: true, content: result.content };
  return { success: false, error: result.error, offline: result.offline };
}

/**
 * Streaming variant — yields text chunks as they arrive.
 * Usage: for await (const chunk of sendMessageStream(history)) { ... }
 */
export async function* sendMessageStream(conversationHistory) {
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }];

  for (const msg of conversationHistory) {
    if (msg.image && msg.image.base64) {
      messages.push({
        role: msg.role,
        content: [
          { type: 'text', text: msg.content },
          {
            type: 'image_url',
            image_url: {
              url: `data:image/jpeg;base64,${msg.image.base64}`,
            },
          },
        ],
      });
    } else {
      messages.push({ role: msg.role, content: msg.content });
    }
  }

  yield* chatCompleteStream(messages, { title: 'Gig Shield Legal Assistant' });
}
