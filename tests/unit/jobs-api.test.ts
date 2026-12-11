import { viewJobFeed } from '../../lib/api/jobs';

jest.mock('../../lib/supabase', () => {
  const { SupabaseClient } = jest.requireMock('../../tests/mocks/supabase');
  return { supabase: SupabaseClient };
});

const { SupabaseClient: mockSupabase } = jest.requireMock('../../tests/mocks/supabase');

const createQuery = (result: unknown) => {
  const query: any = {
    select: jest.fn(() => query),
    eq: jest.fn(() => query),
    or: jest.fn(() => query),
    order: jest.fn(() => query),
    limit: jest.fn(() => query),
    single: jest.fn(async () => result),
    then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return query;
};

describe('viewJobFeed Johannesburg demo transport estimate', () => {
  const johannesburgJob = {
    id: 'job-jhb',
    title: 'Student Marketeer',
    company: 'Red Bull',
    wage_zar: null,
    location: 'Johannesburg, South Africa',
    description: null,
    source_url: null,
    rank_id: 'johannesburg-rank',
    route_id: 'johannesburg-route',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockSupabase.auth.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mockSupabase.from.mockImplementation((table: string) => {
      if (table === 'users') return createQuery({ data: { nearest_rank_id: 'johannesburg-rank' }, error: null });
      if (table === 'job_listings') return createQuery({ data: [johannesburgJob], error: null });
      if (table === 'fare_reports') return createQuery({ data: [], error: null });
      throw new Error(`Unexpected table: ${table}`);
    });
  });

  it('uses a clearly marked R100 return estimate for Johannesburg without a fare report and leaves unknown wage/net gain unknown', async () => {
    const { data, error } = await viewJobFeed();

    expect(error).toBeNull();
    expect(data).toEqual([
      expect.objectContaining({
        id: 'job-jhb',
        wage_zar: null,
        transportCost: 100,
        netGain: null,
        demoTransportEstimate: true,
      }),
    ]);
    expect(data?.[0]).not.toHaveProperty('fareSource');
  });

  it('prefers a real community fare over the demo estimate', async () => {
    mockSupabase.from.mockImplementation((table: string) => {
      if (table === 'users') return createQuery({ data: { nearest_rank_id: 'johannesburg-rank' }, error: null });
      if (table === 'job_listings') return createQuery({ data: [{ ...johannesburgJob, wage_zar: 500 }], error: null });
      if (table === 'fare_reports') {
        return createQuery({
          data: [{ route_id: 'johannesburg-route', amount_zar: 40, created_at: new Date().toISOString(), ranks: { name: 'Johannesburg Park Station Taxi Rank' } }],
          error: null,
        });
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const { data } = await viewJobFeed();

    expect(data?.[0]).toEqual(expect.objectContaining({
      transportCost: 80,
      netGain: 420,
      fareSource: 'Johannesburg Park Station Taxi Rank',
    }));
    expect(data?.[0]).not.toHaveProperty('demoTransportEstimate');
  });

  it('does not apply the Johannesburg estimate to jobs in other cities', async () => {
    mockSupabase.from.mockImplementation((table: string) => {
      if (table === 'users') return createQuery({ data: { nearest_rank_id: 'johannesburg-rank' }, error: null });
      if (table === 'job_listings') return createQuery({ data: [{ ...johannesburgJob, location: 'Rustenburg, South Africa' }], error: null });
      if (table === 'fare_reports') return createQuery({ data: [], error: null });
      throw new Error(`Unexpected table: ${table}`);
    });

    const { data } = await viewJobFeed();

    expect(data?.[0]).toEqual(expect.objectContaining({
      transportCost: null,
      netGain: null,
      demoTransportEstimate: false,
    }));
  });
});
