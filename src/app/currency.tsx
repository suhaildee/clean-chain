/** Pick the currency money kept is shown in (Dee, Dec 18 2026). */
import { router, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CURRENCIES } from '@/lib/currencies';
import { formatMoney, regionCurrency } from '@/lib/money';
import { updateSettings, useAppState } from '@/store/store';
import { useColors } from '@/theme';

type Row = { code: string | null; name: string };

export default function CurrencyPicker() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const chosen = useAppState((s) => s.settings.currency ?? null);
  const [query, setQuery] = useState('');
  const auto = regionCurrency();

  const rows = useMemo<Row[]>(() => {
    const q = query.trim().toLowerCase();
    const all: Row[] = CURRENCIES.map(([code, name]) => ({ code, name }));
    const match = q ? all.filter((r) => r.code!.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) : all;
    return q ? match : [{ code: null, name: `Automatic (${auto})` }, ...match];
  }, [query, auto]);

  const pick = (code: string | null) => {
    updateSettings({ currency: code ?? undefined });
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen options={{ headerShown: true, title: 'Currency', headerShadowVisible: false }} />
      <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: c.card,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: c.border,
            paddingHorizontal: 12,
            height: 44,
          }}>
          <SymbolView name="magnifyingglass" tintColor={c.muted} size={16} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search, e.g. rupee or EUR"
            placeholderTextColor={c.muted}
            autoCorrect={false}
            clearButtonMode="while-editing"
            accessibilityLabel="Search currencies"
            style={{ flex: 1, fontSize: 16, color: c.text }}
          />
        </View>
      </View>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.code ?? 'auto'}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
        ListEmptyComponent={<Text style={{ color: c.muted, textAlign: 'center', marginTop: 24 }}>No currency matches that.</Text>}
        renderItem={({ item }) => {
          const selected = item.code === chosen;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => pick(item.code)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 54,
                borderBottomWidth: 1,
                borderBottomColor: c.border,
                opacity: pressed ? 0.6 : 1,
              })}>
              <Text style={{ width: 48, fontSize: 15, fontWeight: '700', color: c.text }}>{item.code ?? 'Auto'}</Text>
              <Text style={{ flex: 1, fontSize: 16, color: c.text }}>{item.name}</Text>
              <Text style={{ fontSize: 15, color: c.muted }}>{formatMoney(12.5, item.code ?? auto)}</Text>
              <SymbolView name="checkmark" tintColor={selected ? c.primary : 'transparent'} size={16} weight="bold" />
            </Pressable>
          );
        }}
      />
    </View>
  );
}
