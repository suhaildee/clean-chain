import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import { ChainRun } from '@/components/ChainRun';
import { Body, Button, Card, Heading, Muted, Row, Screen, Title } from '@/components/ui';
import { viewChallenge } from '@/lib/challengeView';
import { checkBackDates } from '@/lib/checkBacks';
import { shortLabel } from '@/lib/dates';
import { askForNotifications } from '@/lib/reminders';
import { getState, setCheckBack, updateSettings, useAppState } from '@/store/store';
import { useColors } from '@/theme';

/** After "I'm good from here": a proud ending, and an offer to ask how it's going. Only with a clear yes. */
export default function AllGood() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  const [busy, setBusy] = useState(false);
  if (!challenge) return <Redirect href="/(tabs)" />;
  const v = viewChallenge(challenge, new Date());
  const dates = checkBackDates(v.today);
  const done = () => router.dismissAll();

  const yes = async () => {
    setBusy(true);
    setCheckBack(challenge.id, v.today);
    const allowed = await askForNotifications().catch(() => false);
    done();
    if (!allowed) {
      Alert.alert('Notifications are off', 'Turn them on for Clean Chain, or we can’t ask how it’s going.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
    } else if (!getState().settings.remindersOn) {
      Alert.alert('Reminders are off', 'Turn them back on in Clean Chain, or we can’t ask how it’s going.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Turn on', onPress: () => updateSettings({ remindersOn: true }) },
      ]);
    }
  };

  return (
    <Screen
      footer={
        <>
          <Button title="Yes, check in on me" onPress={yes} disabled={busy} />
          <Button
            kind="secondary"
            title="No thanks"
            disabled={busy}
            onPress={() => {
              setCheckBack(challenge.id, null);
              done();
            }}
          />
          <Button kind="ghost" title="Back" disabled={busy} onPress={() => router.back()} />
        </>
      }>
      <View style={{ gap: 12, paddingTop: 16 }}>
        <Title style={{ textAlign: 'center' }}>
          {v.total && v.cleanDays >= v.total ? 'You did what you set out to do.' : 'You saw it through.'}
        </Title>
        <Muted style={{ textAlign: 'center' }}>
          {v.cleanDays} clean {v.cleanDays === 1 ? 'day' : 'days'}. Your chain is saved in Stats, and it’s yours to keep.
        </Muted>
      </View>
      {v.longest > 0 && <ChainRun links={v.longest} kind="calm" />}
      <Card style={{ gap: 14 }}>
        <Heading style={{ fontSize: 19 }}>Want us to ask how it’s going?</Heading>
        <Muted>Two messages, then we leave you to it. No daily reminders.</Muted>
        <When label="After a week" date={shortLabel(dates.week)} />
        <When label="After a month" date={shortLabel(dates.month)} />
      </Card>
    </Screen>
  );
}

function When({ label, date }: { label: string; date: string }) {
  const c = useColors();
  return (
    <Row>
      <SymbolView name="bell" tintColor={c.primary} size={20} />
      <Body style={{ flex: 1 }}>{label}</Body>
      <Muted>{date}</Muted>
    </Row>
  );
}
