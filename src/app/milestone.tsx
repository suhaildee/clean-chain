import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { Chain } from '@/components/Chain';
import { bigMilestoneLine, isBigMilestone } from '@/components/Celebration';
import { MilestoneGlow } from '@/components/MilestoneGlow';
import { UndoButton } from '@/components/UndoButton';
import { Body, Button, CountUp, Heading, Muted, Screen, Tag } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { GLOW_BG, LIME } from '@/lib/glow';
import { MILESTONE_START, milestoneEase, milestoneMs } from '@/lib/glowScenes';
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

  // The big ones light the whole chain, on a dark screen in both modes.
  const glows = bigOne || kind === 'complete';
  const words = glows ? { color: '#FFFFFF' } : {};
  const quiet = glows ? { color: 'rgba(255,255,255,0.65)' } : {};

  return (
    <Screen
      scroll={false}
      background={glows ? GLOW_BG : undefined}
      footer={
        <>
          <Button
            title="Share your chain"
            icon="square.and.arrow.up"
            onDark={glows}
            onPress={() => router.push({ pathname: '/share', params: { id: challenge.id, kind, value } })}
          />
          <Button
            kind="ghost"
            onDark={glows}
            title="Keep going"
            onPress={() => {
              router.back();
              setTimeout(() => void maybeAskForReview(kind, n), 800);
            }}
          />
          <UndoButton challengeId={challenge.id} onDark={glows} onUndone={() => router.back()} />
        </>
      }>
      {glows && <StatusBar style="light" />}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <View>
          <Tag>MILESTONE</Tag>
        </View>
        <CountUp
          to={n}
          format={kind === 'money' ? formatMoney : String}
          // The number climbs with the light.
          {...(glows ? { delay: MILESTONE_START, ms: milestoneMs(n), ease: milestoneEase } : {})}
          style={{ fontSize: kind === 'money' ? 72 : 110, lineHeight: kind === 'money' ? 80 : 112, fontWeight: '900', ...words }}
        />
        <Heading style={{ fontSize: 26, marginTop: -6, ...words }}>{line}</Heading>
        <Muted style={{ textAlign: 'center', ...quiet }}>{sub}</Muted>
        {kind === 'complete' && kept && (
          <View style={{ alignItems: 'center', marginTop: 6 }} accessibilityRole="summary">
            <CountUp
              to={kept.mine}
              format={formatMoney}
              ms={1600}
              style={{ fontSize: 34, lineHeight: 40, color: glows ? LIME : c.primary }}
            />
            <Muted style={quiet}>kept, not spent</Muted>
            {kept.group != null && <Muted style={{ marginTop: 4, ...quiet }}>Your group kept {formatMoney(kept.group)} together.</Muted>}
          </View>
        )}
        {glows ? (
          <View style={{ alignSelf: 'stretch', marginHorizontal: -24, marginTop: 34 }}>
            <MilestoneGlow days={n} />
          </View>
        ) : (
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
        )}
      </View>
    </Screen>
  );
}
