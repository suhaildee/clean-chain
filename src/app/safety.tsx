import { router } from 'expo-router';

import { SafetyNoticeBody } from '@/components/SafetyNotice';
import { Button, Screen } from '@/components/ui';

/** The same notice, opened from Settings. */
export default function SafetyModal() {
  return (
    <Screen footer={<Button title="Close" kind="secondary" onPress={() => router.back()} />}>
      <SafetyNoticeBody />
    </Screen>
  );
}
