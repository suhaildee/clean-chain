/** Small building blocks for the Daylight design (Option A). */
import { SymbolView, type SFSymbol } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextProps, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, rounded, useColors } from '@/theme';

export function Screen({
  children,
  footer,
  scroll = true,
  edges = ['top', 'bottom'],
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
}) {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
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

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  const c = useColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.card, shadowColor: '#111827', shadowOpacity: c.shadow === 'rgba(0,0,0,0)' ? 0 : 0.07 },
        style,
      ]}>
      {children}
    </View>
  );
}

export function Tag({ children, tone = 'teal' }: { children: ReactNode; tone?: 'teal' | 'amber' }) {
  const c = useColors();
  return (
    <View style={[styles.tag, { backgroundColor: tone === 'amber' ? c.amberBg : c.tint }]}>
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
  accessibilityHint,
}: {
  title: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  style?: ViewStyle;
  icon?: SFSymbol;
  accessibilityHint?: string;
}) {
  const c = useColors();
  const fg = kind === 'primary' ? c.onPrimary : kind === 'secondary' ? c.primary : c.muted;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' && { backgroundColor: pressed ? c.primaryPressed : c.primary },
        kind === 'secondary' && { borderWidth: 1.5, borderColor: c.borderStrong, backgroundColor: pressed ? c.tint : 'transparent' },
        kind === 'ghost' && { height: 44 },
        disabled && { opacity: 0.4 },
        style,
      ]}>
      {icon && <SymbolView name={icon} tintColor={fg} size={20} />}
      <Text style={[styles.buttonText, { color: fg }, kind === 'ghost' && { fontWeight: '500', fontSize: 16 }]}>{title}</Text>
    </Pressable>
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
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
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
      {selected && <SymbolView name="checkmark.circle.fill" tintColor={c.primary} size={22} />}
    </Pressable>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const c = useColors();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={{ height: 8, borderRadius: 4, backgroundColor: c.track, overflow: 'hidden' }}>
      <View style={{ width: `${pct * 100}%`, height: 8, borderRadius: 4, backgroundColor: c.primary }} />
    </View>
  );
}

/** "Step 2 of 6" dots at the top of onboarding. */
export function Steps({ at, of }: { at: number; of: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Step ${at} of ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < at ? c.primary : c.track }} />
      ))}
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
