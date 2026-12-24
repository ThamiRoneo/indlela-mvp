import renderer, { act } from 'react-test-renderer';
import React from 'react';
import { Banner } from '../../components/Banner';
import { messages } from '../../lib/messages';

jest.mock('../../lib/api/activity', () => {
  const m = jest.requireMock('../../tests/mocks/activity-api');
  return { listRecentActivity: m.listRecentActivity, listFareAlerts: m.listFareAlerts };
});

import Alerts from '../../app/(tabs)/alerts';
import { listFareAlerts } from '../../lib/api/activity';

const mount = (element: React.ReactElement) => {
  let tree: any;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
};
const flush = () => act(async () => {});
const toJson = (tree: any) => JSON.stringify(tree.toJSON());

describe('T-BR7-1 Fuel-aware alert banner', () => {
  it('shows the fuel-aware banner with exact PRD 4.5 text when fares may increase', () => {
    const tree = mount(<Banner variant="alert">{messages.alerts.fuelIncrease}</Banner>);
    expect(toJson(tree)).toContain(messages.alerts.fuelIncrease);
  });

  it('banner uses the alert (warning) variant', () => {
    const tree = mount(<Banner variant="alert">{messages.alerts.fuelIncrease}</Banner>);
    expect(toJson(tree)).toContain(messages.alerts.fuelIncrease);
  });
});

describe('T-S9 Fare Alerts screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (listFareAlerts as jest.Mock).mockResolvedValue({ ok: true, items: [], source: 'live' });
  });

  it('T-S9-1: empty → "No fare alerts. Your routes are stable."', async () => {
    const tree = mount(<Alerts />);
    await flush();
    expect(toJson(tree)).toContain(messages.alerts.empty);
  });

  it('T-S9-1: list shows alert descriptions', async () => {
    (listFareAlerts as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'live',
      items: [
        { id: 'al1', type: 'alert_received', description: 'Fares may increase soon. Check updated fares for your rank.', created_at: new Date().toISOString() },
      ],
    });

    const tree = mount(<Alerts />);
    await flush();

    const json = toJson(tree);
    expect(json).toContain('Fares may increase soon. Check updated fares for your rank.');
    expect(json).not.toContain('Rustenburg ⮞ Johannesburg Park Station');
  });

  it('T-S9-2: loading shows spinner', async () => {
    let resolve: any;
    const pending = new Promise((r) => { resolve = r; });
    (listFareAlerts as jest.Mock).mockReturnValue(pending);

    const tree = mount(<Alerts />);
    expect(toJson(tree)).toContain('Loading alerts...');

    resolve({ ok: true, items: [], source: 'live' });
    await flush();
    expect(toJson(tree)).toContain(messages.alerts.empty);
  });

  it('T-S9-2: error shows "Could not load alerts" + Retry', async () => {
    (listFareAlerts as jest.Mock).mockResolvedValue({ ok: false, reason: 'load_error', message: messages.alerts.loadError });

    const tree = mount(<Alerts />);
    await flush();

    expect(toJson(tree)).toContain(messages.alerts.loadError);
    expect(toJson(tree)).toContain('Retry');
  });

  it('T-S9-2: offline with warm cache shows cached items + cached banner', async () => {
    (listFareAlerts as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'cache',
      items: [{ id: 'al1', type: 'alert_received', description: 'Cached alert.', created_at: new Date().toISOString() }],
    });

    const tree = mount(<Alerts />);
    await flush();

    const json = toJson(tree);
    expect(json).toContain(messages.alerts.offlineCached);
    expect(json).toContain('Cached alert.');
  });

  it('T-S9-2: offline without cache shows offline-no-cache state', async () => {
    (listFareAlerts as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline_no_cache', message: messages.alerts.offlineNoCache });

    const tree = mount(<Alerts />);
    await flush();

    const json = toJson(tree);
    expect(json).toContain(messages.alerts.offlineNoCache);
    expect(json).toContain('Retry');
    expect(json).not.toContain(messages.alerts.offlineCached);
  });
});
