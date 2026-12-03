export const PASSWORD_REQUIREMENT = 'Password must be at least 10 characters and include an uppercase letter, a lowercase letter, a number, and a special character.';

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 10 characters', test: (value) => String(value || '').length >= 10 },
  { id: 'upper', label: 'At least 1 uppercase letter', test: (value) => /[A-Z]/.test(String(value || '')) },
  { id: 'lower', label: 'At least 1 lowercase letter', test: (value) => /[a-z]/.test(String(value || '')) },
  { id: 'number', label: 'At least 1 number', test: (value) => /[0-9]/.test(String(value || '')) },
  { id: 'special', label: 'At least 1 special character', test: (value) => /[^A-Za-z0-9]/.test(String(value || '')) },
];

export function passwordProblem(password) {
  if (PASSWORD_RULES.every((rule) => rule.test(password))) return null;
  return PASSWORD_REQUIREMENT;
}

/** Letters (any script), spaces, hyphen, apostrophe — no digits or other symbols. */
export function nameProblem(raw, label = 'Name') {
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

export function cleanPersonName(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 50);
}

export function identifierTaken(error) {
  const code = String(error?.errors?.[0]?.code || error?.code || '');
  const msg = String(error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || error?.message || '');
  return /identifier_exists|form_identifier_exists|already.?exist|already.?taken|already registered/i.test(`${code} ${msg}`);
}

export function isStrategyInvalid(error) {
  const code = String(error?.errors?.[0]?.code || error?.code || '');
  const msg = String(error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || error?.message || '');
  return /strategy_for_user_invalid|verification_strategy|strategy is not valid|not valid for this account/i.test(`${code} ${msg}`);
}

/** Format only. Any provider. Existence is checked by /api/auth/check-gmail (Clerk + database). */
export function parseEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!email) return { ok: false, error: 'Enter your email address.' };
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.includes('..')) {
    return { ok: false, error: 'That is not a valid email address.' };
  }
  const [local, domain] = email.split('@');
  if (!local || local.length > 64 || !domain || !domain.includes('.')) {
    return { ok: false, error: 'That is not a valid email address.' };
  }
  return { ok: true, email };
}

export const parseGmail = parseEmail;

/**
 * Asks the API whether this Gmail is registered (Clerk + local DB).
 * purpose: 'signin' | 'forgot' → must already exist on NexStep
 * purpose: 'signup' → must not already be registered; mailbox ownership is proven by OTP next
 */
export async function checkGmail(email, purpose) {
  const parsed = parseEmail(email);
  if (!parsed.ok) return parsed;
  try {
    const res = await fetch('/api/auth/check-gmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email: parsed.email, purpose }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'This email is not registered on NexStep.', code: data.code };
    return {
      ok: true,
      email: data.email || parsed.email,
      passwordEnabled: data.passwordEnabled !== false,
      hasGoogle: Boolean(data.hasGoogle),
      next: data.next,
    };
  } catch {
    if (purpose === 'signup') return { ok: true, email: parsed.email, passwordEnabled: true };
    return { ok: false, error: 'Could not verify this email. Make sure the NexStep API is running.' };
  }
}

function supportsFactor(signIn, strategy) {
  const factors = signIn?.supportedFirstFactors || [];
  return factors.some((factor) => factor?.strategy === strategy);
}

/** If this existing account has no Clerk password yet, save the one the student just typed. */
export async function ensureAccountPassword(email, password) {
  const res = await fetch('/api/auth/attach-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not sign in with this password.');
  return data;
}

/** Start Clerk password-reset email OTP. Throws a clear error for Google-only accounts. */
export async function startPasswordReset(signIn, email) {
  const { error: createError } = await signIn.create({ identifier: email });
  if (createError) throw createError;

  if (!supportsFactor(signIn, 'reset_password_email_code')) {
    throw new Error(
      'This account signs in with Continue with Gmail, so email password reset is not available. Use Continue with Gmail on the sign-in page instead.',
    );
  }

  const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
  if (sendError) {
    if (isStrategyInvalid(sendError)) {
      throw new Error('This account signs in with Continue with Gmail, so email password reset is not available. Use Continue with Gmail on the sign-in page instead.');
    }
    throw sendError;
  }
  return { ok: true };
}

/** Finish password sign-in, including Clerk Device Trust email OTP when required. */
export async function completePasswordSignIn(signIn, { email, password }) {
  const { error: passwordError } = await signIn.password({ identifier: email, password });
  if (passwordError) {
    if (isStrategyInvalid(passwordError)) {
      throw new Error('This account does not use a password. Sign in with Continue with Gmail instead.');
    }
    throw passwordError;
  }

  if (signIn.status === 'complete') {
    const { error: finalizeError } = await signIn.finalize();
    if (finalizeError) throw finalizeError;
    return { next: 'done' };
  }

  if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
    const emailFactor = (signIn.supportedSecondFactors || []).find((f) => f.strategy === 'email_code')
      || (signIn.supportedFirstFactors || []).find((f) => f.strategy === 'email_code');
    if (emailFactor && signIn.mfa?.sendEmailCode) {
      const { error: sendError } = await signIn.mfa.sendEmailCode();
      if (sendError) throw sendError;
      return { next: 'trust_otp' };
    }
  }

  if (isStrategyInvalid({ message: signIn.status })) {
    throw new Error('This account does not use a password. Sign in with Continue with Gmail instead.');
  }
  throw new Error('Could not complete sign in. Try Continue with Gmail, or use Forgot password if you use email and password.');
}

