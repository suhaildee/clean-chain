import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ChainRun } from '@/components/ChainRun';
import { Button, Choice, Muted, Screen, Title } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { sinceWords } from '@/lib/checkBacks';
import { habitWithout } from '@/lib/habits';
import { freeSlots } from '@/lib/navigation';
import { createChallenge, draftFrom, setCheckBack, useAppState } from '@/store/store';

/** Opened from the "How's it going?" message, a week or a month after finishing. */
export default function CheckBack() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const isPro = useAppState((s) => s.settings.isPro);
  // Kept from when it opened, as "Don't ask me again" clears it.
  const [from] = useState(challenge?.checkBackFrom);
  if (!challenge) return <Redirect href="/(tabs)" />;
  const v = viewChallenge(challenge, new Date());
  const days = `${v.cleanDays} clean ${v.cleanDays === 1 ? 'day' : 'days'}`;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const startAgain = () => {
    if (!isPro && !freeSlots().solo) {
      router.push({ pathname: '/paywall', params: { reason: 'challenges' } });
      return;
    }
    setCheckBack(challenge.id, null);
    createChallenge(draftFrom(challenge));
    close();
  };

  return (
    <Screen
      footer={
        <Button
          kind="ghost"
          title="Don’t ask me again"
          onPress={() => {
            setCheckBack(challenge.id, null);
            close();
          }}
        />
      }>
      <View style={{ gap: 12, paddingTop: 24 }}>
        <Title style={{ textAlign: 'center' }}>How’s it going?</Title>
        <Muted style={{ textAlign: 'center' }}>
          {from ? `It’s been ${sinceWords(from, v.today)} since you finished` : 'You finished'} with {days} without{' '}
          {habitWithout(challenge.habit, challenge.customLabel)}.
        </Muted>
      </View>
      {v.longest > 0 && <ChainRun links={v.longest} kind="calm" />}
      <View style={{ gap: 10 }}>
        <Choice icon="checkmark.circle" title="Still going well" subtitle="Good to hear. That’s all we need." onPress={close} />
        <Choice icon="link" title="Start a new chain" subtitle="Same habit, day 1 today." onPress={startAgain} />
      </View>
      <Muted style={{ textAlign: 'center' }}>Had a slip or two? Your {days} still count, whatever happened since.</Muted>
    </Screen>
  );
}
