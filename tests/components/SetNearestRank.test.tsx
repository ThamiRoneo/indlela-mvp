import renderer, { act } from 'react-test-renderer';
import React from 'react';
import { TouchableOpacity } from '../../tests/mocks/react-native';

jest.mock('../../lib/api/commuteProfile', () => ({
  listRanks: jest.fn(),
  resolveNearestRank: jest.fn(),
  setNearestRank: jest.fn(),
}));

import SetNearestRank from '../../app/set-nearest-rank';
import { Button } from '../../components/Button';
import { ListItem } from '../../components/ListItem';
import { listRanks, resolveNearestRank, setNearestRank } from '../../lib/api/commuteProfile';
import { messages } from '../../lib/messages';

const mount = (element: React.ReactElement) => {
  let tree: any;
  act(() => { tree = renderer.create(element); });
  return tree;
};
const findTouchables = (tree: any) => tree.root.findAllByType(TouchableOpacity);
const toJson = (tree: any) => JSON.stringify(tree.toJSON());

describe('T-US1 / T-S4 Set Nearest Rank', () => {
  const nav = { navigate: jest.fn() };
  const ranks = [
    { id: 'r1', name: 'Rustenburg Taxi Rank' },
    { id: 'r2', name: 'Johannesburg Park Station Taxi Rank' },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    (listRanks as jest.Mock).mockResolvedValue({ ok: true, ranks });
    (resolveNearestRank as jest.Mock).mockResolvedValue({ ok: true, rank: ranks[1], message: 'Nearest available rank: Johannesburg Park Station Taxi Rank' });
    (setNearestRank as jest.Mock).mockResolvedValue({ ok: true });
  });

  it('T-US1-1: prompted on onboarding; saved → S7', async () => {
    const tree = mount(<SetNearestRank navigation={nav as any} />);
    await act(async () => {});

    const touchables = findTouchables(tree);
    act(() => { touchables[0].props.onPress(); }); // select rank r1
    const confirm = findTouchables(tree)[findTouchables(tree).length - 1];
    expect(confirm.props.disabled).toBe(false);

    await act(async () => { confirm.props.onPress(); });
    await act(async () => {});

    expect(setNearestRank).toHaveBeenCalledWith('r1', '');
    expect(nav.navigate).toHaveBeenCalledWith('/(tabs)/index');
  });

  it('selects a matching nearest rank using the device location', async () => {
    const tree = mount(<SetNearestRank navigation={nav as any} />);
    await act(async () => {});

    const useLocation = tree.root.findAllByType(Button)[0];
    await act(async () => { await useLocation.props.onPress(); });

    expect(resolveNearestRank).toHaveBeenCalledWith(ranks);
    expect(tree.root.findAllByType(ListItem).find((item: any) => item.props.label.includes('Johannesburg'))?.props.state).toBe('selected');
    expect(toJson(tree)).toContain('Johannesburg Park Station Taxi Rank');
  });

  it('uses the Johannesburg demo rank when location permission is denied', async () => {
    (resolveNearestRank as jest.Mock).mockResolvedValue({
      ok: false,
      reason: 'permission_denied',
      rank: ranks[1],
      message: 'Location unavailable. Using the Johannesburg demo rank: Johannesburg Park Station Taxi Rank',
    });

    const tree = mount(<SetNearestRank navigation={nav as any} />);
    await act(async () => {});

    const useLocation = tree.root.findAllByType(Button)[0];
    await act(async () => { await useLocation.props.onPress(); });

    expect(tree.root.findAllByType(ListItem).find((item: any) => item.props.label.includes('Johannesburg'))?.props.state).toBe('selected');
    expect(toJson(tree)).toContain('Johannesburg demo rank');
  });

  it('T-S4-1: empty → no ranks message + Retry', async () => {
    (listRanks as jest.Mock).mockResolvedValue({ ok: true, ranks: [] });
    const tree = mount(<SetNearestRank navigation={nav as any} />);
    await act(async () => {});
    expect(toJson(tree)).toContain(messages.rank.empty);
    expect(toJson(tree)).toContain('Retry');
  });

  it('T-S4-2: error → load error message + Retry', async () => {
    (listRanks as jest.Mock).mockResolvedValue({ ok: false, reason: 'load_error', message: messages.rank.loadError });
    const tree = mount(<SetNearestRank navigation={nav as any} />);
    await act(async () => {});
    expect(toJson(tree)).toContain(messages.rank.loadError);
    expect(toJson(tree)).toContain('Retry');
  });

  it('T-S4-3: offline → no connection message', async () => {
    (listRanks as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline', message: messages.rank.offline });
    const tree = mount(<SetNearestRank navigation={nav as any} />);
    await act(async () => {});
    expect(toJson(tree)).toContain(messages.rank.offline);
  });
});
