import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { Chain } from '@/components/Chain';
import { UndoButton } from '@/components/UndoButton';
import { Body, Button, Card, Muted, Row, Screen, Title } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

/** Kind, not preachy, never red (brief, sections 5 and 7). */
export default function Slip() {
  const c = useColors();
  const { id, links } = useLocalSearchParams<{ id: string; links: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  if (!challenge) return null;
  const made = Number(links) || 0;
  const v = viewChallenge(challenge, new Date());

  const message =
    made === 0
      ? 'Tomorrow is a fresh link. Start a new chain then?'
      : `You made ${made} ${made === 1 ? 'link' : 'links'}, and that still counts. Start a new one tomorrow?`;

  return (
    <Screen
      footer={
        <>
          <Button title="Start again tomorrow" onPress={() => router.back()} />
          <UndoButton challengeId={challenge.id} onUndone={() => router.back()} />
        </>
      }>
      <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: c.amberBg, alignItems: 'center', justifyContent: 'center', marginTop: 20 }}>
        <SymbolView name="arrow.counterclockwise" tintColor={c.amberText} size={28} />
      </View>
      <Title>Chain reset.</Title>
      <Body style={{ fontSize: 19, lineHeight: 27 }}>{message}</Body>
      {made > 0 && (
        <Card>
          <Chain links={made} color={c.amber} />
          {v.longest > 0 && <Muted style={{ fontSize: 14 }}>Your longest chain is still {v.longest} {v.longest === 1 ? 'day' : 'days'}.</Muted>}
        </Card>
      )}
      {challenge.why ? (
        <Card style={{ gap: 6 }}>
          <Muted style={{ fontSize: 13, fontWeight: '600', letterSpacing: 0.5 }}>YOU SAID</Muted>
          <Body style={{ fontSize: 18, lineHeight: 25 }}>“{challenge.why}”</Body>
        </Card>
      ) : null}
      <Row style={{ alignItems: 'flex-start', gap: 10 }}>
        <SymbolView name="lock" tintColor={c.muted} size={16} style={{ marginTop: 2 }} />
        <Muted style={{ flex: 1, fontSize: 14 }}>This stays on your phone. In group challenges, friends see that your chain restarted, not why.</Muted>
      </Row>
    </Screen>
  );
}
