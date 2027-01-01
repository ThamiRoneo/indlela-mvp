# Deepen Job application into one in-process command module

Job application behavior leaked across `app/apply/[id].tsx` and `lib/api/jobs.ts`: the screen queried Supabase directly (`jobs` table), owned connectivity/submit state, and contained hardcoded demo fallbacks; `submitApplication()` lived in the JobFeed-oriented API as a shallow insert with string-only errors and no validation/auth/offline contract.

We decided to create a separate plain in-process JobApplication module (`lib/api/applications.ts`, factory + default prod wiring) with a small typed interface (`loadApplicationContext`, `submitApplication`). JobFeed remains a read module.

## Considered Options

- Patch the existing screen and keep `submitApplication` in `lib/api/jobs.ts`: rejected because read/command concerns stay mixed and table/validation/error rules remain scattered.
- Add application loading to JobFeed: rejected because feed/detail loading and application submission are different seams with different outcomes.
- Deepen a separate command module with injected adapters: chosen for locality (application rules in one module) and leverage (one testable interface for load/submit).

## Consequences

- Apply screen becomes a thin adapter over typed outcomes; no direct Supabase/NetInfo and no hardcoded business fallbacks.
- `loadApplicationContext` reads job summary from the canonical `job_listings` source via a local-substitutable port.
- `submitApplication` owns validation, connectivity/auth checks, and typed failures (`validation_error`, `offline`, `unauthenticated`, `not_found`, `load_error`, `submit_error`).
- Success UI uses real loaded/submitted context; legacy jobs-api submit export may become a thin compatibility adapter during migration.
