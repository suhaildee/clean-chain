import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { Body, Button, Card, Heading, Muted, Num, Row, Screen, Tag, Title } from '@/components/ui';
import { endDate } from '@/lib/chain';
import { LocalDate, shortLabel } from '@/lib/dates';
import { habitTitle } from '@/lib/habits';
import { viewChallenge } from '@/lib/challengeView';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { isActive, useAppState } from '@/store/store';
import type { Challenge } from '@/store/types';
import { useColors } from '@/theme';

export default function Stats() {
  const c = useColors();
  const now = useNow();
  const challenges = useAppState((s) => s.challenges);
  const isPro = useAppState((s) => s.settings.isPro);

  const totals = useMemo(() => {
    const views = challenges.map((x) => viewChallenge(x, now));
    return {
      longest: Math.max(0, ...views.map((v) => v.longest)),
      clean: views.reduce((a, v) => a + v.cleanDays, 0),
      money: views.reduce((a, v) => a + v.money, 0),
      current: Math.max(0, ...views.filter((v) => !v.c.endedAt).map((v) => v.chain)),
      count: views.length,
    };
  }, [challenges, now]);

  // Past challenges, newest first (brief, section 5b). Free for everyone.
  const past = useMemo(
    () =>
      challenges
        .filter((x) => !isActive(x, now))
        .map((x) => viewChallenge(x, now))
        .sort((a, b) => (b.c.endedAt ?? lastDay(b.c)).localeCompare(a.c.endedAt ?? lastDay(a.c))),
    [challenges, now],
  );

  return (
    <Screen edges={['top']} tabs>
      <Title>Stats</Title>
      <View style={{ gap: 12, opacity: isPro ? 1 : 0.35 }} accessibilityElementsHidden={!isPro}>
        <Row style={{ gap: 12 }}>
          <StatCard label="Current chain" value={String(totals.current)} />
          <StatCard label="Longest chain" value={String(totals.longest)} />
        </Row>
        <Row style={{ gap: 12 }}>
          <StatCard label="Clean days" value={String(totals.clean)} />
          <StatCard label="Money kept" value={formatMoney(totals.money)} />
        </Row>
        <Muted>
          Across {totals.count} {totals.count === 1 ? 'challenge' : 'challenges'}.
        </Muted>
      </View>
      {!isPro && (
        <Card style={{ gap: 12 }}>
          <Row>
            <SymbolView name="chart.bar.fill" tintColor={c.primary} size={24} />
            <Body style={{ flex: 1, fontWeight: '600' }}>See your whole story</Body>
            <Tag>PRO</Tag>
          </Row>
          <Muted>Longest chains, total clean days and money kept, across every challenge.</Muted>
          <Button title="See Clean Chain Pro" onPress={() => router.push({ pathname: '/paywall', params: { reason: 'stats' } })} />
        </Card>
      )}
      {past.length > 0 && (
        <View style={{ gap: 10, marginTop: 8 }}>
          <Heading>Past challenges</Heading>
          {past.map((v) => {
            const end = v.c.endedAt ? v.c.endedAt.slice(0, 10) : lastDay(v.c);
            return (
              <Pressable
                key={v.c.id}
                onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: v.c.id } })}
                accessibilityRole="button">
                <Card style={{ gap: 4 }}>
                  <Row>
                    <Body style={{ flex: 1, fontWeight: '600' }}>{habitTitle(v.c.habit, v.c.customLabel)}</Body>
                    {v.c.remote && <Tag>GROUP</Tag>}
                  </Row>
                  <Muted style={{ fontSize: 14 }}>
                    {shortLabel(v.c.startDate)} to {shortLabel(end)} · {v.cleanDays} clean {v.cleanDays === 1 ? 'day' : 'days'} · longest
                    chain {v.longest}
                  </Muted>
                </Card>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

function lastDay(c: Challenge): LocalDate {
  return endDate(c.startDate, c.lengthDays) ?? c.startDate;
}

function StatCard({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <Card style={{ flex: 1, gap: 4 }}>
      <Num style={{ fontSize: 32, color: c.primary }}>{value}</Num>
      <Muted style={{ fontSize: 14 }}>{label}</Muted>
    </Card>
  );
}
