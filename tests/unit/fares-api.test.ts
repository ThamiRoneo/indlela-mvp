import { createFares } from '../../lib/api/fares';

const fixedNow = () => new Date('2026-03-01T00:00:00Z').getTime();

describe('Fares module (#25)', () => {
  it('lists latest fare per route with live source and caches result', async () => {
    const cache = { written: null as any, read: async () => null, write: async (_rankId: string, v: any) => { cache.written = v; } };
    const fares = createFares({
      auth: { getCurrentUser: async () => ({ id: 'u1' }) },
      repo: {
        getCurrentRank: async () => ({ id: 'r1', name: 'Rustenburg Taxi Rank', fuelAlertActive: true }),
        listFares: async () => [
          { id: 'f2', route_id: 'rt1', destination: 'Brits', amount_zar: 50, created_at: '2026-02-28T00:00:00Z' },
          { id: 'f1', route_id: 'rt1', destination: 'Brits', amount_zar: 45, created_at: '2026-02-20T00:00:00Z' },
        ],
        listRanks: async () => [],
        listRoutes: async () => [],
        submitFare: async () => ({ error: null }),
      },
      cache,
      now: fixedNow,
      isOnline: async () => true,
    });

    const result = await fares.listFaresForCurrentRank();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.source).toBe('live');
    expect(result.rankName).toBe('Rustenburg Taxi Rank');
    expect(result.fuelAlertActive).toBe(true);
    expect(result.reports).toHaveLength(1);
    expect(result.reports[0]).toEqual(expect.objectContaining({ route_id: 'rt1', amount_zar: 50, stale: false, days_ago: 1 }));
    expect(cache.written).toEqual(expect.objectContaining({ rankName: 'Rustenburg Taxi Rank' }));
  });

  it('returns cached fares when offline', async () => {
    const fares = createFares({
      auth: { getCurrentUser: async () => ({ id: 'u1' }) },
      repo: {
        getCurrentRank: async () => ({ id: 'r1', name: 'Rustenburg Taxi Rank', fuelAlertActive: false }),
        listFares: async () => [],
        listRanks: async () => [],
        listRoutes: async () => [],
        submitFare: async () => ({ error: null }),
      },
      cache: { read: async () => ({ rankName: 'Rustenburg Taxi Rank', reports: [{ id: 'f1', route_id: 'rt1', destination: 'Brits', amount_zar: 45, created_at: '2026-02-28T00:00:00Z', stale: false, days_ago: 1 }], cachedAt: new Date('2026-02-28T00:00:00Z').getTime() }), write: async () => {} },
      now: fixedNow,
      isOnline: async () => false,
    });

    const result = await fares.listFaresForCurrentRank();
    expect(result).toEqual(expect.objectContaining({ ok: true, source: 'cache', rankName: 'Rustenburg Taxi Rank' }));
  });

  it('returns offline_no_cache when offline and no cache', async () => {
    const fares = createFares({
      auth: { getCurrentUser: async () => ({ id: 'u1' }) },
      repo: { getCurrentRank: async () => ({ id: 'r1', name: 'Rustenburg Taxi Rank', fuelAlertActive: false }), listFares: async () => [], listRanks: async () => [], listRoutes: async () => [], submitFare: async () => ({ error: null }) },
      cache: { read: async () => null, write: async () => {} },
      now: fixedNow,
      isOnline: async () => false,
    });

    const result = await fares.listFaresForCurrentRank();
    expect(result).toEqual({ ok: false, reason: 'offline_no_cache', message: expect.any(String) });
  });

  it('getReportForm loads ranks and routes via module', async () => {
    const fares = createFares({
      auth: { getCurrentUser: async () => ({ id: 'u1' }) },
      repo: { getCurrentRank: async () => null, listFares: async () => [], listRanks: async () => [{ id: 'r1', name: 'Rank A' }], listRoutes: async (rankId: string) => rankId === 'r1' ? [{ id: 'rt1', destination: 'CBD' }] : [], submitFare: async () => ({ error: null }) },
      cache: { read: async () => null, write: async () => {} },
      now: fixedNow,
      isOnline: async () => true,
    });
    await expect(fares.getReportForm()).resolves.toEqual({ ok: true, ranks: [{ id: 'r1', name: 'Rank A' }], routes: [] });
    await expect(fares.getReportForm('r1')).resolves.toEqual({ ok: true, ranks: [], routes: [{ id: 'rt1', destination: 'CBD' }] });
  });

  it('getReportForm returns offline/load_error typed outcomes', async () => {
    const offline = createFares({
      auth: { getCurrentUser: async () => ({ id: 'u1' }) },
      repo: { getCurrentRank: async () => null, listFares: async () => [], listRanks: async () => [], listRoutes: async () => [], submitFare: async () => ({ error: null }) },
      cache: { read: async () => null, write: async () => {} }, now: fixedNow, isOnline: async () => false,
    });
    await expect(offline.getReportForm()).resolves.toEqual({ ok: false, reason: 'offline', message: expect.any(String) });

    const failing = createFares({
      auth: { getCurrentUser: async () => ({ id: 'u1' }) },
      repo: { getCurrentRank: async () => null, listFares: async () => [], listRanks: async () => { throw new Error('boom'); }, listRoutes: async () => [], submitFare: async () => ({ error: null }) },
      cache: { read: async () => null, write: async () => {} }, now: fixedNow, isOnline: async () => true,
    });
    await expect(failing.getReportForm()).resolves.toEqual({ ok: false, reason: 'load_error', message: expect.any(String) });
  });

  it('submitReport maps typed outcomes', async () => {
    const baseRepo = { getCurrentRank: async () => null, listFares: async () => [], listRanks: async () => [], listRoutes: async () => [] };
    const ok = createFares({ auth: { getCurrentUser: async () => ({ id: 'u1' }) }, repo: { ...baseRepo, submitFare: async () => ({ error: null }) }, cache: { read: async () => null, write: async () => {} }, now: fixedNow, isOnline: async () => true });
    await expect(ok.submitReport({ rankId: 'r1', routeId: 'rt1', amountZar: 20, routeLabel: 'CBD' })).resolves.toEqual({ ok: true, route: 'CBD' });

    const offline = createFares({ auth: { getCurrentUser: async () => ({ id: 'u1' }) }, repo: { ...baseRepo, submitFare: async () => ({ error: null }) }, cache: { read: async () => null, write: async () => {} }, now: fixedNow, isOnline: async () => false });
    await expect(offline.submitReport({ rankId: 'r1', routeId: 'rt1', amountZar: 20, routeLabel: 'CBD' })).resolves.toEqual({ ok: false, reason: 'offline', message: expect.any(String) });

    const invalid = createFares({ auth: { getCurrentUser: async () => ({ id: 'u1' }) }, repo: { ...baseRepo, submitFare: async () => ({ error: null }) }, cache: { read: async () => null, write: async () => {} }, now: fixedNow, isOnline: async () => true });
    await expect(invalid.submitReport({ rankId: 'r1', routeId: 'rt1', amountZar: 0, routeLabel: 'CBD' })).resolves.toEqual({ ok: false, reason: 'validation_error', message: expect.any(String) });

    const limited = createFares({ auth: { getCurrentUser: async () => ({ id: 'u1' }) }, repo: { ...baseRepo, submitFare: async () => ({ error: { code: 'rate_limit', message: 'rate limit exceeded' } }) }, cache: { read: async () => null, write: async () => {} }, now: fixedNow, isOnline: async () => true });
    await expect(limited.submitReport({ rankId: 'r1', routeId: 'rt1', amountZar: 20, routeLabel: 'CBD' })).resolves.toEqual({ ok: false, reason: 'daily_limit', message: expect.any(String) });

    const failed = createFares({ auth: { getCurrentUser: async () => ({ id: 'u1' }) }, repo: { ...baseRepo, submitFare: async () => ({ error: { message: 'db' } }) }, cache: { read: async () => null, write: async () => {} }, now: fixedNow, isOnline: async () => true });
    await expect(failed.submitReport({ rankId: 'r1', routeId: 'rt1', amountZar: 20, routeLabel: 'CBD' })).resolves.toEqual({ ok: false, reason: 'submit_error', message: expect.any(String) });
  });
});
