import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { ReminderTimes } from '@/components/ReminderTimes';
import { Body, Button, Card, Muted, Row, Screen, Steps, Title } from '@/components/ui';
import { askForNotifications } from '@/lib/reminders';
import { useDraft } from '@/onboarding/draft';
import { useColors } from '@/theme';

export default function CheckinTime() {
  const c = useColors();
  const { draft, update } = useDraft();
  const times = draft.reminders ?? [draft.reminder];

  return (
    <Screen
      footer={
        <>
          <Button
            title="Allow reminders"
            onPress={async () => {
              await askForNotifications().catch(() => false);
              router.push('/onboarding/together');
            }}
          />
          <Button kind="ghost" title="Not now" onPress={() => router.push('/onboarding/together')} />
        </>
      }>
      <View style={{ height: 40 }} />
      <Steps at={5} of={6} />
      <Title>When should we ask?</Title>
      <Body>Most people pick the evening. Add more times if you&apos;d like extra help.</Body>
      <Card>
        <ReminderTimes times={times} onChange={(reminders) => update({ reminders, reminder: reminders[0] ?? draft.reminder })} />
      </Card>
      <Card style={{ backgroundColor: c.tint }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <SymbolView name="bell.badge" tintColor={c.primary} size={24} />
          <Body style={{ flex: 1 }}>Only at the times you pick, and only until you&apos;ve answered. You can change them any time.</Body>
        </Row>
      </Card>
      <Muted style={{ fontSize: 13 }}>In a group, you may also hear when a friend joins, cheers you on or gives you a nudge.</Muted>
    </Screen>
  );
}
