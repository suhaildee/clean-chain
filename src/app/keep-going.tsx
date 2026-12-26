import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import { ChainRun } from '@/components/ChainRun';
import { Button, Muted, Option, Screen, Title } from '@/components/ui';
import { daysSinceEnd } from '@/lib/chain';
import { viewChallenge } from '@/lib/challengeView';
import { addDays, shortLabel } from '@/lib/dates';
import { extendGroup } from '@/lib/groups';
import { extendChallenge, useAppState } from '@/store/store';
import { useColors } from '@/theme';

const CHOICES: { days: number | null; title: string }[] = [
  { days: null, title: 'No end date' },
  { days: 30, title: '30 more days' },
  { days: 7, title: '7 more days' },
];

/** After "Keep my chain going" on the finish screen: how far this time. */
export default function KeepGoing() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  // Read once: the chain on this screen shouldn't jump as the challenge changes under it.
  const [v] = useState(() => (challenge ? viewChallenge(challenge, new Date()) : null));

  if (!challenge || !v) return <Redirect href="/(tabs)" />;
  const isGroup = !!challenge.remote;
  const gap = daysSinceEnd(v.c.remote?.challengeStart ?? v.c.startDate, v.total, v.today);
  // A group can't skip the days nobody could answer, so its chains start over after a gap.
  const chain = isGroup && gap > 0 ? 0 : v.chain;

  const go = async () => {
    setBusy(true);
    try {
      if (isGroup) await extendGroup(challenge, picked == null ? null : picked + gap);
      else extendChallenge(challenge.id, picked);
      router.dismissAll();
    } catch (e) {
      setBusy(false);
      Alert.alert('That didn’t work', (e as Error).message);
    }
  };

  return (
    <Screen
      footer={
        busy ? (
          <ActivityIndicator color={c.primary} style={{ height: 56 }} />
        ) : (
          <>
            <Button title="Keep going" onPress={go} />
            <Button kind="ghost" title="Back" onPress={() => router.back()} />
          </>
        )
      }>
      <Title>How far this time?</Title>
      <Muted>
        {chain > 0
          ? `Your ${chain} ${chain === 1 ? 'link stays' : 'links stay'} where ${chain === 1 ? 'it is' : 'they are'}. Today’s check-in adds number ${chain + 1}.`
          : `Your ${v.cleanDays} clean ${v.cleanDays === 1 ? 'day still counts' : 'days still count'}. Today’s check-in starts a new chain.`}
      </Muted>
      <ChainRun links={chain} kind="next" />
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        {CHOICES.map((o) => (
          <Option
            key={o.title}
            title={o.title}
            subtitle={
              o.days == null
                ? isGroup
                  ? 'The whole group carries on'
                  : 'Stop whenever you like'
                : `Until ${shortLabel(addDays(v.today, o.days - 1))}${isGroup ? ', for the whole group' : ''}`
            }
            selected={picked === o.days}
            onPress={() => setPicked(o.days)}
          />
        ))}
      </View>
    </Screen>
  );
}
