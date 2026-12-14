import { router } from 'expo-router';
import { TextInput, View } from 'react-native';

import { Body, Button, Screen, Steps, Title } from '@/components/ui';
import { useDraft } from '@/onboarding/draft';
import { useColors } from '@/theme';

export default function Why() {
  const c = useColors();
  const { draft, update } = useDraft();
  return (
    <Screen
      footer={
        <>
          <Button title="Continue" onPress={() => router.push('/onboarding/length')} />
          <Button
            kind="ghost"
            title="Skip"
            onPress={() => {
              update({ why: null });
              router.push('/onboarding/length');
            }}
          />
        </>
      }>
      <View style={{ height: 40 }} />
      <Steps at={2} of={6} />
      <Title>Why are you doing this?</Title>
      <Body>Optional. We&apos;ll show it back to you on hard days.</Body>
      <TextInput
        multiline
        value={draft.why ?? ''}
        onChangeText={(t) => update({ why: t || null })}
        placeholder="More energy for the kids, and better sleep."
        placeholderTextColor={c.muted}
        maxLength={200}
        accessibilityLabel="Your reason"
        style={{
          minHeight: 130,
          backgroundColor: c.card,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: c.border,
          padding: 18,
          fontSize: 18,
          lineHeight: 25,
          color: c.text,
          textAlignVertical: 'top',
        }}
      />
    </Screen>
  );
}
