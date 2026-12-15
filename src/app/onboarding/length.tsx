import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Body, Button, Card, Muted, Option, Row, Screen, Steps, Title } from '@/components/ui';
import { endDate } from '@/lib/chain';
import { addDays, deviceTimeZone, diffDays, localDate, longLabel, shortLabel } from '@/lib/dates';
import { CUSTOM_QUICK_PICKS, LENGTH_PRESETS, MAX_CUSTOM_DAYS, MIN_CUSTOM_DAYS } from '@/lib/habits';
import { useDraft } from '@/onboarding/draft';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

type Choice = (typeof LENGTH_PRESETS)[number] | 'open' | 'custom';

const clamp = (n: number) => Math.max(MIN_CUSTOM_DAYS, Math.min(MAX_CUSTOM_DAYS, Math.round(n)));

export default function Length() {
  const c = useColors();
  const { draft, update } = useDraft();
  const today = localDate(new Date(), deviceTimeZone());
  const initial: Choice =
    draft.lengthDays == null ? 'open' : (LENGTH_PRESETS as readonly number[]).includes(draft.lengthDays) ? (draft.lengthDays as Choice) : 'custom';
  const [choice, setChoice] = useState<Choice>(initial);
  const [customDays, setCustomDays] = useState(initial === 'custom' && draft.lengthDays ? draft.lengthDays : 60);
  const [byDate, setByDate] = useState(false);

  const lengthDays = choice === 'open' ? null : choice === 'custom' ? customDays : choice;
  const end = endDate(today, lengthDays);
  // Money kept is Pro (brief, section 6).
  const isPro = useAppState((s) => s.settings.isPro);
  const moneyStep = draft.moneyOn && isPro;

  const pickEnd = (d: Date) => {
    const picked = localDate(d, deviceTimeZone());
    setCustomDays(clamp(diffDays(today, picked) + 1));
  };

  const next = () => {
    update({ lengthDays });
    router.push(moneyStep ? '/onboarding/cost' : '/onboarding/time');
  };

  return (
    <Screen footer={<Button title="Continue" onPress={next} />}>
      <View style={{ height: 40 }} />
      <Steps at={3} of={6} />
      <Title>How long?</Title>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        {LENGTH_PRESETS.map((n) => (
          <Option key={n} title={`${n} days`} selected={choice === n} onPress={() => setChoice(n)} />
        ))}
        <Option title="Open-ended" subtitle="Keep going as long as you like" selected={choice === 'open'} onPress={() => setChoice('open')} />
        <Option title="Custom" subtitle="Any length from 2 to 365 days" selected={choice === 'custom'} onPress={() => setChoice('custom')} />
      </View>

      {choice === 'custom' && (
        <Card>
          <Row style={{ gap: 8 }}>
            <SegButton label="Number of days" on={!byDate} onPress={() => setByDate(false)} />
            <SegButton label="End date" on={byDate} onPress={() => setByDate(true)} />
          </Row>

          {!byDate ? (
            <>
              <Row style={{ justifyContent: 'center', gap: 18 }}>
                <StepButton label="−" a11y="One day fewer" onPress={() => setCustomDays((d) => clamp(d - 1))} />
                <TextInput
                  value={String(customDays)}
                  onChangeText={(t) => {
                    const n = parseInt(t.replace(/\D/g, ''), 10);
                    if (!isNaN(n)) setCustomDays(Math.min(MAX_CUSTOM_DAYS, n));
                  }}
                  onBlur={() => setCustomDays((d) => clamp(d))}
                  keyboardType="number-pad"
                  accessibilityLabel="Number of days"
                  style={{ fontSize: 44, fontWeight: '800', color: c.text, minWidth: 100, textAlign: 'center', fontFamily: 'ui-rounded' }}
                />
                <StepButton label="+" a11y="One day more" onPress={() => setCustomDays((d) => clamp(d + 1))} />
              </Row>
              <Row style={{ flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                {CUSTOM_QUICK_PICKS.map((n) => (
                  <SegButton key={n} label={`${n}`} on={customDays === n} onPress={() => setCustomDays(n)} />
                ))}
              </Row>
            </>
          ) : (
            <Host matchContents style={{ alignSelf: 'stretch' }}>
              <DatePicker
                title="Last day"
                selection={new Date(`${addDays(today, customDays - 1)}T12:00:00`)}
                range={{
                  start: new Date(`${addDays(today, MIN_CUSTOM_DAYS - 1)}T00:00:00`),
                  end: new Date(`${addDays(today, MAX_CUSTOM_DAYS - 1)}T23:59:00`),
                }}
                displayedComponents={['date']}
                onDateChange={pickEnd}
                modifiers={[datePickerStyle('graphical'), tint(c.primary)]}
              />
            </Host>
          )}
        </Card>
      )}

      <Card style={{ gap: 4 }}>
        <Muted>Starts today, {longLabel(today)}</Muted>
        <Body style={{ fontWeight: '600' }}>
          {end ? `Ends ${shortLabel(end)} · ${lengthDays} days` : 'No end date. Stop whenever you like.'}
        </Body>
      </Card>
    </Screen>
  );
}

function SegButton({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: 12,
        justifyContent: 'center',
        backgroundColor: on ? c.primary : c.tint,
        flexGrow: 1,
        alignItems: 'center',
      }}>
      <Text style={{ color: on ? c.onPrimary : c.primary, fontWeight: '600', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

function StepButton({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 28, color: c.primary, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
