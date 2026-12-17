import { router, Stack } from 'expo-router';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Button, Muted, Option, Screen, Steps, Tag, Title } from '@/components/ui';
import { confirmAdult } from '@/lib/adult';
import { PICKER_HABITS } from '@/lib/habits';
import { useDraft } from '@/onboarding/draft';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

export default function PickHabit() {
  const c = useColors();
  const { draft, setHabit, update } = useDraft();
  const isPro = useAppState((s) => s.settings.isPro);
  const alcoholNoticeSeen = useAppState((s) => s.settings.alcoholNoticeSeen);
  const onboarded = useAppState((s) => s.onboarded);
  const customOk = draft.habit !== 'custom' || !!draft.customLabel?.trim();

  const next = () =>
    confirmAdult(draft.habit, () => {
      if (draft.habit === 'alcohol' && !alcoholNoticeSeen) router.push('/onboarding/safety');
      else router.push('/onboarding/why');
    });

  return (
    <Screen footer={<Button title="Continue" onPress={next} disabled={!customOk} />}>
      {onboarded && (
        <Stack.Screen
          options={{
            headerLeft: () => (
              <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={10}>
                <Text style={{ color: c.primary, fontSize: 17 }}>Cancel</Text>
              </Pressable>
            ),
          }}
        />
      )}
      <View style={{ height: 40 }} />
      <Steps at={1} of={6} />
      <Title>What are you giving up?</Title>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        {PICKER_HABITS.map((h) => (
          <Option
            key={h.id}
            title={h.title}
            icon={h.symbol}
            selected={draft.habit === h.id}
            right={h.pro && !isPro ? <Tag>PRO</Tag> : undefined}
            onPress={() => {
              if (h.pro && !isPro) {
                router.push({ pathname: '/paywall', params: { reason: 'custom' } });
                return;
              }
              setHabit(h.id);
            }}
          />
        ))}
      </View>
      {draft.habit === 'custom' && (
        <View style={{ gap: 6 }}>
          <Muted>No…</Muted>
          <TextInput
            autoFocus
            value={draft.customLabel ?? ''}
            onChangeText={(t) => update({ customLabel: t })}
            placeholder="takeaway coffee"
            placeholderTextColor={c.muted}
            maxLength={40}
            accessibilityLabel="What you are giving up"
            style={{
              backgroundColor: c.card,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: c.border,
              padding: 16,
              fontSize: 17,
              color: c.text,
            }}
          />
        </View>
      )}
    </Screen>
  );
}
