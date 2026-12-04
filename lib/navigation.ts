// Route groups such as `(auth)` are filesystem-only segments. `usePathname()`
// reports the URL pathname, which never contains them, so auth-route checks
// must compare against plain paths.
export const AUTH_ROUTES = new Set([
  '/welcome',
  '/log-in',
  '/sign-up',
  '/forgot-password',
  '/verify-email',
]);

export function isAuthRoute(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return AUTH_ROUTES.has(normalized);
}
