/**
 * Sign in, and move solo challenges into the account so friends can join them.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import { SignIn } from '@/components/SignIn';
import { Body, Button, Card, Muted, Screen, Title } from '@/components/ui';
import { moveSoloToAccount, signOut } from '@/lib/groups';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

export default function Account() {
  const c = useColors();
  const userId = useAppState((s) => s.userId);
  const challenges = useAppState((s) => s.challenges);
  const solo = challenges.filter((x) => !x.remote && !x.endedAt);
  const [busy, setBusy] = useState(false);

  const move = async () => {
    setBusy(true);
    try {
      const n = await moveSoloToAccount();
      Alert.alert('Done', `${n} ${n === 1 ? 'challenge is' : 'challenges are'} in your account. Open one and tap Invite to bring friends in.`);
      router.back();
    } catch (e) {
      Alert.alert('Couldn’t move your challenges', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen footer={<Button kind="ghost" title="Close" onPress={() => router.back()} />}>
      <View style={{ height: 20 }} />
      <Title>{userId ? 'Your account' : 'Do it with friends'}</Title>

      {!userId ? (
        <>
          <Body>Sign in to start group challenges and invite friends. Your chains on this phone come with you.</Body>
          <Card>
            <Muted>We only keep your first name, an emoji and your check-ins. No email, no contacts, no ads.</Muted>
          </Card>
          <SignIn />
        </>
      ) : (
        <>
          <Body>You&apos;re signed in.</Body>
          {solo.length > 0 && (
            <Card>
              <Body style={{ fontWeight: '600' }}>
                Move {solo.length} {solo.length === 1 ? 'challenge' : 'challenges'} into your account
              </Body>
              <Muted>Your chain and check-ins come too. Then you can invite friends to join it.</Muted>
              {busy ? <ActivityIndicator color={c.primary} /> : <Button title="Move to my account" onPress={move} />}
            </Card>
          )}
          <Button
            kind="secondary"
            title="Sign out"
            onPress={() =>
              Alert.alert('Sign out?', 'Group challenges will leave this phone until you sign in again. Solo chains stay.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign out', onPress: () => signOut().then(() => router.back()) },
              ])
            }
          />
        </>
      )}
    </Screen>
  );
}
