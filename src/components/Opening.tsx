/**
 * The opening animation (Dee, Dec 23 2026). It starts on exactly the picture
 * the native splash screen shows, so the still logo seems to come alive.
 * - quick: the two links pull apart, snap together, and the app fades in.
 * - intro: the same snap, then the links lie down into a chain that grows a
 *   link a day, and friends' chains join it. Tap anywhere to skip.
 * With Reduce Motion on, both are just a short fade.
 *
 * Everything is drawn from one clock (`t`, in ms), so the parts can't drift.
 */
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, useColorScheme, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { endOpening, useOpening, type OpeningKind } from '@/lib/opening';
import { markIntroSeen } from '@/store/store';
import { rounded } from '@/theme';

type Clock = SharedValue<number>;

// The splash picture is 600 px wide, shown 220 pt wide (app.json).
const K = 220 / 600;
const LIME = '#84CC16';
const WHITE = '#FFFFFF';
/** The logo's links, measured from the splash picture, from its centre. */
const LIME_POSE = { x: 42.5 * K, y: -80.5 * K, w: 206.75 * K, h: 112 * K, b: 28 * K, r: -45 };
const WHITE_POSE = { x: -56 * K, y: -33 * K, w: 168.3 * K, h: 112 * K, b: 28 * K, r: 40.5 };
/** Where the two links cross. */
const JOINT = { x: -13 * K, y: -30 * K };

// Timeline, in ms.
const APART = 140;
const SNAP = 400;
const HIT = 540;
const QUICK_END = 960;
const FLAT = 1050;
const GROW = 1650;
const STEP = 210;
const DAYS = 7;
const FRIENDS = 3050;
const ANSWER = 3950;
const INTRO_END = 5200;
const FADE = 380;

