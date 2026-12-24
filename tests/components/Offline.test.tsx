import renderer, { act } from 'react-test-renderer';
import React from 'react';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('../../lib/api/fares', () => {
  const m = jest.requireMock('../../tests/mocks/fares-api');
  return { ...m };
});

import Fares from '../../app/(tabs)/fares';
import { listFaresForCurrentRank } from '../../lib/api/fares';
import { messages } from '../../lib/messages';

const mount = (element: React.ReactElement) => { let tree: any; act(() => { tree = renderer.create(element); }); return tree; };
const flush = () => act(async () => {});
const toJson = (tree: any) => JSON.stringify(tree.toJSON());

describe('T-US9-1 Offline cached fares with staleness indicator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({ ok: true, rankName: 'Rustenburg Taxi Rank', reports: [], source: 'live', fuelAlertActive: false });
  });

  it('offline mode shows cached fares with staleness indicator', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({
      ok: true, rankName: 'Rustenburg Taxi Rank', source: 'cache', fuelAlertActive: false,
      reports: [
        { id: 'f1', route_id: 'rt1', destination: 'Brits', amount_zar: 45, created_at: new Date().toISOString(), stale: false, days_ago: 0 },
        { id: 'f2', route_id: 'rt2', destination: 'Sun City', amount_zar: 60, created_at: '2026-01-01T00:00:00Z', stale: true, days_ago: 20 },
      ],
    });

    const tree = mount(<Fares />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain(messages.fares.offlineCached);
    expect(json).toContain('Brits');
    expect(json).toContain('Sun City');
    expect(json).toContain(messages.fares.stale(20));
  });

  it('offline with no cache shows "No cached fares available"', async () => {
    (listFaresForCurrentRank as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline_no_cache', message: messages.fares.offlineNoCache });
    const tree = mount(<Fares />);
    await flush();
    expect(toJson(tree)).toContain(messages.fares.offlineNoCache);
  });
});
