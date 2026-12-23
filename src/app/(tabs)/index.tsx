import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, ZoomIn } from 'react-native-reanimated';

import { CardPager } from '@/components/CardPager';
import { FriendMilestones } from '@/components/Cheers';
import { groupAllIn, GroupGlow } from '@/components/GroupGlow';
import { Body, Button, Card, CountUp, Heading, Muted, Num, ProgressBar, Row, Screen, Tag, Title } from '@/components/ui';
import { groupMilestonesNow } from '@/lib/chain';
import { ChallengeView, viewChallenge } from '@/lib/challengeView';
import { GLOW_BG, LIME } from '@/lib/glow';
import { longLabel } from '@/lib/dates';
import { inviteMessage } from '@/lib/groups';
import { startNewChallenge } from '@/lib/navigation';
import { useOpening } from '@/lib/opening';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { applyFreeze, celebrateGroupMilestones, isActive, needsFinish, useAppState } from '@/store/store';
import { useColors } from '@/theme';

function greeting(now: Date, name: string | null) {
  const h = now.getHours();
  // After midnight it isn't morning yet.
  if (h < 4) return name ? `Up late, ${name}?` : 'Up late?';
  const word = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${word}, ${name}` : word;
}

export default function Home() {
  const c = useColors();
  const now = useNow();
  const challenges = useAppState((s) => s.challenges);
  const name = useAppState((s) => s.displayName);
  const settings = useAppState((s) => s.settings);
  const isPro = settings.isPro;
  const opening = useOpening();

  const views = useMemo(
    () => challenges.filter((x) => isActive(x, now)).map((x) => viewChallenge(x, now, settings)),
    [challenges, now, settings],
  );
  // The card swiped to, if any. Otherwise ask about the challenge that still
  // needs an answer first. One on hold (Pro ended) never leads.
  const [pickedId, setPickedId] = useState<string | null>(null);
  const main =
    views.find((v) => v.c.id === pickedId) ??
    views.find((v) => !v.onHold && v.toAnswer.length > 0) ??
    views.find((v) => !v.onHold) ??
    views[0];

  // A group milestone shows to every member on their next visit to Home. The
  // short wait lets a check-in's own screen open first; leaving Home cancels it.
  useFocusEffect(
    useCallback(() => {
      // Not on top of the opening animation.
      if (opening) return;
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
    }, [views, challenges, now, opening]),
  );

  return (
    <Screen edges={['top']} tabs>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Muted>{longLabel(main?.today ?? new Date().toISOString().slice(0, 10))}</Muted>
          <Heading style={{ fontSize: 26, lineHeight: 31, marginTop: 2 }}>{greeting(now, name)}</Heading>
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
          <CardPager views={views} selected={main} onSelect={setPickedId} now={now} />

          <FriendMilestones views={views} today={main.today} />

          {main.group && main.group.members.length > 1 && (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: main.c.id } })}>
              {/* Everyone's in: the card goes dark and the group's chain lights up. */}
              <Card style={{ gap: 16, ...(groupAllIn(main) ? { backgroundColor: GLOW_BG } : {}) }}>
                <Row>
                  <Avatars names={main.group.members.map((m) => m.emoji)} ring={groupAllIn(main) ? GLOW_BG : c.card} />
                  <Body style={{ flex: 1, fontSize: 15, ...(groupAllIn(main) ? { color: '#FFFFFF' } : {}) }}>{groupLine(main)}</Body>
                  <Num style={{ color: groupAllIn(main) ? LIME : c.primary, fontSize: 15 }}>{main.group.chain}d group</Num>
                </Row>
                {groupAllIn(main) && <GroupGlow key={main.c.id} v={main} />}
              </Card>
            </Pressable>
          )}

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
                  <Muted style={{ fontSize: 13 }}>{v.onHold ? 'On hold' : v.total ? withWhom(v) : `${withWhom(v)} · Day ${v.dayNo}`}</Muted>
                  {v.total && !v.onHold ? (
                    <Row style={{ gap: 8, marginTop: 6 }}>
                      <View style={{ flex: 1, maxWidth: 140 }}>
                        <ProgressBar value={v.progress} />
                      </View>
                      <Muted style={{ fontSize: 12, fontVariant: ['tabular-nums'] }}>
                        {v.dayNo}/{v.total}
                      </Muted>
                    </Row>
                  ) : null}
                </View>
                {v.group && v.group.members.length < 2 && !v.onHold ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Invite friends to ${v.title}`}
                    hitSlop={6}
                    onPress={() => Share.share({ message: inviteMessage(v.c) }).catch(() => {})}
                    style={{ backgroundColor: c.primary, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 }}>
                    <Text style={{ color: c.onPrimary, fontSize: 13, fontWeight: '700' }}>Invite</Text>
                  </Pressable>
                ) : null}
                <TodayChip v={v} />
                <Num
                  style={{ color: c.primary, fontSize: 17, minWidth: 22, textAlign: 'right' }}
                  accessibilityLabel={`${v.chain}-day chain`}>
                  {v.chain}
                </Num>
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
  if (groupAllIn(v)) return 'Everyone’s in today.';
  const done = g.othersDone.map((m) => m.name);
  if (done.length === 0) return v.todayAnswered ? 'You checked in first. Waiting on the rest.' : 'Nobody has checked in yet.';
  const who = done.length === 1 ? done[0] : done.length === 2 ? `${done[0]} and ${done[1]}` : `${done.length} friends`;
  return v.todayAnswered ? `${who} checked in too.` : `${who} checked in. Your turn.`;
}

function Avatars({ names, ring }: { names: string[]; ring: string }) {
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
            borderColor: ring,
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

/** Today's answer for a challenge in the list: waiting, done, or a fresh start after a slip. */
function TodayChip({ v }: { v: ChallengeView }) {
  const c = useColors();
  if (v.onHold) return null;
  const slipped = v.c.checkins.some((x) => x.date === v.today && x.status === 'slipped');
  const [label, bg, fg] =
    v.toAnswer.length > 0
      ? ['Answer', c.text, c.bg]
      : slipped
        ? ['Fresh start', c.amberBg, c.amberText]
        : v.todayAnswered
          ? ['✓ Done', c.tint, c.primary]
          : [null, '', ''];
  if (!label) return null;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 5 }}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}
