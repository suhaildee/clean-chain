/** Pick the app's Home Screen icon (Pro, brief section 6). */
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Muted } from '@/components/ui';
import { APP_ICONS, currentAppIcon, needsProForIcon, setAppIcon } from '@/lib/appIcon';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

export default function AppIconPicker() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const isPro = useAppState((s) => s.settings.isPro);
  // undefined until the phone says which icon is on.
  const [current, setCurrent] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    currentAppIcon()
      .then(setCurrent)
      .catch(() => {});
  }, []);

  const pick = async (id: string | null) => {
    if (id === current) return;
    if (needsProForIcon(id, isPro)) return router.push({ pathname: '/paywall', params: { reason: 'icon' } });
    setBusy(true);
    try {
      await setAppIcon(id);
      setCurrent(id);
    } catch {
      Alert.alert('Couldn’t change the icon', 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ headerShown: true, title: 'App icon', headerShadowVisible: false }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 20 }}>
        <Muted style={{ textAlign: 'center' }}>
          {isPro ? 'Pick how Clean Chain looks on your Home Screen.' : 'Graphite is free. The other icons come with Clean Chain Pro.'}
        </Muted>
        <View
          accessibilityRole="radiogroup"
          style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, justifyContent: 'space-between' }}>
          {APP_ICONS.map((icon) => {
            const selected = icon.id === current;
            const locked = needsProForIcon(icon.id, isPro) && !selected;
            return (
              <Pressable
                key={icon.name}
                accessibilityRole="radio"
                accessibilityLabel={locked ? `${icon.name}, needs Pro` : icon.name}
                accessibilityState={{ selected, disabled: busy }}
                disabled={busy}
                onPress={() => pick(icon.id)}
                style={({ pressed }) => ({
                  width: '48%',
                  alignItems: 'center',
                  gap: 12,
                  // Makes up for the thicker border when selected, so nothing shifts.
                  paddingVertical: selected ? 19 : 20,
                  borderRadius: 20,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? c.primary : c.border,
                  backgroundColor: c.card,
                  opacity: pressed ? 0.6 : 1,
                })}>
                <Image
                  source={icon.image}
                  accessibilityIgnoresInvertColors
                  style={{ width: 88, height: 88, borderRadius: 20, borderWidth: 1, borderColor: c.border }}
                />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 22 }}>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{icon.name}</Text>
                  {selected && <SymbolView name="checkmark.circle.fill" tintColor={c.primary} size={18} />}
                  {locked && <SymbolView name="lock.fill" tintColor={c.muted} size={14} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
