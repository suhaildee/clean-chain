import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { ChallengeView } from '@/lib/challengeView';
import { answerableDates } from '@/lib/chain';
import { LocalDate, longLabel } from '@/lib/dates';
import { checkIn, currentPause, keepChallenge, useAppState } from '@/store/store';
import { useColors } from '@/theme';

import { Chain } from './Chain';

import { Button, Card, Muted, Row, Tag, Title } from './ui';

/** "Clean today?" with two big buttons. Asks about yesterday first if it's still open. */
/** `chain` false leaves out the chain footer, where the screen already shows the chain (the challenge screen). */
export function CheckinCard({ v, now, chain = true }: { v: ChallengeView; now: Date; chain?: boolean }) {
  const c = useColors();
  // Changing an answer: allowed while the day is still open (until noon the next day).
  const [editing, setEditing] = useState<LocalDate | null>(null);
  const open = answerableDates({ ...v.c, now });
  const editable = open.find((d) => v.c.checkins.some((x) => x.date === d)) ?? null;
  const date = editing && open.includes(editing) ? editing : v.toAnswer[0];
  const pause = currentPause(v.c, now);
  const late = date && date !== v.today;
  const total = v.total ? ` of ${v.total}` : '';
  const slippedToday = v.c.checkins.some((x) => x.date === v.today && x.status === 'slipped');

  const answer = (status: 'clean' | 'slipped') => {
    const chainBefore = v.chain;
    const reached = checkIn(v.c.id, date, status, now);
    setEditing(null);
    if (status === 'slipped') {
      router.push({ pathname: '/slip', params: { id: v.c.id, links: String(chainBefore) } });
    } else if (reached.length > 0) {
      router.push({ pathname: '/milestone', params: { id: v.c.id, kind: reached[0].kind, value: String(reached[0].value) } });
    } else {
      router.push({ pathname: '/checkin-done', params: { id: v.c.id } });
    }
  };

  if (v.onHold) return <OnHoldCard v={v} />;

  if (!date && pause && pause.from <= v.today) {
    return (
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Tag>{v.title.toUpperCase()}</Tag>
          <Muted style={{ fontSize: 14 }}>Paused</Muted>
        </Row>
        <Row>
          <SymbolView name="pause.circle.fill" tintColor={c.primary} size={28} />
          <Title style={{ fontSize: 24, lineHeight: 30, flex: 1 }}>Taking a break.</Title>
        </Row>
        <Muted>Your chain is safe until {longLabel(pause.to)}. Check-ins start again the day after.</Muted>
        {chain && <ChainFooter v={v} />}
      </Card>
    );
  }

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
          <SymbolView
            name={slippedToday ? 'arrow.clockwise.circle.fill' : 'checkmark.circle.fill'}
            tintColor={slippedToday ? c.amberText : c.primary}
            size={28}
          />
          <Title style={{ fontSize: 24, lineHeight: 30, flex: 1 }}>
            {slippedToday ? 'Thanks for being honest.' : 'Today\u2019s link is in.'}
          </Title>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Muted>{slippedToday ? 'A new chain starts tomorrow.' : 'See you tomorrow.'}</Muted>
          {editable && (
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setEditing(editable)}>
              <Text style={{ color: c.primary, fontWeight: '600', fontSize: 15 }}>
                {editable === v.today ? "Change today's answer" : "Change yesterday's answer"}
              </Text>
            </Pressable>
          )}
        </Row>
        {chain && <ChainFooter v={v} />}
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
      {editing && <Button kind="ghost" title="Keep my answer" onPress={() => setEditing(null)} />}
      {chain && <ChainFooter v={v} />}
    </Card>
  );
}

/**
 * Pro ended and this is an extra challenge (brief, section 6): the chain and
 * history stay, no check-ins until renewing or picking this one instead.
 */
export function OnHoldCard({ v }: { v: ChallengeView }) {
  const c = useColors();
  const kind = v.c.remote ? 'group' : 'solo challenge';
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Tag>{v.title.toUpperCase()}</Tag>
        <Muted style={{ fontSize: 14 }}>On hold</Muted>
      </Row>
      <Row>
        <SymbolView name="pause.circle.fill" tintColor={c.primary} size={28} />
        <Title style={{ fontSize: 24, lineHeight: 30, flex: 1 }}>Your chain is safe here.</Title>
      </Row>
      <Muted>
        Without Pro you check in to one {kind} at a time. This one is on hold
        {v.c.remote ? ', and your friends’ chain keeps going without you' : ''}. Nothing is lost.
      </Muted>
      <Button title="Renew Pro" icon="sparkles" onPress={() => router.push({ pathname: '/paywall', params: { reason: 'renew' } })} />
      <Button kind="secondary" title={`Check in to this ${kind} instead`} onPress={() => keepChallenge(v.c)} />
    </Card>
  );
}

/** This challenge's own chain, inside its card, so it's clear which challenge it belongs to. */
function ChainFooter({ v }: { v: ChallengeView }) {
  const c = useColors();
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12, marginTop: 2 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{v.chain === 0 ? 'New chain' : `${v.chain}-day chain`}</Text>
        <Muted style={{ fontSize: 14 }}>
          {v.left == null ? `Day ${v.dayNo}` : v.left === 0 ? 'Last day' : `${v.left} ${v.left === 1 ? 'day' : 'days'} left`}
        </Muted>
      </Row>
      <Chain links={v.chain} tail={v.todayAnswered ? null : 'today'} />
      <FreezeLine v={v} />
    </View>
  );
}

/** This challenge's streak freezes; for someone who never had Pro, a small hint instead. */
function FreezeLine({ v }: { v: ChallengeView }) {
  const c = useColors();
  const isPro = useAppState((s) => s.settings.isPro);
  const { available, cap, nextIn } = v.freezes;
  if (!isPro && available === 0) {
    if (cap > 0) return null; // Pro ended and its freezes are used up: nothing to show.
    return (
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/paywall', params: { reason: 'freeze' } })}>
        <Row style={{ gap: 6 }}>
          <SymbolView name="snowflake" tintColor={c.muted} size={14} />
          <Muted style={{ fontSize: 13, flex: 1 }}>Streak freezes protect a missed day</Muted>
          <Tag>PRO</Tag>
        </Row>
      </Pressable>
    );
  }
  const have = available > 0 ? `${available} streak ${available === 1 ? 'freeze' : 'freezes'} ready` : 'No streak freezes yet';
  const next = !isPro
    ? ' from Pro'
    : available < cap
      ? ` · next in ${nextIn} clean ${nextIn === 1 ? 'day' : 'days'}`
      : " · that's the most you can hold";
  return (
    <Row style={{ gap: 6 }}>
      <SymbolView name="snowflake" tintColor={c.muted} size={14} />
      <Muted style={{ fontSize: 13, flex: 1 }}>
        {have}
        {next}
      </Muted>
    </Row>
  );
}
