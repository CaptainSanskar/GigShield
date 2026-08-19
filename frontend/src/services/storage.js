import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { supabase } from '../config/supabase';
import { getCurrentUser } from './auth';
import { base64ToUint8Array } from '../utils/base64';

const MAX_IMAGE_WIDTH = 1200;
const IMAGE_QUALITY = 0.7;
// Base64-encoding a whole video into a JS string freezes/OOMs low-end
// devices, so native base64 uploads are capped well below that risk zone.
const MAX_NATIVE_UPLOAD_BYTES = 50 * 1024 * 1024; // 50MB

const MIME_BY_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  json: 'application/json',
};

function mimeFromUriOrName(source) {
  const ext = (String(source || '').split('.').pop() || '').split('?')[0].toLowerCase();
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

async function compressImage(fileUri) {
  try {
    if (!fileUri.match(/\.(jpg|jpeg|png|webp)$/i)) return fileUri;
    const result = await ImageManipulator.manipulateAsync(
      fileUri,
      [{ resize: { width: MAX_IMAGE_WIDTH } }],
      { compress: IMAGE_QUALITY, format: ImageManipulator.SaveFormat.JPEG }
    );
    return result.uri;
  } catch {
    return fileUri;
  }
}

export async function uploadFile(bucket, filePath, fileUri) {
  try {
    const compressedUri = await compressImage(fileUri);

    // Reject oversized files before reading them into memory as base64.
    if (Platform.OS !== 'web') {
      const info = await FileSystem.getInfoAsync(compressedUri).catch(() => null);
      if (info?.size && info.size > MAX_NATIVE_UPLOAD_BYTES) {
        return {
          success: false,
          error: `File is too large (${(info.size / (1024 * 1024)).toFixed(0)}MB). Please pick a file under 50MB.`,
        };
      }
    }

    const fileData = await FileSystem.readAsStringAsync(compressedUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const fileExt = compressedUri.split('.').pop()?.split('?')[0] || 'jpg';
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

    // The RLS policy requires the first folder segment to equal the user's UUID
    // (auth.uid() = (storage.foldername(name))[1]). Without this, every upload is
    // rejected by row-level security.
    const user = await getCurrentUser();
    if (!user) return { success: false, error: 'Not authenticated' };
    const storagePath = `${user.id}/${filePath}/${fileName}`;

    const { error } = await supabase.storage
      .from(bucket)
      .upload(storagePath, decode(fileData), {
        contentType: mimeFromUriOrName(compressedUri),
        upsert: false,
      });

    if (error) return { success: false, error: error.message };

    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(storagePath);

    return { success: true, url: urlData.publicUrl, path: storagePath };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

// Upload a native Blob/File (the correct path on web — avoids base64 round-trip
// and supports any MIME type: PDFs, docs, videos, not just images).
export async function uploadFileBlob(bucket, filePath, file /* Blob|File */) {
  try {
    const user = await getCurrentUser();
    if (!user) return { success: false, error: 'Not authenticated' };

    const safeName = (file.name || `file_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}`;
    // RLS requires the first folder segment to be the user's UUID.
    const storagePath = `${user.id}/${filePath}/${fileName}`;

    const contentType = file.type || 'application/octet-stream';
    const body = file instanceof Blob ? file : new Blob([file], { type: contentType });

    const { error } = await supabase.storage
      .from(bucket)
      .upload(storagePath, body, {
        contentType,
        upsert: false,
      });

    if (error) return { success: false, error: error.message };

    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(storagePath);

    return { success: true, url: urlData.publicUrl, path: storagePath };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

export function getPublicUrl(bucket, filePath) {
  const { data } = supabase.storage
    .from(bucket)
    .getPublicUrl(filePath);
  return data?.publicUrl || null;
}

export async function deleteFile(bucket, filePath) {
  const { error } = await supabase.storage
    .from(bucket)
    .remove([filePath]);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

function decode(base64) {
  // Shared, validated decoder (see utils/base64) — the old inline polyfill
  // silently produced garbage bytes on malformed input.
  return base64ToUint8Array(base64);
}
