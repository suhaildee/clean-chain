/**
 * What a habit costs, in the period people think in: cigarettes by the day,
 * a vape or alcohol by the week, or a month (Dee, Dec 17 2026). The app keeps
 * a daily amount for money kept, worked out with perDay().
 */
import { Pressable, Text, TextInput, View } from 'react-native';

import type { SpendPeriod } from '@/lib/habits';
import { currentCurrency, PERIOD_LABEL } from '@/lib/money';
import { rounded, useColors } from '@/theme';

const PERIODS: { id: SpendPeriod; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

export function PeriodPicker({ value, onChange }: { value: SpendPeriod; onChange: (p: SpendPeriod) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', backgroundColor: c.track, borderRadius: 12, padding: 3, gap: 3 }}>
      {PERIODS.map((p) => {
        const on = p.id === value;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Per ${p.label.toLowerCase()}`}
            onPress={() => onChange(p.id)}
            style={{
              flex: 1,
              height: 36,
              borderRadius: 9,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? c.card : 'transparent',
              shadowColor: '#111827',
              shadowOpacity: on ? 0.08 : 0,
              shadowRadius: 3,
              shadowOffset: { width: 0, height: 1 },
            }}>
            <Text style={{ fontSize: 15, fontWeight: on ? '700' : '500', color: on ? c.text : c.muted }}>{p.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Amount box with "a week" (or day, month) beside it. */
export function AmountField({
  value,
  onChangeText,
  onEndEditing,
  period,
  big = false,
  autoFocus,
}: {
  value?: string;
  onChangeText?: (t: string) => void;
  onEndEditing?: (t: string) => void;
  period: SpendPeriod;
  big?: boolean;
  autoFocus?: boolean;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: c.borderStrong,
        borderRadius: 14,
        paddingHorizontal: 16,
        height: big ? 76 : 54,
        gap: 8,
      }}>
      <Text style={{ color: c.muted, fontSize: big ? 18 : 15, fontWeight: '600' }}>{currentCurrency()}</Text>
      <TextInput
        autoFocus={autoFocus}
        value={value}
        onChangeText={onChangeText}
        onEndEditing={(e) => onEndEditing?.(e.nativeEvent.text)}
        keyboardType="decimal-pad"
        returnKeyType="done"
        placeholder={period === 'day' ? 'e.g. 12' : period === 'week' ? 'e.g. 30' : 'e.g. 120'}
        placeholderTextColor={c.muted}
        accessibilityLabel={`Spend ${PERIOD_LABEL[period]}`}
        style={{ flex: 1, color: c.text, fontSize: big ? 40 : 20, fontWeight: '800', fontFamily: rounded }}
      />
      <Text style={{ color: c.muted, fontSize: big ? 18 : 15 }}>{PERIOD_LABEL[period]}</Text>
    </View>
  );
}

export function parseAmount(text: string): number | null {
  const n = parseFloat(text.replace(',', '.'));
  return !isNaN(n) && n > 0 && n < 100000 ? n : null;
}
