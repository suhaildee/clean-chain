import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { HealthMilestones, Heatmap, MoneyChart } from '@/components/Insights';

import { Body, Button, Card, CountUp, Heading, Muted, Row, Screen, Tag, Title } from '@/components/ui';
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
  useAppState((s) => s.settings.currency); // re-render money when the currency changes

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

  // The challenge the heatmap, money and health cards are about.
  const views = useMemo(
    () =>
      challenges
        .map((x) => viewChallenge(x, now))
        .sort((a, b) => Number(isActive(b.c, now)) - Number(isActive(a.c, now)) || b.c.startDate.localeCompare(a.c.startDate)),
    [challenges, now],
  );
  const [pickedId, setPickedId] = useState<string | null>(null);
  const picked = views.find((v) => v.c.id === pickedId) ?? views[0];

  return (
    <Screen edges={['top']} tabs>
      <Title>Stats</Title>
      {views.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -24 }}>
          <View style={{ width: 16 }} />
          {views.map((v) => {
            const on = v.c.id === picked?.c.id;
            return (
              <Pressable
                key={v.c.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setPickedId(v.c.id)}
                style={{
                  paddingHorizontal: 14,
                  height: 36,
                  borderRadius: 18,
                  justifyContent: 'center',
                  backgroundColor: on ? c.primary : c.card,
                  borderWidth: on ? 0 : 1,
                  borderColor: c.border,
                }}>
                <Text style={{ color: on ? c.onPrimary : c.text, fontWeight: '600', fontSize: 14 }}>{v.title}</Text>
              </Pressable>
            );
          })}
          <View style={{ width: 16 }} />
        </ScrollView>
      )}
      {picked && <Heatmap key={picked.c.id} v={picked} />}
      {picked && isPro && picked.moneyTracked && <MoneyChart key={`m-${picked.c.id}`} v={picked} />}
      {picked && <HealthMilestones v={picked} />}
      <View style={{ gap: 12, opacity: isPro ? 1 : 0.35 }} accessibilityElementsHidden={!isPro}>
        <Row style={{ gap: 12 }}>
          <StatCard label="Current chain" value={totals.current} />
          <StatCard label="Longest chain" value={totals.longest} />
        </Row>
        <Row style={{ gap: 12 }}>
          <StatCard label="Clean days" value={totals.clean} />
          <StatCard label="Money kept" value={totals.money} format={formatMoney} />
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

function StatCard({ label, value, format }: { label: string; value: number; format?: (n: number) => string }) {
  const c = useColors();
  return (
    <Card style={{ flex: 1, gap: 4 }}>
      <CountUp to={value} format={format} style={{ fontSize: 32, color: c.primary }} />
      <Muted style={{ fontSize: 14 }}>{label}</Muted>
    </Card>
  );
}
