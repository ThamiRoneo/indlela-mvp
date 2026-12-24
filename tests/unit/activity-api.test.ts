import { createActivity } from '../../lib/api/activity';

const fixedNow = () => new Date('2026-03-01T00:00:00Z').getTime();
const thirtyDaysAgoIso = '2026-01-30T00:00:00.000Z';

const baseItem = { id: 'a1', type: 'fare_report', description: 'Fare reported.', created_at: '2026-02-28T00:00:00Z' };
const alertItem = { id: 'al1', type: 'alert_received', description: 'Fares may increase soon.', created_at: '2026-02-28T00:00:00Z' };

const makeCache = (initial?: any) => {
  const store = { value: initial ?? null as any, written: null as any, lastRead: null as any, lastWrite: null as any };
  return {
    get written() { return store.written; },
    get lastRead() { return store.lastRead; },
    get lastWrite() { return store.lastWrite; },
    read: async (userId: string, kind: string) => { store.lastRead = { userId, kind }; return store.value; },
    write: async (userId: string, kind: string, value: any) => { store.lastWrite = { userId, kind, value }; store.value = value; store.written = value; },
  };
};

describe('Activity module (#31)', () => {
  describe('listRecentActivity', () => {
    it('returns live recent activity and caches it', async () => {
      const cache = makeCache();
      const repo = { listRecentActivity: jest.fn().mockResolvedValue([baseItem]), listFareAlerts: jest.fn() };
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo,
        cache,
        now: fixedNow,
        isOnline: async () => true,
      });

      const result = await activity.listRecentActivity();

      expect(result).toEqual({ ok: true, items: [baseItem], source: 'live' });
      expect(repo.listRecentActivity).toHaveBeenCalledWith('u1', thirtyDaysAgoIso);
      expect(cache.written).toEqual({ items: [baseItem], cachedAt: fixedNow() });
      expect(cache.lastWrite).toEqual({ userId: 'u1', kind: 'activity', value: { items: [baseItem], cachedAt: fixedNow() } });
    });

    it('returns cached recent activity when offline with fresh cache', async () => {
      const cache = makeCache({ items: [baseItem], cachedAt: new Date('2026-02-28T00:00:00Z').getTime() });
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo: { listRecentActivity: jest.fn(), listFareAlerts: jest.fn() },
        cache,
        now: fixedNow,
        isOnline: async () => false,
      });

      const result = await activity.listRecentActivity();
      expect(result).toEqual({ ok: true, items: [baseItem], source: 'cache' });
      expect(cache.lastRead).toEqual({ userId: 'u1', kind: 'activity' });
    });

    it('returns offline_no_cache when offline without cache', async () => {
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo: { listRecentActivity: jest.fn(), listFareAlerts: jest.fn() },
        cache: makeCache(null),
        now: fixedNow,
        isOnline: async () => false,
      });

      const result = await activity.listRecentActivity();
      expect(result).toEqual({ ok: false, reason: 'offline_no_cache', message: expect.any(String) });
    });

    it('returns unauthenticated when no user', async () => {
      const activity = createActivity({
        auth: { getCurrentUser: async () => null },
        repo: { listRecentActivity: jest.fn(), listFareAlerts: jest.fn() },
        cache: makeCache(),
        now: fixedNow,
        isOnline: async () => true,
      });

      const result = await activity.listRecentActivity();
      expect(result).toEqual({ ok: false, reason: 'unauthenticated', message: expect.any(String) });
    });

    it('returns load_error when repo throws', async () => {
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo: { listRecentActivity: jest.fn().mockRejectedValue(new Error('boom')), listFareAlerts: jest.fn() },
        cache: makeCache(),
        now: fixedNow,
        isOnline: async () => true,
      });

      const result = await activity.listRecentActivity();
      expect(result).toEqual({ ok: false, reason: 'load_error', message: expect.any(String) });
    });
  });

  describe('listFareAlerts', () => {
    it('returns live fare alerts and caches them', async () => {
      const cache = makeCache();
      const repo = { listRecentActivity: jest.fn(), listFareAlerts: jest.fn().mockResolvedValue([alertItem]) };
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo,
        cache,
        now: fixedNow,
        isOnline: async () => true,
      });

      const result = await activity.listFareAlerts();

      expect(result).toEqual({ ok: true, items: [alertItem], source: 'live' });
      expect(repo.listFareAlerts).toHaveBeenCalledWith('u1');
      expect(cache.written).toEqual({ items: [alertItem], cachedAt: fixedNow() });
      expect(cache.lastWrite).toEqual({ userId: 'u1', kind: 'alerts', value: { items: [alertItem], cachedAt: fixedNow() } });
    });

    it('returns cached fare alerts when offline with fresh cache', async () => {
      const cache = makeCache({ items: [alertItem], cachedAt: new Date('2026-02-28T00:00:00Z').getTime() });
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo: { listRecentActivity: jest.fn(), listFareAlerts: jest.fn() },
        cache,
        now: fixedNow,
        isOnline: async () => false,
      });

      const result = await activity.listFareAlerts();
      expect(result).toEqual({ ok: true, items: [alertItem], source: 'cache' });
      expect(cache.lastRead).toEqual({ userId: 'u1', kind: 'alerts' });
    });

    it('returns offline_no_cache when offline without cache', async () => {
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo: { listRecentActivity: jest.fn(), listFareAlerts: jest.fn() },
        cache: makeCache(null),
        now: fixedNow,
        isOnline: async () => false,
      });

      const result = await activity.listFareAlerts();
      expect(result).toEqual({ ok: false, reason: 'offline_no_cache', message: expect.any(String) });
    });

    it('returns unauthenticated when no user', async () => {
      const activity = createActivity({
        auth: { getCurrentUser: async () => null },
        repo: { listRecentActivity: jest.fn(), listFareAlerts: jest.fn() },
        cache: makeCache(),
        now: fixedNow,
        isOnline: async () => true,
      });

      const result = await activity.listFareAlerts();
      expect(result).toEqual({ ok: false, reason: 'unauthenticated', message: expect.any(String) });
    });

    it('returns load_error when repo throws', async () => {
      const activity = createActivity({
        auth: { getCurrentUser: async () => ({ id: 'u1' }) },
        repo: { listRecentActivity: jest.fn(), listFareAlerts: jest.fn().mockRejectedValue(new Error('boom')) },
        cache: makeCache(),
        now: fixedNow,
        isOnline: async () => true,
      });

      const result = await activity.listFareAlerts();
      expect(result).toEqual({ ok: false, reason: 'load_error', message: expect.any(String) });
    });
  });
});
