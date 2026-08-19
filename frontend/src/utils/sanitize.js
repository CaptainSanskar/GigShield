const MAX_TEXT_LENGTH = 10000;

const SCRIPT_TAG_REGEX = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi;
const HTML_TAG_REGEX = /<[^>]*>/g;
const DANGEROUS_CHARS_REGEX = /[<>&"']/g;

export function sanitizeInput(text) {
  if (typeof text !== 'string') return '';
  let clean = text.trim();
  clean = clean.replace(SCRIPT_TAG_REGEX, '');
  clean = clean.replace(HTML_TAG_REGEX, '');
  clean = clean.replace(DANGEROUS_CHARS_REGEX, (char) => {
    const entities = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#x27;' };
    return entities[char] || char;
  });
  if (clean.length > MAX_TEXT_LENGTH) {
    clean = clean.substring(0, MAX_TEXT_LENGTH);
  }
  return clean;
}

export function sanitizeNote(text) {
  if (typeof text !== 'string') return '';
  let clean = text.trim();
  clean = clean.replace(SCRIPT_TAG_REGEX, '');
  clean = clean.replace(HTML_TAG_REGEX, '');
  clean = clean.replace(DANGEROUS_CHARS_REGEX, (char) => {
    const entities = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#x27;' };
    return entities[char] || char;
  });
  if (clean.length > 2000) {
    clean = clean.substring(0, 2000);
  }
  return clean;
}

export function validatePhoneNumber(number) {
  if (!number || typeof number !== 'string') return false;
  const cleaned = number.replace(/[\s\-()]/g, '');
  return /^\+?\d{7,15}$/.test(cleaned);
}

export function validateEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
