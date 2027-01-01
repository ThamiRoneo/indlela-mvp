# Deepen Fare listing and reporting into one in-process module

Fare listing and fare reporting currently split behavior across `Fares`/`ReportFare` screens and `lib/api/fares.ts`, with direct Supabase reads in screens, string-matched rate-limit handling, and duplicated/unused cache and fuel-rule logic. We decided to deepen `lib/api/fares.ts` in place into a plain in-process `Fares` module (factory + default prod wiring) with a small typed interface for listing, report-form loading, and report submission.

## Considered Options

- Keep screen + API split and patch string/flow bugs: rejected because fare policy remains scattered and error contracts stay leaky.
- Centralize only in a React hook: rejected because behavior would couple to UI lifecycle and weaken local-substitutable testing.
- Deepen a plain module with injected adapters: chosen (`FareRepo`, `FareCacheStore`, `Network`, `Clock`, narrow commute-context/auth port) so cache/staleness/submit-result mapping has locality and tests use fakes.

## Consequences

- Screens render typed results; no direct Supabase/NetInfo control flow or string-matched `rate_limit` handling.
- Existing fare/cache rules become real internals; dead/duplicated fuel-alert logic is not expanded in this pass.
- DB/server enforcement remains source of truth for daily-limit submission; adapter errors map to typed results.
