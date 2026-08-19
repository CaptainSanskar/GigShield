import { Platform } from 'react-native';
import { extractTextFromImage } from './ocr';
import { base64ToUint8Array } from './base64';

/* global atob, FileReader, TextDecoder */

// File → text extraction for the temporary document RAG.
// Web: works on any File (images via OCR, PDF via pdf.js, DOCX via mammoth,
// plain text files directly). Native: images via ImagePicker base64; PDF/DOCX
// via document picker (best effort).

async function extractPdfText(data) {
  let pdfjsLib;
  try {
    pdfjsLib = (await import('pdfjs-dist/legacy/build/pdf.js')).default;
  } catch {
    pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.js');
  }
  // Legacy fake-worker entry: runs the pdf.js worker on the main thread so no
  // separate worker file/URL configuration is needed under Metro/webpack.
  try {
    require('pdfjs-dist/legacy/build/pdf.worker.entry');
  } catch {
    try {
      await import('pdfjs-dist/legacy/build/pdf.worker.entry');
    } catch {}
  }

  const doc = await pdfjsLib.getDocument({
    data: data instanceof Uint8Array ? data : new Uint8Array(data),
    disableFontFace: true,
    useSystemFonts: true,
    isEvalSupported: false,
  }).promise;

  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    let text = '';
    let lastY = null;
    let lastLineY = null;
    for (const item of content.items) {
      const str = (item.str || '').trim();
      if (!str) continue;
      if (lastY !== null && Math.abs(item.transform[5] - lastY) > 5) {
        text += lastLineY !== null && item.transform[5] < lastLineY - 18 ? '\n\n' : '\n';
        lastLineY = lastY;
      } else if (text.length > 0) {
        text += ' ';
      }
      text += str;
      lastY = item.transform[5];
    }
    pages.push(text.trim());
  }
  await doc.destroy();

  if (pages.length === 0) return null;
  const fullText = pages.map(pg => (pg ? pg.replace(/[ \t]+\n/g, '\n') : '')).join('\n\n');
  return { text: fullText, pages };
}

async function extractDocxText(data) {
  let mammoth;
  try {
    mammoth = (await import('mammoth/mammoth.browser')).default;
  } catch {
    mammoth = await import('mammoth');
  }
  const result = await mammoth.convertToHtml({ arrayBuffer: data });
  const html = result.value || '';
  // Strip tags to plain text while preserving paragraph breaks.
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function normalizeText(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extFromName(name) {
  const m = String(name || '')
    .toLowerCase()
    .match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

function isImage(mime, ext) {
  return (
    (mime || '').startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'heic', 'heif'].includes(ext)
  );
}

function base64FromDataUrl(dataUrl) {
  const idx = (dataUrl || '').indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl || '';
}

function dataUrlToUint8(dataUrl) {
  const base64 = base64FromDataUrl(dataUrl);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Web path: takes a browser File, returns { text, pages, ext }.
export async function extractFileTextWeb(file) {
  const name = file.name || 'document';
  const ext = extFromName(name);
  const mime = file.type || '';

  if (isImage(mime, ext)) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const ocr = await extractTextFromImage(base64FromDataUrl(dataUrl));
    if (!ocr.success) return { success: false, error: ocr.error };
    return { success: true, text: normalizeText(ocr.text), pages: null, ext };
  }

  const arrayBuffer = await file.arrayBuffer();

  if (ext === 'pdf') {
    const pdf = await extractPdfText(arrayBuffer);
    if (!pdf)
      return {
        success: false,
        error:
          'Could not extract text from this PDF. It may be a scanned document — upload a photo of it instead for OCR.',
      };
    return { success: true, text: normalizeText(pdf.text), pages: pdf.pages, ext };
  }

  if (ext === 'docx') {
    const text = await extractDocxText(arrayBuffer);
    return { success: true, text: normalizeText(text), pages: null, ext };
  }

  if (['txt', 'md', 'csv', 'json', 'xml', 'html', 'htm'].includes(ext)) {
    const text = new TextDecoder().decode(new Uint8Array(arrayBuffer));
    return { success: true, text: normalizeText(text), pages: null, ext };
  }

  return {
    success: false,
    error: `Unsupported file type (.${ext}). Upload an image, PDF, DOCX or TXT file.`,
  };
}

// Native path: takes an ImagePicker asset (photo) or a document picker asset.
export async function extractFileTextNative(asset, { isDocument = false } = {}) {
  const name = asset.name || asset.fileName || 'document';
  const ext = extFromName(name);
  const uri = asset.uri;

  if (!isDocument) {
    const ocr = await extractTextFromImage(asset.base64);
    if (!ocr.success) return { success: false, error: ocr.error };
    return { success: true, text: normalizeText(ocr.text), pages: null, ext: 'photo' };
  }

  const FileSystem = (await import('expo-file-system')).default;
  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  // The string above is base64 — it must be decoded to raw bytes before it
  // reaches pdf.js / mammoth, otherwise extraction always fails.
  const bytes = base64ToUint8Array(base64);

  if (ext === 'pdf') {
    const pdf = await extractPdfText(bytes);
    if (!pdf)
      return {
        success: false,
        error:
          'Could not extract text from this PDF. It may be a scanned document — upload a photo of it instead for OCR.',
      };
    return { success: true, text: normalizeText(pdf.text), pages: pdf.pages, ext };
  }
  if (ext === 'docx') {
    const text = await extractDocxText(bytes.buffer);
    return { success: true, text: normalizeText(text), pages: null, ext };
  }
  if (['txt', 'md', 'csv', 'json', 'xml'].includes(ext)) {
    const text = await FileSystem.readAsStringAsync(uri);
    return { success: true, text: normalizeText(text), pages: null, ext };
  }
  return {
    success: false,
    error: `Unsupported file type (.${ext}). Upload an image, PDF, DOCX or TXT file.`,
  };
}

export function fileDataUrlFromAsset(asset, dataUrl) {
  if (dataUrl) return dataUrl;
  if (Platform.OS === 'web' && asset?.uri) return asset.uri;
  return asset?.uri || null;
}

export { base64FromDataUrl, dataUrlToUint8, extFromName };
