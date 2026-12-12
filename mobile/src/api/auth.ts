import { parseGmail } from '../auth/accountRules';
import { apiClient } from './client';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  name?: string;
  role: string;
  isVerified: boolean;
  avatarUrl?: string | null;
}

export async function getMe(): Promise<User> {
  const { data } = await apiClient.get('/api/auth/me');
  return data;
}

export async function checkGmail(email: string, purpose: 'signin' | 'signup' | 'forgot') {
  // Only new accounts must use an allowed provider; existing accounts on other domains can still sign in.
  const parsed = parseGmail(email, { anyProvider: purpose !== 'signup' });
  if (!parsed.ok) return parsed;
  try {
    const { data, status } = await apiClient.post('/api/auth/check-gmail', { email: parsed.email, purpose }, { validateStatus: () => true });
    if (status >= 400) {
      return { ok: false as const, error: data?.error || 'This email is not registered on NexStep.', code: data?.code };
    }
    return {
      ok: true as const,
      email: data?.email || parsed.email,
      passwordEnabled: data?.passwordEnabled !== false,
      hasGoogle: Boolean(data?.hasGoogle),
      next: data?.next,
    };
  } catch {
    if (purpose === 'signup') return { ok: true as const, email: parsed.email };
    return { ok: false as const, error: 'Could not verify this email. Make sure the NexStep API is running.' };
  }
}

/** Accounts made with Continue with Gmail have no password; only the signed-in owner can add one (Settings). */
export const GOOGLE_ONLY_ACCOUNT_MESSAGE =
  'This account was created with Continue with Gmail, so it has no password yet. Use Continue with Gmail to sign in, then add a password in Settings if you want one.';

export async function registerAccount(payload: { email: string; password: string; firstName?: string; lastName?: string }) {
  try {
    const { data, status } = await apiClient.post('/api/auth/register', payload, { validateStatus: () => true });
    if (status >= 400) return { ok: false as const, error: data?.error || 'Could not create the account.' };
    return { ok: true as const, email: data?.email || payload.email };
  } catch {
    return { ok: false as const, error: 'Could not create the account. Make sure the NexStep API is running.' };
  }
}
