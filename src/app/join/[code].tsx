/**
 * Opened from an invite link: https://<domain>/join/CODE or cleanchain://join/CODE.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';

import { SignIn } from '@/components/SignIn';
import { Chain } from '@/components/Chain';
import { SafetyNoticeBody } from '@/components/SafetyNotice';
import { Body, Button, Card, Muted, Screen, Title } from '@/components/ui';
import { confirmAdult } from '@/lib/adult';
import { shortLabel } from '@/lib/dates';
import { InvitePreview, joinByCode, previewInvite, supabaseConfigured } from '@/lib/groups';
import { habitTitle } from '@/lib/habits';
import { freeSlots } from '@/lib/navigation';
import { askForNotifications } from '@/lib/reminders';
import { getState, markOnboarded, updateSettings, useAppState } from '@/store/store';
import { useColors } from '@/theme';

export default function Join() {
  const c = useColors();
  const { code } = useLocalSearchParams<{ code: string }>();
  const userId = useAppState((s) => s.userId);
  const alcoholNoticeSeen = useAppState((s) => s.settings.alcoholNoticeSeen);
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // preview_invite needs a signed-in user, so before sign-in we show a generic invite.
    if (!userId || !code) return;
    previewInvite(code)
      .then(setPreview)
      .catch(() => setPreview(null));
  }, [userId, code]);

  const join = () => confirmAdult(preview?.habit, () => void doJoin());

  const doJoin = async () => {
    // Free: one group at a time, groups you join included (brief, section 6).
    const s = getState();
    const already = s.challenges.some((x) => x.id === preview?.challengeId);
    if (!s.settings.isPro && !already && !freeSlots(s).group) {
      router.push({ pathname: '/paywall', params: { reason: 'groups' } });
      return;
    }
    setBusy(true);
    try {
      const id = await joinByCode(code);
      markOnboarded();
      if (preview?.habit === 'alcohol') updateSettings({ alcoholNoticeSeen: true });
      await askForNotifications().catch(() => false);
      router.dismissAll();
      router.replace('/(tabs)');
      router.push({ pathname: '/challenge/[id]', params: { id } });
    } catch (e) {
      Alert.alert('Couldn’t join', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace(getState().onboarded ? '/(tabs)' : '/onboarding');
  };

  if (!supabaseConfigured) {
    return (
      <Screen footer={<Button title="Close" kind="secondary" onPress={close} />}>
        <Title>Groups aren&apos;t set up in this build.</Title>
      </Screen>
    );
  }

  const title = preview ? habitTitle(preview.habit, preview.customLabel) : 'A Clean Chain challenge';
  const showSafety = preview?.habit === 'alcohol' && !alcoholNoticeSeen;

  return (
    <Screen
      footer={
        <>
          {!userId ? (
            <SignIn />
          ) : busy ? (
            <ActivityIndicator color={c.primary} style={{ height: 56 }} />
          ) : (
            <Button title={showSafety ? 'I understand, join' : 'Join the challenge'} onPress={join} disabled={preview === null} />
          )}
          <Button kind="ghost" title="Not now" onPress={close} />
        </>
      }>
      <View style={{ height: 30 }} />
      <Muted>You&apos;re invited</Muted>
      <Title>{title}</Title>
      {preview === undefined && userId && <ActivityIndicator color={c.primary} />}
      {preview === null && (
        <Card style={{ backgroundColor: c.amberBg }}>
          <Body>This invite link doesn&apos;t work any more. Ask your friend for a new one.</Body>
        </Card>
      )}
      {preview && (
        <Card>
          <Body>
            {preview.ownerName || 'Your friend'} started this {preview.lengthDays ? `${preview.lengthDays}-day ` : ''}challenge on{' '}
            {shortLabel(preview.startDate)}. {preview.memberCount} {preview.memberCount === 1 ? 'person is' : 'people are'} in.
          </Body>
          <Muted>Your chain starts today. Each evening, answer one question: clean today?</Muted>
        </Card>
      )}
      {!userId && (
        <Card>
          <Body>Sign in to join, so your friends can see your chain.</Body>
          <Muted>We only keep your first name, an emoji and your check-ins.</Muted>
        </Card>
      )}
      <Chain links={5} tail="today" />
      {showSafety && <SafetyNoticeBody />}
    </Screen>
  );
}
