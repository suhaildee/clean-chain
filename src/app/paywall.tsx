/**
 * Paywall (brief, section 6). Plans and prices come from the RevenueCat
 * offering, never from code. Without a RevenueCat key the buttons explain
 * that purchases aren't connected yet.
 */
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Body, Button, Muted, Row, Screen, Tag, Title } from '@/components/ui';
import { config } from '@/config';
import { appIconsSupported } from '@/lib/appIcon';
import { buy as buyPlan, loadPlans, purchasesConfigured, restore, type Plan as StorePlan } from '@/lib/purchases';
import { useColors } from '@/theme';

const HEADLINES: Record<string, string> = {
  onboarding: 'Go further with Pro',
  challenges: 'Run more than one challenge',
  groups: 'Join more than one group',
  custom: 'Give up anything you choose',
  freeze: 'Protect your chain',
  stats: 'See your whole story',
  members: 'Bring the whole group',
  reminder: 'Remind yourself your way',
  money: 'See the money you keep',
  pause: 'Take a break without losing your chain',
  renew: 'Pick up where you left off',
  icon: 'Choose your app icon',
  welcome: 'Welcome back',
};

const FEATURES: { icon: SFSymbol; text: string }[] = [
  { icon: 'infinity', text: 'As many groups and challenges as you like' },
  { icon: 'person.3', text: `Up to ${config.pro.maxGroupMembers} people in each group` },
  { icon: 'pencil', text: 'Custom habits' },
  { icon: 'snowflake', text: 'Streak freezes: earn one every 7 clean days' },
  { icon: 'pause.circle', text: 'Pause a challenge for up to 7 days' },
  { icon: 'banknote', text: 'Money kept, for you and your group' },
  { icon: 'chart.bar', text: 'Stats: longest chain and clean days' },
  { icon: 'bell.badge', text: 'Custom reminder messages' },
  ...(appIconsSupported ? [{ icon: 'app.badge' as const, text: 'Alternate app icons' }] : []),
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
  const [store, setStore] = useState<StorePlan[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadPlans()
      .then(setStore)
      .catch(() => setStore([]));
  }, []);

  const chosen = store?.find((p) => p.id === plan) ?? null;
  const trial = plan === 'yearly' && (chosen ? chosen.trial : true);

  const notConnected = () =>
    Alert.alert('Not connected yet', 'Purchases switch on once RevenueCat is set up. Prices will show here from the App Store.');

  async function buy() {
    if (!purchasesConfigured || !chosen) return notConnected();
    setBusy(true);
    try {
      if (await buyPlan(chosen)) router.back();
    } catch {
      Alert.alert('Purchase failed', "You haven't been charged. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onRestore() {
    if (!purchasesConfigured) return notConnected();
    setBusy(true);
    try {
      if (await restore()) {
        Alert.alert('Pro restored', 'Welcome back.');
        router.back();
      } else Alert.alert('Nothing to restore', "We couldn't find a Pro purchase for this Apple ID.");
    } catch {
      Alert.alert("Couldn't restore", 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      footer={
        <>
          <Button title={trial ? 'Start free trial' : 'Continue'} onPress={buy} disabled={busy} />
          {reason === 'onboarding' && <Button kind="ghost" title="Skip for now" onPress={() => router.back()} />}
          <Muted style={{ fontSize: 12, textAlign: 'center', lineHeight: 17 }}>
            Subscriptions renew automatically until cancelled in Settings, at least 24 hours before the end of the period. The yearly trial
            converts to a paid subscription unless cancelled before it ends.
          </Muted>
          <Row style={{ justifyContent: 'center', gap: 18 }}>
            <SmallLink label="Restore purchases" onPress={onRestore} />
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
        {FEATURES.map((f, i) => (
          <Animated.View key={f.text} entering={FadeInDown.duration(320).delay(120 + i * 60)}>
            <Row>
              <SymbolView name={f.icon} tintColor={c.primary} size={20} style={{ width: 26 }} />
              <Body style={{ flex: 1 }}>{f.text}</Body>
            </Row>
          </Animated.View>
        ))}
      </View>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        {purchasesConfigured && store === null && <ActivityIndicator color={c.primary} />}
        {PLANS.filter((p) => !store?.length || store.some((s) => s.id === p.id)).map((p) => {
          const on = plan === p.id;
          const sp = store?.find((s) => s.id === p.id);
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
              {sp ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: c.text }}>{sp.price}</Text>
                  {sp.perMonth && <Muted style={{ fontSize: 13 }}>{sp.perMonth}/month</Muted>}
                </View>
              ) : (
                <Muted style={{ fontSize: 14 }}>App Store price</Muted>
              )}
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
