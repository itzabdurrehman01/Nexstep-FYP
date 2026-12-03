import { clerkAuthError, identifierTaken, isStrategyInvalid } from './accountRules';

export async function completePasswordSignUp(
  signUp: any,
  _signIn: any,
  { email, password, firstName, lastName }: { email: string; password: string; firstName: string; lastName: string },
): Promise<{ next: 'otp' | 'done' }> {
  const { error: createError } = await signUp.password({
    emailAddress: email,
    password,
    firstName: firstName || undefined,
    lastName: lastName || undefined,
  });

  if (createError) {
    if (identifierTaken(createError)) {
      throw new Error('This email is already registered. Sign in, or use Forgot password if you cannot get in.');
    }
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
          'Clerk email verification code is not enabled. In the Clerk Dashboard enable “Email verification code”, or use Continue with Gmail.',
        );
      }
      throw otpError;
    }
    return { next: 'otp' };
  }

  if (signUp.missingFields?.length) {
    throw new Error(`Add the missing details to finish: ${signUp.missingFields.join(', ').replace(/_/g, ' ')}.`);
  }

  throw new Error(clerkAuthError(null, 'Could not finish creating the account. Try Continue with Gmail, or check the form and try again.'));
}
