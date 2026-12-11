# Implemented screen screenshots

PNG captures of every implemented screen, at a 412 × 915 phone viewport (2× device pixel ratio).

| File | Screen | Route |
| --- | --- | --- |
| `S1_welcome.png` | S1 Welcome | `app/(auth)/welcome.tsx` |
| `S2_sign-up.png` | S2 Sign Up | `app/(auth)/sign-up.tsx` |
| `S3_log-in.png` | S3 Log In | `app/(auth)/log-in.tsx` |
| `S13_forgot-password.png` | S13 Password Reset | `app/(auth)/forgot-password.tsx` |
| `verify-email.png` | Verify Email | `app/(auth)/verify-email.tsx` |
| `S4_set-nearest-rank.png` | S4 Set Nearest Rank | `app/set-nearest-rank.tsx` |
| `S7_home.png` | S7 Home Feed | `app/(tabs)/index.tsx` |
| `S5_fares.png` | S5 Fares | `app/(tabs)/fares.tsx` |
| `S6_report-fare.png` | S6 Report Fare | `app/(tabs)/report-fare.tsx` |
| `S9_alerts.png` | S9 Fare Alerts | `app/(tabs)/alerts.tsx` |
| `S10_activity.png` | S10 Activity | `app/(tabs)/activity.tsx` |
| `S11_profile.png` | S11 Profile / Settings | `app/(tabs)/profile.tsx` |
| `S8_job-details.png` | S8 Job Details | `app/job/[id].tsx` |
| `S14_apply.png` | S14 Application Flow | `app/apply/[id].tsx` |
| `S12_privacy-policy.png` | S12 Privacy Policy | `app/privacy-policy.tsx` |
| `M1_delete-account.png` | M1 Delete Account | `app/modals/delete-account.tsx` |
| `M2_report-success.png` | M2 Report Success | `app/modals/report-success.tsx` |

## How these were produced

No Android emulator or Expo web bundle was available in this environment, so the **actual screen components** were rendered through React Native Web in jsdom with representative local data (seed ranks, routes, fares and jobs), then captured in headless Chromium. They show the implemented layouts, labels and components — not the Stitch design files in `docs/designs/`.

For device-accurate screenshots, run `npx expo run:android` and capture from the emulator; see `IMPLEMENTATION_PLAN.md` §15/T-E2E for the manual visual checks.
