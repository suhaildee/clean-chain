/**
 * Share picker (brief, section 5a): live card preview, format, what the card
 * shows, an editable caption and the share targets. The card is captured on
 * the phone; nothing is uploaded. Cards never show slips or resets.
 * Animated cards (Dee, Dec 20 2026): the number counts up and the chain grows,
 * captured frame by frame and sent as a GIF. Instagram Stories gets the still card.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { CARD_WIDTH, cardHeight, ShareCard, type CardContent, type CardFormat, type CardRef } from '@/components/ShareCard';
import { Body, Muted, Screen } from '@/components/ui';
import { config } from '@/config';
import { viewChallenge } from '@/lib/challengeView';
import { countSteps, jpegFrame, saveGif, type Frame } from '@/lib/gif';
import { habitWithout } from '@/lib/habits';
import { formatMoney } from '@/lib/money';
import { shareCard, ShareUnavailable, type ShareTarget } from '@/lib/share';
import { useNow } from '@/lib/useNow';
import { useAppState } from '@/store/store';
import { useColors } from '@/theme';

/** chain: days in a row (value, or the current chain). group: the group chain. */
type Kind = 'chain' | 'complete' | 'money' | 'group' | 'recap';

const FORMATS: { id: CardFormat; label: string }[] = [
  { id: 'story', label: 'Story' },
  { id: 'square', label: 'Square post' },
  { id: 'light', label: 'Light card' },
];

const TARGETS: { id: ShareTarget; label: string; icon: SFSymbol }[] = [
  { id: 'instagram', label: 'Stories', icon: 'camera' },
  { id: 'whatsapp', label: 'WhatsApp', icon: 'phone.bubble' },
  { id: 'messages', label: 'Messages', icon: 'message' },
  { id: 'save', label: 'Save image', icon: 'square.and.arrow.down' },
  { id: 'more', label: 'More', icon: 'ellipsis' },
];

/** GIF width in px. Smaller than the PNG so it stays quick to make and send. */
const GIF_WIDTH = 450;

