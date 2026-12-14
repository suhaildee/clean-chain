import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Body, Button, Card, Muted, Option, Screen, Steps, Title } from '@/components/ui';
import { useDraft } from '@/onboarding/draft';
import { createChallenge, getState } from '@/store/store';
import { useColors } from '@/theme';

export default function Together() {
  const c = useColors();
  const { draft } = useDraft();
  const [mode, setMode] = useState<'solo' | 'friends'>('solo');

  const start = () => {
    const firstTime = !getState().onboarded;
    createChallenge(draft);
    router.dismissAll();
    router.replace('/(tabs)');
    // Soft paywall once, at the end of the first onboarding (brief, section 6).
    if (firstTime) router.push({ pathname: '/paywall', params: { reason: 'onboarding' } });
  };

  return (
    <Screen footer={<Button title="Start my chain" onPress={start} />}>
      <View style={{ height: 40 }} />
      <Steps at={6} of={6} />
      <Title>Solo or with friends?</Title>
      <Body>Friends make it easier. You&apos;ll see each other&apos;s chains, and a group chain grows on days you all stay clean.</Body>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        <Option title="Just me" subtitle="No account needed" icon="person" selected={mode === 'solo'} onPress={() => setMode('solo')} />
        <Option
          title="With friends"
          subtitle="Sign in with Apple, then share a link"
          icon="person.3"
          selected={mode === 'friends'}
          onPress={() => setMode('friends')}
        />
      </View>
      {mode === 'friends' && (
        <Card style={{ backgroundColor: c.tint }}>
          <Body style={{ fontWeight: '600' }}>Group challenges are coming in the next build.</Body>
          <Muted>Start on your own today. Your chain will move into your account when you sign in, and you can invite friends to it then.</Muted>
        </Card>
      )}
    </Screen>
  );
}
