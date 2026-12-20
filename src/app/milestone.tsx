import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Chain } from '@/components/Chain';
import { bigMilestoneLine, Celebration, isBigMilestone } from '@/components/Celebration';
import { UndoButton } from '@/components/UndoButton';
import { Body, Button, CountUp, Heading, Muted, Screen, Tag } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { habitWithout } from '@/lib/habits';
import { formatMoney } from '@/lib/money';
import { maybeAskForReview } from '@/lib/review';
import { useAppState } from '@/store/store';
import { rounded, useColors } from '@/theme';

/** The bigger moment at milestones (brief, section 5a). "Share" opens the share picker. */
export default function Milestone() {
  const c = useColors();
  const { id, kind, value } = useLocalSearchParams<{ id: string; kind: string; value: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const isPro = useAppState((s) => s.settings.isPro);
  if (!challenge) return null;
  const n = Number(value);
  // Pro: what finishing was worth, for you and the group (brief, section 6).
  const v = viewChallenge(challenge, new Date());
  const kept = isPro && v.moneyTracked ? { mine: v.money, group: v.group && v.group.members.length > 1 ? v.group.money : null } : null;
  const without = habitWithout(challenge.habit, challenge.customLabel);

  const big = kind === 'money' ? formatMoney(n) : String(n);
  const bigOne = isBigMilestone(kind, n);
  const line =
    kind === 'money'
      ? 'kept, not spent.'
      : kind === 'complete'
        ? 'days. A full chain.'
        : bigOne
          ? bigMilestoneLine(n)
          : n === 1
            ? 'day.'
            : 'days in a row.';
  const sub =
    kind === 'money'
      ? `Money you'd have spent on ${without}.`
      : kind === 'complete'
        ? `No ${without}, all the way through.`
        : `No ${without}. One link at a time.`;

  return (
    <Screen
      scroll={false}
      footer={
        <>
          <Button
            title="Share your chain"
            icon="square.and.arrow.up"
            onPress={() => router.push({ pathname: '/share', params: { id: challenge.id, kind, value } })}
          />
          <Button
            kind="ghost"
            title="Keep going"
            onPress={() => {
              router.back();
              setTimeout(() => void maybeAskForReview(kind, n), 800);
            }}
          />
          <UndoButton challengeId={challenge.id} onUndone={() => router.back()} />
        </>
      }>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <Tag>MILESTONE</Tag>
        <View style={{ alignItems: 'center', justifyContent: 'center' }}>
          {(bigOne || kind === 'complete') && <Celebration />}
          <CountUp
            to={n}
            format={kind === 'money' ? formatMoney : String}
            style={{ fontSize: kind === 'money' ? 72 : 110, lineHeight: kind === 'money' ? 80 : 112, fontWeight: '900' }}
          />
        </View>
        <Heading style={{ fontSize: 26, marginTop: -6 }}>{line}</Heading>
        <Muted style={{ textAlign: 'center' }}>{sub}</Muted>
        {kind === 'complete' && kept && (
          <View style={{ alignItems: 'center', marginTop: 6 }} accessibilityRole="summary">
            <CountUp to={kept.mine} format={formatMoney} ms={1600} style={{ fontSize: 34, lineHeight: 40, color: c.primary }} />
            <Muted>kept, not spent</Muted>
            {kept.group != null && <Muted style={{ marginTop: 4 }}>Your group kept {formatMoney(kept.group)} together.</Muted>}
          </View>
        )}
        <View
          style={{
            width: 250,
            height: 320,
            borderRadius: 24,
            backgroundColor: c.primary,
            padding: 22,
            justifyContent: 'space-between',
            marginTop: 18,
            transform: [{ rotate: '-3deg' }],
            shadowColor: c.primary,
            shadowOpacity: 0.3,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 18 },
          }}
          accessibilityLabel="Preview of your share card">
          <Body style={{ color: c.onPrimary, opacity: 0.85, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 }}>CLEAN CHAIN</Body>
          <View>
            <Body style={{ color: c.onPrimary, fontFamily: rounded, fontWeight: '900', fontSize: 46, lineHeight: 50 }}>
              {kind === 'money' ? big : `${n} days`}
            </Body>
            <Body style={{ color: c.onPrimary, opacity: 0.9 }}>{kind === 'money' ? 'kept' : `without ${without}`}</Body>
          </View>
          <Chain links={Math.min(kind === 'money' ? 8 : n, 8)} color={c.linkOnPrimary} scale={0.75} max={8} />
          <Body style={{ color: c.onPrimary, opacity: 0.85, fontSize: 13 }}>One link a day.</Body>
        </View>
      </View>
    </Screen>
  );
}
