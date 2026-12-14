import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';

import { Body, Button, Card, Row, Screen, Steps, Title } from '@/components/ui';
import { askForNotifications } from '@/lib/reminders';
import { useDraft } from '@/onboarding/draft';
import { useColors } from '@/theme';

export default function CheckinTime() {
  const c = useColors();
  const { draft, update } = useDraft();
  const selection = new Date();
  selection.setHours(draft.reminder.hour, draft.reminder.minute, 0, 0);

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
      <Body>Pick a time near the end of your day. Most people choose the evening.</Body>
      <Card style={{ alignItems: 'center' }}>
        <Host matchContents>
          <DatePicker
            selection={selection}
            displayedComponents={['hourAndMinute']}
            onDateChange={(d) => update({ reminder: { hour: d.getHours(), minute: d.getMinutes() } })}
            modifiers={[datePickerStyle('wheel'), tint(c.primary)]}
          />
        </Host>
      </Card>
      <Card style={{ backgroundColor: c.tint }}>
        <Row style={{ alignItems: 'flex-start' }}>
          <SymbolView name="bell.badge" tintColor={c.primary} size={24} />
          <Body style={{ flex: 1 }}>
            One quiet reminder a day, at this time. It&apos;s the one thing that keeps a chain going. Nothing else, ever.
          </Body>
        </Row>
      </Card>
    </Screen>
  );
}
