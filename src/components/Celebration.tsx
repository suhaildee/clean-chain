import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { useColors } from '@/theme';

/** The big milestones that get the full celebration (brief, section 5a). */
export const BIG_MILESTONES = [7, 30, 100, 365] as const;

export function isBigMilestone(kind: string, value: number): boolean {
  return kind === 'chain' && (BIG_MILESTONES as readonly number[]).includes(value);
}

/** A calm line for each big milestone. No confetti words, no pressure. */
export function bigMilestoneLine(value: number): string {
  if (value === 7) return 'One whole week.';
  if (value === 30) return 'A whole month.';
  if (value === 100) return 'A hundred days.';
  if (value === 365) return 'A full year.';
  return 'days in a row.';
}

const LINKS = 14;

/**
 * Chain links that burst out from the number and settle, once. Sits behind the
 * milestone number. Respects Reduce Motion: then it shows a soft glow only.
 */
export function Celebration({ size = 260 }: { size?: number }) {
  const c = useColors();
  const [t] = useState(() => new Animated.Value(0));
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((r) => {
      if (!alive) return;
      setReduce(r);
      Animated.timing(t, {
        toValue: 1,
        duration: r ? 400 : 1400,
        delay: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
    return () => {
      alive = false;
    };
  }, [t]);

  const r = size / 2;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size * 0.8,
          height: size * 0.8,
          borderRadius: size,
          backgroundColor: c.glow,
          opacity: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.9, 0.55] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }],
        }}
      />
      {!reduce &&
        Array.from({ length: LINKS }, (_, i) => {
          const angle = (i / LINKS) * Math.PI * 2;
          const dist = r * (0.75 + (i % 3) * 0.1);
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: 16,
                height: 10,
                borderRadius: 5,
                borderWidth: 3,
                borderColor: i % 2 ? c.accent : c.primary,
                opacity: t.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * dist] }) },
                  { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * dist] }) },
                  { rotate: `${(angle * 180) / Math.PI + 90}deg` },
                  { scale: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1.1, 0.8] }) },
                ],
              }}
            />
          );
        })}
    </View>
  );
}
