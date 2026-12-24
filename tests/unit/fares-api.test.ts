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
      repo: { getCurrentRank: async () => ({ id: 'r1', name: 'Rustenburg Taxi Rank', fuelAlertActive: false }), listFares: async () => [] },
      cache: { read: async () => null, write: async () => {} },
      now: fixedNow,
      isOnline: async () => false,
    });

    const result = await fares.listFaresForCurrentRank();
    expect(result).toEqual({ ok: false, reason: 'offline_no_cache', message: expect.any(String) });
  });
});
