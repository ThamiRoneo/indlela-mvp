import { createJobFeed, type JobFeedRepo, type JobFeedCacheStore } from '../../lib/api/jobs';

const fixedNow = () => new Date('2026-03-01T00:00:00Z').getTime();

const makeJobsRepo = (overrides: Partial<JobFeedRepo> = {}): JobFeedRepo => ({
  getCurrentUser: async () => ({ id: 'user-1' }),
  getCommuteContext: async () => ({ nearestRankId: 'rank-jhb', weeklyBudget: 200 }),
  listJobs: async () => [],
  listFaresForRank: async () => [],
  getJob: async () => null,
  listFaresForRankAndRoute: async () => [],
  ...overrides,
});

const makeCache = (initial?: any): JobFeedCacheStore & { written: any } => {
  const store = { value: initial ?? null as any, written: null as any };
  return {
    get written() { return store.written; },
    read: async () => store.value,
    write: async (value: any) => { store.value = value; store.written = value; },
  } as any;
};

describe('JobFeed module (loadJobFeed)', () => {
  it('returns sorted jobs with net gain and demo estimate rules applied, then caches live result', async () => {
    const cache = makeCache();
    const feed = createJobFeed({
      repo: makeJobsRepo({
        listJobs: async () => [
          { id: 'j1', title: 'Low', company: 'A', wage_zar: 150, location: 'Rustenburg', description: null, source_url: null, rank_id: 'r1', route_id: 'route-1' },
          { id: 'j2', title: 'High', company: 'B', wage_zar: 500, location: 'Rustenburg', description: null, source_url: null, rank_id: 'r1', route_id: 'route-1' },
          { id: 'j3', title: 'JHB Demo', company: 'C', wage_zar: null, location: 'Johannesburg, South Africa', description: null, source_url: null, rank_id: 'r2', route_id: 'route-2' },
        ],
        listFaresForRank: async () => [
          { route_id: 'route-1', amount_zar: 40, created_at: '2026-02-28T00:00:00Z', rank_name: 'Rustenburg Rank' },
        ],
      }),
      cache,
      now: fixedNow,
      isOnline: async () => true,
    });

    const result = await feed.loadJobFeed();

    expect(result).toEqual({
      ok: true,
      source: 'live',
      budget: 200,
      jobs: [
        expect.objectContaining({ id: 'j2', transportCost: 80, netGain: 420, fareSource: 'Rustenburg Rank' }),
        expect.objectContaining({ id: 'j1', transportCost: 80, netGain: 70, fareSource: 'Rustenburg Rank' }),
        expect.objectContaining({ id: 'j3', transportCost: 100, netGain: null, demoTransportEstimate: true, wage_zar: null }),
      ],
    });
    expect(cache.written).toEqual(expect.objectContaining({
      jobs: expect.arrayContaining([expect.objectContaining({ id: 'j2' })]),
    }));
  });

  it('uses real fare over Johannesburg demo estimate and keeps unknown wage/net gain when no fare exists elsewhere', async () => {
    const feed = createJobFeed({
      repo: makeJobsRepo({
        getCommuteContext: async () => ({ nearestRankId: 'rank-jhb', weeklyBudget: null }),
        listJobs: async () => [
          { id: 'jhb-real', title: 'JHB', company: 'X', wage_zar: 500, location: 'Johannesburg', description: null, source_url: null, rank_id: 'r', route_id: 'route-jhb' },
          { id: 'other', title: 'Other', company: 'Y', wage_zar: 500, location: 'Pretoria', description: null, source_url: null, rank_id: 'r', route_id: 'route-other' },
        ],
        listFaresForRank: async () => [
          { route_id: 'route-jhb', amount_zar: 40, created_at: '2026-02-28T00:00:00Z', rank_name: 'JHB Rank' },
        ],
      }),
      cache: makeCache(),
      now: fixedNow,
      isOnline: async () => true,
    });

    const result = await feed.loadJobFeed();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.jobs.find(j => j.id === 'jhb-real')).toEqual(expect.objectContaining({
      transportCost: 80,
      netGain: 420,
      fareSource: 'JHB Rank',
      demoTransportEstimate: false,
    }));
    expect(result.jobs.find(j => j.id === 'other')).toEqual(expect.objectContaining({
      transportCost: null,
      netGain: null,
      demoTransportEstimate: false,
    }));
  });

  it('returns cached feed with source cache when offline and cache is fresh', async () => {
    const feed = createJobFeed({
      repo: makeJobsRepo({ getCommuteContext: async () => ({ nearestRankId: 'rank-jhb', weeklyBudget: 200 }) }),
      cache: makeCache({ jobs: [{ id: 'cached', title: 'Cached', company: 'C', wage_zar: 100, location: 'X', description: null, source_url: null, rank_id: null, route_id: null, transportCost: 20, netGain: 80, demoTransportEstimate: false }], cachedAt: new Date('2026-02-28T00:00:00Z').getTime() }),
      now: fixedNow,
      isOnline: async () => false,
    });

    const result = await feed.loadJobFeed();
    expect(result).toEqual({
      ok: true,
      source: 'cache',
      budget: 200,
      jobs: [expect.objectContaining({ id: 'cached', netGain: 80 })],
    });
  });

  it('returns load_error when offline and no fresh cache exists', async () => {
    const feed = createJobFeed({
      repo: makeJobsRepo(),
      cache: makeCache(null),
      now: fixedNow,
      isOnline: async () => false,
    });

    const result = await feed.loadJobFeed();
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('load_error');
  });

  it('returns unauthenticated when there is no current user', async () => {
    const feed = createJobFeed({
      repo: makeJobsRepo({ getCurrentUser: async () => null }),
      cache: makeCache(),
      now: fixedNow,
      isOnline: async () => true,
    });

    const result = await feed.loadJobFeed();
    expect(result).toEqual({ ok: false, reason: 'unauthenticated', message: expect.any(String) });
  });

  it('loadJob returns cached job with provenance when offline', async () => {
    const feed = createJobFeed({
      repo: makeJobsRepo(),
      cache: makeCache({ jobs: [{ id: 'j1', title: 'Cached', company: 'C', wage_zar: 100, location: 'X', description: null, source_url: null, rank_id: null, route_id: null, transportCost: 20, netGain: 80, demoTransportEstimate: false }], cachedAt: new Date('2026-02-28T00:00:00Z').getTime() }),
      now: fixedNow,
      isOnline: async () => false,
    });

    const result = await feed.loadJob('j1');
    expect(result).toEqual({ ok: true, source: 'cache', job: expect.objectContaining({ id: 'j1', netGain: 80 }) });
  });

  it('loadJob returns not_found when job is missing online', async () => {
    const feed = createJobFeed({
      repo: makeJobsRepo({ getJob: async () => null }),
      cache: makeCache(),
      now: fixedNow,
      isOnline: async () => true,
    });
    const result = await feed.loadJob('missing');
    expect(result).toEqual({ ok: false, reason: 'not_found', message: expect.any(String) });
  });

  it('loadJob returns load_error when offline and no cached job exists', async () => {
    const feed = createJobFeed({
      repo: makeJobsRepo(),
      cache: makeCache(null),
      now: fixedNow,
      isOnline: async () => false,
    });
    const result = await feed.loadJob('j1');
    expect(result).toEqual({ ok: false, reason: 'load_error', message: expect.any(String) });
  });

  it('loadJob warms shared cache on live success', async () => {
    const cache = makeCache({ jobs: [{ id: 'old', title: 'Old', company: 'C', wage_zar: 1, location: 'X', description: null, source_url: null, rank_id: null, route_id: null, transportCost: null, netGain: null, demoTransportEstimate: false }], cachedAt: 1 });
    const feed = createJobFeed({
      repo: makeJobsRepo({ getJob: async () => ({ id: 'j1', title: 'Job', company: 'Co', wage_zar: 100, location: 'Rustenburg', description: null, source_url: null, rank_id: 'r1', route_id: 'route-1' }), listFaresForRankAndRoute: async () => [{ route_id: 'route-1', amount_zar: 10, created_at: '2026-02-28T00:00:00Z', rank_name: 'Rustenburg Rank' }] }),
      cache, now: fixedNow, isOnline: async () => true,
    });
    const result = await feed.loadJob('j1');
    expect(result).toEqual({ ok: true, source: 'live', job: expect.objectContaining({ id: 'j1', title: 'Job' }) });
    expect(cache.written.jobs.some((j: any) => j.id === 'j1')).toBe(true);
    expect(cache.written.jobs.some((j: any) => j.id === 'old')).toBe(true);
  });
});
