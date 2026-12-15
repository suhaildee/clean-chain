import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { Chain } from '@/components/Chain';
import { UndoButton } from '@/components/UndoButton';
import { Button, Heading, Muted, Num, Screen } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

export default function CheckinDone() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const [ring] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(ring, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }).start();
  }, [ring]);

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
          <Animated.View
            accessibilityElementsHidden
            style={{
              width: 130,
              height: 84,
              borderRadius: 42,
              borderWidth: 18,
              borderColor: c.accent,
              boxShadow: `0 0 0 14px ${c.glow}`,
              opacity: ring,
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { rotate: '-12deg' }],
            }}
          />
        </View>
        <View style={{ alignItems: 'center' }}>
          <Num style={{ fontSize: 48, lineHeight: 52, fontWeight: '900' }} accessibilityRole="header">
            Day {v.dayNo}.
          </Num>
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
