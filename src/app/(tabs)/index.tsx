import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from 'react-native-reanimated';

import { Chain } from '@/components/Chain';
import { CheckinCard } from '@/components/CheckinCard';
import { FriendMilestones } from '@/components/Cheers';
import { Body, Button, Card, CountUp, Heading, Muted, Num, ProgressBar, Row, Screen, Tag, Title } from '@/components/ui';
import { groupMilestonesNow } from '@/lib/chain';
import { ChallengeView, viewChallenge } from '@/lib/challengeView';
import { longLabel } from '@/lib/dates';
import { startNewChallenge } from '@/lib/navigation';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { applyFreeze, celebrateGroupMilestones, isActive, needsFinish, useAppState } from '@/store/store';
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
  const settings = useAppState((s) => s.settings);
  const isPro = settings.isPro;

  const views = useMemo(
    () => challenges.filter((x) => isActive(x, now)).map((x) => viewChallenge(x, now, settings)),
    [challenges, now, settings],
  );
  // Ask about the challenge that still needs an answer first. One on hold (Pro ended) never leads.
  const main = views.find((v) => !v.onHold && v.toAnswer.length > 0) ?? views.find((v) => !v.onHold) ?? views[0];

  // A group milestone shows to every member on their next visit to Home. The
  // short wait lets a check-in's own screen open first; leaving Home cancels it.
  useFocusEffect(
    useCallback(() => {
      const t = setTimeout(() => {
        // A challenge that just reached its end gets its finish screen once,
        // after its last day has been answered (or can't be any more).
        const done = challenges.find((x) => needsFinish(x, now) && viewChallenge(x, now).toAnswer.length === 0);
        if (done) {
          router.push({ pathname: '/finished', params: { id: done.id } });
          return;
        }
        for (const v of views) {
          if (!v.group || v.group.members.length < 2) continue;
          const fresh = celebrateGroupMilestones(v.c.id, groupMilestonesNow(v.group.days, v.c.remote?.lengthDays ?? null));
          if (fresh.length > 0) {
            router.push({ pathname: '/group-milestone', params: { id: v.c.id, kind: fresh[0].kind, value: String(fresh[0].value) } });
            return;
          }
        }
      }, 700);
      return () => clearTimeout(t);
    }, [views, challenges, now]),
  );

  return (
    <Screen edges={['top']} tabs>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Muted>{longLabel(main?.today ?? new Date().toISOString().slice(0, 10))}</Muted>
          <Heading style={{ fontSize: 26, lineHeight: 31, marginTop: 2 }}>
            {greeting(now)}
            {name ? `, ${name}` : ''}
          </Heading>
        </View>
        {main && <NewChallengeButton onPress={() => startNewChallenge(isPro)} />}
      </Row>

      {!main ? (
        <Card style={{ alignItems: 'flex-start', gap: 14 }}>
          <Title style={{ fontSize: 26 }}>Start a new chain</Title>
          <Body>Pick something to give up, and how long for.</Body>
          <Button title="New challenge" onPress={() => startNewChallenge(isPro)} style={{ alignSelf: 'stretch' }} />
        </Card>
      ) : (
        <>
          <CheckinCard v={main} now={now} />

          <FriendMilestones views={views} today={main.today} />

          {main.group && main.group.members.length > 1 && (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: main.c.id } })}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Avatars names={main.group.members.map((m) => m.emoji)} />
                <Body style={{ flex: 1, fontSize: 15 }}>{groupLine(main)}</Body>
                <Num style={{ color: c.primary, fontSize: 15 }}>{main.group.chain}d group</Num>
              </Card>
            </Pressable>
          )}

          <Card>
            <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Body style={{ fontWeight: '600' }}>Your chain</Body>
              <CountUp to={main.chain} format={(n) => `${n} ${n === 1 ? 'link' : 'links'}`} style={{ fontSize: 22, color: c.primary }} />
            </Row>
            <Chain links={main.chain} tail={main.todayAnswered ? null : 'today'} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Muted style={{ fontSize: 14 }}>
                {!main.todayAnswered
                  ? "Today's link is waiting"
                  : main.c.checkins.some((x) => x.date === main.today && x.status === 'slipped')
                    ? 'Starting fresh tomorrow'
                    : 'Link added today'}
              </Muted>
              <Muted style={{ fontSize: 14 }}>
                {main.left == null
                  ? `Day ${main.dayNo}`
                  : main.left === 0
                    ? 'Last day'
                    : `${main.left} ${main.left === 1 ? 'day' : 'days'} left`}
              </Muted>
            </Row>
          </Card>

          {(main.freezable || (!isPro && main.missedYesterday)) && (
            <Card style={{ gap: 10 }}>
              <Row>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: c.tint,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <SymbolView name="snowflake" tintColor={c.primary} size={22} />
                </View>
                <Body style={{ flex: 1, fontWeight: '600' }}>Missed yesterday? That happens.</Body>
                {!main.freezable && <Tag>PRO</Tag>}
              </Row>
              {main.freezable ? (
                <Muted>
                  You have {main.freezes.available} streak {main.freezes.available === 1 ? 'freeze' : 'freezes'}. Use one to cover yesterday
                  and your chain keeps going.
                </Muted>
              ) : (
                <Muted>With Pro you earn a streak freeze every 7 clean days. One can cover a missed day so your chain keeps going.</Muted>
              )}
              <Button
                kind="secondary"
                title={main.freezable ? 'Use a freeze' : 'See Pro'}
                icon="snowflake"
                onPress={() =>
                  main.freezable
                    ? applyFreeze(main.c.id, main.freezable, now)
                    : router.push({ pathname: '/paywall', params: { reason: 'freeze' } })
                }
              />
            </Card>
          )}

          {isPro && (
            <Row style={{ gap: 8, paddingHorizontal: 4 }}>
              <SymbolView name="snowflake" tintColor={c.muted} size={16} />
              <Muted style={{ fontSize: 14, flex: 1 }}>
                {main.freezes.available > 0
                  ? `${main.freezes.available} streak ${main.freezes.available === 1 ? 'freeze' : 'freezes'} ready`
                  : 'No streak freezes yet'}
                {main.freezes.available < main.freezes.cap
                  ? ` · next in ${main.freezes.nextIn} clean ${main.freezes.nextIn === 1 ? 'day' : 'days'}`
                  : " · that's the most you can hold"}
              </Muted>
            </Row>
          )}
          {!isPro && main.freezes.available > 0 && (
            <Row style={{ gap: 8, paddingHorizontal: 4 }}>
              <SymbolView name="snowflake" tintColor={c.muted} size={16} />
              <Muted style={{ fontSize: 14, flex: 1 }}>
                {main.freezes.available} streak {main.freezes.available === 1 ? 'freeze' : 'freezes'} left from Pro
              </Muted>
            </Row>
          )}

          {main.showMoney ? (
            <Card style={{ gap: 4 }}>
              <Row>
                <SymbolView name="banknote" tintColor={c.primary} size={24} />
                <Body style={{ flex: 1 }}>Money kept</Body>
                <CountUp to={main.money} format={formatMoney} style={{ fontSize: 22, color: c.primary }} />
              </Row>
              {main.moneyStopped && <Muted style={{ fontSize: 13 }}>Your total so far. It counts again when you renew Pro.</Muted>}
            </Card>
          ) : null}

          <Row style={{ justifyContent: 'space-between', marginTop: 2 }}>
            <Body style={{ fontWeight: '600' }}>Your challenges</Body>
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
                    {v.onHold ? 'On hold' : `${withWhom(v)} · Day ${v.dayNo}${v.total ? ` of ${v.total}` : ''}`}
                  </Muted>
                </View>
                {v.total ? (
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

      <Pressable accessibilityRole="button" onPress={() => router.push('/join')} style={{ alignSelf: 'center', padding: 8 }}>
        <Text style={{ color: c.primary, fontSize: 15, fontWeight: '600' }}>Have an invite code?</Text>
      </Pressable>
    </Screen>
  );
}

