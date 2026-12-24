import NetInfo from '@react-native-community/netinfo';
import { supabase } from '../supabase';
import { messages } from '../messages';
import { isValidPassword } from '../rules/password';
import { getCommuteContext, type CommuteContext } from './commuteProfile';

export type AuthFailureReason =
  | 'invalid_credentials'
  | 'unverified_email'
  | 'rate_limited'
  | 'email_already_registered'
  | 'offline'
  | 'validation_error'
  | 'unauthenticated'
  | 'unknown';

export type AuthOk = { ok: true };
export type AuthFail<R extends AuthFailureReason = AuthFailureReason> = { ok: false; reason: R; message: string };

export type SignInResult = AuthOk | AuthFail<'invalid_credentials' | 'unverified_email' | 'rate_limited' | 'offline' | 'unknown'>;
export type SignUpResult = AuthOk | AuthFail<'email_already_registered' | 'offline' | 'validation_error' | 'unknown'>;
export type PasswordResetRequestResult = AuthOk | AuthFail<'offline' | 'validation_error' | 'unknown'>;
export type CompletePasswordResetResult = AuthOk | AuthFail<'offline' | 'validation_error' | 'unknown'>;
export type ResendSignupVerificationResult = AuthOk | AuthFail<'offline' | 'validation_error' | 'unknown'>;
export type SignOutResult = AuthOk | AuthFail<'unknown'>;
export type DeleteAccountResult = AuthOk | AuthFail<'offline' | 'unauthenticated' | 'unknown'>;

export type PostAuthDestination = 'tabs' | 'set-nearest-rank';
export type ResolvePostAuthDestinationResult =
  | { ok: true; destination: PostAuthDestination }
  | { ok: false; reason: 'unauthenticated' | 'offline' | 'load_error'; message: string };

type AuthErrorLike = { message: string } | null;
type NetPort = { isConnected: () => Promise<boolean> };
type CommuteContextPort = () => Promise<
  | { ok: true; context: Pick<CommuteContext, 'nearestRank' | 'username'> }
  | { ok: false; reason: 'unauthenticated' | 'offline' | 'load_error'; message: string }
>;

export type AuthDeps = {
  auth: {
    signInWithPassword: (args: { email: string; password: string }) => Promise<{ error: AuthErrorLike }>;
    signUp: (args: { email: string; password: string }) => Promise<{ error: AuthErrorLike }>;
    resetPasswordForEmail: (email: string, opts: { redirectTo: string }) => Promise<{ error: AuthErrorLike }>;
    updateUser: (args: { password: string }) => Promise<{ error: AuthErrorLike }>;
    resend: (args: { type: 'signup'; email: string }) => Promise<{ error: AuthErrorLike }>;
    signOut: () => Promise<{ error: AuthErrorLike }>;
  };
  functions: {
    invokeDeleteAccount: () => Promise<{ error: AuthErrorLike }>;
  };
  net: NetPort;
  getCommuteContext: CommuteContextPort;
};

function isOfflineError(e: unknown): boolean {
  return e instanceof Error && e.message === 'offline';
}

function hasMessage(error: AuthErrorLike, fragment: string): boolean {
  return typeof error?.message === 'string' && error.message.includes(fragment);
}

export function destinationForContext(context: Pick<CommuteContext, 'nearestRank' | 'username'>): PostAuthDestination {
  if (!context.nearestRank?.id || !context.username) return 'set-nearest-rank';
  return 'tabs';
}

export async function resolvePostAuthDestination(getContext: CommuteContextPort): Promise<ResolvePostAuthDestinationResult> {
  const result = await getContext();
  if (!result.ok) return result;
  return { ok: true, destination: destinationForContext(result.context) };
}

