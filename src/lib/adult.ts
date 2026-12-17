import { Alert } from 'react-native';

import type { HabitId } from '@/lib/habits';
import { getState, updateSettings } from '@/store/store';

/** Alcohol, smoking and vaping are for adults (brief, section 5b). */
export function needsAdult(habit: HabitId | null | undefined): boolean {
  return habit === 'alcohol' || habit === 'smoking' || habit === 'vape' || habit === 'vaping';
}

/**
 * Asks once "Are you 18 or older?" before an alcohol or vaping challenge.
 * Calls onYes right away if it's not needed or was already confirmed.
 */
export function confirmAdult(habit: HabitId | null | undefined, onYes: () => void) {
  if (!needsAdult(habit) || getState().settings.adultConfirmed) {
    onYes();
    return;
  }
  Alert.alert('Are you 18 or older?', 'Challenges about alcohol, smoking and vaping are for adults.', [
    {
      text: 'No',
      style: 'cancel',
      onPress: () => Alert.alert('This one is for adults', 'Try sugar, junk food or social media instead. Those are open to everyone.'),
    },
    {
      text: 'Yes, I’m 18+',
      onPress: () => {
        updateSettings({ adultConfirmed: true });
        onYes();
      },
    },
  ]);
}
