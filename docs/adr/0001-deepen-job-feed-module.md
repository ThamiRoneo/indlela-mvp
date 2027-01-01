# Deepen Job feed into one in-process module

The Job feed hot spot (`app/(tabs)/index.tsx`, `app/job/[id].tsx`, `lib/api/jobs.ts`) spread feed loading, mapping, net-gain/affordability/sort rules, cache/offline behavior, and Supabase query details across screens and a shallow API module; Job details also exposed a false offline-cache seam. We decided to deepen `lib/api/jobs.ts` in place into a plain in-process module with a factory (`createJobFeed(deps)`) plus default prod wiring, exposing a small typed interface (`loadJobFeed`, `loadJob`) that returns explicit live/cache provenance and typed failures. `submitApplication` stays outside this module.

## Considered Options

- Keep the current screen + `lib/api/jobs.ts` split and only patch bugs: rejected because locality stays poor (net-gain/filter/cache decisions remain duplicated) and tests keep asserting Supabase query shape.
- Move logic into a React hook: rejected because the module interface would be harder to test with local-substitutable fakes and would couple behavior to React.
- Deepen a plain module with injected local-substitutable adapters (repo, cache store, clock, network): chosen so feed/details behavior, cache provenance, and rule use live in one testable module; screens become thin wiring.

## Consequences

- `cacheJobs/getCachedJobs` stop being public interface; provenance becomes part of results.
- Unit tests move from Supabase chain mocks to fake-based tests at the deep interface; component tests remain wiring-only.
- Commute-profile/rank context remains an internal minimal seam for now; full extraction is deferred (Candidate 3).
