// Chunker v2 — heading/section-aware, page-aware chunking.
// Splits on paragraph and heading boundaries so headings stay with their
// related paragraphs. Each chunk records the page (when known) and the
// section heading it belongs to.

const CHUNK_MAX = 1500;

const HEADING_LINE_RE =
  /^\s*(#{1,4}\s+.+|(?:0|[1-9]\d*)(?:\.[1-9]\d*)*[.)]\s+[A-Z0-9(].*|(?:[IVXLC]+|[ivxlc]+)\.\s+[A-Z].*|Section\s+[0-9IVXLC]+[.:]?.*|Article\s+[0-9IVXLC]+.*|Clause\s+[0-9IVXLC]+.*|Annexure[^\n]{0,50}|APPENDIX[^\n]{0,50}|SCHEDULE[^\n]{0,50})\s*$/i;

function isHeadingLine(line) {
  const trimmed = line.trim();
  if (trimmed.length < 3 || trimmed.length > 100) return false;
  // Should not end with a sentence-ending period for short lines
  if (/[a-z]$/.test(trimmed) && trimmed.length < 25) return false;
  return HEADING_LINE_RE.test(trimmed);
}

// Split plain text into paragraphs (keeps paragraph integrity).
function splitParagraphs(text) {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map(p => p.replace(/\s+\n\s+/g, ' ').replace(/[ \t]+/g, ' ').trim())
    .filter(p => p.length > 0);
}

// Hard-split an oversized paragraph (> 1600 chars) at sentence / line breaks
// so chunk size stays sane even when a document has no real paragraphs.
function splitOversizedParagraph(para) {
  if (para.length <= 1600) return [para];
  const parts = [];
  let start = 0;
  while (start < para.length) {
    let end = start + 1400;
    if (end < para.length) {
      const window = para.slice(start, end);
      const sentenceBreak = window.lastIndexOf('. ');
      const lineBreak = window.lastIndexOf('\n');
      const commaBreak = window.lastIndexOf(', ');
      const breakPoint = Math.max(
        sentenceBreak > 400 ? sentenceBreak : -1,
        lineBreak > 400 ? lineBreak : -1,
        commaBreak > 400 ? commaBreak : -1
      );
      if (breakPoint > 0) end = start + breakPoint + 1;
    }
    parts.push(para.slice(start, end).trim());
    start = end;
  }
  return parts.filter(p => p.length > 0);
}

// Given per-page text (pages[i] = text of page i+1), compute the cumulative
// char offset of the full text so we can map a chunk's start position -> page.
function buildPageMap(pages) {
  const map = [];
  let offset = 0;
  for (let i = 0; i < pages.length; i++) {
    const len = pages[i] ? pages[i].length : 0;
    map.push({ start: offset, page: i + 1 });
    offset += len;
  }
  return map;
}

function pageForOffset(pageMap, offset) {
  if (!pageMap || pageMap.length === 0) return null;
  let page = 1;
  for (const m of pageMap) {
    if (offset >= m.start) page = m.page;
    else break;
  }
  return page;
}

// Group paragraphs into section-scoped chunks. `pages` optional per-page text.
export function chunkText(text, options = {}) {
  const { pages } = options;
  if (!text || text.length === 0) return [];

  const paragraphs = splitParagraphs(text);
  if (paragraphs.length === 0) return [];

  // Flatten oversized paragraphs into safe-size sub-paragraphs first.
  const flattened = [];
  for (const p of paragraphs) {
    flattened.push(...splitOversizedParagraph(p));
  }
  const useParagraphs = flattened;

  const pageMap = pages && pages.length > 0 ? buildPageMap(pages) : null;

  // Rebuild a char-offset map per paragraph so page attribution is precise.
  let cursor = 0;
  const paraOffsets = [];
  for (const p of useParagraphs) {
    const idx = text.indexOf(p, cursor);
    paraOffsets.push({ para: p, offset: idx >= 0 ? idx : cursor });
    cursor = (idx >= 0 ? idx : cursor) + p.length;
  }

  const chunks = [];
  let current = [];
  let currentText = '';
  let currentSection = null;
  let currentStartIdx = 0;
  let chunkStartOffset = paraOffsets[0] ? paraOffsets[0].offset : 0;

  const flush = () => {
    if (current.length === 0) return;
    const text = current.join('\n\n');
    const page = pageForOffset(pageMap, chunkStartOffset);
    chunks.push({
      text,
      page: page || null,
      section: currentSection ? currentSection.trim() : null,
    });
  };

  for (let i = 0; i < useParagraphs.length; i++) {
    const para = useParagraphs[i];
    const offset = paraOffsets[i].offset;
    const isHeading = isHeadingLine(para) && para.length < 120;

    if (isHeading && currentText.length > 0) {
      flush();
      current = [];
      currentText = '';
      currentStartIdx = i;
      chunkStartOffset = offset;
    }

    if (isHeading) {
      currentSection = para.replace(/^#+\s*/, '').trim();
    }

    if (currentText.length > 0 && currentText.length + para.length + 2 > CHUNK_MAX) {
      flush();
      current = [];
      currentText = '';
      currentStartIdx = i;
      chunkStartOffset = offset;
    }

    current.push(para);
    currentText = currentText.length > 0 ? currentText + '\n\n' + para : para;
  }
  flush();

  // Merge tiny chunk fragments (e.g. short paragraphs after headings) into
  // the previous chunk when they fall below the target size, unless the tiny
  // chunk carries meaningful page/section metadata of its own.
  const merged = [];
  for (const c of chunks) {
    if (c.text.length < 200 && merged.length > 0) {
      const prev = merged[merged.length - 1];
      if (c.section === prev.section || !c.section) {
        prev.text = prev.text + '\n\n' + c.text;
      } else {
        merged.push({ ...c });
      }
    } else {
      merged.push({ ...c });
    }
  }

  return merged;
}

// Plain chunking without page data (used for non-PDF sources).
export function chunkPlainText(text) {
  return chunkText(text, { pages: null });
}