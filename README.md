# Indlela (MVP)

Android-first job-seeker MVP: fares by taxi rank, an affordability-first job feed, fare alerts and budgeting, and offline support.

- Product requirements: [`docs/PRD.md`](docs/PRD.md)
- Build plan and acceptance checks: [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md)
- Android package / application ID: `com.indlela.mvp` (from [`app.json`](app.json))

## Prerequisites

- Node.js 24 LTS and npm
- Git and a GitHub account
- Docker Desktop, running (local Supabase needs it)
- JDK 17 for local Android Gradle builds (`Unsupported class file major version ...` means the wrong JDK is active)
- Android Studio with one Android emulator (prefer an API 34 x86_64 Google APIs AVD) or a physical Android phone connected over USB with USB debugging enabled
- An Android phone with Expo Go for daily manual testing
- Maestro CLI
- Accounts: Supabase and Expo (for EAS Build)

## Setup

1. Install dependencies (reproducible):

   ```bash
   npm ci
   ```

2. Create your local environment file. `.env` is gitignored and never committed:

   ```bash
   cp .env.example .env
   ```

3. Start the local backend:

   ```bash
   npx supabase start
   ```

   On VMs where Supabase's health check is unreliable, use `npx supabase start --ignore-health-check`.

4. Read the local keys with `npx supabase status` and fill in `.env`:

   | Variable | Local value |
   | --- | --- |
   | `SUPABASE_URL` | `http://127.0.0.1:54321` (as your computer sees it) |
   | `EXPO_PUBLIC_SUPABASE_URL` | As the phone sees it: `http://10.0.2.2:54321` on the emulator, or `http://<your Wi-Fi IP>:54321` on a real phone |
   | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | The `anon` / publishable key from `supabase status` |
   | `SUPABASE_SERVICE_ROLE_KEY` | The `service_role` / secret key from `supabase status` — scripts and tests only |
   | `SEED_TEST_PASSWORD` | A test-only password you choose |

   Migrations `0001`–`0005` and later migrations (schema, RLS, triggers, seed data, storage, demo rank/route) are applied by `supabase start` / `supabase db reset`. Only variables starting with `EXPO_PUBLIC_` may be imported by `app/`, `components/` or `lib/`.

5. Seed the private Storage buckets (idempotent; safe to re-run):

   ```bash
   node scripts/seed-storage.ts
   ```

6. Start the app:

   ```bash
   npx expo start
   ```

## Android build (local debug APK)

Use JDK 17. Example:

```bash
JAVA_HOME=/path/to/jdk-17 \
./android/gradlew -p android :app:assembleDebug --no-daemon --max-workers=1
```

The APK is written to `android/app/build/outputs/apk/debug/`.

For E2E on Android, prefer a physical USB Android device. If using an emulator, prefer a fresh API 34 x86_64 Google APIs AVD; avoid unstable images that never complete boot.

## Commands

| Purpose | Command |
| --- | --- |
| Install dependencies (reproducible) | `npm ci` |
| Start the local backend | `npx supabase start` |
| Reset the database (migrations + seed) | `npx supabase db reset` |
| Serve server functions locally | `npx supabase functions serve` |
| Start the app | `npx expo start` |
| Unit and component tests | `npm test` |
| Database and permission tests | `npx supabase test db` |
| Integration tests | `npm run test:integration` |
| End-to-end tests | `npx expo run:android`, then `maestro test -e SEED_TEST_PASSWORD=$SEED_TEST_PASSWORD .maestro/` |
| Lint | `npx expo lint` |
| Type check | `npx tsc --noEmit` |
| **Full check (run before every "done")** | `npm run check` — lint, type check, `npm test`, `supabase test db`, `test:integration`. Local Supabase must be running. |
| Build for release | `npx eas-cli build -p android --profile preview` |

## Test accounts

- `e2e-test@example.com` — seeded by `node scripts/seed-storage.ts`, used by the Maestro flows.
- Password for every seed account is `SEED_TEST_PASSWORD` from `.env`.
- Integration tests create their own short-lived accounts with random `@example.com` addresses; they do not depend on seeded users.
- Additional seed data (ranks, routes, fare reports, job listings, fuel snapshot) is in `supabase/migrations/0004_seed.sql`.

## Live job seeding (YubHub)

`supabase/functions/seed-jobs` seeds `public.job_listings` from YubHub. It is **server-to-server only**; the `SUPABASE_SERVICE_ROLE_KEY` must never reach the app.

