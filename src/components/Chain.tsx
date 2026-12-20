/**
 * The chain drawing: rounded links in a row that wrap onto new lines
 * (brief, section 5). Each link is a rounded outline, joined by a short bar.
 */
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Reanimated, { FadeIn } from 'react-native-reanimated';

import { useColors } from '@/theme';

export type LinkKind = 'done' | 'today' | 'new' | 'frozen' | 'reset';

interface Props {
  /** Number of completed links. */
  links: number;
  /** Optional last link: today's empty link, or the one just added. */
  tail?: 'today' | 'new' | null;
  /** Positions (0-based, in the completed links) shown as frozen days. */
  frozenAt?: number[];
  /** Colour override for completed links (e.g. on a teal card, or amber on reset). */
  color?: string;
  scale?: number;
  /** Most links to draw before summarising with "+N". */
  max?: number;
  align?: 'flex-start' | 'center';
  /** No fade-in (share cards, which are captured as images). */
  still?: boolean;
}

export function Chain({ links, tail = null, frozenAt = [], color, scale = 1, max = 30, align = 'flex-start', still = false }: Props) {
  const c = useColors();
  const base = color ?? c.chain;
  const hidden = Math.max(0, links - max);
  const shown = links - hidden;
  const frozen = new Set(frozenAt.map((i) => i - hidden));

  const items: { kind: LinkKind; col: string }[] = [];
  for (let i = 0; i < shown; i++) items.push({ kind: frozen.has(i) ? 'frozen' : 'done', col: frozen.has(i) ? c.freeze : base });
  if (tail) items.push({ kind: tail, col: tail === 'today' ? c.chainPending : base });

  return (
    <View
      style={[styles.row, { justifyContent: align }]}
      accessible
      accessibilityLabel={`Chain of ${links} ${links === 1 ? 'link' : 'links'}`}>
      {hidden > 0 && <Text style={[styles.more, { color: c.muted, fontSize: 13 * scale }]}>+{hidden}</Text>}
      {items.map((it, i) => (
        <Link key={i} index={i} kind={it.kind} color={it.col} scale={scale} first={i === 0} joined={i < items.length - 1} still={still} />
      ))}
    </View>
  );
}

function Link({
  index,
  kind,
  color,
  scale,
  first,
  joined,
  still,
}: {
  still: boolean;
  index: number;
  kind: LinkKind;
  color: string;
  scale: number;
  first: boolean;
  joined: boolean;
}) {
  const s = scale;
  const [pop] = useState(() => new Animated.Value(kind === 'new' ? 0 : 1));

  useEffect(() => {
    if (kind !== 'new') return;
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, delay: 250, useNativeDriver: true }).start();
  }, [kind, pop]);

  const borderStyle = kind === 'today' ? 'dashed' : kind === 'frozen' ? 'dotted' : 'solid';
  return (
    // Links fade in one after another, left to right, when the chain first shows.
    <Reanimated.View
      entering={kind === 'new' || still ? undefined : FadeIn.duration(260).delay(Math.min(index, 30) * 22)}
      style={{ flexDirection: 'row', alignItems: 'center', marginLeft: first ? 0 : -4 * s }}>
      <Animated.View
        style={{
          width: 28 * s,
          height: 18 * s,
          borderRadius: 9 * s,
          borderWidth: 4 * s,
          borderColor: color,
          borderStyle,
          backgroundColor: kind === 'frozen' ? 'rgba(56,189,248,.12)' : 'transparent',
          transform: [
            { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) },
            { translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [24 * s, 0] }) },
          ],
          opacity: pop,
          shadowColor: kind === 'new' ? color : 'transparent',
          shadowOpacity: kind === 'new' ? 0.6 : 0,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 0 },
        }}
      />
      {joined && (
        <View style={{ width: 16 * s, height: 5 * s, borderRadius: 3 * s, backgroundColor: color, marginLeft: -4 * s, zIndex: 2 }} />
      )}
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 12 },
  more: { fontWeight: '700', marginRight: 8 },
});
