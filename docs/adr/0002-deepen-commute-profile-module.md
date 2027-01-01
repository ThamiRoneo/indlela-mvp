# Deepen Commute profile into one in-process module

Nearest-rank, weekly-budget, and user-profile context is currently read/written through direct Supabase table queries across layout, tabs, profile, rank-selection, and job feed code, with duplicated fallbacks and hardcoded rank display. We decided to deepen a plain in-process `CommuteProfile` module (factory + default prod wiring) exposing a small typed interface for context reads and updates (`getCommuteContext`, `resolveNearestRank`, `setNearestRank`, `updateCommuteProfile`) with an explicit auth port.

## Considered Options

- Keep per-screen Supabase queries and patch inconsistencies: rejected because commute-context rules/fallbacks stay duplicated and table-shape knowledge leaks into UI.
- Put profile logic in React context only: rejected because core behavior would be coupled to React and harder to test through local-substitutable fakes.
- Deepen a plain module with injected adapters: chosen (`ProfileRepo`, `NearestRankResolver`, `LocationProvider`, `Clock`/auth port) so resolution/fallback/persistence rules have locality and tests use fakes.

## Consequences

- Layout/screens become thin adapters over typed context results.
- Job feed will later consume commute context through a compatible narrow port instead of re-querying user/rank tables.
- Sign-out/session concerns remain separate from commute-profile domain behavior.
