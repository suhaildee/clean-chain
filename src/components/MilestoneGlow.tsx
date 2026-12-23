/**
 * The big milestones (7, 30, 100 and 365 days, and a finished challenge): light
 * runs along every link of the chain while the number counts up with it
 * (Dee, Dec 23 2026).
 */
import { useCallback } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { GLOW_PAD, milestoneGlow, milestoneRows } from '@/lib/glowScenes';

import { Motion } from './Motion';

export function MilestoneGlow({ days }: { days: number }) {
  const { width, height } = useWindowDimensions();
  // Room left between the words and the buttons, on small phones too.
  const maxHeight = Math.round(Math.min(height * 0.3, height * 0.6 - 240));
  const scene = useCallback(() => milestoneGlow(days, width, maxHeight), [days, width, maxHeight]);
  const h = milestoneRows(days, width - 2 * GLOW_PAD * 0.6, maxHeight).height;
  return (
    // The light spills past the chain, so the scene is bigger than its place in the layout.
    <View style={{ height: h, alignSelf: 'stretch', alignItems: 'center' }} accessible accessibilityLabel={`Chain of ${days} links`}>
      <Motion scene={scene} speed={1} style={{ position: 'absolute', top: -GLOW_PAD, width, height: h + 2 * GLOW_PAD }} />
    </View>
  );
}