/** Wait until React has drawn the latest state. */
const nextPaint = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function firstName(n: string) {
  return n.trim().split(/\s+/)[0] ?? n;
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export default function SharePicker() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const now = useNow();
  const params = useLocalSearchParams<{ id: string; kind?: Kind; value?: string }>();
  const challenge = useAppState((s) => s.challenges.find((x) => x.id === params.id));
  const isPro = useAppState((s) => s.settings.isPro);

  const [format, setFormat] = useState<CardFormat>('story');
  const [showHabit, setShowHabit] = useState(true);
  const [showMoney, setShowMoney] = useState(false);
  const [showFriends, setShowFriends] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [animated, setAnimated] = useState(true);
  /** While making a GIF: the number and links shown in the frame being captured. */
  const [frame, setFrame] = useState<{ big: string; links: number } | null>(null);
  const cardRef = useRef<CardRef>(null);

  if (!challenge) return null;
  const v = viewChallenge(challenge, now);
  const kind: Kind = params.kind ?? 'chain';
  const without = habitWithout(challenge.habit, challenge.customLabel);
  const n = params.value ? Number(params.value) : kind === 'group' ? (v.group?.chain ?? 0) : v.chain;

  // Only friends who allowed it in their own settings (brief, section 5a).
  const friendNames = (v.group?.members ?? [])
    .filter((m) => !m.isMe && challenge.remote?.members.find((x) => x.userId === m.userId)?.allowNameOnCards)
    .map((m) => firstName(m.name));
  const canMoney = kind !== 'money' && isPro && v.moneyTracked && v.money > 0;
  const canFriends = friendNames.length > 0;
  const withFriends = showFriends && canFriends ? joinNames(friendNames) : null;

  const content: CardContent = {
    big: kind === 'money' ? formatMoney(n) : String(n),
    unit:
      kind === 'money'
        ? 'kept, not spent'
        : kind === 'complete'
          ? 'days. A full chain.'
          : kind === 'recap'
            ? n === 1
              ? 'clean day'
              : 'clean days'
            : kind === 'group'
              ? n === 1
                ? 'day together'
                : 'days together'
              : n === 1
                ? 'day'
                : 'days in a row',
    habitLine: showHabit ? `without ${without}` : null,
    moneyLine: showMoney && canMoney ? `${formatMoney(v.money)} kept` : null,
    friendsLine: withFriends ? `With ${withFriends}` : null,
    links: kind === 'money' ? Math.max(v.chain, 1) : kind === 'recap' ? Math.max(v.longest, 1) : n,
  };

  const link = challenge.remote ? config.inviteUrl(challenge.remote.inviteCode) : config.webUrl;
  const what = kind === 'money' ? `${formatMoney(n)} kept` : `${n} ${n === 1 ? 'day' : 'days'}`;
  const defaultCaption = [
    `${kind === 'recap' ? `${n} clean ${n === 1 ? 'day' : 'days'}` : what}${showHabit ? ` without ${without}` : ''}${kind === 'complete' || kind === 'recap' ? ', done' : ''}${withFriends ? ` with ${withFriends}` : ''}.`,
    "One link a day. Who's in for the next one?",
    link,
  ].join(' ');
  const text = caption ?? defaultCaption;

  const previewScale = Math.min(1, (width - 40) / CARD_WIDTH, format === 'square' ? 1 : 300 / cardHeight(format));
  const h = cardHeight(format);

  /** The number counts up and the chain grows, then the card holds before it loops. */
  async function makeGif(): Promise<string> {
    const frames: Frame[] = [];
    const steps = [0, ...countSteps(14)];
    try {
      for (const [i, e] of steps.entries()) {
        const value = n * e;
        setFrame({
          big: kind === 'money' ? formatMoney(Math.round(value * 100) / 100) : String(Math.round(value)),
          links: Math.round(content.links * e),
        });
        await nextPaint();
        const b64 = await captureRef(cardRef, {
          format: 'jpg',
          quality: 0.92,
          width: GIF_WIDTH,
          height: Math.round((GIF_WIDTH * h) / CARD_WIDTH),
          result: 'base64',
        });
        const last = i === steps.length - 1;
        frames.push(jpegFrame(b64, i === 0 ? 500 : last ? 3000 : 100));
      }
    } finally {
      setFrame(null);
    }
    await nextPaint();
    return saveGif(frames);
  }

  async function send(t: ShareTarget) {
    if (busy || !cardRef.current) return;
    setBusy(true);
    try {
      // Instagram Stories wants a still 9:16 image; the other targets use the chosen format.
      const uri =
        animated && t !== 'instagram'
          ? await makeGif()
          : await captureRef(cardRef, {
              format: 'png',
              quality: 1,
              width: 1080,
              height: Math.round((1080 * h) / CARD_WIDTH),
              result: 'tmpfile',
            });
      await shareCard(t, uri, text, link);
    } catch (e) {
      if (e instanceof ShareUnavailable) Alert.alert('Not available yet', `${e.message} Try "More" to use the share sheet.`);
      else Alert.alert("Couldn't share", 'Something went wrong making the card. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>Share your chain</Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={12}>
          <Text style={{ color: c.primary, fontSize: 17, fontWeight: '600' }}>Done</Text>
        </Pressable>
      </View>

      <View
        style={{
          alignSelf: 'center',
          width: CARD_WIDTH * previewScale,
          height: h * previewScale,
          borderRadius: 18,
          overflow: 'hidden',
          marginVertical: 8,
        }}
        accessibilityLabel={`Card preview: ${content.big} ${content.unit}${content.habitLine ? ` ${content.habitLine}` : ''}`}>
        <View style={{ transform: [{ scale: previewScale }], transformOrigin: 'top left' }}>
          <ShareCard ref={cardRef} content={frame ? { ...content, ...frame } : content} format={format} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup">
        {FORMATS.map((f) => {
          const on = f.id === format;
          return (
            <Pressable
              key={f.id}
              onPress={() => setFormat(f.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={{
                flex: 1,
                paddingVertical: 10,
                borderRadius: 12,
                alignItems: 'center',
                borderWidth: 1.5,
                borderColor: on ? c.primary : c.border,
                backgroundColor: on ? c.tint : c.card,
              }}>
              <Text style={{ color: on ? c.primary : c.text, fontWeight: '600', fontSize: 14 }}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 4 }}>
        <Toggle label="Animate it (GIF)" value={animated} onChange={setAnimated} />
        <Toggle label="Show the habit" value={showHabit} onChange={setShowHabit} />
        {canMoney && <Toggle label="Show money kept" value={showMoney} onChange={setShowMoney} />}
        {canFriends && <Toggle label="Show friends' names" value={showFriends} onChange={setShowFriends} />}
      </View>
      {challenge.remote && !canFriends && (
        <Muted style={{ fontSize: 13 }}>{"Friends' names show up here once they allow it in their settings."}</Muted>
      )}

      {format === 'square' && (
        <View style={{ gap: 6 }}>
          <Body style={{ fontWeight: '600' }}>Caption</Body>
          <TextInput
            value={text}
            onChangeText={setCaption}
            multiline
            maxLength={400}
            accessibilityLabel="Caption"
            style={{
              color: c.text,
              backgroundColor: c.card,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: c.border,
              padding: 12,
              fontSize: 16,
              minHeight: 90,
              textAlignVertical: 'top',
            }}
          />
        </View>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        {TARGETS.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => send(t.id)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={t.id === 'instagram' ? 'Instagram Stories' : t.label}
            style={({ pressed }) => ({ alignItems: 'center', gap: 6, width: 64, opacity: busy ? 0.5 : pressed ? 0.6 : 1 })}>
            <View
              style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
              <SymbolView name={t.icon} tintColor={c.primary} size={24} />
            </View>
            <Text style={{ color: c.text, fontSize: 12 }} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Muted style={{ fontSize: 12, textAlign: 'center' }}>
        {busy && animated
          ? 'Making your GIF…'
          : animated
            ? 'Stories gets the still card. Your card is made on your phone and nothing is posted until you tap share.'
            : 'Your card is made on your phone. Nothing is posted until you tap share.'}
      </Muted>
    </Screen>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
      <Body>{label}</Body>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.primary }} accessibilityLabel={label} />
    </View>
  );
}
