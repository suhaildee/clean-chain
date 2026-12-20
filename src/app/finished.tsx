import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, Share, View } from 'react-native';

import { Chain } from '@/components/Chain';
import { Body, Button, CountUp, Heading, Muted, Screen, Tag } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { createGroupChallenge, extendGroup, inviteMessage } from '@/lib/groups';
import { habitWithout } from '@/lib/habits';
import { formatMoney } from '@/lib/money';
import { freeSlots } from '@/lib/navigation';
import { createChallenge, draftFrom, extendChallenge, getState, markFinishSeen, useAppState } from '@/store/store';
import { useColors } from '@/theme';

/**
 * Shown once when a challenge reaches its last day (brief, section 5b):
 * what you did, then go again, extend, or start something new.
 */
export default function Finished() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const isPro = useAppState((s) => s.settings.isPro);
  const userId = useAppState((s) => s.userId);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id) markFinishSeen(id);
  }, [id]);

  if (!challenge) return null;
  const v = viewChallenge(challenge, new Date());
  const without = habitWithout(challenge.habit, challenge.customLabel);
  const isGroup = !!challenge.remote;
  const isOwner = isGroup && challenge.remote!.ownerId === userId;
  const length = isGroup ? challenge.remote!.lengthDays : challenge.lengthDays;
  const kept = isPro && v.moneyTracked ? v.money : null;
  const groupKept = isPro && v.moneyTracked && v.group && v.group.members.length > 1 ? v.group.money : null;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  const goAgain = async () => {
    const draft = draftFrom(challenge);
    if (!isGroup) {
      createChallenge(draft);
      router.replace('/(tabs)');
      return;
    }
    if (!isPro && !freeSlots().group) {
      router.push({ pathname: '/paywall', params: { reason: 'groups' } });
      return;
    }
    setBusy(true);
    try {
      const { id: newId } = await createGroupChallenge(draft);
      const fresh = getState().challenges.find((x) => x.id === newId);
      if (fresh) await Share.share({ message: inviteMessage(fresh) }).catch(() => {});
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('Couldn’t start it', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const extend = () => {
    const options: { label: string; days: number | null }[] = [
      { label: '7 more days', days: 7 },
      { label: '30 more days', days: 30 },
      { label: 'Keep going, no end date', days: null },
    ];
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: isGroup ? 'Extend for the whole group' : 'Extend this challenge',
        message: 'Your chain carries on from today.',
        options: [...options.map((o) => o.label), 'Cancel'],
        cancelButtonIndex: options.length,
      },
      async (i) => {
        const pick = options[i];
        if (!pick) return;
        try {
          if (isGroup) await extendGroup(challenge, pick.days);
          else extendChallenge(challenge.id, pick.days);
          close();
        } catch (e) {
          Alert.alert('That didn’t work', (e as Error).message);
        }
      },
    );
  };

  const newChallenge = () => {
    router.dismissAll();
    router.push('/onboarding/habit');
  };

  return (
    <Screen
      footer={
        busy ? (
          <ActivityIndicator color={c.primary} style={{ height: 56 }} />
        ) : (
          <>
            <Button
              title="Share your recap"
              icon="square.and.arrow.up"
              onPress={() => router.push({ pathname: '/share', params: { id: challenge.id, kind: 'recap', value: String(v.cleanDays) } })}
            />
            <Button kind="secondary" title="Go again" onPress={goAgain} />
            {(!isGroup || isOwner) && <Button kind="secondary" title="Extend" onPress={extend} />}
            <Button kind="ghost" title="New challenge" onPress={newChallenge} />
          </>
        )
      }>
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
        <Tag>CHALLENGE DONE</Tag>
        <CountUp to={v.cleanDays} ms={1100} style={{ fontSize: 96, lineHeight: 100, fontWeight: '900' }} />
        <Heading style={{ fontSize: 24, marginTop: -6, textAlign: 'center' }}>
          clean {v.cleanDays === 1 ? 'day' : 'days'}
          {length ? ` in ${length}` : ''}.
        </Heading>
        <Muted style={{ textAlign: 'center' }}>
          {length && v.cleanDays >= length ? `No ${without}, all the way through.` : `That's ${v.cleanDays} days you chose differently.`}
        </Muted>
        <Chain links={Math.max(v.longest, 1)} />
        <Body>
          Longest chain: <Body style={{ fontWeight: '700' }}>{v.longest}</Body> {v.longest === 1 ? 'day' : 'days'}
        </Body>
        {v.group && v.group.members.length > 1 && (
          <Body>
            Group chain: <Body style={{ fontWeight: '700' }}>{v.group.chain}</Body> {v.group.chain === 1 ? 'day' : 'days'}
          </Body>
        )}
        {kept != null && (
          <View style={{ alignItems: 'center', marginTop: 6 }} accessibilityRole="summary">
            <CountUp to={kept} format={formatMoney} ms={1200} style={{ fontSize: 34, lineHeight: 40, color: c.primary }} />
            <Muted>kept, not spent</Muted>
            {groupKept != null && <Muted style={{ marginTop: 4 }}>Your group kept {formatMoney(groupKept)} together.</Muted>}
          </View>
        )}
        <Button kind="ghost" title="Close" onPress={close} />
      </View>
    </Screen>
  );
}
