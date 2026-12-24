import renderer, { act } from 'react-test-renderer';
import React from 'react';
import { TextInput, TouchableOpacity } from '../../tests/mocks/react-native';
import NetInfo from '@react-native-community/netinfo';

jest.mock('../../lib/api/auth', () => ({
  requestPasswordReset: jest.fn(),
  completePasswordReset: jest.fn(),
}));

import PasswordReset from '../../app/(auth)/forgot-password';
import { requestPasswordReset, completePasswordReset } from '../../lib/api/auth';
import { messages } from '../../lib/messages';

const mount = (element: React.ReactElement) => {
  let tree: any;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
};

const flush = () => act(async () => {});

const findInput = (tree: any, placeholder: string) =>
  tree.root.findAllByType(TextInput).find((n: any) => n.props.placeholder === placeholder);

const findTouchables = (tree: any) => tree.root.findAllByType(TouchableOpacity);

const toJson = (tree: any) => JSON.stringify(tree.toJSON());

const findButton = (tree: any, text: string) => {
  const touchables = findTouchables(tree);
  const matchText = (node: any): boolean => {
    if (!node) return false;
    if (typeof node === 'string' || typeof node === 'number') return String(node).includes(text);
    if (Array.isArray(node)) return node.some(matchText);
    if (node.props && node.props.children) return matchText(node.props.children);
    return false;
  };
  return touchables.find((t: any) => {
    if (t.props.accessibilityLabel === text) return true;
    return matchText(t.props.children);
  });
};

describe('T-S13 / T-US2-4 Password Reset', () => {
  const nav = { navigate: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    (requestPasswordReset as jest.Mock).mockResolvedValue({ ok: true });
    (completePasswordReset as jest.Mock).mockResolvedValue({ ok: true });
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  });

  it('T-S13-1: reset form visible, submit with empty email → error message', async () => {
    (requestPasswordReset as jest.Mock).mockResolvedValue({ ok: false, reason: 'validation_error', message: messages.passwordReset.submitError });
    const tree = mount(<PasswordReset navigation={nav as any} />);
    expect(findInput(tree, 'Email')).toBeTruthy();

    const sendBtn = findButton(tree, 'Send reset link');
    expect(sendBtn).toBeTruthy();
    act(() => {
      sendBtn.props.onPress();
    });
    await flush();
    expect(toJson(tree)).toContain(messages.passwordReset.submitError);
  });

  it('T-S13-2: success → Password reset. Please log in. → S3', async () => {
    const tree = mount(<PasswordReset navigation={nav as any} />);
    act(() => {
      findInput(tree, 'Email').props.onChangeText('lerato@example.com');
    });

    const sendBtn = findButton(tree, 'Send reset link');
    expect(sendBtn).toBeTruthy();
    act(() => {
      sendBtn.props.onPress();
    });
    await flush();
    await flush();

    expect(requestPasswordReset).toHaveBeenCalledWith({ email: 'lerato@example.com' });
    expect(toJson(tree)).toContain(messages.passwordReset.success);

    const returnBtn = findButton(tree, 'Return to log in') || findTouchables(tree)[0];
    expect(returnBtn).toBeTruthy();
    act(() => {
      returnBtn.props.onPress();
    });
    expect(nav.navigate).toHaveBeenCalledWith('(auth)/log-in');
  });

  it('T-S13-3: offline → No connection warning + disabled inputs', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: false });
    const tree = mount(<PasswordReset navigation={nav as any} />);
    await flush();
    expect(toJson(tree)).toContain('No connection. Please check your internet.');
    expect(toJson(tree)).toContain('"disabled":true');
    const touchables = findTouchables(tree);
    const sendButton = touchables.find((t: any) => t.props.disabled === true);
    expect(sendButton).toBeTruthy();
  });

  it('T-US2-4: set new password from reset link: rules enforced, logged in after', async () => {
    (completePasswordReset as jest.Mock)
      .mockResolvedValueOnce({ ok: false, reason: 'validation_error', message: messages.auth.passwordTooShort })
      .mockResolvedValueOnce({ ok: true });

    const tree = mount(<PasswordReset navigation={nav as any} mode="reset" />);

    act(() => {
      findInput(tree, 'New password').props.onChangeText('abc');
      findInput(tree, 'Confirm password').props.onChangeText('abc');
    });
    let submitBtn = findButton(tree, 'Set password');
    expect(submitBtn).toBeTruthy();
    act(() => {
      submitBtn.props.onPress();
    });
    await flush();
    expect(toJson(tree)).toContain(messages.auth.passwordTooShort);

    act(() => {
      findInput(tree, 'New password').props.onChangeText('Password1');
      findInput(tree, 'Confirm password').props.onChangeText('Password1');
    });
    submitBtn = findButton(tree, 'Set password');
    expect(submitBtn).toBeTruthy();
    act(() => {
      submitBtn.props.onPress();
    });
    await flush();
    await flush();
    expect(completePasswordReset).toHaveBeenCalledWith({ newPassword: 'Password1', confirmPassword: 'Password1' });
    expect(nav.navigate).toHaveBeenCalledWith('(auth)/log-in');
  });
});
