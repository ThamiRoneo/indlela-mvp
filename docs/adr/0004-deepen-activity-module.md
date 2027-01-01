# Deepen Activity into one in-process module

Recent activity and fare alerts (`app/(tabs)/activity.tsx`, `app/(tabs)/alerts.tsx`, `lib/api/activity.ts`) duplicated NetInfo/loading/error/offline orchestration in screens over a shallow Supabase accessor, and the "offline cached" UI had no real cache or source provenance. Alerts are `user_activity` rows (`type='alert_received'`), but the screen also rendered a fabricated route field not present in the data.

We decided to deepen `lib/api/activity.ts` in place into a plain in-process `Activity` module (factory + default prod wiring) exposing a small typed interface for both lists (`listRecentActivity`, `listFareAlerts`). The module owns auth, repo queries, keyed cache, connectivity, and clock behind local-substitutable adapters and returns typed outcomes with explicit provenance (`live`/`cache`) and typed failures (`offline_no_cache`, `load_error`, `unauthenticated`).

## Considered Options

- Keep screen-owned NetInfo/Supabase access and patch the fake cached banner: rejected because cache/connectivity/query behavior would remain duplicated and untestable at one interface.
- Split Activity and Alerts into separate modules: rejected for now because both read the same per-user `user_activity` source and share the same mechanics.
- Deepen one Activity module with injected adapters: chosen for locality (one place for query/cache/offline behavior) and leverage (one interface for two screens and fake-based tests).

## Consequences

- Screens become thin adapters that render typed outcomes; no direct Supabase/NetInfo control flow.
- Cache is real and keyed per user + list (`activity`, `alerts`) with existing `CACHE_TTL_MS`; "offline cached" is shown only when cached items are returned.
- Query semantics are preserved: recent activity = all user activity types from last 30 days, newest first; fare alerts = `alert_received`, newest first.
- Alert item shape is honest (`id`, `type`, `description`, `created_at`); the fabricated route fallback is removed from UI.
- Legacy `lib/api/fares.ts:viewFareAlerts()` (fuel-snapshot path) remains out of scope here and is handled by Fares legacy-surface cleanup.
