jest.mock('expo-location', () => ({ Accuracy: { Balanced: 3 }, requestForegroundPermissionsAsync: jest.fn(), getCurrentPositionAsync: jest.fn() }));
jest.mock('../../lib/supabase', () => ({ supabase: { auth: { getUser: jest.fn() }, from: jest.fn(), functions: { invoke: jest.fn() } } }));
import { createCommuteProfile } from '../../lib/api/commuteProfile';
import { messages } from '../../lib/messages';

const ranks = [
  { id: 'r1', name: 'Rustenburg Taxi Rank' },
  { id: 'r2', name: 'Johannesburg Park Station Taxi Rank' },
];

const baseDeps = () => ({
  auth: { getCurrentUser: async () => ({ id: 'u1', email: 'a@b.com' } as { id: string; email: string } | null) },
  repo: {
    listRanks: async () => ranks,
    getCommuteContext: async (_userId: string, _email: string) => ({ userId: 'u1', email: 'a@b.com', username: null as string | null, nearestRank: null as { id: string; name: string } | null, weeklyBudget: null as number | null }),
    setNearestRank: async (_userId: string, _rankId: string, _username?: string) => {},
    updateCommuteProfile: async (_userId: string, _updates: { username?: string; weeklyBudget?: number | null }) => {},
  },
  location: {
    requestPermission: async () => 'granted' as 'granted' | 'denied',
    getCurrentPosition: async () => ({ lat: -26.2, lon: 28.0 }),
  },
  resolver: { resolveNearestRank: async () => ({ nearestRankId: 'r2' as string | null }) },
});

describe('CommuteProfile module (#23)', () => {
  it('lists ranks and resolves nearest rank from location', async () => {
    const profile = createCommuteProfile(baseDeps());
    const listed = await profile.listRanks();
    expect(listed).toEqual({ ok: true, ranks });
    const resolved = await profile.resolveNearestRank(ranks);
    expect(resolved).toEqual({ ok: true, rank: ranks[1], message: expect.stringContaining('Johannesburg Park Station Taxi Rank') });
  });

  it('falls back to Johannesburg demo rank when permission denied', async () => {
    const deps = baseDeps();
    deps.location.requestPermission = async () => 'denied';
    const profile = createCommuteProfile(deps);
    const resolved = await profile.resolveNearestRank(ranks);
    expect(resolved.ok).toBe(false);
    if (resolved.ok) return;
    expect(resolved.reason).toBe('permission_denied');
    expect(resolved.rank).toEqual(ranks[1]);
    expect(resolved.message).toContain('Johannesburg demo rank');
  });

  it('sets nearest rank for current user', async () => {
    const calls: any[] = [];
    const deps = baseDeps();
    deps.repo.setNearestRank = async (userId, rankId, username) => { calls.push({ userId, rankId, username }); };
    const profile = createCommuteProfile(deps);
    const result = await profile.setNearestRank('r2', 'lerato');
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([{ userId: 'u1', rankId: 'r2', username: 'lerato' }]);
  });

  it('getCommuteContext returns typed context with rank name and budget', async () => {
    const deps = baseDeps();
    deps.repo.getCommuteContext = async () => ({ userId: 'u1', email: 'a@b.com', username: 'lerato', nearestRank: { id: 'r1', name: 'Rustenburg Taxi Rank' }, weeklyBudget: 500 });
    const profile = createCommuteProfile(deps);
    const result = await profile.getCommuteContext();
    expect(result).toEqual({ ok: true, context: { userId: 'u1', email: 'a@b.com', username: 'lerato', nearestRank: { id: 'r1', name: 'Rustenburg Taxi Rank' }, weeklyBudget: 500 } });
  });

  it('getCommuteContext returns unauthenticated when no user', async () => {
    const deps = baseDeps();
    deps.auth.getCurrentUser = async () => null;
    const profile = createCommuteProfile(deps);
    await expect(profile.getCommuteContext()).resolves.toEqual({ ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired });
  });

  it('getCommuteContext returns offline when repo reports offline', async () => {
    const deps = baseDeps();
    deps.repo.getCommuteContext = async () => { throw new Error('offline'); };
    const profile = createCommuteProfile(deps);
    await expect(profile.getCommuteContext()).resolves.toEqual({ ok: false, reason: 'offline', message: messages.profile.offline });
  });

  it('getCommuteContext returns load_error when repo fails', async () => {
    const deps = baseDeps();
    deps.repo.getCommuteContext = async () => { throw new Error('db down'); };
    const profile = createCommuteProfile(deps);
    await expect(profile.getCommuteContext()).resolves.toEqual({ ok: false, reason: 'load_error', message: messages.profile.loadError });
  });

  it('updateCommuteProfile saves normalized payload for current user', async () => {
    const calls: any[] = [];
    const deps = baseDeps();
    deps.repo.updateCommuteProfile = async (userId, updates) => { calls.push({ userId, updates }); };
    const profile = createCommuteProfile(deps);
    await expect(profile.updateCommuteProfile({ username: 'lerato', weeklyBudget: 500 })).resolves.toEqual({ ok: true });
    expect(calls).toEqual([{ userId: 'u1', updates: { username: 'lerato', weeklyBudget: 500 } }]);
  });

  it('updateCommuteProfile returns unauthenticated when no user', async () => {
    const deps = baseDeps();
    deps.auth.getCurrentUser = async () => null;
    const profile = createCommuteProfile(deps);
    await expect(profile.updateCommuteProfile({ weeklyBudget: 10 })).resolves.toEqual({ ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired });
  });

  it('updateCommuteProfile maps offline repo error', async () => {
    const deps = baseDeps();
    deps.repo.updateCommuteProfile = async () => { throw new Error('offline'); };
    const profile = createCommuteProfile(deps);
    await expect(profile.updateCommuteProfile({ weeklyBudget: 10 })).resolves.toEqual({ ok: false, reason: 'offline', message: messages.profile.offline });
  });

  it('updateCommuteProfile returns validation_error for invalid budget', async () => {
    const deps = baseDeps();
    const profile = createCommuteProfile(deps);
    await expect(profile.updateCommuteProfile({ weeklyBudget: Number.NaN as any })).resolves.toEqual({ ok: false, reason: 'validation_error', message: messages.profile.invalidBudget });
  });
});
