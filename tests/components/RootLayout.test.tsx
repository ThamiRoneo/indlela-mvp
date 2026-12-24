import renderer, { act } from 'react-test-renderer';
import React from 'react';

const mockReplace = jest.fn();
let mockPathname = '/';
jest.mock('expo-router', () => ({
  Slot: () => null,
  useRouter: () => ({ replace: mockReplace }),
  usePathname: () => mockPathname,
}));

let authStateCb: any = null;
const mockUnsubscribe = jest.fn();
const mockGetSession = jest.fn();
jest.mock('../../lib/supabase', () => ({
  supabase: { auth: { getSession: (...args: any[]) => mockGetSession(...args), onAuthStateChange: (cb: any) => { authStateCb = cb; return { data: { subscription: { unsubscribe: mockUnsubscribe } } }; } } },
}));

jest.mock('../../lib/api/auth', () => ({ resolvePostAuthDestinationForCurrentUser: jest.fn() }));

import RootLayout from '../../app/_layout';
import { resolvePostAuthDestinationForCurrentUser } from '../../lib/api/auth';

const mount = (el: React.ReactElement) => { let tree: any; act(() => { tree = renderer.create(el); }); return tree; };
const flush = () => act(async () => {});

describe('RootLayout gating', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authStateCb = null;
    mockPathname = '/';
    mockGetSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
  });

  it('redirects signed-in user without complete profile to set-nearest-rank', async () => {
    (resolvePostAuthDestinationForCurrentUser as jest.Mock).mockResolvedValue({ ok: true, destination: 'set-nearest-rank' });
    mount(<RootLayout />);
    await flush(); await flush();
    expect(mockReplace).toHaveBeenCalledWith('/set-nearest-rank');
  });

  it('renders app slot when signed-in user has rank and username', async () => {
    (resolvePostAuthDestinationForCurrentUser as jest.Mock).mockResolvedValue({ ok: true, destination: 'tabs' });
    const tree = mount(<RootLayout />);
    await flush(); await flush();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(tree.toJSON()).toBeNull(); // Slot renders null in mock
  });

  it('shows load error (no onboarding redirect) when commute context load fails', async () => {
    (resolvePostAuthDestinationForCurrentUser as jest.Mock).mockResolvedValue({ ok: false, reason: 'load_error', message: "Couldn't load profile. Try again." });
    const tree = mount(<RootLayout />);
    await flush(); await flush();
    const json = JSON.stringify(tree.toJSON());
    expect(json).toContain('Could not load the app');
    expect(json).not.toContain('/set-nearest-rank');
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('redirects to sign-in when there is no session on protected route', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });
    mount(<RootLayout />);
    await flush(); await flush();
    expect(mockReplace).toHaveBeenCalledWith('/welcome');
  });

  it('shows app load error when commute context is unauthenticated', async () => {
    (resolvePostAuthDestinationForCurrentUser as jest.Mock).mockResolvedValue({ ok: false, reason: 'unauthenticated', message: 'Please log in again.' });
    const tree = mount(<RootLayout />);
    await flush(); await flush();
    const json = JSON.stringify(tree.toJSON());
    expect(json).toContain('Could not load the app');
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
