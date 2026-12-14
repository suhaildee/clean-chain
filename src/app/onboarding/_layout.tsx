import { Stack } from 'expo-router';

import { DraftProvider } from '@/onboarding/draft';
import { useColors } from '@/theme';

export default function OnboardingLayout() {
  const c = useColors();
  return (
    <DraftProvider>
      <Stack
        screenOptions={{
          headerShown: true,
          headerTransparent: true,
          title: '',
          headerBackTitle: 'Back',
          headerTintColor: c.primary,
          contentStyle: { backgroundColor: c.bg },
        }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </DraftProvider>
  );
}