/** 0 to 1 over `ms` from `from`, eased. */
function ramp(t: number, from: number, ms: number, kind: 'inOut' | 'out' | 'in' | 'back' = 'inOut') {
  'worklet';
  const x = Math.min(1, Math.max(0, (t - from) / ms));
  if (kind === 'out') return 1 - Math.pow(1 - x, 3);
  if (kind === 'in') return x * x * x;
  if (kind === 'back') return 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** How far apart the logo's links are: 0 joined, 1 apart, a little under 0 as they knock together. */
function apart(t: number) {
  'worklet';
  if (t < SNAP) return ramp(t, APART, SNAP - APART);
  if (t < HIT) return 1 - 1.14 * ramp(t, SNAP, HIT - SNAP, 'in');
  return -0.14 * (1 - ramp(t, HIT, 220, 'out'));
}

function mix(a: number, b: number, p: number) {
  'worklet';
  return a + (b - a) * p;
}

/** Sizes of the intro's chain on this screen. */
function chainSizes(width: number) {
  const pitch = Math.min(50, (width - 40) / DAYS);
  return { pitch, w: pitch * 0.78, h: pitch * 0.5, b: pitch * 0.115 };
}
type Sizes = ReturnType<typeof chainSizes>;

export function Opening() {
  const kind = useOpening();
  return kind ? <Player key={kind} kind={kind} /> : null;
}

function Player({ kind }: { kind: OpeningKind }) {
  const dark = useColorScheme() === 'dark';
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const t = useSharedValue(0);
  const cover = useSharedValue(1);
  const started = useRef(false);
  const intro = kind === 'intro' && !reduced;
  const sizes = chainSizes(width);

  const leave = (delay: number) =>
    cover.set(
      withDelay(
        delay,
        withTiming(0, { duration: FADE, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never }, (finished) => {
          // A skip replaces the planned fade, and finishes in its place.
          if (finished) scheduleOnRN(endOpening);
        }),
        ReduceMotion.Never,
      ),
    );

  // Swap from the native splash once this is drawn in the same place.
  const start = () => {
    if (started.current) return;
    started.current = true;
    SplashScreen.hideAsync().catch(() => {});
    if (kind === 'intro') markIntroSeen();
    const end = reduced ? 250 : intro ? INTRO_END : QUICK_END;
    if (!reduced) t.set(withTiming(end + FADE, { duration: end + FADE, easing: Easing.linear }));
    leave(end);
  };

  // In case the picture never reports that it loaded.
  useEffect(() => {
    const id = setTimeout(start, 600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.value }));
  // The quick one drifts toward you as the app appears.
  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: intro || reduced ? 1 : 1 + 0.14 * ramp(t.value, QUICK_END - 60, FADE + 60, 'in') }],
  }));
  // The intro clears before the cover does, so its words never cross the ones underneath.
  const introStyle = useAnimatedStyle(() => ({ opacity: 1 - ramp(t.value, INTRO_END - 220, 240) }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: intro ? 1 - ramp(t.value, FLAT - 120, 260) : 1 }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: dark ? '#0B1412' : '#18181B' }, coverStyle]}
      pointerEvents={intro ? 'auto' : 'none'}
      // Screen readers go straight to the screen underneath.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <StatusBar style="light" />
      <Animated.View style={[styles.centre, logoStyle]}>
        <Pulse t={t} />
        {intro ? (
          <Animated.View style={[styles.origin, introStyle]}>
            <Chains t={t} sizes={sizes} />
          </Animated.View>
        ) : (
          <LogoLinks t={t} sizes={sizes} intro={false} />
        )}
        <Animated.View style={[styles.word, wordStyle]}>
          <Image source={require('../../assets/images/splash-wordmark.png')} style={styles.wordImage} fadeDuration={0} onLoad={start} />
        </Animated.View>
      </Animated.View>
      {intro && (
        <>
          <Line t={t} from={1250} to={FRIENDS - 250} text={'Every clean day\nadds a link.'} />
          <Line t={t} from={FRIENDS + 100} to={INTRO_END - 220} text={'Friends build theirs\nright beside you.'} />
          <Pressable style={StyleSheet.absoluteFill} onPress={() => leave(0)} />
          <Text maxFontSizeMultiplier={1.3} style={[styles.skip, { top: insets.top + 14 }]} pointerEvents="none">
            Skip
          </Text>
        </>
      )}
    </Animated.View>
  );
}

/** The logo's two links. In the intro they then lie down as the chain's first link and today's. */
function LogoLinks({ t, sizes, intro }: { t: Clock; sizes: Sizes; intro: boolean }) {
  const { pitch, w, h, b } = sizes;
  const slot0 = -((DAYS - 1) / 2) * pitch;

  const lime = useAnimatedStyle(() => {
    const a = apart(t.value);
    const p = intro ? ramp(t.value, FLAT, 520) : 0;
    const from = LIME_POSE;
    const width = mix(from.w, w, p);
    const height = mix(from.h, h, p);
    return {
      width,
      height,
      borderRadius: height / 2,
      borderWidth: mix(from.b, b, p),
      transform: [
        { translateX: mix(from.x + 15 * a, slot0, p) - width / 2 },
        { translateY: mix(from.y - 15 * a, 0, p) - height / 2 },
        { rotate: `${mix(from.r - 5 * a, 0, p)}deg` },
      ],
    };
  });
  const white = useAnimatedStyle(() => {
    const a = apart(t.value);
    const p = intro ? ramp(t.value, FLAT, 520) : 0;
    const from = WHITE_POSE;
    const width = mix(from.w, w, p);
    const height = mix(from.h, h, p);
    // Today's link moves one place along each time a day is added.
    let slot = 1;
    if (intro) for (let i = 0; i < DAYS - 2; i++) slot += ramp(t.value, GROW + i * STEP, STEP);
    return {
      width,
      height,
      borderRadius: height / 2,
      borderWidth: mix(from.b, b, p),
      borderColor: intro && t.value >= ANSWER ? LIME : WHITE,
      transform: [
        { translateX: mix(from.x - 15 * a, slot0 + slot * pitch, p) - width / 2 },
        { translateY: mix(from.y + 11 * a, 0, p) - height / 2 },
        { rotate: `${mix(from.r - 6 * a, 0, p)}deg` },
        { scale: intro ? 1 + 0.22 * bump(t.value, ANSWER) : 1 },
      ],
    };
  });
  return (
    <>
      <Animated.View style={[styles.link, white]} />
      <Animated.View style={[styles.link, { borderColor: LIME }, lime]} />
    </>
  );
}