export function createAuth(deps: AuthDeps) {
  async function requireOnline<T extends AuthFail<'offline'>>(offlineResult: T): Promise<T | null> {
    try {
      const connected = await deps.net.isConnected();
      if (!connected) return offlineResult;
      return null;
    } catch {
      return offlineResult;
    }
  }

  async function signIn(args: { email: string; password: string }): Promise<SignInResult> {
    const offline = await requireOnline({ ok: false as const, reason: 'offline' as const, message: messages.auth.noConnection });
    if (offline) return offline;
    try {
      const { error } = await deps.auth.signInWithPassword(args);
      if (error) {
        if (hasMessage(error, 'Email not confirmed') || hasMessage(error, 'not confirmed')) {
          return { ok: false, reason: 'unverified_email', message: messages.auth.emailUnverified };
        }
        if (hasMessage(error, 'Too many attempts')) {
          return { ok: false, reason: 'rate_limited', message: messages.auth.tooManyAttempts };
        }
        // Preserve existing behavior: invalid credentials map to the same generic message.
        return { ok: false, reason: 'invalid_credentials', message: messages.auth.noConnection };
      }
      return { ok: true };
    } catch (e) {
      if (isOfflineError(e)) return { ok: false, reason: 'offline', message: messages.auth.noConnection };
      return { ok: false, reason: 'unknown', message: messages.auth.noConnection };
    }
  }

  async function signUp(args: { email: string; password: string }): Promise<SignUpResult> {
    if (!isValidPassword(args.password)) {
      return { ok: false, reason: 'validation_error', message: messages.auth.passwordTooShort };
    }
    const offline = await requireOnline({ ok: false as const, reason: 'offline' as const, message: messages.auth.noConnection });
    if (offline) return offline;
    try {
      const { error } = await deps.auth.signUp(args);
      if (error) {
        if (hasMessage(error, 'already registered') || hasMessage(error, 'User already registered')) {
          return { ok: false, reason: 'email_already_registered', message: messages.auth.duplicateEmail };
        }
        return { ok: false, reason: 'unknown', message: messages.auth.noConnection };
      }
      return { ok: true };
    } catch (e) {
      if (isOfflineError(e)) return { ok: false, reason: 'offline', message: messages.auth.noConnection };
      return { ok: false, reason: 'unknown', message: messages.auth.noConnection };
    }
  }

  async function requestPasswordReset(args: { email: string }): Promise<PasswordResetRequestResult> {
    if (!args.email.trim()) {
      return { ok: false, reason: 'validation_error', message: messages.passwordReset.submitError };
    }
    const offline = await requireOnline({ ok: false as const, reason: 'offline' as const, message: messages.passwordReset.offline });
    if (offline) return offline;
    try {
      const { error } = await deps.auth.resetPasswordForEmail(args.email, { redirectTo: 'indlelamvp://reset-password' });
      if (error) return { ok: false, reason: 'unknown', message: messages.passwordReset.submitError };
      return { ok: true };
    } catch (e) {
      if (isOfflineError(e)) return { ok: false, reason: 'offline', message: messages.passwordReset.offline };
      return { ok: false, reason: 'unknown', message: messages.passwordReset.submitError };
    }
  }

  async function completePasswordReset(args: { newPassword: string; confirmPassword: string }): Promise<CompletePasswordResetResult> {
    if (!isValidPassword(args.newPassword)) {
      return { ok: false, reason: 'validation_error', message: messages.auth.passwordTooShort };
    }
    if (args.newPassword !== args.confirmPassword) {
      return { ok: false, reason: 'validation_error', message: 'Passwords do not match.' };
    }
    const offline = await requireOnline({ ok: false as const, reason: 'offline' as const, message: messages.passwordReset.offline });
    if (offline) return offline;
    try {
      const { error } = await deps.auth.updateUser({ password: args.newPassword });
      if (error) return { ok: false, reason: 'unknown', message: messages.passwordReset.submitError };
      return { ok: true };
    } catch (e) {
      if (isOfflineError(e)) return { ok: false, reason: 'offline', message: messages.passwordReset.offline };
      return { ok: false, reason: 'unknown', message: messages.passwordReset.submitError };
    }
  }

  async function resendSignupVerification(args: { email: string }): Promise<ResendSignupVerificationResult> {
    if (!args.email.trim()) {
      return { ok: false, reason: 'validation_error', message: 'Email is required.' };
    }
    const offline = await requireOnline({ ok: false as const, reason: 'offline' as const, message: messages.auth.noConnection });
    if (offline) return offline;
    try {
      const { error } = await deps.auth.resend({ type: 'signup', email: args.email });
      if (error) return { ok: false, reason: 'unknown', message: 'Could not resend email.' };
      return { ok: true };
    } catch (e) {
      if (isOfflineError(e)) return { ok: false, reason: 'offline', message: messages.auth.noConnection };
      return { ok: false, reason: 'unknown', message: 'Could not resend email.' };
    }
  }

  async function signOut(): Promise<SignOutResult> {
    try {
      const { error } = await deps.auth.signOut();
      if (error) return { ok: false, reason: 'unknown', message: messages.auth.noConnection };
      return { ok: true };
    } catch {
      return { ok: false, reason: 'unknown', message: messages.auth.noConnection };
    }
  }

  async function deleteAccount(): Promise<DeleteAccountResult> {
    const offline = await requireOnline({ ok: false as const, reason: 'offline' as const, message: messages.deleteAccount.offline });
    if (offline) return offline;
    try {
      const { error } = await deps.functions.invokeDeleteAccount();
      if (error) {
        const msg = typeof error.message === 'string' ? error.message.toLowerCase() : '';
        if (msg.includes('unauthorized') || msg.includes('unauthenticated') || msg.includes('jwt')) {
          return { ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired };
        }
        return { ok: false, reason: 'unknown', message: messages.deleteAccount.deleteError };
      }
      return { ok: true };
    } catch (e) {
      if (isOfflineError(e)) return { ok: false, reason: 'offline', message: messages.deleteAccount.offline };
      return { ok: false, reason: 'unknown', message: messages.deleteAccount.deleteError };
    }
  }

  return {
    signIn,
    signUp,
    requestPasswordReset,
    completePasswordReset,
    resendSignupVerification,
    signOut,
    deleteAccount,
    resolvePostAuthDestination: () => resolvePostAuthDestination(deps.getCommuteContext),
  };
}

const defaultAuth = createAuth({
  auth: {
    signInWithPassword: (args) => supabase.auth.signInWithPassword(args),
    signUp: (args) => supabase.auth.signUp(args),
    resetPasswordForEmail: (email, opts) => supabase.auth.resetPasswordForEmail(email, opts),
    updateUser: (args) => supabase.auth.updateUser(args),
    resend: (args) => supabase.auth.resend(args),
    signOut: () => supabase.auth.signOut(),
  },
  functions: {
    invokeDeleteAccount: () => supabase.functions.invoke('delete-account', {}),
  },
  net: {
    async isConnected() {
      const state = await NetInfo.fetch();
      return !!state.isConnected;
    },
  },
  getCommuteContext,
});

export const signIn = (args: { email: string; password: string }) => defaultAuth.signIn(args);
export const signUp = (args: { email: string; password: string }) => defaultAuth.signUp(args);
export const requestPasswordReset = (args: { email: string }) => defaultAuth.requestPasswordReset(args);
export const completePasswordReset = (args: { newPassword: string; confirmPassword: string }) => defaultAuth.completePasswordReset(args);
export const resendSignupVerification = (args: { email: string }) => defaultAuth.resendSignupVerification(args);
export const signOut = () => defaultAuth.signOut();
export const deleteAccount = () => defaultAuth.deleteAccount();
export const resolvePostAuthDestinationForCurrentUser = () => defaultAuth.resolvePostAuthDestination();
