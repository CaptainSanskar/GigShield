import { sanitizeInput, sanitizeNote, validatePhoneNumber, validateEmail } from '../src/utils/sanitize';

describe('sanitizeInput', () => {
  it('returns empty string for non-string input', () => {
    expect(sanitizeInput(null)).toBe('');
    expect(sanitizeInput(undefined)).toBe('');
    expect(sanitizeInput(123)).toBe('');
  });

  it('trims whitespace', () => {
    expect(sanitizeInput('  hello  ')).toBe('hello');
  });

  it('removes script tags', () => {
    expect(sanitizeInput('<script>alert("xss")</script>hello')).toBe('hello');
  });

  it('removes HTML tags', () => {
    expect(sanitizeInput('<b>bold</b>')).toBe('bold');
    expect(sanitizeInput('<img src=x onerror=alert(1)>')).toBe('');
  });

  it('escapes dangerous characters', () => {
    expect(sanitizeInput('a & b')).toBe('a &amp; b');
    expect(sanitizeInput('"quoted"')).toBe('&quot;quoted&quot;');
    expect(sanitizeInput("it's")).toBe('it&#x27;s');
  });

  it('truncates at MAX_TEXT_LENGTH (10000)', () => {
    const long = 'a'.repeat(15000);
    expect(sanitizeInput(long).length).toBe(10000);
  });
});

describe('sanitizeNote', () => {
  it('returns empty string for non-string input', () => {
    expect(sanitizeNote(null)).toBe('');
    expect(sanitizeNote(42)).toBe('');
  });

  it('removes script tags and HTML tags', () => {
    expect(sanitizeNote('<script>evil</script><b>text</b>')).toBe('text');
  });

  it('escapes dangerous characters after tag removal', () => {
    // Note: HTML_TAG_REGEX runs first and removes standalone < and > as tags,
    // then DANGEROUS_CHARS_REGEX escapes remaining & and quotes.
    expect(sanitizeNote('a & b')).toBe('a &amp; b');
    expect(sanitizeNote('"quoted"')).toBe('&quot;quoted&quot;');
    expect(sanitizeNote("it's")).toBe('it&#x27;s');
  });

  it('truncates at 2000 characters', () => {
    const long = 'x'.repeat(3000);
    expect(sanitizeNote(long).length).toBe(2000);
  });
});

describe('validatePhoneNumber', () => {
  it('returns false for invalid inputs', () => {
    expect(validatePhoneNumber(null)).toBe(false);
    expect(validatePhoneNumber('')).toBe(false);
    expect(validatePhoneNumber('abc')).toBe(false);
  });

  it('accepts valid phone numbers', () => {
    expect(validatePhoneNumber('+919876543210')).toBe(true);
    expect(validatePhoneNumber('9876543210')).toBe(true);
    expect(validatePhoneNumber('+1 555 123 4567')).toBe(true);
  });

  it('rejects too short numbers', () => {
    expect(validatePhoneNumber('12345')).toBe(false);
  });
});

describe('validateEmail', () => {
  it('returns false for invalid inputs', () => {
    expect(validateEmail(null)).toBe(false);
    expect(validateEmail('')).toBe(false);
    expect(validateEmail('notanemail')).toBe(false);
  });

  it('accepts valid emails', () => {
    expect(validateEmail('user@example.com')).toBe(true);
    expect(validateEmail('test.user@domain.co.in')).toBe(true);
  });

  it('rejects emails without @ or domain', () => {
    expect(validateEmail('user@')).toBe(false);
    expect(validateEmail('@domain.com')).toBe(false);
    expect(validateEmail('user.domain.com')).toBe(false);
  });
});