export async function completePasswordSignUp(signUp, signIn, { email, password, firstName, lastName }) {
  const fields = {
    emailAddress: email,
    password,
    firstName: firstName || undefined,
    lastName: lastName || undefined,
  };
  let { error: createError } = await signUp.password(fields);

  if (createError && identifierTaken(createError)) {
    const again = await checkGmail(email, 'signup');
    if (!again.ok) throw new Error(again.error || 'This email is already registered. Sign in, or use Forgot password if you cannot get in.');
    ({ error: createError } = await signUp.password(fields));
  }

  if (createError) {
    if (identifierTaken(createError)) {
      throw new Error('This email is already registered. Sign in, or use Forgot password if you cannot get in.');
    }
    // Prefer the real Clerk client error over a Backend-API fallback that skips OTP
    // and leaves Google-only / half-created accounts in a broken verification state.
    throw createError;
  }

  if (signUp.status === 'complete') {
    const { error: finalizeError } = await signUp.finalize();
    if (finalizeError) throw finalizeError;
    return { next: 'done' };
  }

  const needsEmail = signUp.unverifiedFields?.includes('email_address') || signUp.status === 'missing_requirements';
  if (needsEmail) {
    const { error: otpError } = await signUp.verifications.sendEmailCode();
    if (otpError) {
      if (isStrategyInvalid(otpError)) {
        throw new Error(
          'Clerk email verification code is not enabled for this app. In the Clerk Dashboard, open User & authentication → Email, and enable “Email verification code”, then try again. Or use Continue with Gmail.',
        );
      }
      const msg = clerkAuthError(otpError, '');
      if (/invalid|not.?found|undeliver|bounce|exist/i.test(msg)) {
        throw new Error('This Gmail does not exist or cannot receive mail. Use a real Google Gmail inbox.');
      }
      throw otpError;
    }
    return { next: 'otp' };
  }

  if (signUp.missingFields?.length) {
    throw new Error(`Add the missing details to finish: ${signUp.missingFields.join(', ').replace(/_/g, ' ')}.`);
  }

  throw new Error('Could not finish creating the account. Try Continue with Gmail, or check the form and try again.');
}

export function clerkAuthError(error, fallback = 'Something went wrong. Please try again.') {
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
export function phoneProblem(raw) {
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
export function percentProblem(raw, label) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0 || n > 100) return `${label} must be between 0 and 100.`;
  return null;
}

/** Rupee amounts: empty, or a number from 0 up to max. */
export function amountProblem(raw, label, max = 100_000_000) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (n < 0) return `${label} cannot be negative.`;
  if (n > max) return `${label} looks too large. Check the amount.`;
  return null;
}
