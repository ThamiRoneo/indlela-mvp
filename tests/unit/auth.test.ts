jest.mock('../../lib/supabase', () => ({ supabase: { auth: {}, functions: { invoke: jest.fn() } } }));
jest.mock('../../lib/api/commuteProfile', () => ({ getCommuteContext: jest.fn() }));
jest.mock('expo-location', () => ({}));

import { createAuth, resolvePostAuthDestination } from '../../lib/api/auth';
import { messages } from '../../lib/messages';

type TestDeps = Parameters<typeof createAuth>[0];

const baseDeps = (): TestDeps => ({
  auth: {
    signInWithPassword: async (_args: { email: string; password: string }) => ({ error: null as { message: string } | null }),
    signUp: async (_args: { email: string; password: string }) => ({ error: null as { message: string } | null }),
    resetPasswordForEmail: async (_email: string, _opts: { redirectTo: string }) => ({ error: null as { message: string } | null }),
    updateUser: async (_args: { password: string }) => ({ error: null as { message: string } | null }),
    resend: async (_args: { type: 'signup'; email: string }) => ({ error: null as { message: string } | null }),
    signOut: async () => ({ error: null as { message: string } | null }),
  },
  functions: {
    invokeDeleteAccount: async () => ({ error: null as { message: string } | null }),
  },
  net: {
    isConnected: async () => true,
  },
  getCommuteContext: async () => ({
    ok: true as const,
    context: { userId: 'u1', email: 'a@b.com', username: 'lerato' as string | null, nearestRank: { id: 'r1', name: 'Rank' } as { id: string; name: string } | null, weeklyBudget: null as number | null },
  }),
});

