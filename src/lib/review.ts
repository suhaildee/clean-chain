import * as StoreReview from 'expo-store-review';

import { getState, updateSettings } from '@/store/store';

/**
 * Apple's rating prompt, once ever, after the 7-day milestone (brief, section 5b).
 * Called as the person leaves the milestone screen, never in the middle of it.
 */
export async function maybeAskForReview(kind: string, value: number) {
  if (kind !== 'chain' || value < 7 || getState().settings.reviewAsked) return;
  updateSettings({ reviewAsked: true });
  try {
    if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
  } catch {
    // Not available (simulator, Expo Go): nothing to do.
  }
}
