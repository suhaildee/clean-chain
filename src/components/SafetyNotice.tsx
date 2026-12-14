/** Alcohol safety notice (brief, section 8). No medical claims. */
import * as WebBrowser from 'expo-web-browser';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { config } from '@/config';
import { useColors } from '@/theme';

import { Body, Button, Card, Title } from './ui';

export function SafetyNoticeBody() {
  const c = useColors();
  return (
    <>
      <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
        <SymbolView name="heart.text.square" tintColor={c.primary} size={30} />
      </View>
      <Title>Before you stop drinking</Title>
      <Body style={{ fontSize: 18, lineHeight: 26 }}>
        If you drink heavily every day, stopping suddenly can be risky. Please talk to a doctor first, so you can stop safely.
      </Body>
      <Card>
        <Body>Clean Chain is a habit app. It isn&apos;t medical advice or treatment.</Body>
        <Button
          kind="secondary"
          title="Read more about cutting back"
          icon="arrow.up.right.square"
          onPress={() => WebBrowser.openBrowserAsync(config.alcoholHealthUrl)}
        />
      </Card>
    </>
  );
}
