import { router } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import { Alert } from 'react-native';

import { getState, updateSettings } from '@/store/store';

/**
 * After the 7-day milestone, once ever (brief, section 5b): first ask
 * "Enjoying Clean Chain?". Yes opens the store's rating prompt; not really
 * opens feedback, so problems come to us instead of a low review.
 */
export async function maybeAskForReview(kind: string, value: number) {
  if (kind !== 'chain' || value < 7 || getState().settings.reviewAsked) return;
  updateSettings({ reviewAsked: true });
  Alert.alert('Enjoying Clean Chain?', undefined, [
    {
      text: 'Not really',
      onPress: () => router.push({ pathname: '/feedback', params: { kind: 'unhappy' } }),
    },
    {
      text: 'Yes!',
      onPress: async () => {
        try {
          if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
        } catch {
          // Not available (simulator, Expo Go): nothing to do.
        }
      },
    },
  ]);
}
