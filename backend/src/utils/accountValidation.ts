/**
 * Shared account field rules used by auth and profile routes.
 * Only the providers in ALLOWED_EMAIL_DOMAINS are allowed for accounts. "Exists" for sign-in/forgot means registered
 * in Clerk or the local DB. Ownership on sign-up is proven by the OTP.
 */
import { BOARD_PASS_PCT, HEC_BACHELOR_MIN_PCT } from '../services/passMarks.js';


export type EmailParse = { email: string } | { error: string; code: string };
export type GmailParse = EmailParse;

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
export function emailProblem(raw: unknown, { anyProvider = false }: { anyProvider?: boolean } = {}): string | null {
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

/** Format and allowed provider — existence is checked against Clerk and the database. */
export function parseEmail(raw: unknown, options: { anyProvider?: boolean } = {}): EmailParse {
  const error = emailProblem(raw, options);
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

/** Phone: a Pakistani mobile number, 11 digits starting with 03 (e.g. 0300 1234567). Spaces and
 *  dashes are allowed between digits. Empty is allowed (the field is optional). Same rule on web, mobile and server. */
export function phoneProblem(raw: unknown): string | null {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (/[^\d\s-]/.test(value)) return 'Phone number can only contain digits, e.g. 03001234567.';
  const digits = value.replace(/[\s-]/g, '');
  if (!digits.startsWith('03')) return 'Phone number must start with 03, e.g. 03001234567.';
  if (digits.length !== 11) return `Phone number must be 11 digits (you entered ${digits.length}), e.g. 03001234567.`;
  return null;
}

/** Percentage marks: empty, or a number from 0 to 100. */
export function percentProblem(raw: unknown, label: string): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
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

/** Rupee amounts: empty, or a whole number from 0 up to max. */
export function amountProblem(raw: unknown, label: string, max = 100_000_000): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0) return `${label} cannot be negative.`;
  if (n > max) return `${label} looks too large. Check the amount.`;
  return null;
}
