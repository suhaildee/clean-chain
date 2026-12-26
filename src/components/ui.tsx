/** Small building blocks for the Daylight design (Option A). */
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextProps, View, ViewStyle } from 'react-native';
import Animated, {
  FadeInDown,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, rounded, useColors } from '@/theme';

export function Screen({
  children,
  footer,
  scroll = true,
  edges = ['top', 'bottom'],
  nativeHeader = false,
  tabs = false,
  background,
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  /** The screen has a native header: iOS insets the content under it (and its large title). */
  nativeHeader?: boolean;
  /** A tab screen: leave room for the floating tab bar too. */
  tabs?: boolean;
  /** Instead of the theme's background (the milestone glow is dark in both modes). */
  background?: string;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  // A scrolling screen runs to the bottom edge, behind the home indicator,
  // with room at the end so the last card scrolls clear of it. Only a fixed
  // footer keeps the bottom safe area.
  const scrollsToEdge = scroll && !footer;
  const safeEdges = (nativeHeader ? [] : edges).filter((e) => !(scrollsToEdge && e === 'bottom'));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background ?? c.bg }} edges={safeEdges}>
      {scroll ? (
        <ScrollView
          contentInsetAdjustmentBehavior={nativeHeader ? 'automatic' : 'never'}
          contentContainerStyle={[styles.body, scrollsToEdge && { paddingBottom: (nativeHeader ? 0 : insets.bottom) + (tabs ? 96 : 40) }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.body, { flex: 1 }]}>{children}</View>
      )}
      {footer && <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

export function Title({ style, ...p }: TextProps) {
  const c = useColors();
  return <Text accessibilityRole="header" style={[styles.title, { color: c.text }, style]} {...p} />;
}

export function Heading({ style, ...p }: TextProps) {
  const c = useColors();
  return <Text accessibilityRole="header" style={[styles.heading, { color: c.text }, style]} {...p} />;
}

export function Body({ style, ...p }: TextProps) {
  const c = useColors();
  return <Text style={[styles.body16, { color: c.text }, style]} {...p} />;
}

export function Muted({ style, ...p }: TextProps) {
  const c = useColors();
  return <Text style={[styles.body16, { color: c.muted, fontSize: 15 }, style]} {...p} />;
}

/** Big rounded number. */
export function Num({ style, ...p }: TextProps) {
  const c = useColors();
  return <Text style={[{ fontFamily: rounded, fontWeight: '800', color: c.text, fontVariant: ['tabular-nums'] }, style]} {...p} />;
}

/**
 * Motion (Dee, Dec 17 2026): cards rise in gently, layout changes glide, and
 * buttons give a small spring when pressed. Reanimated follows the system's
 * Reduce Motion setting, so all of this switches off there.
 */
const cardIn = FadeInDown.duration(380).springify().damping(18).stiffness(160);
const glide = LinearTransition.springify().damping(20).stiffness(180);

/** Scales its child down a little while pressed. */
function usePressScale() {
  const s = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return {
    style,
    onPressIn: () => s.set(withSpring(0.97, { damping: 20, stiffness: 400 })),
    onPressOut: () => s.set(withSpring(1, { damping: 12, stiffness: 300 })),
  };
}

const countEase = (x: number) => 1 - Math.pow(1 - x, 3);

/**
 * A number that counts up from 0 when it first shows, and glides from the old
 * value to the new one when it changes (straight to the value with Reduce Motion).
 */
export function CountUp({
  to,
  format = String,
  ms = 1300,
  delay = 0,
  ease = countEase,
  style,
}: {
  to: number;
  format?: (n: number) => string;
  ms?: number;
  delay?: number;
  /** Keep it stable (not an inline function). */
  ease?: (x: number) => number;
  style?: TextProps['style'];
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const now = useRef(0);
  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const from = now.current;
    const start = Date.now() + delay;
    const tick = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - start) / ms));
      const eased = ease(t);
      const v = from + (to - from) * eased;
      now.current = t === 1 ? to : v;
      setShown(t === 1 ? to : Number.isInteger(to) && Number.isInteger(from) ? Math.round(v) : v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, ms, delay, ease, reduced]);
  return (
    <Num style={style} accessibilityLabel={format(to)}>
      {format(reduced ? to : shown)}
    </Num>
  );
}

export function Card({ children, style, delay = 0 }: { children: ReactNode; style?: ViewStyle | ViewStyle[]; delay?: number }) {
  const c = useColors();
  return (
    <Animated.View
      entering={delay ? cardIn.delay(delay) : cardIn}
      layout={glide}
      style={[
        styles.card,
        { backgroundColor: c.card, shadowColor: '#111827', shadowOpacity: c.shadow === 'rgba(0,0,0,0)' ? 0 : 0.07 },
        style,
      ]}>
      {children}
    </Animated.View>
  );
}

export function Tag({ children, tone = 'teal', center = false }: { children: ReactNode; tone?: 'teal' | 'amber'; center?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.tag, { backgroundColor: tone === 'amber' ? c.amberBg : c.tint }, center && { alignSelf: 'center' }]}>
      <Text style={[styles.tagText, { color: tone === 'amber' ? c.amberText : c.primary }]}>{children}</Text>
    </View>
  );
}

