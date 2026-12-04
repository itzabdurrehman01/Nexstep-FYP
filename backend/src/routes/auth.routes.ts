/**
 * src/routes/auth.routes.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Sign-up, sign-in, passwords, email verification, OTP and social logins are
 * handled entirely by Clerk on the frontend. This router only exposes what the
 * app needs on top of that:
 *
 *   POST   /api/auth/check-gmail — Gmail format + registered check before OTP
 *   POST   /api/auth/register    — create a Clerk user (10+ chars, upper, lower, number, special)
 *   GET    /api/auth/me       — the signed-in user's local account + profile
 *   POST   /api/auth/logout   — no-op kept for older clients (Clerk signs out)
 *   DELETE /api/auth/account  — delete own account (local data + Clerk user)
 *
 * The previous JWT / OTP / Google implementation is archived in
 * ruff-data/legacy-auth/backend/auth.routes.ts.
 * ─────────────────────────────────────────────────────────────────────────────
 */
import { Router, Request, Response } from 'express';
import { clerkClient } from '@clerk/express';
import { query, queryOne } from './db.js';
import { requireAuth, invalidateUserCache } from './auth.middleware.js';
import { loadProfilePayload } from './user.routes.js';
import { parseGmail, passwordProblem, nameProblem, cleanPersonName } from '../utils/accountValidation.js';

const router = Router();

async function lookupClerkGmail(email: string): Promise<{
  id: string;
  exists: boolean;
  passwordEnabled: boolean;
  hasGoogle: boolean;
} | null> {
  try {
    const list: any = await clerkClient.users.getUserList({ emailAddress: [email], limit: 1 });
    const rows = Array.isArray(list?.data) ? list.data : Array.isArray(list) ? list : [];
    const user = rows[0];
    if (!user) return { id: '', exists: false, passwordEnabled: false, hasGoogle: false };
    const hasGoogle = Array.isArray(user.externalAccounts)
      ? user.externalAccounts.some((a: any) => String(a?.provider || '').includes('google'))
      : Array.isArray(user.external_accounts)
        ? user.external_accounts.some((a: any) => String(a?.provider || '').includes('google'))
        : false;
    return {
      id: String(user.id || ''),
      exists: true,
      passwordEnabled: Boolean(user.passwordEnabled ?? user.password_enabled),
      hasGoogle,
    };
  } catch {
    return null;
  }
}

async function localAccountExists(email: string): Promise<boolean> {
  const local = await queryOne<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
    [email],
  );
  return Boolean(local);
}

/** A deleted student row can leave the email on Clerk. Drop that leftover so the same address can register again. */
async function releaseOrphanClerkUser(email: string): Promise<void> {
  if (await localAccountExists(email)) return;
  const clerk = await lookupClerkGmail(email);
  if (!clerk?.exists || !clerk.id) return;
  await clerkClient.users.deleteUser(clerk.id);
}

router.post('/check-gmail', async (req: Request, res: Response) => {
  const parsed = parseGmail(req.body?.email);
  if ('error' in parsed) return res.status(400).json({ error: parsed.error, code: parsed.code });

  const purpose = String(req.body?.purpose || 'signin').toLowerCase();
  const clerk = await lookupClerkGmail(parsed.email);
  const exists = await localAccountExists(parsed.email);
  const passwordEnabled = clerk?.passwordEnabled ?? true;
  const hasGoogle = clerk?.hasGoogle ?? false;

  if (purpose === 'signup') {
    if (exists) {
      return res.status(409).json({
        error: 'This email is already registered. Sign in, or use Forgot password if you cannot get in.',
        code: 'GMAIL_TAKEN',
      });
    }
    try {
      await releaseOrphanClerkUser(parsed.email);
    } catch (err: any) {
      const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Could not clear the previous sign-in for this email.';
      return res.status(400).json({ error: message, code: 'ORPHAN_RELEASE_FAILED' });
    }
    return res.json({ ok: true, email: parsed.email, next: 'otp', passwordEnabled: true, hasGoogle: false });
  }

  if (!exists) {
    return res.status(404).json({
      error: 'This email is not registered on NexStep. Create an account first, or check the spelling.',
      code: 'GMAIL_NOT_FOUND',
    });
  }

  return res.json({
    ok: true,
    email: parsed.email,
    next: purpose === 'forgot' ? 'otp' : 'password',
    passwordEnabled: passwordEnabled || !clerk?.exists,
    hasGoogle,
  });
});

