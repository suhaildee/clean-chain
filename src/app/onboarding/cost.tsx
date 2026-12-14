import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Body, Button, Card, Muted, Num, Row, Screen, Steps, Title } from '@/components/ui';
import { habitWithout } from '@/lib/habits';
import { formatMoney } from '@/lib/money';
import { useDraft } from '@/onboarding/draft';
import { useColors } from '@/theme';

export default function DailyCost() {
  const c = useColors();
  const { draft, update } = useDraft();
  const [text, setText] = useState(draft.dailyCost ? String(draft.dailyCost) : '');
  const value = parseFloat(text.replace(',', '.'));
  const valid = !isNaN(value) && value > 0 && value < 10000;
  const days = draft.lengthDays ?? 30;

  return (
    <Screen
      footer={
        <>
          <Button
            title="Continue"
            disabled={!valid}
            onPress={() => {
              update({ dailyCost: Math.round(value * 100) / 100 });
              router.push('/onboarding/time');
            }}
          />
          <Button
            kind="ghost"
            title="Skip"
            onPress={() => {
              update({ dailyCost: null, moneyOn: false });
              router.push('/onboarding/time');
            }}
          />
        </>
      }>
      <View style={{ height: 40 }} />
      <Steps at={4} of={6} />
      <Title>What do you usually spend a day?</Title>
      <Body>On {habitWithout(draft.habit, draft.customLabel)}. We&apos;ll show you the money you keep.</Body>
      <Card>
        <Row style={{ justifyContent: 'center' }}>
          <TextInput
            autoFocus
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={c.muted}
            accessibilityLabel="Daily spend"
            style={{ fontSize: 52, fontWeight: '800', color: c.text, minWidth: 120, textAlign: 'center', fontFamily: 'ui-rounded' }}
          />
        </Row>
        <Muted style={{ textAlign: 'center' }}>per day, on average</Muted>
      </Card>
      {valid && (
        <Card style={{ backgroundColor: c.tint, flexDirection: 'row', alignItems: 'center' }}>
          <Body style={{ flex: 1 }}>Over {days} days, that&apos;s</Body>
          <Num style={{ fontSize: 24, color: c.primary }}>{formatMoney(value * days)}</Num>
        </Card>
      )}
    </Screen>
  );
}