/** Round "+" in the top right: start a new challenge. */
function NewChallengeButton({ onPress }: { onPress: () => void }) {
  const c = useColors();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View entering={ZoomIn.springify().damping(14).delay(150)} style={style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="New challenge"
        hitSlop={8}
        onPress={onPress}
        onPressIn={() => scale.set(withSpring(0.9, { damping: 18, stiffness: 400 }))}
        onPressOut={() => scale.set(withSpring(1, { damping: 10, stiffness: 300 }))}
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: c.primary,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#111827',
          shadowOpacity: 0.18,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
        }}>
        <SymbolView name="plus" tintColor={c.onPrimary} size={20} weight="bold" />
      </Pressable>
    </Animated.View>
  );
}

function withWhom(v: ChallengeView): string {
  const others = v.group?.members.filter((m) => !m.isMe) ?? [];
  if (others.length === 0) return v.group ? 'Waiting for friends' : 'Just you';
  const names = others.map((m) => m.name);
  return names.length <= 2 ? `With ${names.join(' and ')}` : `With ${names[0]} and ${names.length - 1} others`;
}

function groupLine(v: ChallengeView): string {
  const g = v.group!;
  const done = g.othersDone.map((m) => m.name);
  if (done.length === 0) return v.todayAnswered ? 'You checked in first. Waiting on the rest.' : 'Nobody has checked in yet.';
  const who = done.length === 1 ? done[0] : done.length === 2 ? `${done[0]} and ${done[1]}` : `${done.length} friends`;
  return v.todayAnswered ? `${who} checked in too.` : `${who} checked in. Your turn.`;
}

function Avatars({ names }: { names: string[] }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row' }}>
      {names.slice(0, 4).map((e, i) => (
        <View
          key={i}
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: c.tint,
            borderWidth: 2,
            borderColor: c.card,
            marginLeft: i === 0 ? 0 : -8,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ fontSize: 15 }}>{e}</Text>
        </View>
      ))}
    </View>
  );
}
