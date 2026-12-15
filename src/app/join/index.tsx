import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Body, Button, Screen, Title } from '@/components/ui';
import { useColors } from '@/theme';

/** Type an invite code by hand (for when a link doesn't open the app). */
export default function EnterCode() {
  const c = useColors();
  const [code, setCode] = useState('');
  const clean = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return (
    <Screen
      footer={
        <>
          <Button title="Continue" disabled={clean.length !== 8} onPress={() => router.replace({ pathname: '/join/[code]', params: { code: clean } })} />
          <Button kind="ghost" title="Cancel" onPress={() => router.back()} />
        </>
      }>
      <View style={{ height: 30 }} />
      <Title>Join with a code</Title>
      <Body>Your friend&apos;s invite has an 8-letter code.</Body>
      <TextInput
        autoFocus
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={10}
        placeholder="ABCD2345"
        placeholderTextColor={c.muted}
        accessibilityLabel="Invite code"
        style={{
          backgroundColor: c.card,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.border,
          padding: 18,
          fontSize: 28,
          letterSpacing: 4,
          textAlign: 'center',
          fontWeight: '700',
          color: c.text,
        }}
      />
    </Screen>
  );
}
