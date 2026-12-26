/**
 * A finished chain on its dark card, with light running along it (Dee, Dec 26
 * 2026): on the finish screen and the screens about what comes next.
 */
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { GLOW_BG } from '@/lib/glow';
import { chainRun, chainRunSize, type ChainRunKind } from '@/lib/glowScenes';
import { radius } from '@/theme';

import { Motion } from './Motion';

/** The links are drawn a little smaller than on Home, so a month fits in three rows. */
const SCALE = 0.76;

export function ChainRun({ links, kind }: { links: number; kind: ChainRunKind }) {
  const [width, setWidth] = useState(0);
  const scene = useCallback(() => chainRun(links, width / SCALE, kind), [links, width, kind]);
  const size = chainRunSize(links, (width || 300) / SCALE, kind);
  const hidden = links - size.shown;
  return (
    <View
      style={{
        alignSelf: 'stretch',
        backgroundColor: GLOW_BG,
        borderRadius: radius.card,
        paddingHorizontal: 16,
        paddingVertical: 20,
        gap: 12,
      }}
      accessible
      accessibilityLabel={`Chain of ${links} ${links === 1 ? 'link' : 'links'}`}>
      <View onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))} style={{ height: (size.height - 2 * size.pad) * SCALE }}>
        {width > 0 && (
          <Motion
            scene={scene}
            speed={1}
            style={{
              position: 'absolute',
              left: -size.pad * SCALE,
              top: -size.pad * SCALE,
              width: size.width * SCALE,
              height: size.height * SCALE,
            }}
          />
        )}
      </View>
      {hidden > 0 && (
        <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
          and {hidden} more before these
        </Text>
      )}
    </View>
  );
}
