/**
 * Which opening animation is on screen (components/Opening.tsx).
 * - quick: every cold start, about a second.
 * - intro: once, before onboarding, about five seconds and skippable.
 */
import { useSyncExternalStore } from 'react';

import { getState } from '@/store/store';

export type OpeningKind = 'quick' | 'intro';

/** What a cold start plays: the intro only for someone who hasn't started yet. */
export function openingFor(s: { onboarded: boolean; introSeen?: boolean }): OpeningKind {
  return !s.onboarded && !s.introSeen ? 'intro' : 'quick';
}

let playing: OpeningKind | null = openingFor(getState());
const listeners = new Set<() => void>();

function set(next: OpeningKind | null) {
  playing = next;
  listeners.forEach((l) => l());
}

/** Play an opening again, over whatever is showing. */
export const playOpening = (kind: OpeningKind) => set(kind);
export const endOpening = () => set(null);

/** The opening on screen now, or null once the app is clear. */
export function useOpening(): OpeningKind | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => playing,
  );
}
