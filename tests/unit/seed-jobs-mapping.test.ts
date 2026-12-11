import {
  mapYubHubJobToJobListing,
  safeUrl,
  stripHtml,
  truncate,
  YUBHUB_ATTRIBUTION,
} from '../../supabase/functions/seed-jobs/mapping';

describe('YubHub job mapping', () => {
  it('maps a full YubHub job into job_listings', () => {
    const row = mapYubHubJobToJobListing(
      {
        id: 'job_123',
        title: 'Warehouse Packer',
        company: 'Logistics Co.',
        location: 'Rustenburg, South Africa',
        description: '<p>Warehouse packing role.</p><script>evil()</script>',
        salary_min: 180,
        salary_max: 220,
        salary_currency: 'ZAR',
        salary_period: 'day',
        source_url: 'https://example.com/apply',
        expired_at: 1798732800000,
      },
      { rankId: '97d5f35c-4c1e-419a-a72f-cfede6d6a51c' },
    );

    expect(row).toEqual({
      title: 'Warehouse Packer',
      company: 'Logistics Co.',
      wage_zar: 180,
      location: 'Rustenburg, South Africa',
      description: `Warehouse packing role.\n\n${YUBHUB_ATTRIBUTION}`,
      source_url: 'https://example.com/apply',
      rank_id: '97d5f35c-4c1e-419a-a72f-cfede6d6a51c',
      route_id: null,
      expires_at: '2026-12-31T16:00:00.000Z',
      external_id: 'yubhub:job_123',
    });
  });

  it('preserves missing Johannesburg salary as unknown', () => {
    const row = mapYubHubJobToJobListing(
      {
        id: 'red-bull-2027',
        title: '2027 Red Bull Student Marketeer - Johannesburg',
        company: 'Red Bull',
        location: 'Johannesburg, South Africa',
      },
      { rankId: 'johannesburg-rank-id' },
    );

    expect(row?.wage_zar).toBeNull();
    expect(row?.rank_id).toBe('johannesburg-rank-id');
  });

  it('rejects jobs without id or title', () => {
    expect(mapYubHubJobToJobListing({ title: 'No id' })).toBeNull();
    expect(mapYubHubJobToJobListing({ id: 'x', title: ' ' })).toBeNull();
  });

  it('does not map salaries that are not ZAR daily', () => {
    expect(
      mapYubHubJobToJobListing({ id: 'a', title: 'A', salary_min: 100, salary_currency: 'ZAR', salary_period: 'year' })
        ?.wage_zar,
    ).toBeNull();
    expect(
      mapYubHubJobToJobListing({ id: 'a', title: 'A', salary_min: 100, salary_currency: 'CAD', salary_period: 'day' })
        ?.wage_zar,
    ).toBeNull();
  });

  it('truncates to schema lengths and appends attribution within limit', () => {
    const row = mapYubHubJobToJobListing({ id: 'a', title: 'x'.repeat(500), description: 'y'.repeat(5000) });
    expect(row?.title.length).toBe(200);
    expect(row?.description?.length).toBeLessThanOrEqual(2000);
    expect(row?.description?.endsWith(YUBHUB_ATTRIBUTION)).toBe(true);
  });
});

describe('helpers', () => {
  it('strips HTML tags and scripts', () => {
    expect(stripHtml('<p>Hello <b>world</b></p><script>x</script>')).toBe('Hello world');
  });

  it('only allows http/https URLs', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('not a url')).toBeNull();
    expect(safeUrl('https://example.com')).toBe('https://example.com/');
  });

  it('truncates safely', () => {
    expect(truncate('abc', 2)).toBe('ab');
    expect(truncate('abc', 0)).toBe('');
  });
});
