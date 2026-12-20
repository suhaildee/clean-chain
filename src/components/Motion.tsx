/**
 * Plays one of the app's Lottie scenes (lib/scenes.ts) in the theme colours.
 * Plays once. With Reduce Motion on, it shows the calm last frame instead.
 */
import LottieView from 'lottie-react-native';
import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { LottieDoc } from '@/lib/lottie';
import { useColors, type Colors } from '@/theme';

/** Played a little slower than drawn (Dee, Dec 20 2026: calmer). */
const SPEED = 0.7;

export function Motion({
  scene,
  style,
}: {
  /** A scene builder from lib/scenes.ts. Keep it stable (not an inline function). */
  scene: (c: Colors) => LottieDoc;
  style: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const reduced = useReducedMotion();
  const source = useMemo(() => scene(c), [scene, c]);

  return (
    <View style={style} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LottieView
        source={source}
        style={{ flex: 1 }}
        autoPlay={!reduced}
        loop={false}
        speed={SPEED}
        progress={reduced ? 1 : undefined}
        resizeMode="contain"
      />
    </View>
  );
}
