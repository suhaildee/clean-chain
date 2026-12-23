import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Pressable, Share, Switch, Text, TextInput, View } from 'react-native';

import { Chain } from '@/components/Chain';
import { CheckinCard, OnHoldCard } from '@/components/CheckinCard';
import { groupAllIn, GroupGlow } from '@/components/GroupGlow';
import { AmountField, parseAmount, PeriodPicker } from '@/components/SpendInput';
import { Body, Button, Card, Muted, Num, ProgressBar, Row, Screen, Tag } from '@/components/ui';
import { endDate, MAX_PAUSE_DAYS } from '@/lib/chain';
import { viewChallenge } from '@/lib/challengeView';
import { GLOW_BG } from '@/lib/glow';
import { shortLabel } from '@/lib/dates';
import { config } from '@/config';
import {
  blockUser,
  inviteMessage,
  leaveGroup,
  removeMember,
  reportUser,
  sendNudge,
  setEveningMessage,
  updateGroupReminder,
  type ReportReason,
} from '@/lib/groups';
import { defaultSpendPeriod, habitCosts, habitWithout, type SpendPeriod } from '@/lib/habits';
import { formatMoney, fromPerDay, perDay } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { currentPause, deleteChallenge, endChallenge, endPause, isActive, startPause, updateChallenge, useAppState } from '@/store/store';
import type { Challenge } from '@/store/types';
import { SymbolView } from 'expo-symbols';
import { rounded, useColors } from '@/theme';