/** Saves a password on an existing Clerk account that was created with Google, then sign-in can use it. Existing passwords are not length-checked. */
router.post('/attach-password', async (req: Request, res: Response) => {
  const parsed = parseGmail(req.body?.email);
  if ('error' in parsed) return res.status(400).json({ error: parsed.error, code: parsed.code });
  const password = String(req.body?.password ?? '');
  if (!password) return res.status(400).json({ error: 'Enter your password.', code: 'PASSWORD_REQUIRED' });

  const clerk = await lookupClerkGmail(parsed.email);
  if (!clerk?.exists || !clerk.id) {
    return res.status(404).json({
      error: 'This email is not registered on NexStep. Create an account first, or check the spelling.',
      code: 'EMAIL_NOT_FOUND',
    });
  }
  if (clerk.passwordEnabled) return res.json({ ok: true, already: true });

  const local = await queryOne<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
    [parsed.email],
  );
  if (!local) {
    return res.status(404).json({
      error: 'This email is not registered on NexStep. Create an account first, or check the spelling.',
      code: 'EMAIL_NOT_FOUND',
    });
  }

  try {
    await clerkClient.users.updateUser(clerk.id, {
      password,
      skipPasswordChecks: true,
      signOutOfOtherSessions: false,
    });
    return res.json({ ok: true, attached: true });
  } catch (err: any) {
    const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Could not save the password on this account.';
    return res.status(400).json({ error: message, code: 'PASSWORD_ATTACH_FAILED' });
  }
});

router.post('/register', async (req: Request, res: Response) => {
  const parsed = parseGmail(req.body?.email);
  if ('error' in parsed) return res.status(400).json({ error: parsed.error, code: parsed.code });
  const problem = passwordProblem(req.body?.password);
  if (problem) return res.status(400).json({ error: problem, code: 'PASSWORD_INVALID' });
  const firstName = cleanPersonName(req.body?.firstName);
  const lastName = cleanPersonName(req.body?.lastName);
  const firstErr = nameProblem(firstName, 'First name');
  if (firstErr) return res.status(400).json({ error: firstErr, code: 'NAME_INVALID' });
  if (lastName) {
    const lastErr = nameProblem(lastName, 'Last name');
    if (lastErr) return res.status(400).json({ error: lastErr, code: 'NAME_INVALID' });
  }
  if (await localAccountExists(parsed.email)) {
    return res.status(409).json({
      error: 'This email is already registered. Sign in, or use Forgot password if you cannot get in.',
      code: 'GMAIL_TAKEN',
    });
  }
  try {
    await releaseOrphanClerkUser(parsed.email);
  } catch (err: any) {
    const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Could not clear the previous sign-in for this email.';
    return res.status(400).json({ error: message, code: 'ORPHAN_RELEASE_FAILED' });
  }
  try {
    await clerkClient.users.createUser({
      emailAddress: [parsed.email],
      password: String(req.body.password),
      firstName: firstName || undefined,
      lastName: lastName || undefined,
    });
    return res.status(201).json({ ok: true, email: parsed.email });
  } catch (err: any) {
    const message = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || err?.message || 'Could not create the account.';
    const status = /already|taken|exists|identif/i.test(String(message)) ? 409 : 400;
    return res.status(status).json({ error: message, code: 'REGISTER_FAILED' });
  }
});

router.get('/me', requireAuth(), async (req: Request, res: Response) => {
  try {
    const u = req.user!;
    const fullProfile = await loadProfilePayload(u.id).catch(() => null);
    res.json({
      id: u.id,
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      name: `${u.firstName || ''} ${u.lastName || ''}`.trim(),
      role: u.role,
      isVerified: u.isVerified,
      avatarUrl: u.avatarUrl ?? null,
      fullProfile,
      profile: fullProfile ? {
        gradeLevel:      fullProfile.gradeLevel,
        city:            fullProfile.city,
        preferredStream: fullProfile.preferredStream,
        targetCareer:    fullProfile.targetCareer,
        skillCount:      Array.isArray(fullProfile.skills) ? fullProfile.skills.length : 0,
      } : null,
    });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve user info.' });
  }
});

router.post('/logout', (_req: Request, res: Response) => {
  res.json({ message: 'Signed out.' });
});

router.delete('/account', requireAuth(), async (req: Request, res: Response) => {
  try {
    const { id, clerkUserId } = req.user!;
    // CASCADE in the schema removes profiles, skills, bookmarks, applications, etc.
    await query(`DELETE FROM users WHERE id = $1`, [id]);
    invalidateUserCache(clerkUserId);
    try {
      await clerkClient.users.deleteUser(clerkUserId);
    } catch (err: any) {
      console.error('[auth] Clerk user deletion failed:', err?.message);
    }
    res.json({ message: 'Account permanently deleted.' });
  } catch (err: any) {
    console.error('Account delete error:', err?.message);
    res.status(500).json({ error: 'Account deletion failed. Please try again.' });
  }
});

export { router as authRouter };
export default router;
