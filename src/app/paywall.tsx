/**
 * Paywall layout (brief, section 6). Purchases are wired to RevenueCat in
 * week 3: plans and prices will come from RevenueCat offerings, never from
 * code. Until then the buttons explain that purchases aren't connected.
 */
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Body, Button, Muted, Row, Screen, Tag, Title } from '@/components/ui';
import { config } from '@/config';
import { useColors } from '@/theme';

const HEADLINES: Record<string, string> = {
  onboarding: 'Go further with Pro',
  challenges: 'Run more than one challenge',
  custom: 'Give up anything you choose',
  freeze: 'Protect your chain',
  stats: 'See your whole story',
  members: 'Bring the whole group',
};

const FEATURES: { icon: SFSymbol; text: string }[] = [
  { icon: 'infinity', text: 'Unlimited challenges' },
  { icon: 'person.3', text: `Groups of up to ${config.pro.maxGroupMembers} people` },
  { icon: 'pencil', text: 'Custom habits' },
  { icon: 'snowflake', text: 'Chain freezes, one every 30 days' },
  { icon: 'chart.bar', text: 'Stats: longest chain, clean days, money kept' },
  { icon: 'bell.badge', text: 'Custom reminder messages' },
  { icon: 'app.badge', text: 'Alternate app icons' },
];

type Plan = 'yearly' | 'monthly' | 'lifetime';

const PLANS: { id: Plan; title: string; note: string; badge?: string }[] = [
  { id: 'yearly', title: 'Yearly', note: '7-day free trial, then billed yearly', badge: 'BEST VALUE' },
  { id: 'monthly', title: 'Monthly', note: 'Billed monthly' },
  { id: 'lifetime', title: 'Lifetime', note: 'Pay once' },
];

export default function Paywall() {
  const c = useColors();
  const { reason } = useLocalSearchParams<{ reason?: string }>();
  const [plan, setPlan] = useState<Plan>('yearly');

  const buy = () =>
    Alert.alert('Not connected yet', 'Purchases are set up in RevenueCat for the TestFlight build. Prices will show here from the App Store.');

  return (
    <Screen
      footer={
        <>
          <Button title={plan === 'yearly' ? 'Start free trial' : 'Continue'} onPress={buy} />
          {reason === 'onboarding' && <Button kind="ghost" title="Skip for now" onPress={() => router.back()} />}
          <Muted style={{ fontSize: 12, textAlign: 'center', lineHeight: 17 }}>
            Subscriptions renew automatically until cancelled in Settings, at least 24 hours before the end of the period. The
            yearly trial converts to a paid subscription unless cancelled before it ends.
          </Muted>
          <Row style={{ justifyContent: 'center', gap: 18 }}>
            <SmallLink label="Restore purchases" onPress={() => Alert.alert('Restore purchases', 'Connects in the TestFlight build.')} />
            <SmallLink label="Privacy" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)} />
            <SmallLink label="Terms" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)} />
          </Row>
        </>
      }>
      <Row style={{ justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.back()}
          hitSlop={12}
          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.track, alignItems: 'center', justifyContent: 'center' }}>
          <SymbolView name="xmark" tintColor={c.text} size={16} />
        </Pressable>
      </Row>
      <Tag>CLEAN CHAIN PRO</Tag>
      <Title>{HEADLINES[reason ?? ''] ?? HEADLINES.onboarding}</Title>
      <View style={{ gap: 12 }}>
        {FEATURES.map((f) => (
          <Row key={f.text}>
            <SymbolView name={f.icon} tintColor={c.primary} size={20} style={{ width: 26 }} />
            <Body style={{ flex: 1 }}>{f.text}</Body>
          </Row>
        ))}
      </View>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        {PLANS.map((p) => {
          const on = plan === p.id;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => setPlan(p.id)}
              style={{
                borderRadius: 16,
                borderWidth: on ? 2 : 1,
                borderColor: on ? c.primary : c.border,
                backgroundColor: c.card,
                padding: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ gap: 8 }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: c.text }}>{p.title}</Text>
                  {p.badge && <Tag>{p.badge}</Tag>}
                </Row>
                <Muted style={{ fontSize: 14 }}>{p.note}</Muted>
              </View>
              {/* Price comes from RevenueCat (storeProduct.priceString). */}
              <Muted style={{ fontSize: 14 }}>App Store price</Muted>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

function SmallLink({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
      <Text style={{ color: c.muted, fontSize: 13, textDecorationLine: 'underline' }}>{label}</Text>
    </Pressable>
  );
}
