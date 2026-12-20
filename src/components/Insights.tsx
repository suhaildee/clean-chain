/** Stats cards: calendar heatmap, money kept over time, health milestones. */
import { SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';

import type { DayState } from '@/lib/chain';
import type { ChallengeView } from '@/lib/challengeView';
import { couldBuy, healthInfo, healthProgress, monthGrid, monthOf, moneyOverTime, sample, shiftMonth } from '@/lib/insights';
import { formatMoney } from '@/lib/money';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

import { Body, Card, CountUp, Muted, Row } from './ui';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function monthName(month: string) {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export function Heatmap({ v }: { v: ChallengeView }) {
  const c = useColors();
  const first = monthOf(v.c.startDate);
  const last = monthOf(v.today);
  const [month, setMonth] = useState(last);
  const weeks = monthGrid(month, v.days, v.today);

  const fill: Record<DayState, { bg: string; fg: string; border?: string }> = {
    clean: { bg: c.chain, fg: c.onChain },
    slipped: { bg: c.amber, fg: '#3B2200' },
    frozen: { bg: c.freeze, fg: '#082F49' },
    paused: { bg: c.track, fg: c.muted, border: c.borderStrong },
    missed: { bg: c.track, fg: c.muted },
    pending: { bg: 'transparent', fg: c.text, border: c.chainPending },
  };

  const arrow = (dir: -1 | 1, enabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? 'Previous month' : 'Next month'}
      disabled={!enabled}
      hitSlop={10}
      onPress={() => setMonth((m) => shiftMonth(m, dir))}
      style={{ opacity: enabled ? 1 : 0.25, padding: 4 }}>
      <SymbolView name={dir < 0 ? 'chevron.left' : 'chevron.right'} tintColor={c.text} size={16} />
    </Pressable>
  );

  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        {arrow(-1, month > first)}
        <Body style={{ fontWeight: '700' }}>{monthName(month)}</Body>
        {arrow(1, month < last)}
      </Row>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {WEEKDAYS.map((d, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: c.muted, fontSize: 12, fontWeight: '600' }}>
            {d}
          </Text>
        ))}
      </View>
      <Animated.View key={month} entering={FadeIn.duration(250)} style={{ gap: 6 }}>
        {weeks.map((w, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
            {w.map((cell, j) => {
              const f = cell.state ? fill[cell.state] : null;
              return (
                <View
                  key={j}
                  accessible={!!cell.date}
                  accessibilityLabel={cell.date ? `${cell.day}: ${cell.state ?? 'not in this challenge'}` : undefined}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    borderRadius: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: f ? f.bg : cell.date ? c.bg : 'transparent',
                    borderWidth: cell.today || f?.border ? 1.5 : 0,
                    borderStyle: cell.today ? 'dashed' : 'solid',
                    borderColor: cell.today ? c.chainPending : f?.border,
                  }}>
                  {cell.day != null && (
                    <Text style={{ fontSize: 12, fontWeight: '600', color: f ? f.fg : c.muted, opacity: f ? 1 : 0.6 }}>{cell.day}</Text>
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </Animated.View>
      <Row style={{ gap: 14, flexWrap: 'wrap' }}>
        <Key color={c.chain} label="Clean" />
        <Key color={c.amber} label="Slipped" />
        <Key color={c.freeze} label="Frozen" />
        <Key color={c.track} label="Missed" />
      </Row>
    </Card>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  const c = useColors();
  return (
    <Row style={{ gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ color: c.muted, fontSize: 12 }}>{label}</Text>
    </Row>
  );
}

/** Pro, for habits with money kept on. */
export function MoneyChart({ v }: { v: ChallengeView }) {
  const c = useColors();
  useAppState((s) => s.settings.currency); // re-render when the currency changes
  const points = sample(moneyOverTime(v.days, v.c.dailyCost ?? 0), 24);
  const total = points.at(-1)?.total ?? 0;
  const max = Math.max(1, total);
  const treat = couldBuy(total);
  return (
    <Card style={{ gap: 12 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <View>
          <Muted style={{ fontSize: 13, fontWeight: '600', letterSpacing: 0.5 }}>MONEY KEPT</Muted>
          <CountUp to={total} format={formatMoney} ms={1500} style={{ fontSize: 32, color: c.primary }} />
        </View>
        <Muted style={{ fontSize: 13 }}>{v.cleanDays === 1 ? '1 clean day' : `${v.cleanDays} clean days`}</Muted>
      </Row>
      <View
        style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}
        accessible
        accessibilityLabel={`Money kept so far: ${formatMoney(total)}`}>
        {points.length === 0 ? (
          <Muted>Your first clean day starts this.</Muted>
        ) : (
          points.map((p, i) => (
            <Animated.View
              key={p.date}
              entering={FadeInUp.duration(300).delay(i * 25)}
              style={{
                flex: 1,
                height: `${Math.max(4, (p.total / max) * 100)}%`,
                borderRadius: 4,
                backgroundColor: i === points.length - 1 ? c.accent : c.primary,
                opacity: i === points.length - 1 ? 1 : 0.85,
              }}
            />
          ))
        )}
      </View>
      {treat && (
        <Row style={{ gap: 8 }}>
          <SymbolView name="gift" tintColor={c.primary} size={18} />
          <Body style={{ flex: 1, fontSize: 15 }}>That&apos;s about {treat}.</Body>
        </Row>
      )}
    </Card>
  );
}

/** General health info for smoking and vaping, never medical advice. */
export function HealthMilestones({ v }: { v: ChallengeView }) {
  const c = useColors();
  const info = healthInfo(v.c.habit);
  if (!info) return null;
  const days = v.chain;
  const { reached, next } = healthProgress(info, days);
  return (
    <Card style={{ gap: 12 }}>
      <Row>
        <SymbolView name={info.icon} tintColor={c.primary} size={20} />
        <Body style={{ flex: 1, fontWeight: '700' }}>{info.title}</Body>
      </Row>
      {info.caution && (
        <View style={{ backgroundColor: c.amberBg, borderRadius: 12, padding: 10 }}>
          <Text style={{ color: c.amberText, fontSize: 13, lineHeight: 18, fontWeight: '600' }}>{info.caution}</Text>
        </View>
      )}
      {info.milestones.map((m) => {
        const done = days >= m.day;
        const isNext = next?.day === m.day;
        if (!done && !isNext) return null;
        return (
          <Row key={m.day} style={{ alignItems: 'flex-start', gap: 10, opacity: done ? 1 : 0.6 }}>
            <SymbolView name={done ? 'checkmark.circle.fill' : 'circle.dashed'} tintColor={done ? c.primary : c.muted} size={20} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.4 }}>
                {isNext ? `DAY ${m.day} · ${m.day - days} TO GO` : `DAY ${m.day}`}
              </Text>
              <Body style={{ fontSize: 15, lineHeight: 21 }}>{m.text}</Body>
            </View>
          </Row>
        );
      })}
      {reached.length === 0 && !next && <Muted>Your first day starts it.</Muted>}
      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(info.sourceUrl)}>
        <Muted style={{ fontSize: 12, lineHeight: 17 }}>
          General information from {info.source}, not medical advice. Everyone is different.{' '}
          <Text style={{ color: c.primary, fontWeight: '600' }}>Read more</Text>
        </Muted>
      </Pressable>
      {info.source2 && (
        <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(info.source2!.url)}>
          <Muted style={{ fontSize: 12, lineHeight: 17 }}>
            Also from {info.source2.name}. <Text style={{ color: c.primary, fontWeight: '600' }}>Read more</Text>
          </Muted>
        </Pressable>
      )}
    </Card>
  );
}
