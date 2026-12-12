/**
 * Starts Clerk Google OAuth in a popup so HashRouter (#/sso-callback)
 * is not lost by a full-page redirect. Any Google account email is accepted.
 *
 * When the popup closes, Clerk's sign-in can be in one of several states. Each one is finished here, so the
 * student never lands back on the login page with nothing happening:
 *   complete         → start the session
 *   existingSession  → this browser already has a session for that account: switch to it
 *   isTransferable   → no NexStep account for that Google account yet: turn it into a sign-up
 *   anything else    → a clear message saying what Clerk still needs
 */
const FIELD_NAMES = {
  first_name: 'first name', last_name: 'last name', username: 'username', phone_number: 'phone number',
  email_address: 'email address', password: 'password', legal_accepted: 'acceptance of the terms',
};

async function finish(resource) {
  const { error } = await resource.finalize();
  if (error) throw error;
}

export async function startGoogleGmailSso(signIn, signUp, clerk) {
  if (!signIn) throw new Error('Sign-in is not ready yet.');
  const popup = window.open('about:blank', 'nexstep-google', 'width=520,height=720,scrollbars=yes');
  if (!popup) throw new Error('Allow pop-ups in your browser to continue with Gmail.');

  const { error } = await signIn.sso({
    strategy: 'oauth_google',
    redirectUrl: '/dashboard',
    redirectCallbackUrl: '/sso-callback',
    popup,
    oidcPrompt: 'select_account',
  });
  if (error) throw error;

  if (signIn.status === 'complete') return finish(signIn);

  // Already signed in to this account in this browser: make that session the active one.
  if (signIn.existingSession?.sessionId && clerk?.setActive) {
    await clerk.setActive({ session: signIn.existingSession.sessionId });
    return;
  }

  // First time with this Google account: create the NexStep account from it.
  if (signIn.isTransferable) {
    if (!signUp) throw new Error('Sign-up is not ready yet. Please try again.');
    const { error: transferError } = await signUp.create({ transfer: true });
    if (transferError) throw transferError;
    if (signUp.status === 'complete') return finish(signUp);
    const missing = (signUp.missingFields || []).map((f) => FIELD_NAMES[f] || f.replace(/_/g, ' '));
    throw new Error(missing.length
      ? `Your Google account was accepted, but NexStep also needs your ${missing.join(', ')}. Please create your account with the form instead.`
      : 'Your Google account was accepted, but the new account could not be finished. Please try again.');
  }

  if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
    throw new Error('This account needs a second verification step that Gmail sign-in cannot finish. Sign in with your email and password instead.');
  }
  throw new Error(`Gmail sign-in did not finish (status: ${signIn.status || 'unknown'}). Please try again; if it keeps happening, sign in with your email and password.`);
}
