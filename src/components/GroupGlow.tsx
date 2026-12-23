/**
 * The group's chain once everyone is in for today (Dee, Dec 23 2026): today's
 * link sparks and the light runs along the whole chain. It plays once a day
 * for each group on this phone, wherever it's seen first, then stays lit.
 */
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import type { ChallengeView } from '@/lib/challengeView';
import { groupGlow, groupGlowSize } from '@/lib/glowScenes';
import { useOpening } from '@/lib/opening';
import { getState, markGroupLit } from '@/store/store';

import { Motion } from './Motion';

/** Everyone in the group is clean for today, and there's more than one of you. */
export function groupAllIn(v: ChallengeView): boolean {
  const last = v.group?.days.at(-1);
  return !!v.group && v.group.members.length > 1 && last?.state === 'clean' && last.date >= v.today;
}

export function GroupGlow({ v }: { v: ChallengeView }) {
  const links = v.group?.chain ?? 0;
  const [width, setWidth] = useState(0);
  const focused = useIsFocused();
  const opening = useOpening();
  // Decided once, so marking it as played doesn't stop it.
  const [seen] = useState(() => getState().groupLit?.[v.c.id] === v.today);
  const [go, setGo] = useState(false);

  // Waits for a screen on top (the check-in, a group milestone, the opening) to clear.
  useEffect(() => {
    if (seen || go || !focused || opening) return;
    const t = setTimeout(() => {
      setGo(true);
      markGroupLit(v.c.id, v.today);
    }, 900);
    return () => clearTimeout(t);
  }, [seen, go, focused, opening, v.c.id, v.today]);

  const scene = useCallback(() => groupGlow(links, width), [links, width]);
  const size = groupGlowSize(links, width || 300);
  return (
    <View
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
      style={{ height: size.height - 2 * size.pad }}
      accessible
      accessibilityLabel={`Group chain of ${links} ${links === 1 ? 'link' : 'links'}. Everyone is in today.`}>
      {width > 0 && links > 0 && (
        <Motion
          scene={scene}
          speed={1}
          wait={!seen && !go}
          still={seen}
          style={{ position: 'absolute', left: -size.pad, top: -size.pad, width: size.width, height: size.height }}
        />
      )}
    </View>
  );
}
