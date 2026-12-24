import renderer, { act } from 'react-test-renderer';
import React from 'react';

jest.mock('../../lib/api/activity', () => {
  const m = jest.requireMock('../../tests/mocks/activity-api');
  return { listRecentActivity: m.listRecentActivity, listFareAlerts: m.listFareAlerts };
});

import Activity from '../../app/(tabs)/activity';
import { listRecentActivity } from '../../lib/api/activity';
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

describe('T-S10 Activity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (listRecentActivity as jest.Mock).mockResolvedValue({ ok: true, items: [], source: 'live' });
  });

  it('T-S10-1: empty → "No activity yet..."', async () => {
    const tree = mount(<Activity />);
    await flush();
    expect(toJson(tree)).toContain(messages.activity.empty);
  });

  it('T-S10-1: activity list shows descriptions', async () => {
    (listRecentActivity as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'live',
      items: [
        { id: 'a1', type: 'fare_report', description: 'Fare reported for a route from your nearest rank.', created_at: new Date().toISOString() },
        { id: 'a2', type: 'alert_received', description: 'Fares may increase soon. Check updated fares for your rank.', created_at: new Date().toISOString() },
      ],
    });

    const tree = mount(<Activity />);
    await flush();

    expect(toJson(tree)).toContain('Fare reported for a route from your nearest rank.');
    expect(toJson(tree)).toContain('Fares may increase soon. Check updated fares for your rank.');
  });

  it('T-S10-1: loading shows spinner', async () => {
    let resolve: any;
    const pending = new Promise((r) => { resolve = r; });
    (listRecentActivity as jest.Mock).mockReturnValue(pending);

    const tree = mount(<Activity />);
    expect(toJson(tree)).toContain('Loading activity...');

    resolve({ ok: true, items: [], source: 'live' });
    await flush();
    expect(toJson(tree)).toContain(messages.activity.empty);
  });

  it('T-S10-1: error shows "Could not load activity" + Retry', async () => {
    (listRecentActivity as jest.Mock).mockResolvedValue({ ok: false, reason: 'load_error', message: messages.activity.loadError });

    const tree = mount(<Activity />);
    await flush();

    expect(toJson(tree)).toContain(messages.activity.loadError);
    expect(toJson(tree)).toContain('Retry');
  });

  it('T-S10-1: offline with warm cache shows cached items + cached banner', async () => {
    (listRecentActivity as jest.Mock).mockResolvedValue({
      ok: true,
      source: 'cache',
      items: [{ id: 'a1', type: 'fare_report', description: 'Cached fare report.', created_at: new Date().toISOString() }],
    });

    const tree = mount(<Activity />);
    await flush();

    const json = toJson(tree);
    expect(json).toContain(messages.activity.offlineCached);
    expect(json).toContain('Cached fare report.');
  });

  it('T-S10-1: offline without cache shows offline-no-cache state', async () => {
    (listRecentActivity as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline_no_cache', message: messages.activity.offlineNoCache });

    const tree = mount(<Activity />);
    await flush();

    const json = toJson(tree);
    expect(json).toContain(messages.activity.offlineNoCache);
    expect(json).toContain('Retry');
    expect(json).not.toContain(messages.activity.offlineCached);
  });
});
