/**
 * Shared account field rules used by auth and profile routes.
 * Any email provider is allowed. "Exists" for sign-in/forgot means registered
 * in Clerk or the local DB. Ownership on sign-up is proven by the OTP.
 */

export type EmailParse = { email: string } | { error: string; code: string };
export type GmailParse = EmailParse;

// Common providers, to catch typos such as gamil.com or gmail.con.
const KNOWN_DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'];
// Real providers that are only one or two letters away from a known one.
const REAL_LOOKALIKES = new Set(['mail.com', 'gmx.com', 'ymail.com', 'live.com', 'aol.com', 'email.com']);

function editDistance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

/** The specific problem with an email address, or null when it looks right. */
export function emailProblem(raw: unknown): string | null {
  const email = String(raw ?? '').trim().toLowerCase();
  if (!email) return 'Enter your email address.';
  if (/\s/.test(email)) return 'An email address cannot contain spaces.';
  const at = email.split('@');
  if (at.length !== 2) return at.length < 2 ? 'An email address needs an @, e.g. name@gmail.com.' : 'An email address can only have one @.';
  const [local, domain] = at;
  if (!local) return 'Add the part before the @, e.g. name@gmail.com.';
  if (!domain) return 'Add the part after the @, e.g. name@gmail.com.';
  if (email.length > 254 || local.length > 64) return 'That email address is too long.';
  if (!/^[a-z0-9._%+-]+$/.test(local)) return 'The part before the @ can only use letters, numbers and . _ % + -';
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return 'Dots cannot be at the start or end, or next to each other.';
  if (!domain.includes('.')) {
    const guess = KNOWN_DOMAINS.find((d) => editDistance(`${domain}.com`, d) <= 2) || `${domain}.com`;
    return `The part after the @ is incomplete. Did you mean ${local}@${guess}?`;
  }
  const labels = domain.split('.');
  if (labels.some((l) => !l || !/^[a-z0-9-]+$/.test(l) || l.startsWith('-') || l.endsWith('-'))) return 'The part after the @ is not a valid domain.';
  if (!/^[a-z]{2,}$/.test(labels[labels.length - 1])) return 'The ending after the last dot (like .com or .pk) is not valid.';
  if (!KNOWN_DOMAINS.includes(domain) && !REAL_LOOKALIKES.has(domain)) {
    const near = KNOWN_DOMAINS.find((d) => editDistance(domain, d) <= 2);
    if (near) return `Check the spelling after the @. Did you mean ${local}@${near}?`;
  }
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const name = local.split('+')[0];
    const letters = name.replace(/\./g, '');
    if (!/^[a-z0-9.]+$/.test(name)) return 'A Gmail address can only use letters, numbers and dots before @gmail.com.';
    if (letters.length < 6 || letters.length > 30) return 'A Gmail address has 6–30 letters or numbers before @gmail.com.';
  }
  return null;
}

/** Any provider. Format only — existence is checked against Clerk and the database. */
export function parseEmail(raw: unknown): EmailParse {
  const error = emailProblem(raw);
  if (error) return { error, code: String(raw ?? '').trim() ? 'EMAIL_INVALID' : 'EMAIL_REQUIRED' };
  return { email: String(raw).trim().toLowerCase() };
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
