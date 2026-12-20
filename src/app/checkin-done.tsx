import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Chain } from '@/components/Chain';
import { Motion } from '@/components/Motion';
import { UndoButton } from '@/components/UndoButton';
import { Button, CountUp, Heading, Muted, Screen } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { linkSnap } from '@/lib/scenes';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

export default function CheckinDone() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  if (!challenge) return null;
  const v = viewChallenge(challenge, new Date());

  const sub =
    v.left == null
      ? `${v.cleanDays} clean ${v.cleanDays === 1 ? 'day' : 'days'} so far.`
      : v.left === 0
        ? 'That was the last day.'
        : v.left <= 3
          ? `${v.left} ${v.left === 1 ? 'day' : 'days'} left. You've got this.`
          : `${v.left} days to go.`;

  return (
    <Screen
      scroll={false}
      footer={
        <>
          <Button title="Done" onPress={() => router.back()} />
          <UndoButton challengeId={challenge.id} onUndone={() => router.back()} />
        </>
      }>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 }}>
        <View
          style={{
            width: 280,
            height: 280,
            borderRadius: 140,
            backgroundColor: c.halo,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Motion scene={linkSnap} style={{ width: 280, height: 280 }} />
        </View>
        <View style={{ alignItems: 'center' }}>
          <CountUp
            to={v.dayNo}
            format={(n) => `Day ${n}.`}
            ms={1000}
            style={{ fontSize: 48, lineHeight: 52, fontWeight: '900' }}
          />
          <Heading style={{ fontSize: 26, marginTop: 4 }}>Link added.</Heading>
        </View>
        <Muted style={{ textAlign: 'center', fontSize: 16 }}>{sub}</Muted>
        <View style={{ width: 330 }}>
          <Chain links={Math.max(0, v.chain - 1)} tail="new" scale={0.7} align="center" />
        </View>
      </View>
    </Screen>
  );
}
