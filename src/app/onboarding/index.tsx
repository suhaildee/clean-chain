import { router } from 'expo-router';
import { View } from 'react-native';

import { Chain } from '@/components/Chain';
import { Logo } from '@/components/Logo';
import { Body, Button, Muted, Screen, Title } from '@/components/ui';

export default function Welcome() {
  return (
    <Screen
      scroll={false}
      footer={
        <>
          <Button title="Start" onPress={() => router.push('/onboarding/habit')} />
          <Muted style={{ textAlign: 'center', fontSize: 13 }}>No account needed to start.</Muted>
        </>
      }>
      <View style={{ flex: 1, justifyContent: 'center', gap: 28 }}>
        <Logo size={110} />
        <Title style={{ fontSize: 38, lineHeight: 44 }}>Quit something together.{'\n'}One link a day.</Title>
        <Body style={{ fontSize: 18, lineHeight: 26 }}>
          Give up sugar, alcohol or anything you choose, with your partner or friends. Answer one question each evening.
        </Body>
        <Chain links={6} tail="today" />
      </View>
    </Screen>
  );
}
