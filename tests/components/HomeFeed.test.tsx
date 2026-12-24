import renderer, { act } from 'react-test-renderer';
import React from 'react';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
}));

const mockRouterPush = jest.requireMock('expo-router').router.push as jest.Mock;
import { Toggle } from '../../components/Toggle';
import { FilterChip } from '../../components/FilterChip';

jest.mock('../../lib/api/jobs', () => {
  const m = jest.requireMock('../../tests/mocks/jobs-api');
  return {
    loadJobFeed: m.loadJobFeed,
    viewJobFeed: m.viewJobFeed,
    viewJobDetails: m.viewJobDetails,
    submitApplication: m.submitApplication,
  };
});

import HomeFeed from '../../app/(tabs)/index';
import { loadJobFeed } from '../../lib/api/jobs';
import { messages } from '../../lib/messages';

const mount = (element: React.ReactElement) => {
  let tree: any;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
};
const flush = () => act(async () => {});
const toJson = (tree: any) => JSON.stringify(tree.toJSON());

const jobs = [
  { id: 'j1', title: 'Retail Assistant', company: 'Shoprite', wage_zar: 150, transportCost: 90, netGain: 60 },
  { id: 'j2', title: 'Call Centre Agent', company: 'Teleperformance', wage_zar: 250, transportCost: 300, netGain: -50 },
  { id: 'j3', title: 'Warehouse Packer', company: 'Logistics Co.', wage_zar: 180, transportCost: 90, netGain: 90 },
];