- Migration `20261201004945_add_job_listings_external_id.sql` adds `job_listings.external_id` with a unique index.
- Upserts on `external_id`, so re-running is idempotent.
- Defaults `location=Rustenburg`, `country=ZA`, `keywords=<location>`, `limit=30`.
- YubHub requires attribution: **Data by YubHub (https://yubhub.co)**. Seeded descriptions include it.
- YubHub currently may return `0` jobs for Rustenburg; the endpoint still succeeds with `seeded: 0`.
- When a Johannesburg YubHub listing is present, migration `20261211095104_add_johannesburg_demo_rank.sql` can attach it to the Johannesburg demo rank/route.

```bash
SUPABASE_URL=http://127.0.0.1:54321 \
SUPABASE_SERVICE_ROLE_KEY=... \
npx supabase functions serve seed-jobs

curl -X POST http://127.0.0.1:54321/functions/v1/seed-jobs \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"location":"Rustenburg","country":"ZA","keywords":"job","limit":20}'
```

Hosted project:

```bash
curl -X POST https://<project-ref>.supabase.co/functions/v1/seed-jobs \
  -H "Authorization: Bearer $SUPABASE_SERVICE_ROLE_KEY" \
  -H 'Content-Type: application/json' \
  -d '{"location":"Rustenburg","country":"ZA","keywords":"job","limit":20}'
```

Deploy with `supabase functions deploy seed-jobs`.

## Nearest rank API

`supabase/functions/nearest-rank` returns nearby taxi-rank candidates from OpenStreetMap, sorted by distance, plus a database fallback rank.

- Requires a signed-in Supabase user (`Authorization: Bearer <user-jwt>`) and publishable key.
- `lat`/`lon` required; `lon` alias `lng`; `radius_m` clamped 100–20000 (default 5000); `limit` clamped 1–20 (default 5).
- Uses OSM tags `amenity=taxi`, `highway=taxi_stand`, `taxi=yes`.
- `rank_id` is attached when the OSM name matches an app `ranks` row; `nearest_rank_id` can be written to `users.nearest_rank_id`.
- Falls back to `Rustenburg Taxi Rank`, then any seeded rank, if Overpass returns no result.
- Contains information from OpenStreetMap contributors, ODbL.

```bash
curl -X POST https://<project-ref>.supabase.co/functions/v1/nearest-rank \
  -H "apikey: $EXPO_PUBLIC_SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer <user-jwt>" \
  -H 'Content-Type: application/json' \
  -d '{"lat":-25.65,"lon":27.24,"radius_m":5000,"limit":5}'
```

Deploy with `supabase functions deploy nearest-rank`.

## Johannesburg demo

The Johannesburg demo is supported by code and migration, but it depends on a live/seeded Johannesburg listing being available.

- Migration: `supabase/migrations/20261211095104_add_johannesburg_demo_rank.sql` creates `Johannesburg Park Station Taxi Rank` and `Johannesburg CBD` route, and attaches an existing Johannesburg job listing when present.
- UI estimate: `lib/api/jobs.ts` applies a **UI-only** R100 return transport estimate (R50 one-way x2) for Johannesburg jobs when no fare report exists. This is intentionally **not** written to `fare_reports`.
- Nearest-rank screen: location discovery can fall back to the Johannesburg demo rank when appropriate.
- To demo end to end, ensure the Johannesburg job listing exists (seed-jobs/import path), run migrations, then use the app on a device/emulator with the correct `EXPO_PUBLIC_SUPABASE_URL`.

## How to run tests

```bash
npm test                  # unit + component (Jest)
npx supabase test db      # pgTAP schema, trigger, rule and RLS tests
npm run test:integration  # Jest + supabase-js against local Supabase
npm run check             # all of the above, plus lint and typecheck
```

## End-to-end (Maestro)

Maestro flows use Android package `com.indlela.mvp` (see `.maestro/*.yaml`).

```bash
npx expo run:android
maestro test -e SEED_TEST_PASSWORD=$SEED_TEST_PASSWORD .maestro/
```

Notes:
- Requires a booted Android target (prefer physical USB device; otherwise API 34 x86_64 Google APIs AVD).
- The flows are `00_launch.yaml`, `01_onboarding.yaml`, `02_fare_report.yaml`, `03_job_feed.yaml` and `04_offline.yaml`.
- `02_fare_report.yaml` targets the Johannesburg Park Station demo route.
- Ensure the test account exists and `SEED_TEST_PASSWORD` matches.

## Offline behavior

- Fares, jobs, recent activity, and fare alerts are cached locally (AsyncStorage) and can be shown when offline when a fresh cache exists.
- When offline with no cache, fares/activity/alerts show an explicit no-cache offline message; jobs show the offline cached/no-cache state exposed by the feed.
- Stale fares are flagged.
- Fare reporting is **disabled while offline** (the app shows an offline/no-connection message and does not queue reports).

## Security notes

- Real keys live only in `.env`, which is gitignored. A secretlint scan (`npx secretlint "**/*"`) must find none in the repository.
- Never commit `SUPABASE_SERVICE_ROLE_KEY`, real access tokens, or personal `.env` files.
- Never paste passwords or secrets into issues or commits.
- Rotate any secret that is ever exposed.
