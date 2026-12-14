import { router } from 'expo-router';

import { config } from '@/config';

/** Start the "new challenge" flow, or show the paywall when the free limit is reached. */
export function startNewChallenge(activeCount: number, isPro: boolean) {
  if (!isPro && activeCount >= config.free.maxActiveChallenges) {
    router.push({ pathname: '/paywall', params: { reason: 'challenges' } });
  } else {
    router.push('/onboarding/habit');
  }
}