/** A quick swell and back, starting at `at`. */
function bump(t: number, at: number) {
  'worklet';
  const x = (t - at) / 360;
  return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI) * (1 - x * 0.4);
}

/** The intro's chains: yours grows out of the logo, then two friends' slide in beside it. */
function Chains({ t, sizes }: { t: Clock; sizes: Sizes }) {
  const { pitch } = sizes;
  const slot0 = -((DAYS - 1) / 2) * pitch;
  const faceX = slot0 - pitch * 1.12;
  // Make room for the faces on the left, and centre the wider row.
  const all = useAnimatedStyle(() => {
    const p = ramp(t.value, FRIENDS - 100, 520);
    return { transform: [{ translateX: pitch * 0.46 * p }, { scale: 1 - 0.14 * p }] };
  });
  return (
    <Animated.View style={[styles.origin, all]}>
      {Array.from({ length: DAYS - 1 }, (_, i) => (
        <Bar key={i} t={t} sizes={sizes} x={slot0 + (i + 0.5) * pitch} at={i === 0 ? FLAT + 440 : GROW + i * STEP - 40} />
      ))}
      {Array.from({ length: DAYS - 2 }, (_, i) => (
        <DayLink key={i} t={t} sizes={sizes} x={slot0 + (i + 1) * pitch} at={GROW + i * STEP + 50} />
      ))}
      <LogoLinks t={t} sizes={sizes} intro />
      <Face t={t} x={faceX} at={FRIENDS + 60} size={pitch * 0.8} color="#3F3F46" label="You" />
      <FriendRow t={t} sizes={sizes} y={-pitch * 1.25} at={FRIENDS + 120} answerAt={ANSWER + 170} color="#4F46E5" label="S" faceX={faceX} />
      <FriendRow t={t} sizes={sizes} y={pitch * 1.25} at={FRIENDS + 260} answerAt={ANSWER + 340} color="#BE185D" label="M" faceX={faceX} />
    </Animated.View>
  );
}

function linkBox({ w, h, b }: Sizes, x: number) {
  return { width: w, height: h, borderWidth: b, borderRadius: h / 2, left: x - w / 2, top: -h / 2 };
}

function DayLink({ t, sizes, x, at }: { t: Clock; sizes: Sizes; x: number; at: number }) {
  const style = useAnimatedStyle(() => ({
    opacity: ramp(t.value, at, 90),
    transform: [{ scale: 0.4 + 0.6 * ramp(t.value, at, 320, 'back') }],
  }));
  return <Animated.View style={[styles.link, linkBox(sizes, x), { borderColor: LIME }, style]} />;
}

/** The short bar that joins two links. */
function Bar({ t, sizes, x, at }: { t: Clock; sizes: Sizes; x: number; at: number }) {
  const w = sizes.pitch * 0.44;
  const h = sizes.pitch * 0.14;
  const style = useAnimatedStyle(() => ({
    opacity: ramp(t.value, at, 120),
    transform: [{ scaleX: ramp(t.value, at, 200, 'out') }],
  }));
  return <Animated.View style={[styles.bar, { width: w, height: h, borderRadius: h / 2, left: x - w / 2, top: -h / 2 }, style]} />;
}

