import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, useWindowDimensions, View } from 'react-native';

import { ChainRun } from '@/components/ChainRun';
import { Body, Button, Choice, CountUp, Heading, Muted, Row, Screen, Tag } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { createGroupChallenge, inviteMessage } from '@/lib/groups';
import { habitWithout } from '@/lib/habits';
import { formatMoney } from '@/lib/money';
import { freeSlots } from '@/lib/navigation';
import { createChallenge, draftFrom, getState, markFinishSeen, useAppState } from '@/store/store';
import { useColors } from '@/theme';

/**
 * Shown once when a challenge reaches its last day (brief, section 5b):
 * what you did, then "What's next for you?" (Dee, Dec 26 2026): keep the chain
 * going, or stop here and feel good about it.
 */
export default function Finished() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const isPro = useAppState((s) => s.settings.isPro);
  const userId = useAppState((s) => s.userId);
  const [busy, setBusy] = useState(false);
  // On the smallest phones the choices scroll with the rest instead of covering it.
  const short = useWindowDimensions().height < 740;

  useEffect(() => {
    if (id) markFinishSeen(id);
  }, [id]);

  if (!challenge) return null;
  const v = viewChallenge(challenge, new Date());
  const without = habitWithout(challenge.habit, challenge.customLabel);
  const isGroup = !!challenge.remote;
  const isOwner = isGroup && challenge.remote!.ownerId === userId;
  const length = isGroup ? challenge.remote!.lengthDays : challenge.lengthDays;
  const kept = v.showMoney ? v.money : null;
  const groupKept = v.showMoney && v.group && v.group.members.length > 1 ? v.group.money : null;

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

  const keepGoing = () => {
    // Only the person who runs a group can give it more days. Everyone else can carry on alone.
    const alone = isGroup && !isOwner;
    const slots = freeSlots();
    if (!isPro && !(isGroup && !alone ? slots.group : slots.solo)) {
      router.push({ pathname: '/paywall', params: { reason: isGroup && !alone ? 'groups' : 'challenges' } });
      return;
    }
    if (alone) {
      createChallenge(draftFrom(challenge));
      router.replace('/(tabs)');
      return;
    }
    router.push({ pathname: '/keep-going', params: { id: challenge.id } });
  };

  const newChallenge = () => {
    router.dismissAll();
    router.push('/onboarding/habit');
  };

  const keep = !isGroup
    ? { title: 'Keep my chain going', subtitle: v.chain > 0 ? `Carry on from ${v.chain}. Nothing resets.` : 'Same challenge, more days.' }
    : isOwner
      ? { title: 'Keep our chain going', subtitle: 'More days for the whole group.' }
      : { title: 'Keep going on my own', subtitle: 'A new chain, from day 1.' };

  const next = busy ? (
    <ActivityIndicator color={c.primary} style={{ height: 56 }} />
  ) : (
    <>
      <Heading style={{ textAlign: 'center', marginBottom: 6 }}>What’s next for you?</Heading>
      <Choice main icon="link" title={keep.title} subtitle={keep.subtitle} onPress={keepGoing} />
      <Choice
        icon="checkmark.circle"
        title="I’m good from here"
        subtitle="Finish here and keep your chain."
        onPress={() => router.push({ pathname: '/all-good', params: { id: challenge.id } })}
      />
      <Row style={{ justifyContent: 'center', gap: 4, flexWrap: 'wrap' }}>
        <Button kind="ghost" title={isGroup ? 'New group' : 'Go again from day 1'} onPress={goAgain} />
        <Button kind="ghost" title="New challenge" onPress={newChallenge} />
      </Row>
    </>
  );

  return (
    <Screen footer={short ? undefined : next}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        hitSlop={8}
        onPress={close}
        style={{
          alignSelf: 'flex-end',
          width: 32,
          height: 32,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: -26,
          zIndex: 1,
        }}>
        <SymbolView name="xmark" tintColor={c.muted} size={16} />
      </Pressable>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Tag center>CHALLENGE DONE</Tag>
        <CountUp to={v.cleanDays} ms={1700} delay={300} style={{ fontSize: 88, lineHeight: 92, fontWeight: '900' }} />
        <Heading style={{ fontSize: 24, marginTop: -6, textAlign: 'center' }}>
          clean {v.cleanDays === 1 ? 'day' : 'days'}
          {length ? ` in ${length}` : ''}.
        </Heading>
        <Muted style={{ textAlign: 'center' }}>
          {length && v.cleanDays >= length ? `No ${without}, all the way through.` : `That's ${v.cleanDays} days you chose differently.`}
        </Muted>
        {v.longest > 0 && <ChainRun links={v.longest} kind="finish" />}
        <Body style={{ textAlign: 'center' }}>
          Longest chain: <Body style={{ fontWeight: '700' }}>{v.longest}</Body> {v.longest === 1 ? 'day' : 'days'}
          {kept != null && (
            <>
              {' · '}
              <Body style={{ fontWeight: '700' }}>{formatMoney(kept)}</Body> kept
            </>
          )}
        </Body>
        {v.group && v.group.members.length > 1 && (
          <Body style={{ textAlign: 'center' }}>
            Group chain: <Body style={{ fontWeight: '700' }}>{v.group.chain}</Body> {v.group.chain === 1 ? 'day' : 'days'}
            {groupKept != null && ` · ${formatMoney(groupKept)} kept together`}
          </Body>
        )}
        <Button
          kind="ghost"
          icon="square.and.arrow.up"
          title="Share your recap"
          onPress={() => router.push({ pathname: '/share', params: { id: challenge.id, kind: 'recap', value: String(v.cleanDays) } })}
        />
      </View>
      {short && <View style={{ gap: 8 }}>{next}</View>}
    </Screen>
  );
}