type ButtonKind = 'primary' | 'secondary' | 'ghost';

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled,
  style,
  icon,
  onDark = false,
  accessibilityHint,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  style?: ViewStyle;
  icon?: SFSymbol;
  /** On the always-dark milestone screen: white button, light words. */
  onDark?: boolean;
  accessibilityHint?: string;
}) {
  const c = useColors();
  const press = usePressScale();
  const fg = onDark
    ? kind === 'primary'
      ? '#18181B'
      : 'rgba(255,255,255,0.75)'
    : kind === 'primary'
      ? c.onPrimary
      : kind === 'secondary'
        ? c.primary
        : c.muted;
  return (
    <Animated.View style={[press.style, { flex: style?.flex, alignSelf: style?.alignSelf }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [
          styles.button,
          kind === 'primary' && { backgroundColor: onDark ? (pressed ? '#D4D4D8' : '#FFFFFF') : pressed ? c.primaryPressed : c.primary },
          kind === 'secondary' && { borderWidth: 1.5, borderColor: c.borderStrong, backgroundColor: pressed ? c.tint : 'transparent' },
          kind === 'ghost' && { height: 44 },
          disabled && { opacity: 0.4 },
          style,
        ]}>
        {icon && <SymbolView name={icon} tintColor={fg} size={20} />}
        <Text style={[styles.buttonText, { color: fg }, kind === 'ghost' && { fontWeight: '500', fontSize: 16 }]}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function Option({
  title,
  subtitle,
  selected,
  onPress,
  icon,
  right,
}: {
  title: string;
  subtitle?: string;
  selected?: boolean;
  onPress: () => void;
  icon?: SFSymbol;
  right?: ReactNode;
}) {
  const c = useColors();
  const press = usePressScale();
  return (
    <Animated.View style={press.style} layout={glide}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [
          styles.option,
          {
            backgroundColor: pressed ? c.tint : c.card,
            borderColor: selected ? c.primary : c.border,
            borderWidth: selected ? 2 : 1,
          },
        ]}>
        {icon && <SymbolView name={icon} tintColor={c.primary} size={22} style={{ width: 26 }} />}
        <View style={{ flex: 1 }}>
          <Text style={[styles.optionText, { color: c.text }]}>{title}</Text>
          {subtitle ? <Text style={{ color: c.muted, fontSize: 14, marginTop: 2 }}>{subtitle}</Text> : null}
        </View>
        {right}
        {selected && (
          <Animated.View entering={FadeInDown.duration(180)}>
            <SymbolView name="checkmark.circle.fill" tintColor={c.primary} size={22} />
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}

/** A big choice with a line under it. `main` is the one to lead with. */
export function Choice({
  title,
  subtitle,
  icon,
  main = false,
  onPress,
}: {
  title: string;
  subtitle: string;
  icon: SFSymbol;
  main?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const press = usePressScale();
  const fg = main ? c.onPrimary : c.text;
  return (
    <Animated.View style={press.style}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={({ pressed }) => [
          styles.option,
          {
            minHeight: 72,
            borderRadius: radius.button,
            borderWidth: 1,
            borderColor: main ? c.primary : c.border,
            backgroundColor: main ? (pressed ? c.primaryPressed : c.primary) : pressed ? c.tint : c.card,
          },
        ]}>
        <SymbolView name={icon} tintColor={main ? c.linkOnPrimary : c.primary} size={24} style={{ width: 28 }} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.optionText, { color: fg }]}>{title}</Text>
          <Text style={{ color: main ? fg : c.muted, opacity: main ? 0.8 : 1, fontSize: 14, lineHeight: 19, marginTop: 2 }}>{subtitle}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const c = useColors();
  const pct = Math.max(0, Math.min(1, value));
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withTiming(pct, { duration: 700 }));
  }, [pct, w]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height: 8, borderRadius: 4, backgroundColor: c.track, overflow: 'hidden' }}>
      <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: c.primary, minWidth: pct > 0 ? 8 : 0 }, fill]} />
    </View>
  );
}

/** "Step 2 of 6" dots at the top of onboarding. */
export function Steps({ at, of }: { at: number; of: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${at} of ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <StepBar key={i} on={i < at} fresh={i === at - 1} />
      ))}
    </View>
  );
}

function StepBar({ on, fresh }: { on: boolean; fresh: boolean }) {
  const c = useColors();
  // The bar for the step just reached fills in; earlier ones start full.
  const f = useSharedValue(on && !fresh ? 1 : 0);
  useEffect(() => {
    f.set(withTiming(on ? 1 : 0, { duration: 450 }));
  }, [on, f]);
  const fill = useAnimatedStyle(() => ({ width: `${f.value * 100}%` }));
  return (
    <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c.track, overflow: 'hidden' }}>
      <Animated.View style={[{ height: 4, borderRadius: 2, backgroundColor: c.primary }, fill]} />
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 24, gap: 18 },
  footer: { paddingHorizontal: 24, paddingBottom: 12, paddingTop: 8, gap: 8 },
  title: { fontSize: 30, lineHeight: 35, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontSize: 22, lineHeight: 27, fontWeight: '700' },
  body16: { fontSize: 16, lineHeight: 23 },
  card: {
    borderRadius: radius.card,
    padding: 18,
    gap: 12,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
  },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.tag },
  tagText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  button: {
    minHeight: 56,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
  },
  buttonText: { fontSize: 18, fontWeight: '600' },
  option: {
    minHeight: 60,
    borderRadius: radius.option,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  optionText: { fontSize: 17, fontWeight: '600' },
});
