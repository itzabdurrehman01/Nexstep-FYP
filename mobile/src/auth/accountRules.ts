export const PASSWORD_REQUIREMENT = 'Password must be at least 10 characters and include an uppercase letter, a lowercase letter, a number, and a special character.';

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 10 characters', test: (value: string) => String(value || '').length >= 10 },
  { id: 'upper', label: 'At least 1 uppercase letter', test: (value: string) => /[A-Z]/.test(String(value || '')) },
  { id: 'lower', label: 'At least 1 lowercase letter', test: (value: string) => /[a-z]/.test(String(value || '')) },
  { id: 'number', label: 'At least 1 number', test: (value: string) => /[0-9]/.test(String(value || '')) },
  { id: 'special', label: 'At least 1 special character', test: (value: string) => /[^A-Za-z0-9]/.test(String(value || '')) },
];

export function passwordProblem(password: string) {
  if (PASSWORD_RULES.every((rule) => rule.test(password))) return null;
  return PASSWORD_REQUIREMENT;
}

/** Letters (any script), spaces, hyphen, apostrophe — no digits or other symbols. */
export function nameProblem(raw: string, label = 'Name') {
  const value = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!value) return `Enter your ${label.toLowerCase()}.`;
  if (value.length < 2) return `${label} must be at least 2 characters.`;
  if (value.length > 50) return `${label} must be 50 characters or fewer.`;
  if (/[0-9]/.test(value)) return `${label} cannot include numbers.`;
  if (!/^[\p{L}](?:[\p{L}\s'-]*[\p{L}])?$/u.test(value)) {
    return `${label} can only include letters, spaces, hyphens, or apostrophes — no symbols.`;
  }
  return null;
}

export function cleanPersonName(raw: string) {
  return String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 50);
}

export function identifierTaken(error: any) {
  const code = String(error?.errors?.[0]?.code || error?.code || '');
  const msg = String(error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || error?.message || '');
  return /identifier_exists|form_identifier_exists|already.?exist|already.?taken|already registered/i.test(`${code} ${msg}`);
}

export function isStrategyInvalid(error: any) {
  const code = String(error?.errors?.[0]?.code || error?.code || '');
  const msg = String(error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || error?.message || '');
  return /strategy_for_user_invalid|verification_strategy|strategy is not valid|not valid for this account/i.test(`${code} ${msg}`);
}

/** Format only. Any provider. Existence is checked by /api/auth/check-gmail (Clerk + database). */
export function parseEmail(raw: string) {
  const email = String(raw || '').trim().toLowerCase();
  if (!email) return { ok: false as const, error: 'Enter your email address.' };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.includes('..')) {
    return { ok: false as const, error: 'That is not a valid email address.' };
  }
  const [local, domain] = email.split('@');
  if (!local || local.length > 64 || !domain || !domain.includes('.')) {
    return { ok: false as const, error: 'That is not a valid email address.' };
  }
  return { ok: true as const, email };
}

export const parseGmail = parseEmail;

export function clerkAuthError(error: any, fallback = 'Something went wrong. Please try again.') {
  if (typeof error === 'string' && error.trim()) return error;
  const code = String(error?.errors?.[0]?.code || error?.code || '');
  const msg = String(error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || error?.longMessage || error?.message || '');
  if (identifierTaken(error)) {
    return 'This email is already registered. Sign in, or use Forgot password if you cannot get in.';
  }
  if (isStrategyInvalid(error)) {
    return 'This account signs in with Continue with Gmail (no email password). Use Continue with Gmail on the sign-in page instead of password reset.';
  }
  if (code.includes('identifier') && (code.includes('not_found') || code.includes('invalid'))) {
    return 'This email is not registered on NexStep. Create an account first, or check the spelling.';
  }
  if (code.includes('form_password_incorrect') || /password is incorrect|incorrect password/i.test(msg)) {
    return 'Wrong password. Try again, use Forgot password, or Continue with Gmail if you registered that way.';
  }
  if (code.includes('form_password_pwned') || /data breach|pwned|compromised/i.test(msg)) {
    return 'This password appears in a data breach. Choose a different one.';
  }
  if (/form_password_(length|size|not_strong|validation|no_uppercase|no_lowercase|no_number|special)/i.test(code)
    || /special character|uppercase|lowercase|at least 10/i.test(msg)) {
    if (/sign in|signin|password is wrong|incorrect password/i.test(`${fallback} ${msg}`)) {
      return msg || fallback;
    }
    return PASSWORD_REQUIREMENT;
  }
  if (/form_param.*name|first_name|last_name|invalid.*name/i.test(`${code} ${msg}`)) {
    return 'Name can only include letters, spaces, hyphens, or apostrophes — no symbols.';
  }
  return error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || error?.longMessage || error?.message || fallback;
}

/** Phone: Pakistani mobile/landline or international + form. Empty is allowed. Same rule as the server. */
export function phoneProblem(raw: string) {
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
export function percentProblem(raw: unknown, label: string) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0 || n > 100) return `${label} must be between 0 and 100.`;
  return null;
}

/** Rupee amounts: empty, or a number from 0 up to max. */
export function amountProblem(raw: unknown, label: string, max = 100_000_000) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0) return `${label} cannot be negative.`;
  if (n > max) return `${label} looks too large. Check the amount.`;
  return null;
}

/** Year such as an expected graduation year: empty, or a whole year 1990–2100. */
export function yearProblem(raw: unknown, label: string) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1990 && n <= 2100 ? null : `${label} must be a year such as 2028.`;
}
