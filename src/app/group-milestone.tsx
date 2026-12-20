/**
 * The group's milestone moment (brief, section 5a): "7 days. All three of
 * you, every day." Every member sees it on their next open after the group
 * reaches it.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

import { Chain } from '@/components/Chain';
import { CheerButtons } from '@/components/Cheers';
import { Button, CountUp, Heading, Muted, Screen, Tag } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { habitWithout } from '@/lib/habits';
import { formatMoney } from '@/lib/money';
import { sendCheer } from '@/lib/groups';
import { localDate } from '@/lib/dates';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function everyone(n: number) {
  if (n === 2) return 'Both of you';
  return `All ${WORDS[n] ?? n} of you`;
}

export default function GroupMilestone() {
  const c = useColors();
  const { id, kind, value } = useLocalSearchParams<{ id: string; kind: 'group_chain' | 'group_complete'; value: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const isPro = useAppState((s) => s.settings.isPro);
  if (!challenge?.remote) return null;
  const r = challenge.remote;
  const n = Number(value);
  const without = habitWithout(challenge.habit, challenge.customLabel);
  const current = r.members.filter((m) => m.leftOn == null);
  const others = current.filter((m) => !m.isMe);
  const v = viewChallenge(challenge, new Date());
  const groupKept = isPro && v.moneyTracked && v.group ? v.group.money : null;
  const milestoneId = r.groupMilestoneIds?.[`${kind}:${value}`] ?? null;
  const today = localDate(new Date(), challenge.timeZone);
  const sent =
    r.cheersSent?.find((x) => x.sentOn === today && (milestoneId ? x.milestoneId === milestoneId : x.milestoneId == null))?.kind ?? null;

  return (
    <Screen
      footer={
        <>
          <Button
            title="Share the group card"
            icon="square.and.arrow.up"
            onPress={() =>
              router.push({
                pathname: '/share',
                params: { id: challenge.id, kind: kind === 'group_complete' ? 'complete' : 'group', value },
              })
            }
          />
          <Button kind="ghost" title="Keep going" onPress={() => router.back()} />
        </>
      }>
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
        <Tag>GROUP MILESTONE</Tag>
        <View style={{ flexDirection: 'row', gap: 6, marginVertical: 6 }} accessibilityElementsHidden>
          {current.map((m) => (
            <Text key={m.userId} style={{ fontSize: 30 }}>
              {m.emoji}
            </Text>
          ))}
        </View>
        <CountUp to={n} style={{ fontSize: 110, lineHeight: 112, fontWeight: '900' }} />
        <Heading style={{ fontSize: 26, marginTop: -6, textAlign: 'center' }}>
          {kind === 'group_complete' ? 'days. A full chain, together.' : 'days.'}
        </Heading>
        <Muted style={{ textAlign: 'center' }}>
          {everyone(current.length)}, every day. No {without}.
        </Muted>
        {kind === 'group_complete' && groupKept != null && (
          <View style={{ alignItems: 'center' }}>
            <CountUp to={groupKept} format={formatMoney} ms={1200} style={{ fontSize: 34, lineHeight: 40, color: c.primary }} />
            <Muted>kept together, not spent</Muted>
          </View>
        )}
        <View style={{ marginVertical: 14 }}>
          <Chain links={Math.min(n, 10)} max={10} align="center" />
        </View>
        {others.length > 0 && (
          <View style={{ alignSelf: 'stretch', gap: 10, alignItems: 'center' }}>
            <Muted style={{ fontSize: 14 }}>Send a cheer to the group</Muted>
            <CheerButtons
              sent={sent}
              label="Send a cheer to the group"
              onSend={(k) =>
                sendCheer(
                  challenge,
                  others.map((m) => m.userId),
                  k,
                  milestoneId,
                )
              }
            />
          </View>
        )}
      </View>
    </Screen>
  );
}
