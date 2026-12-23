import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';

import { Card, Muted, Screen, Title } from '@/components/ui';
import { config } from '@/config';
import { FRIENDS_PER_MONTH, MONTHS_PER_YEAR } from '@/lib/referrals';
import { exportMyData } from '@/lib/exportData';
import { deleteAccount, signInAsTester, signOut, updateProfile } from '@/lib/groups';
import { purchasesConfigured, refreshPro, restore } from '@/lib/purchases';
import { setDisplayName, setPro, updateSettings, useAppState } from '@/store/store';
import { regionCurrency } from '@/lib/money';
import { playOpening } from '@/lib/opening';
import { EVENING } from '@/lib/reminders';
import { useColors } from '@/theme';

export default function Settings() {
  const c = useColors();
  const settings = useAppState((s) => s.settings);
  const name = useAppState((s) => s.displayName);
  const userId = useAppState((s) => s.userId);

  const confirmDelete = () =>
    Alert.alert(
      userId ? 'Delete your account?' : 'Delete all your data?',
      userId
        ? 'This deletes your account and every challenge, chain and check-in, on this phone and on our server. Groups you started pass to the next member. It cannot be undone.'
        : 'This removes every challenge, chain and check-in from this phone. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAccount();
              router.replace('/onboarding');
            } catch (e) {
              Alert.alert('Couldn’t delete your account', (e as Error).message);
            }
          },
        },
      ],
    );

  const evening = settings.eveningTime ?? EVENING;
  const eveningDate = new Date();
  eveningDate.setHours(evening.hour, evening.minute, 0, 0);

  return (
    <Screen edges={['top']} tabs>
      <Title>Settings</Title>

      <Section title="You">
        <Item icon="person.crop.circle" label="Your name">
          <TextInput
            defaultValue={name ?? ''}
            onEndEditing={(e) => {
              setDisplayName(e.nativeEvent.text);
              updateProfile({ display_name: e.nativeEvent.text.trim().slice(0, 30) }).catch(() => {});
            }}
            placeholder="Optional"
            placeholderTextColor={c.muted}
            maxLength={30}
            accessibilityLabel="Your name"
            style={{ fontSize: 16, color: c.text, textAlign: 'right', minWidth: 120, paddingVertical: 8 }}
          />
        </Item>
      </Section>

      <Section title="Account">
        <Item
          icon={userId ? 'person.crop.circle.badge.checkmark' : 'person.3'}
          label={userId ? 'Signed in' : 'Sign in for group challenges'}
          onPress={() => router.push('/account')}
        />
      </Section>

      {userId && (
        <Section title="Invite friends">
          <Item
            icon="gift"
            label={
              settings.referrals && settings.referrals.monthsThisYear >= MONTHS_PER_YEAR
                ? `${MONTHS_PER_YEAR} free months earned this year`
                : `${Math.min(settings.referrals?.towardNext ?? 0, FRIENDS_PER_MONTH)} of ${FRIENDS_PER_MONTH} friends toward a free month`
            }
          />
          <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>
            {settings.isPro
              ? 'You already have Pro, so invites don’t earn free months right now.'
              : `Invite friends to a group you started. When ${FRIENDS_PER_MONTH} of them join on new accounts and stay clean for 7 days, you get a month of Pro free, up to ${MONTHS_PER_YEAR} a year. They get a 14-day trial.`}
          </Muted>
        </Section>
      )}

      <Section title="Reminders">
        <Item icon="bell" label="Daily reminder">
          <Switch
            value={settings.remindersOn}
            onValueChange={(v) => updateSettings({ remindersOn: v })}
            trackColor={{ true: c.primary }}
            accessibilityLabel="Daily reminder"
          />
        </Item>
        <Item icon="moon" label="Evening reminder">
          <Switch
            value={settings.remindersOn && settings.eveningReminder !== false}
            disabled={!settings.remindersOn}
            onValueChange={(v) => updateSettings({ eveningReminder: v })}
            trackColor={{ true: c.primary }}
            accessibilityLabel="Evening reminder"
          />
        </Item>
        {settings.remindersOn && settings.eveningReminder !== false && (
          <Item icon="clock" label="Evening reminder time">
            <Host matchContents>
              <DatePicker
                selection={eveningDate}
                displayedComponents={['hourAndMinute']}
                onDateChange={(d) => updateSettings({ eveningTime: { hour: d.getHours(), minute: d.getMinutes() } })}
                modifiers={[datePickerStyle('compact'), tint(c.primary)]}
              />
            </Host>
          </Item>
        )}
        <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>
          Change each challenge&apos;s check-in time from its page. The evening reminder only comes if today isn&apos;t answered yet, and
          you can turn it off for any challenge or group on its page.
        </Muted>
      </Section>

      <Section title="Privacy">
        <Item icon="eye.slash" label="Show slips to my group">
          <Switch
            value={settings.showSlipsToGroup}
            onValueChange={(v) => {
              updateSettings({ showSlipsToGroup: v });
              updateProfile({ show_slips_to_group: v }).catch(() => {});
            }}
            trackColor={{ true: c.primary }}
            accessibilityLabel="Show slips to my group"
          />
        </Item>
        <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>Off: your group sees that your chain restarted, not why.</Muted>
        <Item icon="person.crop.square" label="Friends can show my name on cards">
          <Switch
            value={settings.allowNameOnFriendCards}
            onValueChange={(v) => {
              updateSettings({ allowNameOnFriendCards: v });
              updateProfile({ allow_name_on_friend_cards: v }).catch(() => {});
            }}
            trackColor={{ true: c.primary }}
            accessibilityLabel="Friends can show my name on their share cards"
          />
        </Item>
        <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>When a friend shares a group card, your first name can appear on it.</Muted>
      </Section>

      <Section title="Money">
        <Item icon="dollarsign.circle" label="Currency" onPress={() => router.push('/currency')}>
          <Muted style={{ fontSize: 15 }}>{settings.currency ?? `Automatic (${regionCurrency()})`}</Muted>
          <SymbolView name="chevron.right" tintColor={c.muted} size={14} />
        </Item>
      </Section>

      <Section title="Clean Chain Pro">
        {settings.billingIssue && (
          <Item
            icon="creditcard"
            tone="amber"
            label="Update your payment"
            onPress={() => WebBrowser.openBrowserAsync(settings.manageUrl ?? 'https://apps.apple.com/account/subscriptions')}
          />
        )}
        <Item
          icon="sparkles"
          label={settings.isPro ? 'You have Pro' : settings.proEndedOn ? 'Renew Pro' : 'See Pro'}
          onPress={() => router.push({ pathname: '/paywall', params: settings.proEndedOn && !settings.isPro ? { reason: 'renew' } : {} })}
        />
        {settings.billingIssue ? (
          <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>
            The App Store couldn’t take your last payment. Pro keeps working while Apple tries again.
          </Muted>
        ) : !settings.isPro && settings.proEndedOn ? (
          <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>
            Your chains and history are all here. Extra challenges are on hold, and money kept is paused at your total so far.
          </Muted>
        ) : null}
        <Item
          icon="arrow.clockwise"
          label="Restore purchases"
          onPress={async () => {
            if (!purchasesConfigured) return Alert.alert('Restore purchases', 'Purchases switch on once RevenueCat is set up.');
            try {
              const ok = await restore();
              Alert.alert(
                ok ? 'Pro restored' : 'Nothing to restore',
                ok ? 'Welcome back.' : "We couldn't find a Pro purchase for this Apple ID.",
              );
            } catch {
              Alert.alert("Couldn't restore", 'Please try again.');
            }
          }}
        />
      </Section>

      <Section title="Help us improve">
        <Item icon="ladybug" label="Report a problem" onPress={() => router.push({ pathname: '/feedback', params: { kind: 'bug' } })} />
        <Item icon="lightbulb" label="Suggest an idea" onPress={() => router.push({ pathname: '/feedback', params: { kind: 'idea' } })} />
      </Section>

      <Section title="About">
        <Item icon="heart.text.square" label="Alcohol safety notice" onPress={() => router.push('/safety')} />
        <Item icon="hand.raised" label="Privacy policy" onPress={() => WebBrowser.openBrowserAsync(config.privacyUrl)} />
        <Item icon="doc.text" label="Terms of use" onPress={() => WebBrowser.openBrowserAsync(config.termsUrl)} />
      </Section>

      <Section title="Your data">
        <Item
          icon="square.and.arrow.up"
          label="Export my data"
          onPress={() => exportMyData().catch((e) => Alert.alert('Couldn’t export', (e as Error).message))}
        />
        <Item icon="trash" label={userId ? 'Delete my account and data' : 'Delete all my data'} onPress={confirmDelete} tone="amber" />
        <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>
          {userId ? 'Solo chains are on this phone. Group challenges are in your account.' : 'Everything is stored on this phone only.'}
        </Muted>
      </Section>

      {config.testBuild && (
        <Section title="Test build">
          <Item icon="hammer" label="Test Pro">
            <Switch
              value={!!settings.testPro}
              onValueChange={(v) => {
                updateSettings({ testPro: v });
                setPro(v);
                if (!v) refreshPro().catch(() => {});
              }}
              trackColor={{ true: c.primary }}
            />
          </Item>
          <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>
            Turns on every Pro feature on this phone. Turning it off acts like Pro ending. Only shown in test builds.
          </Muted>
          <Item icon="play.circle" label="Play the first-launch intro" onPress={() => playOpening('intro')} />
          <TestAccounts />
        </Section>
      )}
    </Screen>
  );
}

