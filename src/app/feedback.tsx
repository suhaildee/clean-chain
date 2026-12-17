import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Text, TextInput, View } from 'react-native';

import { Body, Button, Muted, Option, Screen, Title } from '@/components/ui';
import { deviceDetails, FeedbackKind, sendFeedback } from '@/lib/feedback';
import { useColors } from '@/theme';

const KINDS: { id: FeedbackKind; title: string; subtitle: string; placeholder: string }[] = [
  {
    id: 'bug',
    title: 'Something’s not working',
    subtitle: 'A bug or something confusing',
    placeholder: 'What happened, and what did you expect?',
  },
  {
    id: 'idea',
    title: 'An idea',
    subtitle: 'Something you’d like Clean Chain to do',
    placeholder: 'What would make Clean Chain better for you?',
  },
  { id: 'other', title: 'Something else', subtitle: 'Anything on your mind', placeholder: 'Tell us anything.' },
];

/** Send feedback (brief, section 5b): a bug, an idea or anything else. */
export default function Feedback() {
  const c = useColors();
  const params = useLocalSearchParams<{ kind?: FeedbackKind }>();
  const unhappy = params.kind === 'unhappy';
  const [kind, setKind] = useState<FeedbackKind>(unhappy ? 'unhappy' : (params.kind ?? 'bug'));
  const [message, setMessage] = useState('');
  const [shot, setShot] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const details = deviceDetails();

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true, allowsEditing: false });
    if (!r.canceled && r.assets[0]?.base64) setShot(r.assets[0]);
  };

  const send = async () => {
    if (!message.trim()) return;
    setBusy(true);
    try {
      await sendFeedback({
        kind,
        message,
        screenshot: shot?.base64 ? { base64: shot.base64, type: shot.mimeType === 'image/png' ? 'image/png' : 'image/jpeg' } : null,
      });
      Alert.alert('Thank you', 'We read every message.', [{ text: 'Done', onPress: () => router.back() }]);
    } catch (e) {
      Alert.alert('Not sent', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const placeholder = unhappy ? 'What’s not working for you? Even one line helps.' : KINDS.find((k) => k.id === kind)?.placeholder;

  return (
    <Screen
      footer={
        busy ? (
          <ActivityIndicator color={c.primary} style={{ height: 56 }} />
        ) : (
          <>
            <Button title="Send" icon="paperplane" onPress={send} disabled={!message.trim()} />
            <Button kind="ghost" title="Cancel" onPress={() => router.back()} />
          </>
        )
      }>
      <Title>{unhappy ? 'Sorry to hear that' : 'Send feedback'}</Title>
      <Body>
        {unhappy
          ? 'Tell us what would make it better. It goes straight to the people who make Clean Chain.'
          : 'It goes straight to the people who make Clean Chain.'}
      </Body>
      {!unhappy && (
        <View style={{ gap: 10 }} accessibilityRole="radiogroup">
          {KINDS.map((k) => (
            <Option key={k.id} title={k.title} subtitle={k.subtitle} selected={kind === k.id} onPress={() => setKind(k.id)} />
          ))}
        </View>
      )}
      <TextInput
        value={message}
        onChangeText={setMessage}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        multiline
        maxLength={2000}
        accessibilityLabel="Your message"
        style={{
          minHeight: 140,
          textAlignVertical: 'top',
          backgroundColor: c.card,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.border,
          padding: 16,
          fontSize: 17,
          color: c.text,
        }}
      />
      {shot ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Image source={{ uri: shot.uri }} style={{ width: 60, height: 100, borderRadius: 8 }} accessibilityLabel="Attached screenshot" />
          <Pressable onPress={() => setShot(null)} accessibilityRole="button" hitSlop={8}>
            <Text style={{ color: c.primary, fontSize: 16 }}>Remove screenshot</Text>
          </Pressable>
        </View>
      ) : (
        <Button kind="secondary" icon="photo" title="Add a screenshot" onPress={() => pick().catch(() => {})} />
      )}
      <Muted style={{ fontSize: 13 }}>
        We also include the app version ({details.appVersion ?? 'unknown'}), your phone ({details.device ?? details.platform}) and its
        system version ({details.osVersion}), so we don&apos;t have to ask.
      </Muted>
    </Screen>
  );
}
