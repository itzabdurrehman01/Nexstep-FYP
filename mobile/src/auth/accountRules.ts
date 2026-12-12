import { BOARD_PASS_PCT, HEC_BACHELOR_MIN_PCT } from '../utils/passMarks';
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

/** Format and allowed provider (Gmail, Yahoo, Outlook…). Existence is checked by /api/auth/check-gmail (Clerk + database). */
// Common providers, to catch typos such as gamil.com or gmail.con.
const KNOWN_DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com'];
// The only email providers accepted for NexStep accounts. Anything else (e.g. 1@g.com) is refused.
export const ALLOWED_EMAIL_DOMAINS = ['gmail.com', 'googlemail.com', 'yahoo.com', 'ymail.com', 'hotmail.com', 'outlook.com', 'live.com', 'icloud.com'];
const ALLOWED_PROVIDERS_TEXT = 'Gmail, Yahoo, Outlook, Hotmail, Live or iCloud';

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

/**
 * The specific problem with an email address, or null when it looks right.
 * Accounts (sign-up, sign-in, forgot password) only accept ALLOWED_EMAIL_DOMAINS.
 * Pass { anyProvider: true } for fields such as a CV or contact form, where any real domain is fine.
 */
export function emailProblem(raw: string, { anyProvider = false }: { anyProvider?: boolean } = {}): string | null {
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
  if (!ALLOWED_EMAIL_DOMAINS.includes(domain)) {
    const near = KNOWN_DOMAINS.find((d) => editDistance(domain, d) <= 2);
    if (near) return `Check the spelling after the @. Did you mean ${local}@${near}?`;
    if (!anyProvider) return `${domain} is not a valid email provider. Use a ${ALLOWED_PROVIDERS_TEXT} address, e.g. name@gmail.com.`;
  }
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const name = local.split('+')[0];
    const letters = name.replace(/\./g, '');
    if (!/^[a-z0-9.]+$/.test(name)) return 'A Gmail address can only use letters, numbers and dots before @gmail.com.';
    if (letters.length < 6 || letters.length > 30) return 'A Gmail address has 6–30 letters or numbers before @gmail.com.';
  }
  return null;
}

export function parseEmail(raw: string, options: { anyProvider?: boolean } = {}) {
  const error = emailProblem(raw, options);
  if (error) return { ok: false as const, error };
  return { ok: true as const, email: String(raw).trim().toLowerCase() };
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

/** Phone: a Pakistani mobile number, 11 digits starting with 03 (e.g. 0300 1234567). Spaces and
 *  dashes are allowed between digits. Empty is allowed (the field is optional). */
export function phoneProblem(raw: string) {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (/[^\d\s-]/.test(value)) return 'Phone number can only contain digits, e.g. 03001234567.';
  const digits = value.replace(/[\s-]/g, '');
  if (!digits.startsWith('03')) return 'Phone number must start with 03, e.g. 03001234567.';
  if (digits.length !== 11) return `Phone number must be 11 digits (you entered ${digits.length}), e.g. 03001234567.`;
  return null;
}

/** Percentage marks: empty, or a number from 0 to 100. */
export function percentProblem(raw: unknown, label: string) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0 || n > 100) return `${label} must be between 0 and 100.`;
  return null;
}

/**
 * Pass marks (percent) for every score NexStep takes or reports. Below the pass mark is a fail.
 * Board results use the same rule as the class picker (passMarks): 40% to pass Matric, Intermediate and each
 * subject (IBCC raised it from 33% in 2024), and 45% in Intermediate for a bachelor's degree (HEC).
 * Entry tests follow the body that runs them; where no national pass mark is published, a common
 * university minimum is used. Review the entry-test rows at the start of each admission session.
 */
export const PASS_MARKS: Record<string, number> = {
  matric: BOARD_PASS_PCT,             // Matric (SSC) total
  fsc: BOARD_PASS_PCT,                // Intermediate / FSc total, or FSc Part 1
  fscUniversity: HEC_BACHELOR_MIN_PCT, // Intermediate total, for a bachelor's degree
  subject: BOARD_PASS_PCT,            // one board subject (Matric or Inter)
  grade8: BOARD_PASS_PCT,             // one Grade 8 school report subject
  olevel: BOARD_PASS_PCT,             // O-Level IBCC-equivalent percentage
  entryTest: 33,   // an entry test whose type is not known
  MDCAT: 52,       // PMDC Admission Regulations 2025, MBBS
  'MDCAT-BDS': 47, // PMDC Admission Regulations 2025, BDS
  NUMS: 52,        // NUMS MDCAT follows the PMDC rule
  ECAT: 33,        // common minimum at engineering universities (UET itself publishes none)
  NET: 33,         // NUST publishes no pass mark; NexStep default
  'NTS-NAT': 50,   // common university minimum for NAT
  GAT: 50,         // HEC minimum for MS / MPhil admission
  NSCT: 50,        // HEC reports NSCT results against 50%
};

/** The board pass mark (Matric, Intermediate). */
export const PASS_PERCENT = PASS_MARKS.matric;

/** The pass mark for a score kind or test type (case-insensitive). Unknown tests use the general entry-test mark. */
export function passMarkFor(kind: string): number {
  const key = String(kind ?? '').trim();
  const hit = Object.keys(PASS_MARKS).find((k) => k.toLowerCase() === key.toLowerCase());
  return hit ? PASS_MARKS[hit] : PASS_MARKS.entryTest;
}

/** The entry test behind a programme name: MDCAT for MBBS, the BDS rule for BDS, otherwise a general entry test. */
export function entryTestKindForProgramme(programme: unknown): string {
  const p = String(programme ?? '').toLowerCase();
  if (/\bbds\b|dental|dentist/.test(p)) return 'MDCAT-BDS';
  if (/mbbs/.test(p)) return 'MDCAT';
  return 'entryTest';
}

/** Empty, or a passing percentage (pass mark for that kind up to 100). Failing marks are refused. */
export function passingPercentProblem(raw: unknown, label: string, kind: string = 'matric'): string | null {
  const problem = percentProblem(raw, label);
  if (problem) return problem;
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  const mark = passMarkFor(kind);
  if (n < mark && String(kind).toLowerCase() === 'fscuniversity') {
    return `Universities need at least ${mark}% in Intermediate for a bachelor's degree (HEC criterion); ${label} is ${n}%.`;
  }
  if (n < mark) return `${label} of ${n}% is below the pass mark of ${mark}%. Only passing marks can be entered.`;
  return null;
}

/** The first invalid or failing score in a list of [value, label] pairs (blank values are skipped), or null. */
export function scoresProblem(entries: Array<[unknown, string]>, kind: string): string | null {
  for (const [value, label] of entries) {
    const problem = passingPercentProblem(value, label, kind);
    if (problem) return problem;
  }
  return null;
}

/** Pass or fail for a result (e.g. a mock test score) against the pass mark for its kind. */
export function passResult(score: unknown, kind: string) {
  const passMark = passMarkFor(kind);
  const passed = Number(score) >= passMark;
  return { passed, passMark, label: passed ? 'Pass' : 'Fail' };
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
