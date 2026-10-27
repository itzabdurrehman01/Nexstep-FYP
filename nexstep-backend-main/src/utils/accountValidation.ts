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
