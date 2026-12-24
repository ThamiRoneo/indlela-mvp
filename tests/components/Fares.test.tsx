import renderer, { act } from 'react-test-renderer';
import React from 'react';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
const mockRouterPush = jest.requireMock('expo-router').router.push as jest.Mock;

jest.mock('../../lib/api/fares', () => ({
  listFaresForCurrentRank: jest.fn(),
  viewFares: jest.fn(),
  getCachedFares: jest.fn(),
  reportFare: jest.fn(),
  viewFareAlerts: jest.fn(),
}));

import Fares from '../../app/(tabs)/fares';
import { listFaresForCurrentRank } from '../../lib/api/fares';
import { messages } from '../../lib/messages';
import { EmptyState } from '../../components/EmptyState';

const mount = (element: React.ReactElement) => { let tree: any; act(() => { tree = renderer.create(element); }); return tree; };
const flush = () => act(async () => {});
const toJson = (tree: any) => JSON.stringify(tree.toJSON());

describe('T-US4 / T-S5 Fares', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({ ok: true, rankName: 'Rustenburg Taxi Rank', reports: [], source: 'live', fuelAlertActive: false });
  });

  it('T-US4-1: fares shown with staleness', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({
      ok: true, rankName: 'Rustenburg Taxi Rank', source: 'live', fuelAlertActive: false,
      reports: [{ id: 'f1', route_id: 'rt1', destination: 'Johannesburg Park Station', amount_zar: 180, created_at: new Date().toISOString(), stale: false, days_ago: 0 }],
    });
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain('Johannesburg Park Station');
    expect(toJson(tree)).toContain('180');
  });

  it('T-BR2-2: stale fare shows "Last reported X days ago (stale)"', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({
      ok: true, rankName: 'Rustenburg Taxi Rank', source: 'live', fuelAlertActive: false,
      reports: [{ id: 'f1', route_id: 'rt1', destination: 'Pretoria CBD', amount_zar: 150, created_at: '2026-01-01T00:00:00Z', stale: true, days_ago: 20 }],
    });
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain(messages.fares.stale(20));
  });

  it('T-BR7-1: fuel-aware alert banner shown when rank fuel_alert_active', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({ ok: true, rankName: 'Rustenburg Taxi Rank', reports: [], source: 'live', fuelAlertActive: true });
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain(messages.alerts.fuelIncrease);
  });

  it('T-S5-1: empty → "No fares reported..." + "Report fare"', async () => {
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain(messages.fares.empty);
    expect(toJson(tree)).toContain('Report fare');
  });

  it('T-S5-6: Report a fare CTA opens the existing Report Fare screen', async () => {
    const tree = mount(<Fares />);
    await flush();
    const emptyState = tree.root.findByType(EmptyState);
    expect(emptyState.props.actionLabel).toBe('+ Report fare');
    act(() => { emptyState.props.onAction(); });
    expect(mockRouterPush).toHaveBeenCalledWith('/(tabs)/report-fare');
  });

  it('T-S5-2: error shows load error message and Retry', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({ ok: false, reason: 'load_error', message: messages.fares.loadError });
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain(messages.fares.loadError);
    expect(toJson(tree)).toContain('Retry');
  });

  it('T-S5-3/T-S5-5: offline, no cache → "No cached fares available..."', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline_no_cache', message: messages.fares.offlineNoCache });
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain(messages.fares.offlineNoCache);
  });

  it('T-S5-3/T-S5-4: offline with cache → "Offline - showing cached fares"', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({
      ok: true, rankName: 'Rustenburg Taxi Rank', source: 'cache', fuelAlertActive: false,
      reports: [{ id: 'f1', route_id: 'rt1', destination: 'Brits', amount_zar: 45, created_at: new Date().toISOString(), stale: false, days_ago: 0 }],
    });
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain(messages.fares.offlineCached);
    expect(toJson(tree)).toContain('Brits');
  });
});
