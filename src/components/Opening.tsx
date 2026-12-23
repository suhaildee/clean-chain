/**
 * The opening animation (Dee, Dec 23 2026). It starts on exactly the picture
 * the native splash screen shows, unlit, so the light seems to switch it on.
 * - quick: the two links knock together, spark and light up, and the app fades in.
 * - intro: the camera dives in, the spark lights a whole chain, and the light
 *   leads back out to the logo. Tap anywhere to skip.
 * With Reduce Motion on, both are just a short fade.
 *
 * The links and the light are Lottie scenes (lib/openingScenes.ts). The words
 * and the fade run on one clock (`t`, in ms) started at the same moment.
 */
import LottieView from 'lottie-react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
import { INTRO, OPENING_BG, QUICK, sparkIntro, sparkOpen, SPLASH_SCALE as K } from '@/lib/openingScenes';
import { markIntroSeen } from '@/store/store';
import { rounded } from '@/theme';

type Clock = SharedValue<number>;

const FADE = 400;

/** 0 to 1 over `ms` from `from`, eased. */
function ramp(t: number, from: number, ms: number) {
  'worklet';
  const x = Math.min(1, Math.max(0, (t - from) / ms));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function Opening() {
  const kind = useOpening();
  return kind ? <Player key={kind} kind={kind} /> : null;
}

function Player({ kind }: { kind: OpeningKind }) {
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const intro = kind === 'intro' && !reduced;
  // Drawn once, for the size of this screen.
  const [scene] = useState(() => (intro ? sparkIntro(width, height) : sparkOpen(width, height)));
  const lottie = useRef<LottieView>(null);
  const t = useSharedValue(0);
  const cover = useSharedValue(1);
  const ready = useRef({ word: false, scene: false, started: false });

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

  const start = () => {
    if (ready.current.started) return;
    ready.current.started = true;
    SplashScreen.hideAsync().catch(() => {});
    if (kind === 'intro') markIntroSeen();
    const end = reduced ? 250 : intro ? INTRO.end : QUICK.end;
    if (!reduced) {
      lottie.current?.play();
      t.set(withTiming(end + FADE, { duration: end + FADE, easing: Easing.linear }));
    }
    leave(end);
  };

  // Swap from the native splash once both parts are drawn in the same place.
  const loaded = (part: 'word' | 'scene') => {
    ready.current[part] = true;
    if (ready.current.word && ready.current.scene) start();
  };

  // In case either part never reports that it loaded.
  useEffect(() => {
    const id = setTimeout(start, 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.value }));
  // In the intro the name steps aside for the close-up, then writes itself in under the lit logo.
  const wordStyle = useAnimatedStyle(() => {
    if (!intro) return { opacity: 1, width: WORD_W };
    const back = t.value > INTRO.arrive;
    return {
      opacity: back ? ramp(t.value, INTRO.arrive + 200, 350) : 1 - ramp(t.value, 80, 260),
      width: back ? WORD_W * ramp(t.value, INTRO.arrive + 200, 550) : WORD_W,
    };
  });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { backgroundColor: OPENING_BG }, coverStyle]}
      pointerEvents={intro ? 'auto' : 'none'}
      // Screen readers go straight to the screen underneath.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <StatusBar style="light" />
      <LottieView
        ref={lottie}
        source={scene}
        style={{ position: 'absolute', left: 0, top: 0, width, height }}
        autoPlay={false}
        loop={false}
        resizeMode="contain"
        onAnimationLoaded={() => loaded('scene')}
      />
      <View style={styles.centre}>
        <Animated.View style={[styles.word, wordStyle]}>
          <Image
            source={require('../../assets/images/splash-wordmark.png')}
            style={styles.wordImage}
            fadeDuration={0}
            onLoad={() => loaded('word')}
          />
        </Animated.View>
      </View>
      {intro && (
        <>
          <Line t={t} from={INTRO.hit + 250} to={INTRO.hit + 1150} text="One link." />
          <Line t={t} from={INTRO.pullBack + 50} to={INTRO.arrive - 50} text="Then the next." />
          <Pressable style={StyleSheet.absoluteFill} onPress={() => leave(0)} />
          <Text maxFontSizeMultiplier={1.3} style={[styles.skip, { top: insets.top + 14 }]} pointerEvents="none">
            Skip
          </Text>
        </>
      )}
    </Animated.View>
  );
}

function Line({ t, from, to, text }: { t: Clock; from: number; to: number; text: string }) {
  const style = useAnimatedStyle(() => {
    const p = ramp(t.value, from, 420);
    return { opacity: p * (1 - ramp(t.value, to, 220)), transform: [{ translateY: 14 * (1 - p) }] };
  });
  return (
    <Animated.Text maxFontSizeMultiplier={1.2} style={[styles.line, style]}>
      {text}
    </Animated.Text>
  );
}

/** The wordmark, cut from the splash picture at 108,420 to 492,500. */
const WORD_W = 384 * K;
const styles = StyleSheet.create({
  // A point in the middle of the screen; the name is placed from it.
  centre: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  word: { position: 'absolute', left: (108 - 300) * K, top: (420 - 300) * K, overflow: 'hidden' },
  wordImage: { width: WORD_W, height: 80 * K },
  line: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: '80%',
    textAlign: 'center',
    color: '#FFFFFF',
    fontFamily: rounded,
    fontSize: 30,
    lineHeight: 37,
    fontWeight: '700',
  },
  skip: { position: 'absolute', right: 24, color: 'rgba(255,255,255,0.65)', fontSize: 16, fontWeight: '600' },
});
