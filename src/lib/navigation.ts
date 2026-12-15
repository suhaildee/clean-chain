import { router } from 'expo-router';

import { activeChallenges, getState } from '@/store/store';
import type { AppState } from '@/store/types';

/**
 * Brief, section 6: free users get one solo challenge and one group at the same
 * time (a group they join counts). Pro has no limit.
 */
export function freeSlots(s: AppState = getState()): { solo: boolean; group: boolean } {
  const active = activeChallenges(s);
  return { solo: !active.some((c) => !c.remote), group: !active.some((c) => !!c.remote) };
}

/** Start the "new challenge" flow, or show the paywall when both free slots are used. */
export function startNewChallenge(isPro: boolean) {
  const slots = freeSlots();
  if (!isPro && !slots.solo && !slots.group) {
    router.push({ pathname: '/paywall', params: { reason: 'challenges' } });
  } else {
    router.push('/onboarding/habit');
  }
}
