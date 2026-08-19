/* global document */
import { Platform, Image } from 'react-native';

// Chat image preparation: bound what gets sent to the AI and what gets
// persisted. Full images are downscaled to ≤1024px JPEG for the model;
// a ≤320px thumbnail is kept for history display/storage so conversations
// never blow the AsyncStorage/localStorage quota.

const MAX_DIM = 1024;
const THUMB_DIM = 320;

function canvasFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function drawToDataUrl(img, maxDim, quality) {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

function getSize(uri) {
  return new Promise(resolve => {
    Image.getSize(
      uri,
      (w, h) => resolve({ w, h }),
      () => resolve(null)
    );
  });
}

async function nativeResize(uri, maxDim, quality) {
  const ImageManipulator = (await import('expo-image-manipulator')).default;
  const size = await getSize(uri);
  // Only downscale — never blow a small image up.
  const needs = size && (size.w > maxDim || size.h > maxDim);
  if (!needs) return uri;
  const result = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: maxDim } }], {
    compress: quality,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return result.uri;
}

async function nativeUriToBase64(uri) {
  if (uri.startsWith('data:')) return uri.slice(uri.indexOf(',') + 1);
  const FileSystem = (await import('expo-file-system')).default;
  return FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

/**
 * Small thumbnail from a data URL (web). Returns null on other platforms
 * or on failure — callers fall back to the original image.
 */
export async function makeThumbFromDataUrl(dataUrl, maxDim = 320, quality = 0.6) {
  try {
    if (Platform.OS !== 'web' || !String(dataUrl || '').startsWith('data:')) return null;
    const img = await canvasFromDataUrl(dataUrl);
    return drawToDataUrl(img, maxDim, quality);
  } catch {
    return null;
  }
}

/**
 * Normalize an attached image for the chat.
 * Web input: { dataUrl, name }. Native input: { uri, base64, fileName }.
 * Returns { uri, base64, name, thumb } where `thumb` is a small data URL
 * safe to persist, and `base64` belongs to the ≤1024px version sent to the AI.
 */
export async function prepareChatImage(source) {
  const name = source.name || source.fileName || 'image.jpg';

  if (Platform.OS === 'web') {
    const img = await canvasFromDataUrl(source.dataUrl || source.uri);
    const full = drawToDataUrl(img, MAX_DIM, 0.72);
    const thumb = drawToDataUrl(img, THUMB_DIM, 0.6);
    return { uri: full, base64: full.slice(full.indexOf(',') + 1), name, thumb };
  }

  const originalUri = source.uri;
  const fullUri = await nativeResize(originalUri, MAX_DIM, 0.72);
  const thumbUri = await nativeResize(originalUri, THUMB_DIM, 0.6);
  const base64 = await nativeUriToBase64(fullUri);
  let thumbDataUrl = thumbUri;
  if (!thumbUri.startsWith('data:')) {
    const thumbB64 = await nativeUriToBase64(thumbUri);
    thumbDataUrl = `data:image/jpeg;base64,${thumbB64}`;
  }
  return { uri: fullUri, base64, name, thumb: thumbDataUrl };
}
