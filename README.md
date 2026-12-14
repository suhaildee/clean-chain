# Clean Chain

**Clean Chain: Quit Together.** A habit app for giving something up with friends: one "Clean today?" check-in a day, a personal chain and a group chain.

The full product brief is in [`Clean Chain - Project Brief.md`](./Clean%20Chain%20-%20Project%20Brief.md). Read it before changing anything.

## Stack

Expo SDK 58, TypeScript, expo-router. Solo mode stores everything on the phone with `expo-sqlite`'s key-value store. Supabase (groups), RevenueCat (Pro) and sharing come in later weeks; see the brief's build plan.

## Run it on your iPhone

1. Install **Expo Go** from the App Store.
2. On your Mac:
   ```bash
   npm install
   npx expo start
   ```
3. Scan the QR code with the iPhone Camera app.

In Settings, a **Developer** section (development builds only) has a "Pretend I have Pro" switch for testing Pro features before RevenueCat is connected.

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