/** Test builds: sign in as a shared test account to try groups without Apple or Google sign-in. */
function TestAccounts() {
  const c = useColors();
  const testUser = useAppState((s) => s.settings.testUser);
  const userId = useAppState((s) => s.userId);
  const [busy, setBusy] = useState<number | null>(null);

  const pick = async (n: number) => {
    setBusy(n);
    try {
      if (testUser === n) await signOut();
      else await signInAsTester(n);
    } catch (e) {
      Alert.alert('Couldn’t switch account', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      {[1, 2, 3].map((n) => (
        <Item key={n} icon="person.crop.circle" label={`Signed in as Tester ${n}`}>
          {busy === n ? (
            <ActivityIndicator />
          ) : (
            <Switch value={testUser === n} onValueChange={() => pick(n)} disabled={busy !== null} trackColor={{ true: c.primary }} />
          )}
        </Item>
      ))}
      <Muted style={{ fontSize: 13, paddingHorizontal: 4 }}>
        {userId && !testUser
          ? 'You’re signed in with your own account. Turning on a tester signs you out of it.'
          : 'Signs this phone in as a shared test account, so you can create and join groups. Use a different tester on each phone, or switch here to check in as each member.'}
      </Muted>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600', letterSpacing: 0.5, paddingHorizontal: 4 }}>
        {title.toUpperCase()}
      </Text>
      <Card style={{ paddingVertical: 4, gap: 0 }}>{children}</Card>
    </View>
  );
}

function Item({
  icon,
  label,
  children,
  onPress,
  tone,
}: {
  icon: SFSymbol;
  label: string;
  children?: ReactNode;
  onPress?: () => void;
  tone?: 'amber';
}) {
  const c = useColors();
  const color = tone === 'amber' ? c.amberText : c.text;
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
      <SymbolView name={icon} tintColor={tone === 'amber' ? c.amberText : c.primary} size={20} style={{ width: 24 }} />
      <Text style={{ flex: 1, fontSize: 16, color }}>{label}</Text>
      {children}
      {onPress && !children && <SymbolView name="chevron.right" tintColor={c.muted} size={14} />}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    content
  );
}
