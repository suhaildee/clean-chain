# Clean Chain

**Clean Chain: Quit Together.** A habit app for giving something up with friends: one "Clean today?" check-in a day, a personal chain and a group chain.

The full product brief is in [`Clean Chain - Project Brief.md`](./Clean%20Chain%20-%20Project%20Brief.md). Read it before changing anything.

## Stack

Expo SDK 58, TypeScript, expo-router. Solo mode stores everything on the phone with `expo-sqlite`'s key-value store. Group challenges use Supabase (project "Clean Chain", Sifr Inc). RevenueCat (Pro) and image share cards come in week 3.

### Supabase

- Schema, Row Level Security and RPCs: `supabase/migrations/` (already applied to the project).
- Edge function `notify-join`: `supabase/functions/notify-join` (deployed). Pushes "X joined your challenge" to the rest of the group.
- The app reads `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from `.env`. Both are public by design.
- Sign-in: Apple (native, needs a development or TestFlight build) and Google (web sign-in sheet, works in Expo Go).
- Auth redirect URLs to allow in Supabase: `cleanchain://**` and `exp://**` (the second is for Expo Go only).
- Invite links: `https://cleanchain.app/join/CODE` once the domain hosts an apple-app-site-association file; `cleanchain://join/CODE` and typing the code work now.

## Run it on your iPhone

1. Install **Expo Go** from the App Store.
2. On your Mac:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with the iPhone Camera app.

In Settings, a **Developer** section (development builds only) has a "Pretend I have Pro" switch for testing Pro features before RevenueCat is connected.

## Sharing

Milestone cards are drawn on the phone with `react-native-view-shot` and sent with `react-native-share` (`src/app/share.tsx`, `src/lib/share.ts`). Nothing is uploaded.

- `react-native-share` isn't in Expo Go. There every button falls back to the iOS share sheet; the direct WhatsApp, Messages and Instagram Stories buttons need a development build.
- Instagram Stories needs a Meta App ID in `config.facebookAppId` (`src/config.ts`). Until then the Stories button says it isn't set up yet.

## Checks

```bash
npm test           # chain logic unit tests
npm run typecheck
npm run lint
```

## Layout

- `src/lib/chain.ts`: all chain rules (dates, late check-in, freezes, group chain, milestones). Pure and tested in `src/lib/__tests__`.
- `src/lib/dates.ts`: local-date helpers in the user's own timezone.
- `src/store/`: the on-device store.
- `src/app/`: screens (expo-router). `onboarding/` is the first-run flow, `(tabs)/` is Today, Stats and Settings.
- `src/config.ts`: domain, links and limits. Prices are never in code.
