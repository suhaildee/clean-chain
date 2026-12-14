import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import type { ChallengeView } from '@/lib/challengeView';
import { longLabel } from '@/lib/dates';
import { checkIn } from '@/store/store';
import { useColors } from '@/theme';

import { Button, Card, Muted, Row, Tag, Title } from './ui';

/** "Clean today?" with two big buttons. Asks about yesterday first if it's still open. */
export function CheckinCard({ v, now }: { v: ChallengeView; now: Date }) {
  const c = useColors();
  const date = v.toAnswer[0];
  const late = date && date !== v.today;
  const total = v.c.lengthDays ? ` of ${v.c.lengthDays}` : '';

  const answer = (status: 'clean' | 'slipped') => {
    const chainBefore = v.chain;
    const reached = checkIn(v.c.id, date, status, now);
    if (status === 'slipped') {
      router.push({ pathname: '/slip', params: { id: v.c.id, links: String(chainBefore) } });
    } else if (reached.length > 0) {
      router.push({ pathname: '/milestone', params: { id: v.c.id, kind: reached[0].kind, value: String(reached[0].value) } });
    } else {
      router.push({ pathname: '/checkin-done', params: { id: v.c.id } });
    }
  };

  if (!date) {
    return (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tag>{v.title.toUpperCase()}</Tag>
          <Muted style={{ fontSize: 14 }}>
            Day {v.dayNo}
            {total}
          </Muted>
        </Row>
        <Row>
          <SymbolView name="checkmark.circle.fill" tintColor={c.primary} size={28} />
          <Title style={{ fontSize: 24, lineHeight: 30, flex: 1 }}>Today&apos;s link is in.</Title>
        </Row>
        <Muted>See you tomorrow.</Muted>
      </Card>
    );
  }

  return (
    <Card style={[{ gap: 14 }, late ? { borderWidth: 2, borderColor: c.primary } : {}]}>
      <Row style={{ justifyContent: 'space-between' }}>
        {late ? <Tag>OPEN UNTIL 12:00 NOON</Tag> : <Tag>{v.title.toUpperCase()}</Tag>}
        <Muted style={{ fontSize: 14 }}>
          Day {v.dayNo}
          {total}
        </Muted>
      </Row>
      <Title style={{ fontSize: 28, lineHeight: 33 }}>{late ? 'How was yesterday?' : 'Clean today?'}</Title>
      {late && <Muted style={{ marginTop: -6 }}>{longLabel(date)}. You can still check in for it this morning.</Muted>}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button
          title={late ? 'Clean yesterday' : 'Yes, clean today'}
          onPress={() => answer('clean')}
          style={{ flex: 2, paddingHorizontal: 8 }}
        />
        <Button title="I slipped" kind="secondary" onPress={() => answer('slipped')} style={{ flex: 1, paddingHorizontal: 8 }} />
      </View>
    </Card>
  );
}
