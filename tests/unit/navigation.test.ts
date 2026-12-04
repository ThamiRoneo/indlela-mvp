import { isAuthRoute } from '../../lib/navigation';

describe('isAuthRoute', () => {
  it.each(['/welcome', '/log-in', '/sign-up', '/forgot-password', '/verify-email'])(
    'treats %s as an auth route',
    (pathname) => {
      expect(isAuthRoute(pathname)).toBe(true);
    },
  );

  it('does not treat route-group paths from usePathname as auth routes', () => {
    expect(isAuthRoute('/(auth)/welcome')).toBe(false);
    expect(isAuthRoute('/(tabs)/index')).toBe(false);
  });

  it('does not treat app routes as auth routes', () => {
    expect(isAuthRoute('/')).toBe(false);
    expect(isAuthRoute('/set-nearest-rank')).toBe(false);
    expect(isAuthRoute('/privacy-policy')).toBe(false);
  });

  it('ignores trailing slashes', () => {
    expect(isAuthRoute('/welcome/')).toBe(true);
  });
});
