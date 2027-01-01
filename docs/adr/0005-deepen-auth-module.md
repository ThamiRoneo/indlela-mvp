# Deepen Auth into one in-process module

Auth behavior was scattered across `app/(auth)/*`, `app/_layout.tsx`, `app/modals/delete-account.tsx`, and `app/(tabs)/profile.tsx`: screens called Supabase directly, mapped errors by string matching, duplicated offline checks, and LogIn duplicated post-auth profile gating that `_layout.tsx` also owned via `getCommuteContext()`.

We decided to deepen `lib/api/auth.ts` into a plain in-process Auth module (factory + default prod wiring) with a small typed interface for auth commands (`signIn`, `signUp`, `requestPasswordReset`, `completePasswordReset`, `resendSignupVerification`, `signOut`, `deleteAccount`) and a shared post-auth destination helper (`resolvePostAuthDestination`) backed by the CommuteProfile context port.

## Considered Options

- Keep screen-owned Supabase calls and patch individual bugs: rejected because auth error mapping, offline policy, and routing rules remain duplicated across screens/layout.
- Move all session lifecycle into the Auth module: rejected because session bootstrap/subscription is React/layout orchestration; mixing it into command logic would blur the seam.
- Deepen an Auth command module with injected adapters and a shared destination helper: chosen so command behavior and destination rules have locality while layout keeps session orchestration.

## Consequences

- Screens/modals become thin adapters that render typed outcomes; no Supabase error-string matching in screens.
- `signIn` and layout use one post-auth destination rule (`tabs` vs `set-nearest-rank`) sourced from CommuteProfile context.
- The module owns typed failure reasons and offline policy for network-required commands; network/auth/functions are local-substitutable deps.
- `_layout.tsx` keeps `getSession`/`onAuthStateChange`/timeout orchestration but consumes the shared typed gate rule.
