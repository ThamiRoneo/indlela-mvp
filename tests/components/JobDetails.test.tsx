import renderer, { act } from 'react-test-renderer';
import React from 'react';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));
const mockUseLocalSearchParams = jest.requireMock('expo-router').useLocalSearchParams as jest.Mock;

jest.mock('../../lib/api/jobs', () => {
  const m = jest.requireMock('../../tests/mocks/jobs-api');
  return { loadJob: m.loadJob };
});

import JobDetails from '../../app/job/[id]';
import { loadJob } from '../../lib/api/jobs';
import { messages } from '../../lib/messages';

const mount = (element: React.ReactElement) => { let tree: any; act(() => { tree = renderer.create(element); }); return tree; };
const flush = () => act(async () => {});
const toJson = (tree: any) => JSON.stringify(tree.toJSON());

const job = {
  id: 'j1',
  title: 'Retail Assistant',
  company: 'Shoprite',
  wage_zar: 150,
  location: 'Rustenburg CBD',
  description: 'Entry-level retail position.',
  source_url: null,
  rank_id: 'r1',
  route_id: 'rt1',
  transportCost: 90,
  netGain: 60,
  stale: false,
  daysAgo: 2,
  fareSource: 'Rustenburg Taxi Rank → Johannesburg Park Station',
};

describe('T-S8 Job Details', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (loadJob as jest.Mock).mockResolvedValue({ ok: true, source: 'live', job });
    mockUseLocalSearchParams.mockReturnValue({});
  });

  it('T-S8-1: full job details + transport breakdown; fare source, staleness, net gain', async () => {
    const tree = mount(<JobDetails jobId="j1" />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain('Retail Assistant');
    expect(json).toContain('Shoprite');
    expect(json).toContain('150');
    expect(json).toContain('90');
    expect(json).toContain('60');
    expect(json).toContain('Rustenburg Taxi Rank');
    expect(json).not.toContain('Offline — displaying cached job details');
  });

  it('labels the Johannesburg UI-only return estimate and leaves missing wage/net gain unknown', async () => {
    (loadJob as jest.Mock).mockResolvedValue({
      ok: true, source: 'live',
      job: { ...job, title: 'Johannesburg Marketeer', company: 'Red Bull', wage_zar: null, location: 'Johannesburg, South Africa', transportCost: 100, netGain: null, fareSource: undefined, demoTransportEstimate: true },
    });
    const tree = mount(<JobDetails jobId="job-demo" />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain('100');
    expect(json).toContain(' (return)');
    expect(json).toContain('Demo estimate — not a reported fare');
    expect(json).toContain(messages.jobs.wageUnknown);
    expect(json).toContain(messages.jobs.netGainUnknown);
    expect(json).not.toContain('Fare source');
  });

  it('T-S8-2: error shows details error message plus Retry', async () => {
    (loadJob as jest.Mock).mockResolvedValue({ ok: false, reason: 'load_error', message: messages.jobs.detailsError });
    const tree = mount(<JobDetails jobId="j1" />);
    await flush();
    expect(toJson(tree)).toContain(messages.jobs.detailsError);
    expect(toJson(tree)).toContain('Retry');
  });

  it('keeps missing wage, location, rank, route and fare values unknown', async () => {
    (loadJob as jest.Mock).mockResolvedValue({ ok: true, source: 'live', job: { ...job, wage_zar: null, location: null, rank_id: null, route_id: null, transportCost: null, netGain: null, fareSource: undefined } });
    const tree = mount(<JobDetails jobId="j1" />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain('Wage not provided');
    expect(json).toContain('Location not provided');
    expect(json).toContain('Nearest rank not available');
    expect(json).toContain('Route not available');
    expect(json).not.toContain('R0');
    expect(json).not.toContain('Rustenburg');
  });

  it('loads the job id from the Expo Router route parameter', async () => {
    mockUseLocalSearchParams.mockReturnValue({ id: 'route-job-42' });
    const tree = mount(<JobDetails />);
    await flush();
    expect(loadJob).toHaveBeenCalledWith('route-job-42');
    expect(toJson(tree)).toContain('Retail Assistant');
  });

  it('T-S8-3: cached provenance shows banner and renders cached job data', async () => {
    (loadJob as jest.Mock).mockResolvedValue({ ok: true, source: 'cache', job: { ...job, transportCost: null, netGain: null } });
    const tree = mount(<JobDetails jobId="j1" />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain('Offline — displaying cached job details');
    expect(json).toContain(messages.jobs.transportUnknown);
    expect(json).toContain('Retail Assistant');
    expect(json).toContain('Shoprite');
  });

  it('T-F5-4/T-S8-4: live result does not show cached banner even if transport unknown', async () => {
    (loadJob as jest.Mock).mockResolvedValue({ ok: true, source: 'live', job: { ...job, transportCost: null, netGain: null } });
    const tree = mount(<JobDetails jobId="j1" />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain(messages.jobs.transportUnknown);
    expect(json).not.toContain('Offline — displaying cached job details');
  });

  it('T-S8-2b: not_found shows clear error state with Retry and no cached banner', async () => {
    (loadJob as jest.Mock).mockResolvedValue({ ok: false, reason: 'not_found', message: messages.jobs.detailsError });
    const tree = mount(<JobDetails jobId="missing" />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain(messages.jobs.detailsError);
    expect(json).toContain('Retry');
    expect(json).not.toContain('Offline — displaying cached job details');
  });
});