describe('Auth module (#33)', () => {
  describe('signIn', () => {
    it('returns ok when credentials are accepted', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.signIn({ email: 'a@b.com', password: 'Password1' })).resolves.toEqual({ ok: true });
    });

    it('maps unverified email error', async () => {
      const deps = baseDeps();
      deps.auth.signInWithPassword = async () => ({ error: { message: 'Email not confirmed' } });
      const auth = createAuth(deps);
      await expect(auth.signIn({ email: 'a@b.com', password: 'Password1' })).resolves.toEqual({
        ok: false,
        reason: 'unverified_email',
        message: messages.auth.emailUnverified,
      });
    });

    it('maps rate limited error', async () => {
      const deps = baseDeps();
      deps.auth.signInWithPassword = async () => ({ error: { message: 'Too many attempts' } });
      const auth = createAuth(deps);
      await expect(auth.signIn({ email: 'a@b.com', password: 'Password1' })).resolves.toEqual({
        ok: false,
        reason: 'rate_limited',
        message: messages.auth.tooManyAttempts,
      });
    });

    it('maps invalid credentials to preserve existing message', async () => {
      const deps = baseDeps();
      deps.auth.signInWithPassword = async () => ({ error: { message: 'Invalid login credentials' } });
      const auth = createAuth(deps);
      await expect(auth.signIn({ email: 'a@b.com', password: 'bad' })).resolves.toEqual({
        ok: false,
        reason: 'invalid_credentials',
        message: messages.auth.noConnection,
      });
    });

    it('returns offline when network is unavailable', async () => {
      const deps = baseDeps();
      deps.net.isConnected = async () => false;
      const auth = createAuth(deps);
      await expect(auth.signIn({ email: 'a@b.com', password: 'Password1' })).resolves.toEqual({
        ok: false,
        reason: 'offline',
        message: messages.auth.noConnection,
      });
    });
  });

  describe('signUp', () => {
    it('returns ok on successful sign up', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.signUp({ email: 'a@b.com', password: 'Password1' })).resolves.toEqual({ ok: true });
    });

    it('maps duplicate email', async () => {
      const deps = baseDeps();
      deps.auth.signUp = async () => ({ error: { message: 'User already registered' } });
      const auth = createAuth(deps);
      await expect(auth.signUp({ email: 'a@b.com', password: 'Password1' })).resolves.toEqual({
        ok: false,
        reason: 'email_already_registered',
        message: messages.auth.duplicateEmail,
      });
    });

    it('returns validation_error for invalid password', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.signUp({ email: 'a@b.com', password: 'short' })).resolves.toEqual({
        ok: false,
        reason: 'validation_error',
        message: messages.auth.passwordTooShort,
      });
    });

    it('returns offline when network unavailable', async () => {
      const deps = baseDeps();
      deps.net.isConnected = async () => false;
      const auth = createAuth(deps);
      await expect(auth.signUp({ email: 'a@b.com', password: 'Password1' })).resolves.toEqual({
        ok: false,
        reason: 'offline',
        message: messages.auth.noConnection,
      });
    });
  });

  describe('requestPasswordReset', () => {
    it('returns ok on success', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.requestPasswordReset({ email: 'a@b.com' })).resolves.toEqual({ ok: true });
    });

    it('returns validation_error for empty email', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.requestPasswordReset({ email: '   ' })).resolves.toEqual({
        ok: false,
        reason: 'validation_error',
        message: messages.passwordReset.submitError,
      });
    });

    it('returns offline when network unavailable', async () => {
      const deps = baseDeps();
      deps.net.isConnected = async () => false;
      const auth = createAuth(deps);
      await expect(auth.requestPasswordReset({ email: 'a@b.com' })).resolves.toEqual({
        ok: false,
        reason: 'offline',
        message: messages.passwordReset.offline,
      });
    });

    it('maps unknown errors to submitError', async () => {
      const deps = baseDeps();
      deps.auth.resetPasswordForEmail = async () => ({ error: { message: 'boom' } });
      const auth = createAuth(deps);
      await expect(auth.requestPasswordReset({ email: 'a@b.com' })).resolves.toEqual({
        ok: false,
        reason: 'unknown',
        message: messages.passwordReset.submitError,
      });
    });
  });

  describe('completePasswordReset', () => {
    it('returns ok on success', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.completePasswordReset({ newPassword: 'Password1', confirmPassword: 'Password1' })).resolves.toEqual({ ok: true });
    });

    it('returns validation_error for invalid password', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.completePasswordReset({ newPassword: 'short', confirmPassword: 'short' })).resolves.toEqual({
        ok: false,
        reason: 'validation_error',
        message: messages.auth.passwordTooShort,
      });
    });

    it('returns validation_error for mismatch', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.completePasswordReset({ newPassword: 'Password1', confirmPassword: 'Password2' })).resolves.toEqual({
        ok: false,
        reason: 'validation_error',
        message: 'Passwords do not match.',
      });
    });

    it('returns offline when network unavailable', async () => {
      const deps = baseDeps();
      deps.net.isConnected = async () => false;
      const auth = createAuth(deps);
      await expect(auth.completePasswordReset({ newPassword: 'Password1', confirmPassword: 'Password1' })).resolves.toEqual({
        ok: false,
        reason: 'offline',
        message: messages.passwordReset.offline,
      });
    });
  });

  describe('resendSignupVerification', () => {
    it('returns ok on success', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.resendSignupVerification({ email: 'a@b.com' })).resolves.toEqual({ ok: true });
    });

    it('returns validation_error when email missing', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.resendSignupVerification({ email: '' })).resolves.toEqual({
        ok: false,
        reason: 'validation_error',
        message: 'Email is required.',
      });
    });

    it('returns offline when network unavailable', async () => {
      const deps = baseDeps();
      deps.net.isConnected = async () => false;
      const auth = createAuth(deps);
      await expect(auth.resendSignupVerification({ email: 'a@b.com' })).resolves.toEqual({
        ok: false,
        reason: 'offline',
        message: messages.auth.noConnection,
      });
    });

    it('maps provider error to unknown', async () => {
      const deps = baseDeps();
      deps.auth.resend = async () => ({ error: { message: 'boom' } });
      const auth = createAuth(deps);
      await expect(auth.resendSignupVerification({ email: 'a@b.com' })).resolves.toEqual({
        ok: false,
        reason: 'unknown',
        message: 'Could not resend email.',
      });
    });
  });

  describe('signOut', () => {
    it('returns ok on success', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.signOut()).resolves.toEqual({ ok: true });
    });

    it('returns unknown on failure', async () => {
      const deps = baseDeps();
      deps.auth.signOut = async () => ({ error: { message: 'boom' } });
      const auth = createAuth(deps);
      await expect(auth.signOut()).resolves.toEqual({ ok: false, reason: 'unknown', message: messages.auth.noConnection });
    });
  });

  describe('deleteAccount', () => {
    it('returns ok on success', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.deleteAccount()).resolves.toEqual({ ok: true });
    });

    it('returns offline when network unavailable', async () => {
      const deps = baseDeps();
      deps.net.isConnected = async () => false;
      const auth = createAuth(deps);
      await expect(auth.deleteAccount()).resolves.toEqual({ ok: false, reason: 'offline', message: messages.deleteAccount.offline });
    });

    it('returns unauthenticated when function reports auth error', async () => {
      const deps = baseDeps();
      deps.functions.invokeDeleteAccount = async () => ({ error: { message: 'Unauthorized' } });
      const auth = createAuth(deps);
      await expect(auth.deleteAccount()).resolves.toEqual({ ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired });
    });

    it('maps unknown errors', async () => {
      const deps = baseDeps();
      deps.functions.invokeDeleteAccount = async () => ({ error: { message: 'boom' } });
      const auth = createAuth(deps);
      await expect(auth.deleteAccount()).resolves.toEqual({ ok: false, reason: 'unknown', message: messages.deleteAccount.deleteError });
    });
  });

  describe('resolvePostAuthDestination', () => {
    it('returns tabs when profile is complete', async () => {
      const auth = createAuth(baseDeps());
      await expect(auth.resolvePostAuthDestination()).resolves.toEqual({ ok: true, destination: 'tabs' });
    });

    it('returns set-nearest-rank when rank missing', async () => {
      const deps = baseDeps();
      deps.getCommuteContext = async () => ({ ok: true as const, context: { userId: 'u1', email: 'a@b.com', username: 'lerato', nearestRank: null, weeklyBudget: null } });
      const auth = createAuth(deps);
      await expect(auth.resolvePostAuthDestination()).resolves.toEqual({ ok: true, destination: 'set-nearest-rank' });
    });

    it('returns set-nearest-rank when username missing', async () => {
      const deps = baseDeps();
      deps.getCommuteContext = async () => ({ ok: true as const, context: { userId: 'u1', email: 'a@b.com', username: null, nearestRank: { id: 'r1', name: 'Rank' }, weeklyBudget: null } });
      const auth = createAuth(deps);
      await expect(auth.resolvePostAuthDestination()).resolves.toEqual({ ok: true, destination: 'set-nearest-rank' });
    });

    it('returns typed failure when context load fails', async () => {
      const deps = baseDeps();
      deps.getCommuteContext = async () => ({ ok: false as const, reason: 'offline' as const, message: messages.profile.offline });
      const auth = createAuth(deps);
      await expect(auth.resolvePostAuthDestination()).resolves.toEqual({ ok: false, reason: 'offline', message: messages.profile.offline });
    });

    it('returns unauthenticated failure when no session user', async () => {
      const deps = baseDeps();
      deps.getCommuteContext = async () => ({ ok: false as const, reason: 'unauthenticated' as const, message: messages.navigation.loginExpired });
      const auth = createAuth(deps);
      await expect(auth.resolvePostAuthDestination()).resolves.toEqual({ ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired });
    });
  });
});

describe('resolvePostAuthDestination standalone export (#33)', () => {
  it('uses provided getCommuteContext port', async () => {
    const result = await resolvePostAuthDestination(async () => ({
      ok: true,
      context: { userId: 'u1', email: 'a@b.com', username: 'lerato', nearestRank: { id: 'r1', name: 'Rank' }, weeklyBudget: null },
    }));
    expect(result).toEqual({ ok: true, destination: 'tabs' });
  });
});
