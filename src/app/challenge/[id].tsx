import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Text, View } from 'react-native';

import { Chain } from '@/components/Chain';
import { Body, Button, Card, Muted, Num, ProgressBar, Row, Screen, Title } from '@/components/ui';
import { endDate } from '@/lib/chain';
import { viewChallenge } from '@/lib/challengeView';
import { shortLabel } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { deleteChallenge, endChallenge, updateChallenge, useAppState } from '@/store/store';
import { rounded, useColors } from '@/theme';

export default function ChallengeDetail() {
  const c = useColors();
  const now = useNow();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === id));
  if (!challenge) return null;
  const v = viewChallenge(challenge, now);
  const end = endDate(challenge.startDate, challenge.lengthDays);
  const reminder = new Date();
  reminder.setHours(challenge.reminder.hour, challenge.reminder.minute, 0, 0);
  const recent = v.days.slice(-14);

  const confirmDelete = () =>
    Alert.alert('Delete this challenge?', 'Its chain and check-ins will be removed from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          router.back();
          deleteChallenge(challenge.id);
        },
      },
    ]);

  const confirmEnd = () =>
    Alert.alert('End this challenge?', `You'll keep your ${v.cleanDays} clean days in your stats.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'End challenge',
        onPress: () => {
          router.back();
          endChallenge(challenge.id);
        },
      },
    ]);

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: '' }} />
      <Title style={{ fontSize: 28 }}>{v.title}</Title>

      <Card style={{ backgroundColor: c.primary, gap: 10 }}>
        <Text style={{ color: '#fff', opacity: 0.85, fontSize: 13, fontWeight: '700', letterSpacing: 0.5 }}>YOUR CHAIN</Text>
        <Text style={{ color: '#fff' }}>
          <Text style={{ fontFamily: rounded, fontSize: 52, fontWeight: '900' }}>{v.chain}</Text>
          <Text style={{ fontSize: 18, fontWeight: '600' }}> {v.chain === 1 ? 'day' : 'days'} in a row</Text>
        </Text>
        <Chain links={v.chain} color={c.linkOnPrimary} />
      </Card>

      {challenge.lengthDays ? (
        <View style={{ gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '600', fontSize: 14 }}>
              Day {v.dayNo} of {challenge.lengthDays}
            </Body>
            {end && <Muted style={{ fontSize: 14 }}>Ends {shortLabel(end)}</Muted>}
          </Row>
          <ProgressBar value={v.progress} />
        </View>
      ) : (
        <Muted>Open-ended · Day {v.dayNo} · started {shortLabel(challenge.startDate)}</Muted>
      )}

      <Card>
        <Body style={{ fontWeight: '600' }}>Last {recent.length} days</Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {recent.map((d) => (
            <DayDot key={d.date} state={d.state} label={shortLabel(d.date)} />
          ))}
        </View>
        <Row style={{ gap: 14, flexWrap: 'wrap' }}>
          <Legend color={c.primary} label="Clean" />
          <Legend color={c.amber} label="Slipped" />
          <Legend color={c.borderStrong} label="Missed" />
        </Row>
      </Card>

      <Card style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Stat label="Longest" value={String(v.longest)} />
        <Stat label="Clean days" value={String(v.cleanDays)} />
        {challenge.moneyOn && challenge.dailyCost ? <Stat label="Money kept" value={formatMoney(v.money)} /> : null}
      </Card>

      {challenge.why ? (
        <Card style={{ gap: 6 }}>
          <Muted style={{ fontSize: 13, fontWeight: '600', letterSpacing: 0.5 }}>YOUR REASON</Muted>
          <Body style={{ fontSize: 17 }}>“{challenge.why}”</Body>
        </Card>
      ) : null}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body style={{ fontWeight: '600' }}>Daily reminder</Body>
          <Host matchContents>
            <DatePicker
              selection={reminder}
              displayedComponents={['hourAndMinute']}
              onDateChange={(d) => updateChallenge(challenge.id, { reminder: { hour: d.getHours(), minute: d.getMinutes() } })}
              modifiers={[datePickerStyle('compact'), tint(c.primary)]}
            />
          </Host>
        </Row>
      </Card>

      <Button
        kind="secondary"
        icon="person.badge.plus"
        title="Invite friends"
        onPress={() => Alert.alert('Coming soon', 'Group challenges arrive in the next build. Your chain will carry over.')}
      />
      {challenge.lengthDays == null && <Button kind="ghost" title="End challenge" onPress={confirmEnd} />}
      <Button kind="ghost" title="Delete challenge" onPress={confirmDelete} />
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Num style={{ fontSize: 26, color: c.primary }}>{value}</Num>
      <Muted style={{ fontSize: 13 }}>{label}</Muted>
    </View>
  );
}

function DayDot({ state, label }: { state: string; label: string }) {
  const c = useColors();
  const bg = state === 'clean' ? c.primary : state === 'slipped' ? c.amber : state === 'frozen' ? c.freeze : 'transparent';
  const border = state === 'missed' ? c.borderStrong : state === 'pending' ? c.accent : bg;
  return (
    <View
      accessibilityLabel={`${label}: ${state}`}
      style={{
        width: 30,
        height: 30,
        borderRadius: 10,
        backgroundColor: bg,
        borderWidth: 2,
        borderColor: border,
        borderStyle: state === 'pending' ? 'dashed' : 'solid',
      }}
    />
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <Row style={{ gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Muted style={{ fontSize: 13 }}>{label}</Muted>
    </Row>
  );
}
