// Cross-platform base64 decoding. React Native (Hermes) has no atob, so this
// works directly from the base64 alphabet on every platform. Accepts standard
// and URL-safe alphabets, with or without padding; throws on corrupt input
// instead of silently producing garbage bytes.

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const CHAR_TO_INDEX = (() => {
  const map = {};
  for (let i = 0; i < CHARS.length; i++) map[CHARS[i]] = i;
  return map;
})();

export function base64ToUint8Array(base64) {
  const cleaned = String(base64 || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .replace(/[^A-Za-z0-9+/]/g, '')
    .replace(/=+$/, '');

  const byteLength = Math.floor((cleaned.length * 3) / 4);
  const bytes = new Uint8Array(byteLength);
  let outIdx = 0;

  for (let i = 0; i < cleaned.length; i += 4) {
    const c0 = CHAR_TO_INDEX[cleaned[i]];
    const c1 = CHAR_TO_INDEX[cleaned[i + 1]];
    if (c0 === undefined || c1 === undefined) {
      throw new Error('Invalid base64 input');
    }
    bytes[outIdx++] = (c0 << 2) | (c1 >> 4);
    if (cleaned[i + 2] !== undefined) {
      const c2 = CHAR_TO_INDEX[cleaned[i + 2]];
      if (c2 === undefined) throw new Error('Invalid base64 input');
      bytes[outIdx++] = ((c1 & 0xf) << 4) | (c2 >> 2);
      if (cleaned[i + 3] !== undefined) {
        const c3 = CHAR_TO_INDEX[cleaned[i + 3]];
        if (c3 === undefined) throw new Error('Invalid base64 input');
        bytes[outIdx++] = ((c2 & 0x3) << 6) | c3;
      }
    }
  }

  return bytes;
}
