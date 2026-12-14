import { router } from 'expo-router';
import { View } from 'react-native';

import { SafetyNoticeBody } from '@/components/SafetyNotice';
import { Button, Screen } from '@/components/ui';
import { updateSettings } from '@/store/store';

export default function AlcoholSafety() {
  return (
    <Screen
      footer={
        <Button
          title="I understand"
          onPress={() => {
            updateSettings({ alcoholNoticeSeen: true });
            router.push('/onboarding/why');
          }}
        />
      }>
      <View style={{ height: 40 }} />
      <SafetyNoticeBody />
    </Screen>
  );
}
