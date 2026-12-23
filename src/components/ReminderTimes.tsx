/** The list of times a challenge reminds you at: change, add or remove. */
import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { SymbolView } from 'expo-symbols';
import { Pressable, View } from 'react-native';

import { Body, Row } from '@/components/ui';
import { MAX_REMINDERS, suggestReminder } from '@/lib/reminderPlan';
import type { ReminderTime } from '@/store/types';
import { useColors } from '@/theme';

function asDate(t: ReminderTime): Date {
  const d = new Date();
  d.setHours(t.hour, t.minute, 0, 0);
  return d;
}

function label(t: ReminderTime): string {
  return asDate(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function ReminderTimes({ times, onChange }: { times: ReminderTime[]; onChange: (times: ReminderTime[]) => void }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      {times.map((t, i) => (
        <Row key={i} style={{ minHeight: 44 }}>
          <SymbolView name="bell" tintColor={c.primary} size={20} />
          <Body style={{ flex: 1 }}>Remind me at</Body>
          <Host matchContents>
            <DatePicker
              selection={asDate(t)}
              displayedComponents={['hourAndMinute']}
              onDateChange={(d) => onChange(times.map((x, j) => (j === i ? { hour: d.getHours(), minute: d.getMinutes() } : x)))}
              modifiers={[datePickerStyle('compact'), tint(c.primary)]}
            />
          </Host>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove the ${label(t)} reminder`}
            hitSlop={8}
            onPress={() => onChange(times.filter((_, j) => j !== i))}
            style={{ width: 32, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <SymbolView name="minus.circle" tintColor={c.muted} size={22} />
          </Pressable>
        </Row>
      ))}
      {times.length < MAX_REMINDERS && (
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange([...times, suggestReminder(times)])}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 }}>
          <SymbolView name="plus.circle" tintColor={c.primary} size={20} />
          <Body style={{ fontWeight: '600' }}>{times.length ? 'Add another time' : 'Add a reminder'}</Body>
        </Pressable>
      )}
    </View>
  );
}