export default function ChallengeDetail() {
  const c = useColors();
  const now = useNow();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const userId = useAppState((s) => s.userId);
  const settings = useAppState((s) => s.settings);
  const isPro = settings.isPro;
  if (!challenge) return null;
  const v = viewChallenge(challenge, now, settings);
  const end = endDate(challenge.startDate, challenge.lengthDays);
  const reminder = new Date();
  reminder.setHours(challenge.reminder.hour, challenge.reminder.minute, 0, 0);
  const recent = v.days.slice(-14);
  // Everyone's in: the group card goes dark in both modes, and its chain lights up.
  const allIn = groupAllIn(v);
  const onGroup = allIn ? '#FFFFFF' : c.onPrimary;

  const isOwner = !!challenge.remote && challenge.remote.ownerId === userId;
  const confirmDelete = () =>
    Alert.alert(
      challenge.remote ? 'Leave this group?' : 'Delete this challenge?',
      challenge.remote
        ? isOwner && (v.group?.members.length ?? 0) > 1
          ? 'Your past days stay with the group, and it passes to the person who joined first after you.'
          : 'Your past days stay with the group, and the group chain counts the others from today.'
        : 'Its chain and check-ins will be removed from this phone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: challenge.remote ? 'Leave' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              if (challenge.remote) await leaveGroup(challenge.id);
              else deleteChallenge(challenge.id);
              router.back();
            } catch (e) {
              Alert.alert('That didn’t work', (e as Error).message);
            }
          },
        },
      ],
    );

  const confirmRemove = (memberId: string, name: string) =>
    Alert.alert(`Remove ${name}?`, 'Their past days stay with the group. They stop counting from today.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeMember(challenge.id, memberId);
          } catch (e) {
            Alert.alert('That didn’t work', (e as Error).message);
          }
        },
      },
    ]);

  const nudged = new Set(challenge.remote?.nudgedToday ?? []);
  const blocked = new Set(challenge.remote?.blockedIds ?? []);
  const nudge = async (memberId: string) => {
    try {
      await sendNudge(challenge, memberId);
    } catch (e) {
      Alert.alert('That didn’t work', (e as Error).message);
    }
  };

  const confirmBlock = (memberId: string, name: string) =>
    Alert.alert(`Block ${name}?`, 'You won’t get cheers or nudges from each other. You stay in the group, and you can leave it too.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: () => blockUser(memberId).catch((e) => Alert.alert('That didn’t work', (e as Error).message)),
      },
    ]);

  const report = (memberId: string, name: string) => {
    const reasons: { label: string; reason: ReportReason }[] = [
      { label: 'Name or emoji', reason: 'name_or_emoji' },
      { label: 'Harassment', reason: 'harassment' },
      { label: 'Spam', reason: 'spam' },
      { label: 'Something else', reason: 'other' },
    ];
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: `Report ${name}`,
        message: 'What’s wrong? We read every report.',
        options: [...reasons.map((r) => r.label), 'Cancel'],
        cancelButtonIndex: reasons.length,
      },
      async (i) => {
        if (i >= reasons.length) return;
        try {
          await reportUser(memberId, challenge.id, reasons[i].reason);
          Alert.alert('Thanks for telling us', 'You can also block them so you don’t get cheers or nudges.', [
            { text: 'Done', style: 'cancel' },
            { text: 'Block', style: 'destructive', onPress: () => blockUser(memberId).catch(() => {}) },
          ]);
        } catch (e) {
          Alert.alert('That didn’t work', (e as Error).message);
        }
      },
    );
  };

  const memberActions = (memberId: string, name: string) => {
    const actions: { label: string; run: () => void; destructive?: boolean }[] = [];
    if (isOwner) actions.push({ label: `Remove ${name} from the group`, run: () => confirmRemove(memberId, name), destructive: true });
    if (!blocked.has(memberId)) actions.push({ label: `Block ${name}`, run: () => confirmBlock(memberId, name), destructive: true });
    actions.push({ label: `Report ${name}`, run: () => report(memberId, name) });
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...actions.map((a) => a.label), 'Cancel'],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: actions.flatMap((a, i) => (a.destructive ? [i] : [])),
      },
      (i) => actions[i]?.run(),
    );
  };

  const confirmEnd = () =>
    Alert.alert('End this challenge?', `You'll keep your ${v.cleanDays} clean ${v.cleanDays === 1 ? 'day' : 'days'} in your stats.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'End challenge',
        onPress: () => {
          router.back();
          endChallenge(challenge.id);
        },
      },
    ]);

  return (
    <Screen nativeHeader>
      <Stack.Screen options={{ title: v.title, headerLargeTitle: true }} />
      {v.onHold && <OnHoldCard v={v} />}

      {v.group ? (
        <Card style={{ backgroundColor: allIn ? GLOW_BG : c.primary, gap: 10 }}>
          <Text
            style={{
              color: onGroup,
              opacity: 0.85,
              fontSize: 13,
              fontWeight: '700',
              letterSpacing: 0.5,
            }}>
            GROUP CHAIN
          </Text>
          <Text style={{ color: onGroup }}>
            <Text style={{ fontFamily: rounded, fontSize: 52, fontWeight: '900' }}>{v.group.chain}</Text>
            <Text style={{ fontSize: 18, fontWeight: '600' }}>
              {' '}
              {v.group.chain === 1 ? 'day' : 'days'},{' '}
              {v.group.members.length === 2
                ? 'both of you'
                : v.group.members.length > 2
                  ? `all ${v.group.members.length} of you`
                  : 'so far'}
            </Text>
          </Text>
          {allIn ? (
            <>
              <GroupGlow v={v} />
              <Text style={{ color: onGroup, opacity: 0.85, fontSize: 15 }}>Everyone&apos;s in today.</Text>
            </>
          ) : (
            <Chain links={v.group.chain} color={c.linkOnPrimary} />
          )}
        </Card>
      ) : (
        <Card style={{ backgroundColor: c.primary, gap: 10 }}>
          <Text
            style={{
              color: c.onPrimary,
              opacity: 0.85,
              fontSize: 13,
              fontWeight: '700',
              letterSpacing: 0.5,
            }}>
            YOUR CHAIN
          </Text>
          <Text style={{ color: c.onPrimary }}>
            <Text style={{ fontFamily: rounded, fontSize: 52, fontWeight: '900' }}>{v.chain}</Text>
            <Text style={{ fontSize: 18, fontWeight: '600' }}> {v.chain === 1 ? 'day' : 'days'} in a row</Text>
          </Text>
          <Chain links={v.chain} color={c.linkOnPrimary} />
        </Card>
      )}

      {/* Check in right here too (Dee, Dec 20 2026). */}
      {!v.onHold && isActive(challenge, now) && <CheckinCard v={v} now={now} chain={false} />}

      {v.total ? (
        <View style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '600', fontSize: 14 }}>
              Day {v.dayNo} of {v.total}
            </Body>
            {end && <Muted style={{ fontSize: 14 }}>Ends {shortLabel(end)}</Muted>}
          </Row>
          <ProgressBar value={v.progress} />
        </View>
      ) : (
        <Muted>
          Open-ended · Day {v.dayNo} · started {shortLabel(challenge.startDate)}
        </Muted>
      )}

      {v.group && (
        <Card style={{ gap: 14 }}>
          {v.group.members.map((m) => (
            <Pressable
              key={m.userId}
              disabled={m.isMe}
              onLongPress={() => memberActions(m.userId, m.name)}
              accessibilityHint={m.isMe ? undefined : 'Long press for more options'}>
              <Row>
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: c.tint,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  <Text style={{ fontSize: 20 }}>{m.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Body style={{ fontWeight: '600' }}>{m.name}</Body>
                  <Muted style={{ fontSize: 14 }}>
                    {m.chain} {m.chain === 1 ? 'link' : 'links'}
                    {m.paused ? ' · paused until they check in' : m.restarted && !m.isMe ? ' · chain restarted' : ''}
                  </Muted>
                </View>
                {m.checkedInToday ? (
                  <SymbolView name="checkmark.circle.fill" tintColor={c.primary} size={26} accessibilityLabel="Checked in today" />
                ) : m.isMe || blocked.has(m.userId) ? (
                  <Muted style={{ fontSize: 13, fontWeight: '600' }}>Not yet</Muted>
                ) : nudged.has(m.userId) ? (
                  <Muted style={{ fontSize: 13, fontWeight: '600' }}>Nudged</Muted>
                ) : (
                  <Pressable
                    onPress={() => nudge(m.userId)}
                    accessibilityRole="button"
                    accessibilityLabel={`Nudge ${m.name}`}
                    hitSlop={8}
                    style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: c.tint }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: c.text }}>Nudge</Text>
                  </Pressable>
                )}
                {!m.isMe && (
                  <Pressable onPress={() => memberActions(m.userId, m.name)} hitSlop={10} accessibilityLabel={`More options for ${m.name}`}>
                    <SymbolView name="ellipsis" tintColor={c.muted} size={18} />
                  </Pressable>
                )}
              </Row>
            </Pressable>
          ))}
        </Card>
      )}

      {v.group && (
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Body style={{ flex: 1, fontWeight: '600' }}>Your chain</Body>
          <Num style={{ fontSize: 22, color: c.primary }}>
            {v.chain} {v.chain === 1 ? 'link' : 'links'}
          </Num>
        </Card>
      )}

      <Card>
        <Body style={{ fontWeight: '600' }}>{recent.length === 1 ? 'Today' : `Last ${recent.length} days`}</Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {recent.map((d) => (
            <DayDot key={d.date} state={d.state} label={shortLabel(d.date)} />
          ))}
        </View>
        <Row style={{ gap: 14, flexWrap: 'wrap' }}>
          <Legend color={c.chain} label="Clean" />
          <Legend color={c.amber} label="Slipped" />
          <Legend color={c.borderStrong} label="Missed" />
        </Row>
      </Card>

      <Card style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Stat label="Longest" value={String(v.longest)} />
        <Stat label="Clean days" value={String(v.cleanDays)} />
        {v.showMoney ? <Stat label="You kept" value={formatMoney(v.money)} /> : null}
        {v.showMoney && v.group && v.group.members.length > 1 ? <Stat label="Group kept" value={formatMoney(v.group.money)} /> : null}
      </Card>

      {habitCosts(challenge.habit) ? (
        isPro ? (
          <SpendCard challenge={challenge} tracked={v.moneyTracked} />
        ) : (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/paywall', params: { reason: 'money' } })}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <SymbolView name="banknote" tintColor={c.primary} size={22} />
              <Body style={{ flex: 1 }}>See the money you keep</Body>
              <Tag>PRO</Tag>
            </Card>
          </Pressable>
        )
      ) : null}

      {challenge.why ? (
        <Card style={{ gap: 6 }}>
          <Muted style={{ fontSize: 13, fontWeight: '600', letterSpacing: 0.5 }}>YOUR REASON</Muted>
          <Body style={{ fontSize: 17 }}>“{challenge.why}”</Body>
        </Card>
      ) : null}

      {!challenge.remote && isActive(challenge) && <PauseCard challengeId={challenge.id} isPro={isPro} />}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body style={{ fontWeight: '600' }}>Daily reminder</Body>
          <Host matchContents>
            <DatePicker
              selection={reminder}
              displayedComponents={['hourAndMinute']}
              onDateChange={(d) => {
                const reminder = { hour: d.getHours(), minute: d.getMinutes() };
                updateChallenge(challenge.id, { reminder });
                if (challenge.remote) updateGroupReminder(challenge.id, reminder).catch(() => {});
              }}
              modifiers={[datePickerStyle('compact'), tint(c.primary)]}
            />
          </Host>
        </Row>
        {isPro ? (
          <TextInput
            defaultValue={challenge.reminderMessage ?? ''}
            placeholder="One tap adds today's link."
            placeholderTextColor={c.muted}
            maxLength={80}
            onEndEditing={(e) =>
              updateChallenge(challenge.id, {
                reminderMessage: e.nativeEvent.text.trim() || null,
              })
            }
            accessibilityLabel="Reminder message"
            style={{
              color: c.text,
              fontSize: 16,
              borderTopWidth: 1,
              borderTopColor: c.border,
              paddingTop: 12,
            }}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/paywall',
                params: { reason: 'reminder' },
              })
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTopWidth: 1,
              borderTopColor: c.border,
              paddingTop: 12,
            }}>
            <Muted>Write your own reminder</Muted>
            <Tag>PRO</Tag>
          </Pressable>
        )}
        <Row style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12 }}>
          <View style={{ flex: 1 }}>
            <Body style={{ fontWeight: '600' }}>Evening reminder</Body>
            <Muted style={{ fontSize: 13 }}>Only if today isn&apos;t answered yet. Set its time in Settings.</Muted>
          </View>
          <Switch
            value={challenge.eveningOn !== false}
            onValueChange={(v) => updateChallenge(challenge.id, { eveningOn: v })}
            trackColor={{ true: c.primary }}
            accessibilityLabel="Evening reminder for this challenge"
          />
        </Row>
        {challenge.remote && isOwner && challenge.eveningOn !== false && (
          <TextInput
            defaultValue={challenge.remote.eveningMessage ?? ''}
            placeholder="Evening words for your group (optional)"
            placeholderTextColor={c.muted}
            maxLength={80}
            onEndEditing={(e) =>
              setEveningMessage(challenge, e.nativeEvent.text).catch((err) => Alert.alert('That didn’t work', (err as Error).message))
            }
            accessibilityLabel="Evening reminder message for the whole group"
            style={{ color: c.text, fontSize: 16, paddingTop: 4 }}
          />
        )}
        {challenge.remote && !isOwner && challenge.remote.eveningMessage ? (
          <Muted style={{ fontSize: 13 }}>From your group: “{challenge.remote.eveningMessage}”</Muted>
        ) : null}
      </Card>

      {!isActive(challenge) && v.cleanDays > 0 ? (
        <Button
          icon="square.and.arrow.up"
          title="Share your recap"
          onPress={() => router.push({ pathname: '/share', params: { id: challenge.id, kind: 'recap', value: String(v.cleanDays) } })}
        />
      ) : v.group && v.group.chain > 0 ? (
        <Button
          icon="square.and.arrow.up"
          title="Share the group card"
          onPress={() =>
            router.push({
              pathname: '/share',
              params: { id: challenge.id, kind: 'group' },
            })
          }
        />
      ) : v.chain > 0 ? (
        <Button
          icon="square.and.arrow.up"
          title="Share your chain"
          onPress={() =>
            router.push({
              pathname: '/share',
              params: { id: challenge.id, kind: 'chain' },
            })
          }
        />
      ) : null}

      {challenge.remote ? (
        <>
          <Button
            kind="secondary"
            icon="person.badge.plus"
            title="Invite someone"
            onPress={() => {
              // Free groups hold up to 3 people (brief, section 6).
              if (!isPro && challenge.remote!.members.filter((x) => x.leftOn == null).length >= config.free.maxGroupMembers) {
                router.push({
                  pathname: '/paywall',
                  params: { reason: 'members' },
                });
                return;
              }
              Share.share({ message: inviteMessage(challenge) }).catch(() => {});
            }}
          />
          <Muted style={{ textAlign: 'center', fontSize: 13 }}>Invite code {challenge.remote.inviteCode}</Muted>
        </>
      ) : (
        <Button
          kind="secondary"
          icon="person.badge.plus"
          title="Invite friends"
          onPress={() => router.push('/account')}
          accessibilityHint="Sign in to turn this into a group challenge"
        />
      )}
      {challenge.lengthDays == null && !challenge.remote && <Button kind="ghost" title="End challenge" onPress={confirmEnd} />}
      <Button kind="ghost" title={challenge.remote ? 'Leave group' : 'Delete challenge'} onPress={confirmDelete} />
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Num style={{ fontSize: 26, color: c.primary }}>{value}</Num>
      <Muted style={{ fontSize: 13 }}>{label}</Muted>
    </View>
  );
}

function DayDot({ state, label }: { state: string; label: string }) {
  const c = useColors();
  const bg =
    state === 'clean'
      ? c.chain
      : state === 'slipped'
        ? c.amber
        : state === 'frozen'
          ? c.freeze
          : state === 'paused'
            ? c.track
            : 'transparent';
  const border = state === 'missed' ? c.borderStrong : state === 'pending' ? c.chainPending : bg;
  return (
    <View
      accessibilityLabel={`${label}: ${state}`}
      style={{
        width: 30,
        height: 30,
        borderRadius: 10,
        backgroundColor: bg,
        borderWidth: 2,
        borderColor: border,
        borderStyle: state === 'pending' ? 'dashed' : 'solid',
      }}
    />
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Row style={{ gap: 6 }}>
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 3,
          backgroundColor: color,
        }}
      />
      <Muted style={{ fontSize: 13 }}>{label}</Muted>
    </Row>
  );
}

/** Pro: pause a solo challenge for up to 7 days (brief, section 5b). */
/** Pro: what the habit costs, by day, week or month. Saved when the field loses focus or the period changes. */
function SpendCard({ challenge, tracked }: { challenge: Challenge; tracked: boolean }) {
  const [period, setPeriod] = useState<SpendPeriod>(challenge.spendPeriod ?? defaultSpendPeriod(challenge.habit));
  const [text, setText] = useState(tracked && challenge.dailyCost ? String(fromPerDay(challenge.dailyCost, period)) : '');
  const save = (t: string, p: SpendPeriod) => {
    const amount = parseAmount(t);
    if (amount != null) updateChallenge(challenge.id, { dailyCost: perDay(amount, p), spendPeriod: p, moneyOn: true });
  };
  const without = habitWithout(challenge.habit, challenge.customLabel);
  return (
    <Card style={{ gap: 10 }}>
      <Body style={{ fontWeight: '600' }}>{tracked ? 'What it cost you' : 'Track money kept'}</Body>
      <Muted>{tracked ? `What you used to spend on ${without}. Change it any time.` : `What do you usually spend on ${without}?`}</Muted>
      <PeriodPicker
        value={period}
        onChange={(p) => {
          setPeriod(p);
          save(text, p);
        }}
      />
      <AmountField value={text} onChangeText={setText} onEndEditing={(t) => save(t, period)} period={period} />
    </Card>
  );
}

function PauseCard({ challengeId, isPro }: { challengeId: string; isPro: boolean }) {
  const c = useColors();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === challengeId));
  const [days, setDays] = useState(3);
  if (!challenge) return null;
  const pause = currentPause(challenge);
  if (pause) {
    return (
      <Card style={{ gap: 10 }}>
        <Row>
          <SymbolView name="pause.circle" tintColor={c.primary} size={22} />
          <Body style={{ flex: 1, fontWeight: '600' }}>
            Paused {shortLabel(pause.from)} to {shortLabel(pause.to)}
          </Body>
        </Row>
        <Muted>Paused days don&apos;t count and don&apos;t break your chain.</Muted>
        <Button kind="secondary" title="Resume now" onPress={() => endPause(challengeId)} />
      </Card>
    );
  }
  return (
    <Card style={{ gap: 10 }}>
      <Row>
        <SymbolView name="pause.circle" tintColor={c.primary} size={22} />
        <Body style={{ flex: 1, fontWeight: '600' }}>Need a break?</Body>
        {!isPro && <Tag>PRO</Tag>}
      </Row>
      <Muted>Pause for up to {MAX_PAUSE_DAYS} days, for travel or illness. Your chain waits for you.</Muted>
      {isPro && (
        <Row style={{ justifyContent: 'space-between' }}>
          <Button
            kind="secondary"
            title="−"
            onPress={() => setDays((d) => Math.max(1, d - 1))}
            style={{ width: 52 }}
            accessibilityHint="One day fewer"
          />
          <Num style={{ fontSize: 22 }}>
            {days} {days === 1 ? 'day' : 'days'}
          </Num>
          <Button
            kind="secondary"
            title="+"
            onPress={() => setDays((d) => Math.min(MAX_PAUSE_DAYS, d + 1))}
            style={{ width: 52 }}
            accessibilityHint="One day more"
          />
        </Row>
      )}
      <Button
        kind="secondary"
        title={isPro ? `Pause for ${days} ${days === 1 ? 'day' : 'days'}` : 'Pause with Pro'}
        onPress={() => {
          if (!isPro) router.push({ pathname: '/paywall', params: { reason: 'pause' } });
          else startPause(challengeId, days);
        }}
      />
    </Card>
  );
}
