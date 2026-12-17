import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AmountField, parseAmount, PeriodPicker } from '@/components/SpendInput';
import { Body, Button, Card, Num, Screen, Steps, Title } from '@/components/ui';
import { defaultSpendPeriod, habitWithout, type SpendPeriod } from '@/lib/habits';
import { formatMoney, fromPerDay, perDay } from '@/lib/money';
import { useDraft } from '@/onboarding/draft';
import { useColors } from '@/theme';

export default function Spend() {
  const c = useColors();
  const { draft, update } = useDraft();
  const [period, setPeriod] = useState<SpendPeriod>(draft.spendPeriod ?? defaultSpendPeriod(draft.habit));
  const [text, setText] = useState(draft.dailyCost ? String(fromPerDay(draft.dailyCost, period)) : '');
  const amount = parseAmount(text);
  const days = draft.lengthDays ?? 30;

  return (
    <Screen
      footer={
        <>
          <Button
            title="Continue"
            disabled={amount == null}
            onPress={() => {
              if (amount == null) return;
              update({ dailyCost: perDay(amount, period), spendPeriod: period });
              router.push('/onboarding/time');
            }}
          />
          <Button
            kind="ghost"
            title="Skip"
            onPress={() => {
              update({ dailyCost: null, spendPeriod: undefined, moneyOn: false });
              router.push('/onboarding/time');
            }}
          />
        </>
      }>
      <View style={{ height: 40 }} />
      <Steps at={4} of={6} />
      <Title>What do you usually spend?</Title>
      <Body>
        On {habitWithout(draft.habit, draft.customLabel)}. Pick whatever is easiest to answer, and we&apos;ll show you the money you keep.
      </Body>
      <PeriodPicker value={period} onChange={setPeriod} />
      <AmountField autoFocus big value={text} onChangeText={setText} period={period} />
      {amount != null && (
        <Card style={{ backgroundColor: c.tint, flexDirection: 'row', alignItems: 'center' }}>
          <Body style={{ flex: 1 }}>Over {days} days, that&apos;s</Body>
          <Num style={{ fontSize: 24, color: c.primary }}>{formatMoney(Math.round(perDay(amount, period) * days * 100) / 100)}</Num>
        </Card>
      )}
    </Screen>
  );
}