function Face({ t, x, at, size, color, label }: { t: Clock; x: number; at: number; size: number; color: string; label: string }) {
  const style = useAnimatedStyle(() => ({
    opacity: ramp(t.value, at, 140),
    transform: [{ scale: 0.3 + 0.7 * ramp(t.value, at, 380, 'back') }],
  }));
  return (
    <Animated.View
      style={[
        styles.face,
        { width: size, height: size, borderRadius: size / 2, left: x - size / 2, top: -size / 2, backgroundColor: color },
        style,
      ]}>
      <Text allowFontScaling={false} style={[styles.faceText, { fontSize: size * (label.length > 1 ? 0.34 : 0.46) }]}>
        {label}
      </Text>
    </Animated.View>
  );
}

function FriendRow({
  t,
  sizes,
  y,
  at,
  answerAt,
  color,
  label,
  faceX,
}: {
  t: Clock;
  sizes: Sizes;
  y: number;
  at: number;
  answerAt: number;
  color: string;
  label: string;
  faceX: number;
}) {
  const { pitch } = sizes;
  const slot0 = -((DAYS - 1) / 2) * pitch;
  const today = useAnimatedStyle(() => ({
    opacity: ramp(t.value, at + (DAYS - 1) * 45, 140),
    borderColor: t.value >= answerAt ? LIME : WHITE,
    transform: [{ scale: 1 + 0.22 * bump(t.value, answerAt) }],
  }));
  return (
    <View style={[styles.origin, { top: y }]}>
      {Array.from({ length: DAYS - 1 }, (_, i) => (
        <Bar key={`b${i}`} t={t} sizes={sizes} x={slot0 + (i + 0.5) * pitch} at={at + (i + 1) * 45} />
      ))}
      {Array.from({ length: DAYS - 1 }, (_, i) => (
        <DayLink key={i} t={t} sizes={sizes} x={slot0 + i * pitch} at={at + i * 45} />
      ))}
      <Animated.View style={[styles.link, linkBox(sizes, slot0 + (DAYS - 1) * pitch), today]} />
      <Face t={t} x={faceX} at={at} size={pitch * 0.8} color={color} label={label} />
    </View>
  );
}

/** The ring that spreads out where the links meet. */
function Pulse({ t }: { t: Clock }) {
  const style = useAnimatedStyle(() => {
    const p = ramp(t.value, HIT - 20, 520, 'out');
    return { opacity: t.value < HIT - 20 ? 0 : 0.55 * (1 - p), transform: [{ scale: 0.25 + 0.75 * p }] };
  });
  return <Animated.View style={[styles.pulse, style]} />;
}

function Line({ t, from, to, text }: { t: Clock; from: number; to: number; text: string }) {
  const style = useAnimatedStyle(() => {
    const p = ramp(t.value, from, 420, 'out');
    return { opacity: p * (1 - ramp(t.value, to, 220)), transform: [{ translateY: 14 * (1 - p) }] };
  });
  return (
    <Animated.Text maxFontSizeMultiplier={1.2} style={[styles.line, style]}>
      {text}
    </Animated.Text>
  );
}

const RING = 230;
const styles = StyleSheet.create({
  // A point in the middle of the screen; everything is placed from it.
  centre: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  origin: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  link: { position: 'absolute', left: 0, top: 0 },
  bar: { position: 'absolute', backgroundColor: LIME },
  pulse: {
    position: 'absolute',
    left: JOINT.x - RING / 2,
    top: JOINT.y - RING / 2,
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 3,
    borderColor: LIME,
  },
  // The wordmark, cut from the splash picture at 108,420 to 492,500.
  word: { position: 'absolute', left: (108 - 300) * K, top: (420 - 300) * K },
  wordImage: { width: 384 * K, height: 80 * K },
  face: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  faceText: { color: WHITE, fontWeight: '700' },
  line: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: '62%',
    textAlign: 'center',
    color: WHITE,
    fontFamily: rounded,
    fontSize: 30,
    lineHeight: 37,
    fontWeight: '700',
  },
  skip: { position: 'absolute', right: 24, color: 'rgba(255,255,255,0.65)', fontSize: 16, fontWeight: '600' },
});
