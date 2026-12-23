/**
 * Plays one of the app's Lottie scenes (lib/scenes.ts) in the theme colours.
 * Plays once. With Reduce Motion on, it shows the calm last frame instead.
 */
import LottieView from 'lottie-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { LottieDoc } from '@/lib/lottie';
import { useColors, type Colors } from '@/theme';

/** Played a little slower than drawn (Dee, Dec 20 2026: calmer). */
const SPEED = 0.7;

export function Motion({
  scene,
  style,
  speed = SPEED,
  still = false,
  wait = false,
}: {
  /** A scene builder from lib/scenes.ts. Keep it stable (not an inline function). */
  scene: (c: Colors) => LottieDoc;
  style: StyleProp<ViewStyle>;
  speed?: number;
  /** Show the last frame without playing. */
  still?: boolean;
  /** Hold on the first frame; it plays when this turns false. */
  wait?: boolean;
}) {
  const c = useColors();
  const reduced = useReducedMotion() || still;
  const source = useMemo(() => scene(c), [scene, c]);
  const lottie = useRef<LottieView>(null);
  const waited = useRef(wait);
  useEffect(() => {
    if (wait || !waited.current || reduced) return;
    waited.current = false;
    lottie.current?.play();
  }, [wait, reduced]);

  return (
    <View style={style} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LottieView
        ref={lottie}
        source={source}
        style={{ flex: 1 }}
        autoPlay={!reduced && !wait}
        loop={false}
        speed={speed}
        progress={reduced ? 1 : undefined}
        resizeMode="contain"
      />
    </View>
  );
}
