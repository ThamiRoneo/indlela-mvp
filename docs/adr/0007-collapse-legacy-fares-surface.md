# Collapse legacy Fares exports behind the deep module

After ADR-0003 deepened `lib/api/fares.ts`, legacy exports (`viewFares`, `getCachedFares`, `reportFare`, `viewFareAlerts`) remained alongside the deep Fares interface. They duplicated cache/query/error logic and exposed a second fuel-alert source (`fuel_price_snapshots` client calculation) different from the module’s `ranks.fuel_alert_active` source.

We decided to remove these legacy exports and migrate tests/mocks to the deepened Fares module interface.

## Considered Options

- Keep legacy exports as compatibility adapters: rejected because no app code uses them and they preserve drift.
- Reimplement legacy exports over the deep module: unnecessary while no callers remain.
- Remove legacy exports and keep one Fares interface: chosen to complete ADR-0003 and preserve one source of truth.

## Consequences

- `lib/api/fares.ts` exposes one interface (deep Fares module + its typed functions).
- Fuel-alert source remains `ranks.fuel_alert_active`; snapshot-calculation helper is not kept as a parallel client API.
- Tests/mocks use the deep module interface only.
