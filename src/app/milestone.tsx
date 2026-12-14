import { router, useLocalSearchParams } from 'expo-router';
import { Share, View } from 'react-native';

import { Chain } from '@/components/Chain';
import { config } from '@/config';
import { Body, Button, Heading, Muted, Num, Screen, Tag } from '@/components/ui';
import { habitWithout } from '@/lib/habits';
import { formatMoney } from '@/lib/money';
import { useAppState } from '@/store/store';
import { rounded, useColors } from '@/theme';

/**
 * The bigger moment at milestones (brief, section 5a). For now "Share" uses the
 * built-in share sheet with a caption and link. The image cards and share picker
 * come in week 3, once the sharing libraries are approved.
 */
export default function Milestone() {
  const c = useColors();
  const { id, kind, value } = useLocalSearchParams<{ id: string; kind: string; value: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  if (!challenge) return null;
  const n = Number(value);
  const without = habitWithout(challenge.habit, challenge.customLabel);

  const big = kind === 'money' ? formatMoney(n) : String(n);
  const line =
    kind === 'money' ? 'kept, not spent.' : kind === 'complete' ? 'days. A full chain.' : n === 1 ? 'day.' : 'days in a row.';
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
          <Button title="Share your chain" icon="square.and.arrow.up" onPress={() =>
              Share.share({
                message: `${kind === 'money' ? `${big} kept` : `${n} days`} without ${without}. One link a day. Start your own chain: ${config.webUrl}`,
              }).catch(() => {})
            } />
          <Button kind="ghost" title="Keep going" onPress={() => router.back()} />
        </>
      }>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <Tag>MILESTONE</Tag>
        <Num style={{ fontSize: kind === 'money' ? 72 : 110, lineHeight: kind === 'money' ? 80 : 112, fontWeight: '900' }}>{big}</Num>
        <Heading style={{ fontSize: 26, marginTop: -6 }}>{line}</Heading>
        <Muted style={{ textAlign: 'center' }}>{sub}</Muted>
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
          <Body style={{ color: '#fff', opacity: 0.85, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 }}>CLEAN CHAIN</Body>
          <View>
            <Body style={{ color: '#fff', fontFamily: rounded, fontWeight: '900', fontSize: 46, lineHeight: 50 }}>
              {kind === 'money' ? big : `${n} days`}
            </Body>
            <Body style={{ color: '#fff', opacity: 0.9 }}>{kind === 'money' ? 'kept' : `without ${without}`}</Body>
          </View>
          <Chain links={Math.min(kind === 'money' ? 8 : n, 8)} color={c.linkOnPrimary} scale={0.75} max={8} />
          <Body style={{ color: '#fff', opacity: 0.85, fontSize: 13 }}>One link a day.</Body>
        </View>
      </View>
    </Screen>
  );
}
