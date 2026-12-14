import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Chain } from '@/components/Chain';
import { CheckinCard } from '@/components/CheckinCard';
import { Body, Button, Card, Heading, Muted, Num, ProgressBar, Row, Screen, Tag, Title } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { longLabel } from '@/lib/dates';
import { startNewChallenge } from '@/lib/navigation';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { applyFreeze, isActive, useAppState } from '@/store/store';
import { useColors } from '@/theme';

function greeting(now: Date) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function Home() {
  const c = useColors();
  const now = useNow();
  const challenges = useAppState((s) => s.challenges);
  const name = useAppState((s) => s.displayName);
  const isPro = useAppState((s) => s.settings.isPro);

  const views = useMemo(
    () => challenges.filter((x) => isActive(x, now)).map((x) => viewChallenge(x, now)),
    [challenges, now],
  );
  // Ask about the challenge that still needs an answer first.
  const main = views.find((v) => v.toAnswer.length > 0) ?? views[0];

  return (
    <Screen edges={['top']}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Muted>{longLabel(main?.today ?? new Date().toISOString().slice(0, 10))}</Muted>
          <Heading style={{ fontSize: 26, lineHeight: 31, marginTop: 2 }}>
            {greeting(now)}
            {name ? `, ${name}` : ''}
          </Heading>
        </View>
      </Row>

      {!main ? (
        <Card style={{ alignItems: 'flex-start', gap: 14 }}>
          <Title style={{ fontSize: 26 }}>Start a new chain</Title>
          <Body>Pick something to give up, and how long for.</Body>
          <Button title="New challenge" onPress={() => startNewChallenge(0, isPro)} style={{ alignSelf: 'stretch' }} />
        </Card>
      ) : (
        <>
          <CheckinCard v={main} now={now} />

          <Card>
            <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Body style={{ fontWeight: '600' }}>Your chain</Body>
              <Num style={{ fontSize: 22, color: c.primary }}>
                {main.chain} {main.chain === 1 ? 'link' : 'links'}
              </Num>
            </Row>
            <Chain links={main.chain} tail={main.todayAnswered ? null : 'today'} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Muted style={{ fontSize: 14 }}>{main.todayAnswered ? 'Link added today' : "Today's link is waiting"}</Muted>
              <Muted style={{ fontSize: 14 }}>
                {main.left == null ? `Day ${main.dayNo}` : main.left === 0 ? 'Last day' : `${main.left} days left`}
              </Muted>
            </Row>
          </Card>

          {main.freezable && (
            <Card style={{ gap: 10 }}>
              <Row>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
                  <SymbolView name="snowflake" tintColor={c.primary} size={22} />
                </View>
                <Body style={{ flex: 1, fontWeight: '600' }}>Missed yesterday?</Body>
                {!isPro && <Tag>PRO</Tag>}
              </Row>
              <Muted>A chain freeze protects one missed day, so your chain keeps going. One freeze every 30 days.</Muted>
              <Button
                kind="secondary"
                title="Use a freeze"
                onPress={() => {
                  if (!isPro) router.push({ pathname: '/paywall', params: { reason: 'freeze' } });
                  else applyFreeze(main.c.id, main.freezable!, now);
                }}
              />
            </Card>
          )}

          {main.c.moneyOn && main.c.dailyCost ? (
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <SymbolView name="banknote" tintColor={c.primary} size={24} />
              <Body style={{ flex: 1 }}>Money kept</Body>
              <Num style={{ fontSize: 22, color: c.primary }}>{formatMoney(main.money)}</Num>
            </Card>
          ) : null}

          <Row style={{ justifyContent: 'space-between', marginTop: 2 }}>
            <Body style={{ fontWeight: '600' }}>Your challenges</Body>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => startNewChallenge(views.length, isPro)}>
              <Text style={{ color: c.primary, fontSize: 15, fontWeight: '600' }}>New</Text>
            </Pressable>
          </Row>
          {views.map((v) => (
            <Pressable
              key={v.c.id}
              accessibilityRole="button"
              accessibilityLabel={`${v.title}, day ${v.dayNo}`}
              onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: v.c.id } })}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14 }}>
                <View style={{ flex: 1 }}>
                  <Body style={{ fontWeight: '600', fontSize: 15 }}>{v.title}</Body>
                  <Muted style={{ fontSize: 13 }}>
                    Just you · Day {v.dayNo}
                    {v.c.lengthDays ? ` of ${v.c.lengthDays}` : ''}
                  </Muted>
                </View>
                {v.c.lengthDays ? (
                  <View style={{ width: 60 }}>
                    <ProgressBar value={v.progress} />
                  </View>
                ) : (
                  <Num style={{ color: c.primary, fontSize: 17 }}>{v.chain}</Num>
                )}
                <SymbolView name="chevron.right" tintColor={c.muted} size={14} />
              </Card>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}
