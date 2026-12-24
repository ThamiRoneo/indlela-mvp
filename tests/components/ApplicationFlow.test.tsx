import renderer, { act } from 'react-test-renderer';
import React from 'react';
import { TextInput, TouchableOpacity } from '../../tests/mocks/react-native';

jest.mock('../../lib/api/applications', () => {
  const loadApplicationContext = jest.fn();
  const submitApplication = jest.fn();
  return { loadApplicationContext, submitApplication };
});

import ApplicationFlow from '../../app/apply/[id]';
import { loadApplicationContext, submitApplication } from '../../lib/api/applications';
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

const job = { id: 'j1', title: 'Retail Assistant', company: 'Shoprite', wage_zar: 150 };

describe('T-S14 Application Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (loadApplicationContext as jest.Mock).mockResolvedValue({ ok: true, job });
    (submitApplication as jest.Mock).mockResolvedValue({
      ok: true,
      job,
      application: { name: 'Lerato Mokoena', phone: '0820000000', email: 'lerato@example.com' },
    });
  });

  it('T-S14-1: loads real job context and submits through application module', async () => {
    const tree = mount(<ApplicationFlow jobId="j1" />);
    await flush();

    expect(loadApplicationContext).toHaveBeenCalledWith('j1');
    const json = toJson(tree);
    expect(json).toContain('Retail Assistant');
    expect(json).toContain('Shoprite');
    expect(json).toContain('R150/day');
    expect(json).toContain('Name');
    expect(json).toContain('Phone');
    expect(json).toContain('Email');

    const inputs = tree.root.findAllByType(TextInput);
    act(() => { inputs[0].props.onChangeText('Lerato Mokoena'); });
    act(() => { inputs[1].props.onChangeText('0820000000'); });
    act(() => { inputs[2].props.onChangeText('lerato@example.com'); });
    await flush();

    const touchables = tree.root.findAllByType(TouchableOpacity);
    const submit = touchables[touchables.length - 1];
    act(() => { submit.props.onPress(); });
    await flush();
    await flush();

    expect(submitApplication).toHaveBeenCalledWith({
      jobId: 'j1',
      name: 'Lerato Mokoena',
      phone: '0820000000',
      email: 'lerato@example.com',
    });
    const successJson = toJson(tree);
    expect(successJson).toContain(messages.jobs.submitSuccess);
    expect(successJson).toContain('Lerato Mokoena');
    expect(successJson).toContain('Retail Assistant');
    expect(successJson).toContain('Shoprite');
  });

  it('shows validation error distinctly when module rejects input', async () => {
    (submitApplication as jest.Mock).mockResolvedValue({ ok: false, reason: 'validation_error', message: messages.jobs.applicationValidationError });

    const tree = mount(<ApplicationFlow jobId="j1" />);
    await flush();

    const touchables = tree.root.findAllByType(TouchableOpacity);
    const submit = touchables[touchables.length - 1];
    act(() => { submit.props.onPress(); });
    await flush();
    await flush();

    const json = toJson(tree);
    expect(json).toContain(messages.jobs.applicationValidationError);
    expect(json).not.toContain(messages.jobs.submitError);
  });

  it('shows submit error with retry for submit_error outcome', async () => {
    (submitApplication as jest.Mock).mockResolvedValue({ ok: false, reason: 'submit_error', message: messages.jobs.submitError });

    const tree = mount(<ApplicationFlow jobId="j1" />);
    await flush();

    const inputs = tree.root.findAllByType(TextInput);
    act(() => { inputs[0].props.onChangeText('Lerato'); });
    act(() => { inputs[1].props.onChangeText('0820000000'); });
    act(() => { inputs[2].props.onChangeText('lerato@example.com'); });
    await flush();

    const touchables = tree.root.findAllByType(TouchableOpacity);
    const submit = touchables[touchables.length - 1];
    act(() => { submit.props.onPress(); });
    await flush();
    await flush();

    const json = toJson(tree);
    expect(json).toContain(messages.jobs.submitError);
    expect(json).toContain('Retry');
  });

  it('shows offline state distinctly when load reports offline', async () => {
    (loadApplicationContext as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline', message: messages.jobs.offlineSubmit });

    const tree = mount(<ApplicationFlow jobId="j1" />);
    await flush();

    expect(toJson(tree)).toContain(messages.jobs.offlineSubmit);
  });

  it('shows not found error distinctly when job is missing', async () => {
    (loadApplicationContext as jest.Mock).mockResolvedValue({ ok: false, reason: 'not_found', message: messages.jobs.applicationNotFound });

    const tree = mount(<ApplicationFlow jobId="j1" />);
    await flush();

    expect(toJson(tree)).toContain(messages.jobs.applicationNotFound);
  });

  it('shows unauthenticated error distinctly when auth is missing', async () => {
    (loadApplicationContext as jest.Mock).mockResolvedValue({ ok: false, reason: 'unauthenticated', message: messages.navigation.loginExpired });

    const tree = mount(<ApplicationFlow jobId="j1" />);
    await flush();

    expect(toJson(tree)).toContain(messages.navigation.loginExpired);
  });
});
