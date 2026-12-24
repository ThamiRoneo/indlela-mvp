import renderer, { act } from 'react-test-renderer';
import React from 'react';
import { TextInput, TouchableOpacity } from '../../tests/mocks/react-native';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
const mockRouterPush = jest.requireMock('expo-router').router.push as jest.Mock;

jest.mock('../../lib/api/commuteProfile', () => ({
  getCommuteContext: jest.fn(),
  updateCommuteProfile: jest.fn(),
}));
jest.mock('../../lib/supabase', () => ({ supabase: { auth: { signOut: jest.fn() } } }));

import ProfileSettings from '../../app/(tabs)/profile';
import { getCommuteContext, updateCommuteProfile } from '../../lib/api/commuteProfile';
import { messages } from '../../lib/messages';

const mount = (element: React.ReactElement) => { let tree: any; act(() => { tree = renderer.create(element); }); return tree; };
const flush = () => act(async () => {});
const findInputs = (tree: any) => tree.root.findAllByType(TextInput);
const findTouchables = (tree: any) => tree.root.findAllByType(TouchableOpacity);
const toJson = (tree: any) => JSON.stringify(tree.toJSON());

const baseContext = { ok: true, context: { userId: 'u1', email: 'lerato@example.com', username: 'lerato', nearestRank: { id: 'r1', name: 'Rustenburg Taxi Rank' }, weeklyBudget: null } };

const { Text: MockText } = require('../../tests/mocks/react-native');
const findByText = (tree: any, text: string) => findTouchables(tree).find((t: any) => {
  const texts = t.findAllByType(MockText);
  return texts.some((n: any) => {
    const c = n.props.children;
    const flat = Array.isArray(c) ? c.join('') : String(c ?? '');
    return flat.includes(text);
  });
});

describe('T-S11 Profile/Settings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getCommuteContext as jest.Mock).mockResolvedValue(baseContext);
    (updateCommuteProfile as jest.Mock).mockResolvedValue({ ok: true });
  });

  it('T-S11-1: email shown as read-only, budget input editable', async () => {
    const tree = mount(<ProfileSettings />); await flush();
    const inputs = findInputs(tree);
    expect(inputs.length).toBe(1);
    expect(toJson(tree)).toContain('lerato@example.com');
    expect(toJson(tree)).toContain(messages.profile.budgetLabel);
    expect(toJson(tree)).toContain('Save');
  });

  it('T-S11-6: loads and displays username, rank name and persisted weekly budget', async () => {
    (getCommuteContext as jest.Mock).mockResolvedValue({ ok: true, context: { ...baseContext.context, weeklyBudget: 500 } });
    const tree = mount(<ProfileSettings />); await flush();
    const json = toJson(tree);
    expect(json).toContain('lerato@example.com');
    expect(json).toContain('lerato');
    expect(json).toContain('Rustenburg Taxi Rank');
    expect(json).not.toContain(messages.profile.saveError);
    expect(findInputs(tree)[0].props.value).toBe('500');
  });

  it('T-S11-7: Change nearest rank opens the existing onboarding screen', async () => {
    const tree = mount(<ProfileSettings />); await flush();
    const change = tree.root.findByProps({ accessibilityLabel: 'Change nearest rank' });
    act(() => { change.props.onPress(); });
    expect(mockRouterPush).toHaveBeenCalledWith('/set-nearest-rank');
  });

  it('T-S11-5: weekly transport budget input (ZAR)', async () => {
    const tree = mount(<ProfileSettings />); await flush();
    const inputs = findInputs(tree);
    act(() => { inputs[0].props.onChangeText('500'); });
    expect(inputs[0].props.value).toBe('500');
    expect(toJson(tree)).toContain(messages.profile.budgetLabel);
  });

  it('T-S11-4: save success → Saved confirmation toast', async () => {
    const tree = mount(<ProfileSettings />); await flush();
    const inputs = findInputs(tree);
    act(() => { inputs[0].props.onChangeText('500'); });
    const saveButton = findByText(tree, 'Save');
    act(() => { saveButton.props.onPress(); });
    await flush(); await flush();
    expect(updateCommuteProfile).toHaveBeenCalledWith({ username: 'lerato', weeklyBudget: 500 });
    expect(toJson(tree)).toContain('Saved.');
  });

  it('T-S11-2: error → Could not save + Retry', async () => {
    (updateCommuteProfile as jest.Mock).mockResolvedValue({ ok: false, reason: 'save_error', message: messages.profile.saveError });
    const tree = mount(<ProfileSettings />); await flush();
    const inputs = findInputs(tree);
    act(() => { inputs[0].props.onChangeText('500'); });
    const saveButton = findByText(tree, 'Save');
    act(() => { saveButton.props.onPress(); });
    await flush(); await flush();
    expect(toJson(tree)).toContain(messages.profile.saveError);
    expect(toJson(tree)).toContain('Retry');
  });

  it('T-S11-3: offline on load shows offline banner and disables inputs', async () => {
    (getCommuteContext as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline', message: messages.profile.offline });
    const tree = mount(<ProfileSettings />); await flush();
    expect(toJson(tree)).toContain(messages.profile.offline);
    const inputs = findInputs(tree);
    expect(inputs[0].props.editable).toBe(false);
  });

  it('load error retry reloads profile', async () => {
    (getCommuteContext as jest.Mock)
      .mockResolvedValueOnce({ ok: false, reason: 'load_error', message: messages.profile.loadError })
      .mockResolvedValueOnce(baseContext);
    const tree = mount(<ProfileSettings />); await flush();
    expect(toJson(tree)).toContain(messages.profile.loadError);
    const retry = findByText(tree, 'Retry');
    act(() => { retry.props.onPress(); });
    await flush(); await flush();
    expect(getCommuteContext).toHaveBeenCalledTimes(2);
    expect(toJson(tree)).toContain('Rustenburg Taxi Rank');
  });

  it('shows validation error for invalid budget from module', async () => {
    (updateCommuteProfile as jest.Mock).mockResolvedValue({ ok: false, reason: 'validation_error', message: messages.profile.invalidBudget });
    const tree = mount(<ProfileSettings />); await flush();
    const inputs = findInputs(tree);
    act(() => { inputs[0].props.onChangeText('abc'); });
    const saveButton = findByText(tree, 'Save');
    act(() => { saveButton.props.onPress(); });
    await flush(); await flush();
    expect(updateCommuteProfile).toHaveBeenCalledWith({ username: 'lerato', weeklyBudget: Number.NaN });
    expect(toJson(tree)).toContain(messages.profile.invalidBudget);
  });

  it('shows unauthenticated load error from module', async () => {
    (getCommuteContext as jest.Mock).mockResolvedValue({ ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired });
    const tree = mount(<ProfileSettings />); await flush();
    expect(toJson(tree)).toContain(messages.navigation.loginExpired);
  });

  it('shows unauthenticated save error from module', async () => {
    (updateCommuteProfile as jest.Mock).mockResolvedValue({ ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired });
    const tree = mount(<ProfileSettings />); await flush();
    const inputs = findInputs(tree);
    act(() => { inputs[0].props.onChangeText('500'); });
    act(() => { findByText(tree, 'Save').props.onPress(); });
    await flush(); await flush();
    expect(toJson(tree)).toContain(messages.navigation.loginExpired);
  });
});