describe('T-US6 / T-S7 Home Feed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (loadJobFeed as jest.Mock).mockResolvedValue({ ok: true, jobs: [], budget: null, source: 'live' });
  });

  it('T-US6-1: jobs sorted by Net Gain (highest first), each card shows wage, transport cost, net gain', async () => {
    // Module owns sort; screen renders in returned order.
    const sorted = [jobs[2], jobs[0], jobs[1]];
    (loadJobFeed as jest.Mock).mockResolvedValue({ ok: true, jobs: sorted, budget: null, source: 'live' });

    const tree = mount(<HomeFeed />);
    await flush();

    const json = toJson(tree);
    expect(json.indexOf('Warehouse Packer')).toBeLessThan(json.indexOf('Retail Assistant'));
    expect(json).toContain('150');
    expect(json).toContain('90');
    expect(json).toContain('60');
  });

  it('T-US6-2: toggle "Jobs I can afford this week" filters correctly', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({ ok: true, jobs, budget: null, source: 'live' });

    const tree = mount(<HomeFeed />);
    await flush();

    let json = toJson(tree);
    expect(json).toContain('Call Centre Agent');

    const toggle = tree.root.findByType(Toggle);
    expect(toggle.props.label).toBe(messages.jobs.affordabilityToggle);
    act(() => { toggle.props.onChange(true); });
    await flush();

    json = toJson(tree);
    expect(json).not.toContain('Call Centre Agent');
    expect(json).toContain('Warehouse Packer');
    expect(json).toContain('Retail Assistant');
  });

  it('T-US6-3: empty → "No jobs available..." or "No affordable jobs..."', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({ ok: true, jobs: [], budget: null, source: 'live' });

    const tree = mount(<HomeFeed />);
    await flush();

    expect(toJson(tree)).toContain(messages.jobs.empty);
  });

  it('T-S7-1: loading spinner; error shows message + Retry', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({ ok: false, reason: 'load_error', message: messages.jobs.loadError });

    const tree = mount(<HomeFeed />);
    await flush();

    expect(toJson(tree)).toContain(messages.jobs.loadError);
    expect(toJson(tree)).toContain('Retry');
  });

  it('T-S7-2: jobs with unknown transport cost show "Transport cost unknown"', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'live',
      budget: null,
      jobs: [{ id: 'j1', title: 'Job X', company: 'Co', wage_zar: 150, transportCost: null, netGain: null }],
    });

    const tree = mount(<HomeFeed />);
    await flush();

    expect(toJson(tree)).toContain(messages.jobs.transportUnknown);
  });

  it('T-F5-3/T-S7-3: offline → cached jobs + "Offline - showing cached jobs" banner only for cache provenance', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'cache',
      budget: null,
      jobs: [{ id: 'j1', title: 'Cached Job', company: 'Co', wage_zar: 150, transportCost: 90, netGain: 60 }],
    });

    const tree = mount(<HomeFeed />);
    await flush();

    const json = toJson(tree);
    expect(json).toContain(messages.jobs.offlineCached);
    expect(json).toContain('Cached Job');
  });

  it('T-S7-4: uses shared Toggle and FilterChip components with the design labels', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({ ok: true, source: 'live', budget: null, jobs });

    const tree = mount(<HomeFeed />);
    await flush();

    const toggle = tree.root.findByType(Toggle);
    expect(toggle.props.label).toBe(messages.jobs.affordabilityToggle);
    const chips = tree.root.findAllByType(FilterChip);
    expect(chips.map((chip: { props: { label: string } }) => chip.props.label)).toEqual([
      messages.jobs.filterAll,
      messages.jobs.filterAffordable,
      messages.jobs.filterHighNetGain,
    ]);
    expect(toJson(tree)).toContain(messages.jobs.sortedByNetGain);
  });

  it('T-S7-6: Adjust Weekly Budget CTA opens the existing Profile screen', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'live',
      budget: null,
      jobs: [{ id: 'j1', title: 'Expensive Job', company: 'Co', wage_zar: 100, transportCost: 300, netGain: -200 }],
    });

    const tree = mount(<HomeFeed />);
    await flush();

    const affordableChip = tree.root.findAllByType(FilterChip)[1];
    act(() => { affordableChip.props.onPress(); });
    await flush();

    const button = tree.root.findByProps({ accessibilityLabel: 'Adjust Weekly Budget' });
    act(() => { button.props.onPress(); });

    expect(mockRouterPush).toHaveBeenCalledWith('/(tabs)/profile');
  });

  it('T-S7-7: Report Current Fares CTA opens the existing Report Fare screen', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'live',
      budget: null,
      jobs: [{ id: 'j1', title: 'Expensive Job', company: 'Co', wage_zar: 100, transportCost: 300, netGain: -200 }],
    });

    const tree = mount(<HomeFeed />);
    await flush();

    const affordableChip = tree.root.findAllByType(FilterChip)[1];
    act(() => { affordableChip.props.onPress(); });
    await flush();

    const button = tree.root.findByProps({ accessibilityLabel: 'Report Current Fares' });
    act(() => { button.props.onPress(); });

    expect(mockRouterPush).toHaveBeenCalledWith('/(tabs)/report-fare');
  });

  it('T-S7-5: High net gain chip keeps only jobs with positive net gain', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({ ok: true, source: 'live', budget: null, jobs });

    const tree = mount(<HomeFeed />);
    await flush();

    const highNetGainChip = tree.root.findAllByType(FilterChip)[2];
    act(() => { highNetGainChip.props.onPress(); });
    await flush();

    const json = toJson(tree);
    expect(json).not.toContain('Call Centre Agent');
    expect(json).toContain('Warehouse Packer');
    expect(json).toContain('Retail Assistant');
  });

  it('labels Johannesburg UI-only transport estimates and keeps the wage unknown', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'live',
      budget: null,
      jobs: [{
        id: 'job-demo',
        title: 'Johannesburg Marketeer',
        company: 'Red Bull',
        wage_zar: null,
        transportCost: 100,
        netGain: null,
        demoTransportEstimate: true,
      }],
    });

    const tree = mount(<HomeFeed />);
    await flush();

    const json = toJson(tree);
    expect(json).toContain('100');
    expect(json).toContain(' estimate');
    expect(json).toContain('Demo estimate — not a reported fare');
    expect(json).toContain(messages.jobs.wageUnknown);
    expect(json).not.toContain('NET GAIN');
  });

  it('opens the selected job details route from its card action', async () => {
    (loadJobFeed as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'live',
      budget: null,
      jobs: [{ id: 'job-42', title: 'Johannesburg Marketeer', company: 'Red Bull', transportCost: 70, netGain: null }],
    });

    const tree = mount(<HomeFeed />);
    await flush();

    const action = tree.root.findByProps({ accessibilityLabel: 'View details for Johannesburg Marketeer' });
    act(() => { action.props.onPress(); });

    expect(mockRouterPush).toHaveBeenCalledWith({ pathname: '/job/[id]', params: { id: 'job-42' } });
  });
});
