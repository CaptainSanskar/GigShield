import { Platform } from 'react-native';
import { chatComplete } from '../config/api';

export const OCR_PROMPT = `Extract all visible text from this image. Return ONLY the extracted text, nothing else. If no text is visible, return "NO_TEXT_FOUND".`;

export const ANALYSIS_PROMPT = `You are explaining a legal/work document to a gig worker who is not a lawyer.
Use simple, short sentences. Avoid legal jargon; if you must use a legal term, define it in parentheses.
Structure your output into exactly 3 sections:
1. "What this says" - plain-language summary in 3-5 bullet points
2. "What to watch out for" - flagged risky/important clauses
3. "What you can do next" - suggested actions
Do not give definitive legal advice or predict outcomes. End every response with:

"This is Legal Advice, check the app's policy page or talk to a lawyer"`;

const RETRY_DELAY_MS = 2000;

/**
 * Compress a base64 image on web using Canvas API.
 * On native platforms, returns the original (no Canvas available).
 * Resizes to maxWidth (default 1024px) and JPEG quality 0.6,
 * reducing payload by ~60-80%.
 */
async function compressImage(base64Image, maxWidth = 1024, quality = 0.6) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return base64Image;
  }
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      let w = img.width;
      let h = img.height;
      if (w > maxWidth) {
        h = Math.round((h * maxWidth) / w);
        w = maxWidth;
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const compressed = canvas.toDataURL('image/jpeg', quality);
      resolve(compressed.split(',')[1]);
    };
    img.onerror = () => resolve(base64Image);
    img.src = `data:image/jpeg;base64,${base64Image}`;
  });
}

async function doOcr(base64Image) {
  const result = await chatComplete(
    [
      { role: 'system', content: OCR_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Extract all visible text from this image. Return only the text.' },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64Image}` } },
        ],
      },
    ],
    { title: 'Gig Shield OCR', maxTokens: 2048 }
  );

  if (result.success) {
    const text = result.content?.trim();
    if (text && text !== 'NO_TEXT_FOUND') {
      return { success: true, text };
    }
    return {
      success: false,
      error: 'No readable text found in this image. Please try a clearer photo.',
    };
  }
  return {
    success: false,
    error: result.error || 'OCR failed. Please check your connection and try again.',
    retryable: result.retryable,
  };
}

export async function extractTextFromImage(base64Image) {
  const compressed = await compressImage(base64Image);

  let res = await doOcr(compressed);

  // Retry once on provider/rate-limit errors
  if (!res.success && res.retryable) {
    await new Promise(r => setTimeout(r, RETRY_DELAY_MS));
    res = await doOcr(compressed);
    if (!res.success) {
      return {
        success: false,
        error: 'The AI service is temporarily busy. Please try again in a moment.',
      };
    }
  }

  return res;
}

export async function analyzeDocumentWithOCR(base64Image) {
  const ocrResult = await extractTextFromImage(base64Image);
  if (!ocrResult.success) {
    return { success: false, error: ocrResult.error, extractedText: null };
  }

  const analysisResult = await chatComplete(
    [
      { role: 'system', content: ANALYSIS_PROMPT },
      { role: 'user', content: `Analyze this document text:\n\n${ocrResult.text}` },
    ],
    { title: 'Gig Shield Document Analyzer', maxTokens: 1024 }
  );

  if (analysisResult.success) {
    return {
      success: true,
      extractedText: ocrResult.text,
      analysis: analysisResult.content,
    };
  }
  return { success: false, error: analysisResult.error, extractedText: ocrResult.text };
}
