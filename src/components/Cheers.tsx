/**
 * Cheers (brief, section 5a): three preset buttons, no free text. Also the
 * card on Home when a friend reaches a milestone.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { CHEERS, sendCheer } from '@/lib/groups';
import { formatMoney } from '@/lib/money';
import type { ChallengeView } from '@/lib/challengeView';
import { addDays, LocalDate } from '@/lib/dates';
import type { CheerKind } from '@/store/types';
import { useColors } from '@/theme';

import { Body, Card, Muted } from './ui';

export function CheerButtons({
  sent,
  onSend,
  label,
}: {
  /** The cheer already sent, if any. */
  sent: CheerKind | null;
  onSend: (kind: CheerKind) => Promise<void>;
  label?: string;
}) {
  const c = useColors();
  const [busy, setBusy] = useState(false);
  if (sent) {
    return (
      <Muted style={{ fontSize: 14 }} accessibilityLiveRegion="polite">
        You sent “{CHEERS.find((x) => x.kind === sent)?.label}”.
      </Muted>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }} accessibilityLabel={label}>
      {CHEERS.map((x) => (
        <Pressable
          key={x.kind}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Send cheer: ${x.label}`}
          onPress={async () => {
            setBusy(true);
            try {
              await onSend(x.kind);
            } catch {
              Alert.alert("Couldn't send", 'Check your connection and try again.');
            } finally {
              setBusy(false);
            }
          }}
          style={({ pressed }) => ({
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 999,
            backgroundColor: pressed ? c.border : c.tint,
            opacity: busy ? 0.5 : 1,
          })}>
          <Text style={{ color: c.primary, fontWeight: '600', fontSize: 14 }}>{x.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function milestoneText(kind: 'chain' | 'complete' | 'money', value: number) {
  if (kind === 'money') return `kept ${formatMoney(value)}`;
  if (kind === 'complete') return `finished all ${value} days`;
  return `hit ${value} days`;
}

/**
 * "Sara hit 30 days", with one-tap cheers. Shows each friend's latest
 * milestone from the last three days, across all group challenges.
 */
export function FriendMilestones({ views, today }: { views: ChallengeView[]; today: LocalDate }) {
  const since = addDays(today, -3);
  const items = views.flatMap((v) => {
    const r = v.c.remote;
    if (!r?.friendMilestones) return [];
    const latest = new Map<string, (typeof r.friendMilestones)[number]>();
    for (const m of r.friendMilestones) {
      if (m.reachedOn < since) continue;
      const cur = latest.get(m.userId);
      if (!cur || m.reachedOn > cur.reachedOn || (m.reachedOn === cur.reachedOn && m.value > cur.value)) latest.set(m.userId, m);
    }
    return [...latest.values()].flatMap((m) => {
      const member = r.members.find((x) => x.userId === m.userId);
      if (!member || member.leftOn != null || r.blockedIds?.includes(m.userId)) return [];
      const sent = r.cheersSent?.find((x) => x.milestoneId === m.id && x.toUserId === m.userId)?.kind ?? null;
      return [{ v, m, member, sent }];
    });
  });
  if (items.length === 0) return null;

  return (
    <>
      {items.map(({ v, m, member, sent }) => (
        <Card key={m.id} style={{ gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: v.c.id } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ fontSize: 26 }}>{member.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Body style={{ fontWeight: '600' }}>
                {member.name} {milestoneText(m.kind, m.value)}
              </Body>
              <Muted style={{ fontSize: 13 }}>{v.title}</Muted>
            </View>
          </Pressable>
          <CheerButtons sent={sent} onSend={(kind) => sendCheer(v.c, [m.userId], kind, m.id)} label={`Cheer ${member.name}`} />
        </Card>
      ))}
    </>
  );
}
