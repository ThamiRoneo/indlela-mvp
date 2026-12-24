import renderer, { act } from 'react-test-renderer';
import React from 'react';
import { TouchableOpacity, TextInput, Text } from '../../tests/mocks/react-native';

jest.mock('../../lib/api/fares', () => ({
  getReportForm: jest.fn(),
  submitReport: jest.fn(),
}));

import ReportFare from '../../app/(tabs)/report-fare';
import { getReportForm, submitReport } from '../../lib/api/fares';
import { messages } from '../../lib/messages';

const mount = (element: React.ReactElement) => { let tree: any; act(() => { tree = renderer.create(element); }); return tree; };
const flush = () => act(async () => {});
const toJson = (tree: any) => JSON.stringify(tree.toJSON());
const findTouchableByText = (tree: any, text: string) => tree.root.findAllByType(TouchableOpacity).find((t: any) => t.findAllByType(Text).some((n: any) => String(n.props.children).includes(text)));

describe('T-US5 / T-S6 Report Fare', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getReportForm as jest.Mock).mockImplementation(async (rankId?: string) => {
      if (!rankId) return { ok: true, ranks: [{ id: 'r1', name: 'Rustenburg Taxi Rank' }], routes: [] };
      return { ok: true, ranks: [{ id: 'r1', name: 'Rustenburg Taxi Rank' }], routes: [{ id: 'rt1', destination: 'Johannesburg Park Station' }] };
    });
    (submitReport as jest.Mock).mockResolvedValue({ ok: true, route: 'Johannesburg Park Station' });
  });

  it('T-US5-1: submit under daily limit → success → "Thanks! Fare reported for [Route]."', async () => {
    const tree = mount(<ReportFare />);
    await flush();
    act(() => { findTouchableByText(tree, 'Rustenburg Taxi Rank').props.onPress(); }); await flush();
    act(() => { findTouchableByText(tree, 'Johannesburg Park Station').props.onPress(); }); await flush();
    const input = tree.root.findAllByType(TextInput)[0];
    act(() => { input.props.onChangeText('180'); }); await flush();
    const submit = findTouchableByText(tree, 'Submit report');
    expect(submit.props.disabled).toBe(false);
    act(() => { submit.props.onPress(); }); await flush(); await flush();
    expect(submitReport).toHaveBeenCalledWith({ rankId: 'r1', routeId: 'rt1', amountZar: 180, routeLabel: 'Johannesburg Park Station' });
    expect(toJson(tree)).toContain(messages.fares.reportSuccess('Johannesburg Park Station'));
  });

  it('T-S6-1/T-S6-3: offline → "No connection. Connect to internet to report fares."', async () => {
    (submitReport as jest.Mock).mockResolvedValue({ ok: false, reason: 'offline', message: messages.fares.offlineSubmit });
    const tree = mount(<ReportFare />);
    await flush();
    act(() => { findTouchableByText(tree, 'Rustenburg Taxi Rank').props.onPress(); }); await flush();
    act(() => { findTouchableByText(tree, 'Johannesburg Park Station').props.onPress(); }); await flush();
    const input = tree.root.findAllByType(TextInput)[0];
    act(() => { input.props.onChangeText('180'); }); await flush();
    act(() => { findTouchableByText(tree, 'Submit report').props.onPress(); }); await flush(); await flush();
    expect(toJson(tree)).toContain(messages.fares.offlineSubmit);
  });

  it('T-S6-2: submit error → "Failed to submit. Try again."', async () => {
    (submitReport as jest.Mock).mockResolvedValue({ ok: false, reason: 'submit_error', message: messages.fares.submitError });
    const tree = mount(<ReportFare />);
    await flush();
    act(() => { findTouchableByText(tree, 'Rustenburg Taxi Rank').props.onPress(); }); await flush();
    act(() => { findTouchableByText(tree, 'Johannesburg Park Station').props.onPress(); }); await flush();
    const input = tree.root.findAllByType(TextInput)[0];
    act(() => { input.props.onChangeText('150'); }); await flush();
    act(() => { findTouchableByText(tree, 'Submit report').props.onPress(); }); await flush(); await flush();
    expect(toJson(tree)).toContain(messages.fares.submitError);
  });

  it('daily limit maps to typed outcome', async () => {
    (submitReport as jest.Mock).mockResolvedValue({ ok: false, reason: 'daily_limit', message: messages.fares.reportLimit });
    const tree = mount(<ReportFare />);
    await flush();
    act(() => { findTouchableByText(tree, 'Rustenburg Taxi Rank').props.onPress(); }); await flush();
    act(() => { findTouchableByText(tree, 'Johannesburg Park Station').props.onPress(); }); await flush();
    const input = tree.root.findAllByType(TextInput)[0];
    act(() => { input.props.onChangeText('180'); }); await flush();
    act(() => { findTouchableByText(tree, 'Submit report').props.onPress(); }); await flush(); await flush();
    expect(toJson(tree)).toContain(messages.fares.reportLimit);
  });

  it('form load offline shows offline state', async () => {
    (getReportForm as jest.Mock).mockResolvedValueOnce({ ok: false, reason: 'offline', message: messages.fares.offlineSubmit });
    const tree = mount(<ReportFare />);
    await flush();
    expect(toJson(tree)).toContain(messages.fares.offlineSubmit);
  });

  it('form load error shows retryable error', async () => {
    (getReportForm as jest.Mock).mockResolvedValueOnce({ ok: false, reason: 'load_error', message: messages.fares.loadError });
    const tree = mount(<ReportFare />);
    await flush();
    const json = toJson(tree);
    expect(json).toContain(messages.fares.loadError);
    expect(json).toContain('Retry');
  });

  it('validation error shows distinct validation state', async () => {
    (submitReport as jest.Mock).mockResolvedValue({ ok: false, reason: 'validation_error', message: 'bad' });
    const tree = mount(<ReportFare />);
    await flush();
    act(() => { findTouchableByText(tree, 'Rustenburg Taxi Rank').props.onPress(); }); await flush();
    act(() => { findTouchableByText(tree, 'Johannesburg Park Station').props.onPress(); }); await flush();
    const input = tree.root.findAllByType(TextInput)[0];
    act(() => { input.props.onChangeText('0'); }); await flush();
    act(() => { findTouchableByText(tree, 'Submit report').props.onPress(); }); await flush(); await flush();
    const json = toJson(tree);
    expect(json).toContain(messages.fares.validationError);
    expect(json).not.toContain('Server did not acknowledge');
  });

  it('route-load error shows retryable error and no stale routes', async () => {
    (getReportForm as jest.Mock).mockImplementation(async (rankId?: string) => {
      if (!rankId) return { ok: true, ranks: [{ id: 'r1', name: 'Rustenburg Taxi Rank' }], routes: [] };
      return { ok: false, reason: 'load_error', message: messages.fares.loadError };
    });
    const tree = mount(<ReportFare />);
    await flush();
    act(() => { findTouchableByText(tree, 'Rustenburg Taxi Rank').props.onPress(); }); await flush();
    const json = toJson(tree);
    expect(json).toContain(messages.fares.loadError);
    expect(json).toContain('Retry');
    expect(json).not.toContain('Johannesburg Park Station');
  });

  it('route-load offline shows offline state and no stale routes', async () => {
    (getReportForm as jest.Mock).mockImplementation(async (rankId?: string) => {
      if (!rankId) return { ok: true, ranks: [{ id: 'r1', name: 'Rustenburg Taxi Rank' }], routes: [] };
      return { ok: false, reason: 'offline', message: messages.fares.offlineSubmit };
    });
    const tree = mount(<ReportFare />);
    await flush();
    act(() => { findTouchableByText(tree, 'Rustenburg Taxi Rank').props.onPress(); }); await flush();
    const json = toJson(tree);
    expect(json).toContain(messages.fares.offlineSubmit);
    expect(json).not.toContain('Johannesburg Park Station');
  });
});
