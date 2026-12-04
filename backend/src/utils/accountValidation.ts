/**
 * Shared account field rules used by auth and profile routes.
 * Any email provider is allowed. "Exists" for sign-in/forgot means registered
 * in Clerk or the local DB. Ownership on sign-up is proven by the OTP.
 */

export type EmailParse = { email: string } | { error: string; code: string };
export type GmailParse = EmailParse;

/** Any provider. Format only — existence is checked against Clerk and the database. */
export function parseEmail(raw: unknown): EmailParse {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!email) return { error: 'Enter your email address.', code: 'EMAIL_REQUIRED' };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.includes('..')) {
    return { error: 'That is not a valid email address.', code: 'EMAIL_INVALID' };
  }
  const [local, domain] = email.split('@');
  if (!local || local.length > 64 || !domain || domain.length < 3 || !domain.includes('.')) {
    return { error: 'That is not a valid email address.', code: 'EMAIL_INVALID' };
  }
  return { email };
}

/** @deprecated Use parseEmail. Kept so existing imports keep working. */
export const parseGmail = parseEmail;

/**
 * Person name: letters (including Urdu/Arabic), spaces, hyphen, apostrophe.
 * Digits and other symbols are rejected.
 */
export function nameProblem(raw: unknown, label = 'Name'): string | null {
  const value = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!value) return `Enter your ${label.toLowerCase()}.`;
  if (value.length < 2) return `${label} must be at least 2 characters.`;
  if (value.length > 50) return `${label} must be 50 characters or fewer.`;
  if (/[0-9]/.test(value)) return `${label} cannot include numbers.`;
  // Letters from any script, spaces, hyphen, apostrophe (O’Connor / Maryam-Bibi).
  if (!/^[\p{L}](?:[\p{L}\s'-]*[\p{L}])?$/u.test(value)) {
    return `${label} can only include letters, spaces, hyphens, or apostrophes — no symbols.`;
  }
  return null;
}

export function cleanPersonName(raw: unknown): string {
  return String(raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 50);
}

export const PASSWORD_REQUIREMENT = 'Password must be at least 10 characters and include an uppercase letter, a lowercase letter, a number, and a special character.';

/** New and reset passwords. Existing sign-in passwords are not checked here. */
export function passwordProblem(raw: unknown): string | null {
  const value = String(raw ?? '');
  if (value.length < 10) return PASSWORD_REQUIREMENT;
  if (!/[A-Z]/.test(value)) return PASSWORD_REQUIREMENT;
  if (!/[a-z]/.test(value)) return PASSWORD_REQUIREMENT;
  if (!/[0-9]/.test(value)) return PASSWORD_REQUIREMENT;
  if (!/[^A-Za-z0-9]/.test(value)) return PASSWORD_REQUIREMENT;
  return null;
}

/**
 * Phone: Pakistani mobile (03XX XXXXXXX / +92 3XX XXXXXXX), Pakistani landline
 * (0XX XXXXXXX), or an international number in + form. Spaces, dashes and
 * brackets are ignored. Empty is allowed (the field is optional).
 */
export function phoneProblem(raw: unknown): string | null {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (/[^\d\s()+-]/.test(value)) return 'Phone number can only include digits, spaces, dashes, brackets and a leading +.';
  const digits = value.replace(/[\s()-]/g, '');
  if (/^(\+92|0092)/.test(digits)) {
    return /^(\+92|0092)\d{9,10}$/.test(digits) ? null : 'Enter a valid Pakistani number, e.g. +92 300 1234567.';
  }
  if (digits.startsWith('03')) return /^03\d{9}$/.test(digits) ? null : 'A Pakistani mobile number has 11 digits, e.g. 0300 1234567.';
  if (digits.startsWith('0')) return /^0\d{9,10}$/.test(digits) ? null : 'Enter a valid phone number, e.g. 0300 1234567 or 042 1234567.';
  if (digits.startsWith('+')) return /^\+\d{8,15}$/.test(digits) ? null : 'Enter a valid international number, e.g. +44 20 1234 5678.';
  return 'Start the number with 0 or a country code, e.g. 0300 1234567 or +92 300 1234567.';
}

/** Percentage marks: empty, or a number from 0 to 100. */
export function percentProblem(raw: unknown, label: string): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0 || n > 100) return `${label} must be between 0 and 100.`;
  return null;
}

/** Rupee amounts: empty, or a whole number from 0 up to max. */
export function amountProblem(raw: unknown, label: string, max = 100_000_000): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0) return `${label} cannot be negative.`;
  if (n > max) return `${label} looks too large. Check the amount.`;
  return null;
}
