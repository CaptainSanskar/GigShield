import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { PLATFORM_MAP, SUPPORTED_EXTENSIONS } from './types.js';
import { chunkText, chunkPlainText } from './chunker.js';

const POLICY_ROOT = path.resolve('AllPolicy');

function detectPlatform(filePath) {
  const parts = filePath.replace(/\\/g, '/').split('/');
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (PLATFORM_MAP[lower]) return PLATFORM_MAP[lower];
  }
  return 'general';
}

function computeHash(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

async function extractTxt(filePath) {
  return fs.readFile(filePath, 'utf-8');
}

async function extractMd(filePath) {
  return extractTxt(filePath);
}

async function extractDocx(filePath) {
  const { convert } = await import('mammoth');
  const buffer = await fs.readFile(filePath);
  const result = await convert({ buffer });
  return result.value;
}

// Per-page PDF text extraction. Returns { text, pages[] } where pages[i] is
// the text of page i+1, or null if extraction fails.
// Paragraph breaks are inserted at page boundaries and at large Y-gaps so the
// chunker can split PDFs sensibly and attribute pages to chunks.
async function extractPdfPages(filePath) {
  try {
    const mod = await import('pdfjs-dist/legacy/build/pdf.js');
    const pdfjsLib = mod.default || mod;
    const data = new Uint8Array(await fs.readFile(filePath));

    const doc = await pdfjsLib.getDocument({ data, disableFontFace: true, useSystemFonts: true }).promise;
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
          // new line: paragraph break for large gaps, otherwise newline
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
  } catch (err) {
    console.warn(`[extractor] pdfjs fallback needed for ${path.basename(filePath)}: ${err.message}`);
    return null;
  }
}

async function extractPdf(filePath) {
  const extracted = await extractPdfPages(filePath);
  if (extracted) return extracted;

  // Fallback: pdf-parse (no page numbers)
  const pdfParse = (await import('pdf-parse')).default;
  const buffer = await fs.readFile(filePath);
  const data = await pdfParse(buffer);
  if (!data.text) return null;
  return { text: data.text, pages: null };
}

async function extractHtml(filePath) {
  const text = await fs.readFile(filePath, 'utf-8');
  const cheerio = (await import('cheerio')).default;
  const $ = cheerio.load(text);
  return { text: $('body').text() || $.text(), pages: null };
}

async function extractJson(filePath) {
  return { text: await fs.readFile(filePath, 'utf-8'), pages: null };
}

async function extractCsv(filePath) {
  return { text: await fs.readFile(filePath, 'utf-8'), pages: null };
}

async function extractXml(filePath) {
  return { text: await fs.readFile(filePath, 'utf-8'), pages: null };
}

const EXTRACTORS = {
  pdf: extractPdf,
  docx: extractDocx,
  txt: extractTxt,
  md: extractMd,
  html: extractHtml,
  htm: extractHtml,
  json: extractJson,
  csv: extractCsv,
  xml: extractXml,
};

// Normalize text while preserving paragraph breaks for good chunking.
function normalizeText(raw) {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function extractFile(fullPath, relativePath) {
  const ext = path.extname(fullPath).slice(1).toLowerCase();
  const extractor = EXTRACTORS[ext];
  if (!extractor) return null;

  let extracted;
  try {
    extracted = await extractor(fullPath);
  } catch (err) {
    console.warn(`[extractor] Extract failed for ${relativePath}: ${err.message}`);
    return null;
  }

  if (!extracted) return null;
  const rawText = typeof extracted === 'string' ? extracted : extracted.text;
  const pages = typeof extracted === 'object' && extracted.pages ? extracted.pages : null;

  const text = normalizeText(rawText || '');
  if (text.length === 0) return null;

  const chunks = pages && pages.length > 0 ? chunkText(text, { pages }) : chunkPlainText(text);

  return {
    text,
    pages,
    platform: detectPlatform(relativePath),
    type: ext,
    hash: computeHash(text),
    charCount: text.length,
    chunks,
  };
}

export async function rebuildIndex() {
  const { glob } = await import('glob');
  const files = await glob('**/*', {
    cwd: POLICY_ROOT,
    nodir: true,
    ignore: ['**/.policy-index.json', '**/.DS_Store', '**/Thumbs.db', '_exclude/**'],
  });
  const supported = files.filter(f => SUPPORTED_EXTENSIONS.includes(path.extname(f).slice(1).toLowerCase()));

  let oldIndex = {};
  try {
    const raw = await fs.readFile(path.join(POLICY_ROOT, '.policy-index.json'), 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed.version === 3 || parsed.version === 4) oldIndex = parsed.files || {};
  } catch {}

  const hashDedupe = {};
  const stats = { total: supported.length, extracted: 0, skipped: 0, failed: 0, errors: [] };

  for (const file of supported) {
    const oldEntry = oldIndex[file];
    let stat;
    try {
      stat = await fs.stat(path.join(POLICY_ROOT, file));
    } catch {
      stats.failed++;
      continue;
    }
    const mtime = stat.mtimeMs.toString();

    if (oldEntry && oldEntry.mtime === mtime && oldEntry.hash) {
      // Reused unchanged — keep existing chunks and embeddings untouched.
      const chunks = (oldEntry.chunks && Array.isArray(oldEntry.chunks)) ? oldEntry.chunks : [];
      if (!hashDedupe[oldEntry.hash]) {
        hashDedupe[oldEntry.hash] = {
          platforms: [oldEntry.platform || detectPlatform(file)],
          sources: [file],
          hash: oldEntry.hash,
          type: oldEntry.type,
          charCount: oldEntry.charCount,
          chunks,
          mtime,
          reused: true,
        };
      } else {
        hashDedupe[oldEntry.hash].platforms.push(oldEntry.platform || detectPlatform(file));
        if (!hashDedupe[oldEntry.hash].sources.includes(file)) {
          hashDedupe[oldEntry.hash].sources.push(file);
        }
      }
      stats.skipped++;
      continue;
    }

    try {
      const result = await extractFile(path.join(POLICY_ROOT, file), file);
      if (result) {
        if (!hashDedupe[result.hash]) {
          hashDedupe[result.hash] = {
            platforms: [result.platform],
            sources: [file],
            hash: result.hash,
            type: result.type,
            charCount: result.charCount,
            chunks: result.chunks,
            mtime,
            reused: false,
          };
        } else {
          hashDedupe[result.hash].platforms.push(result.platform);
          if (!hashDedupe[result.hash].sources.includes(file)) {
            hashDedupe[result.hash].sources.push(file);
          }
        }
        stats.extracted++;
      } else {
        stats.skipped++;
      }
    } catch (err) {
      stats.failed++;
      stats.errors.push(`${file}: ${err.message}`);
    }
  }

  const filesOut = {};
  for (const [hash, entry] of Object.entries(hashDedupe)) {
    const canonical = entry.sources[0];
    const platformDedupe = [...new Set(entry.platforms)];
    filesOut[canonical] = {
      platforms: platformDedupe,
      sources: entry.sources,
      hash: entry.hash,
      type: entry.type,
      charCount: entry.charCount,
      chunks: entry.chunks,
      mtime: entry.mtime || null,
      reused: !!entry.reused,
    };
  }

  const indexData = { version: 4, files: filesOut, builtAt: new Date().toISOString() };
  const json = JSON.stringify(indexData);
  await fs.writeFile(path.join(POLICY_ROOT, '.policy-index.json'), json);
  const sizeMb = (json.length / (1024 * 1024)).toFixed(1);
  console.log(`[PolicyIndex] Rebuilt v4: ${stats.extracted} extracted, ${stats.skipped} reused, ${stats.failed} failed, ${Object.keys(filesOut).length} unique docs (${sizeMb} MB)`);

  return { ...stats, reused: stats.skipped };
}

export async function loadIndex() {
  try {
    const raw = await fs.readFile(path.join(POLICY_ROOT, '.policy-index.json'), 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed.version === 4) return parsed.files || {};
    return null;
  } catch {
    return null;
  }
}

export async function ensureIndex() {
  let index = await loadIndex();
  if (!index || Object.keys(index).length === 0) {
    console.log('[PolicyIndex] No index found, rebuilding...');
    await rebuildIndex();
    index = await loadIndex();
  }
  return index;
}

export function getPolicyRoot() {
  return POLICY_ROOT;
}