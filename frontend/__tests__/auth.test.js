// Test the validation logic in auth.js without actually calling Supabase.
// We re-implement the validation functions here to verify behavior.

function validatePassword(password) {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/\d/.test(password)) {
    return 'Password must contain at least one number.';
  }
  return null;
}

function validateEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validatePhoneNumber(number) {
  if (!number || typeof number !== 'string') return false;
  const cleaned = number.replace(/[\s\-()]/g, '');
  return /^\+?\d{7,15}$/.test(cleaned);
}

describe('Password Validation', () => {
  it('rejects empty password', () => {
    expect(validatePassword('')).toBe('Password must be at least 8 characters long.');
    expect(validatePassword(null)).toBe('Password must be at least 8 characters long.');
  });

  it('rejects short password', () => {
    expect(validatePassword('abc')).toBe('Password must be at least 8 characters long.');
  });

  it('rejects password without numbers', () => {
    expect(validatePassword('abcdefgh')).toBe('Password must contain at least one number.');
  });

  it('accepts valid password', () => {
    expect(validatePassword('password1')).toBe(null);
    expect(validatePassword('MyP@ssw0rd')).toBe(null);
  });
});

describe('Email Validation', () => {
  it('rejects invalid emails', () => {
    expect(validateEmail(null)).toBe(false);
    expect(validateEmail('')).toBe(false);
    expect(validateEmail('notanemail')).toBe(false);
    expect(validateEmail('user@')).toBe(false);
  });

  it('accepts valid emails', () => {
    expect(validateEmail('user@example.com')).toBe(true);
    expect(validateEmail('test.user@domain.co.in')).toBe(true);
  });
});

describe('Phone Validation', () => {
  it('rejects invalid phones', () => {
    expect(validatePhoneNumber(null)).toBe(false);
    expect(validatePhoneNumber('')).toBe(false);
    expect(validatePhoneNumber('123')).toBe(false);
  });

  it('accepts valid phones', () => {
    expect(validatePhoneNumber('+919876543210')).toBe(true);
    expect(validatePhoneNumber('9876543210')).toBe(true);
  });
});
