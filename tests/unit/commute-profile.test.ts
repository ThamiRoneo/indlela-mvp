jest.mock('expo-location', () => ({ Accuracy: { Balanced: 3 }, requestForegroundPermissionsAsync: jest.fn(), getCurrentPositionAsync: jest.fn() }));
jest.mock('../../lib/supabase', () => ({ supabase: { auth: { getUser: jest.fn() }, from: jest.fn(), functions: { invoke: jest.fn() } } }));
import { createCommuteProfile } from '../../lib/api/commuteProfile';

const ranks = [
  { id: 'r1', name: 'Rustenburg Taxi Rank' },
  { id: 'r2', name: 'Johannesburg Park Station Taxi Rank' },
];

describe('CommuteProfile module (#23)', () => {
  it('lists ranks and resolves nearest rank from location', async () => {
    const profile = createCommuteProfile({
      auth: { getCurrentUser: async () => ({ id: 'u1', email: 'a@b.com' }) },
      repo: {
        listRanks: async () => ranks,
        getCommuteContext: async () => ({ userId: 'u1', email: 'a@b.com', username: null, nearestRank: null, weeklyBudget: null }),
        setNearestRank: async () => {},
        updateCommuteProfile: async () => {},
      },
      location: {
        requestPermission: async () => 'granted',
        getCurrentPosition: async () => ({ lat: -26.2, lon: 28.0 }),
      },
      resolver: { resolveNearestRank: async () => ({ nearestRankId: 'r2' }) },
    });

    const listed = await profile.listRanks();
    expect(listed).toEqual({ ok: true, ranks });

    const resolved = await profile.resolveNearestRank(ranks);
    expect(resolved).toEqual({ ok: true, rank: ranks[1], message: expect.stringContaining('Johannesburg Park Station Taxi Rank') });
  });

  it('falls back to Johannesburg demo rank when permission denied', async () => {
    const profile = createCommuteProfile({
      auth: { getCurrentUser: async () => ({ id: 'u1', email: 'a@b.com' }) },
      repo: {
        listRanks: async () => ranks,
        getCommuteContext: async () => ({ userId: 'u1', email: 'a@b.com', username: null, nearestRank: null, weeklyBudget: null }),
        setNearestRank: async () => {},
        updateCommuteProfile: async () => {},
      },
      location: {
        requestPermission: async () => 'denied',
        getCurrentPosition: async () => ({ lat: 0, lon: 0 }),
      },
      resolver: { resolveNearestRank: async () => ({ nearestRankId: null }) },
    });

    const resolved = await profile.resolveNearestRank(ranks);
    expect(resolved.ok).toBe(false);
    if (resolved.ok) return;
    expect(resolved.reason).toBe('permission_denied');
    expect(resolved.rank).toEqual(ranks[1]);
    expect(resolved.message).toContain('Johannesburg demo rank');
  });

  it('sets nearest rank for current user', async () => {
    const calls: any[] = [];
    const profile = createCommuteProfile({
      auth: { getCurrentUser: async () => ({ id: 'u1', email: 'a@b.com' }) },
      repo: {
        listRanks: async () => ranks,
        getCommuteContext: async () => ({ userId: 'u1', email: 'a@b.com', username: null, nearestRank: null, weeklyBudget: null }),
        setNearestRank: async (userId, rankId, username) => { calls.push({ userId, rankId, username }); },
        updateCommuteProfile: async () => {},
      },
      location: { requestPermission: async () => 'granted', getCurrentPosition: async () => ({ lat: 0, lon: 0 }) },
      resolver: { resolveNearestRank: async () => ({ nearestRankId: null }) },
    });

    const result = await profile.setNearestRank('r2', 'lerato');
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([{ userId: 'u1', rankId: 'r2', username: 'lerato' }]);
  });
});
