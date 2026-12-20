import { useEffect, useRef } from 'react';
import { ScrollView, type ScrollViewInstance, useWindowDimensions, View } from 'react-native';

import type { ChallengeView } from '@/lib/challengeView';
import { useColors } from '@/theme';

import { CheckinCard } from './CheckinCard';

/** Matches the Screen's side padding, so each page is a full-width card. */
const SIDE = 24;

/**
 * The top of Home: one check-in card per challenge, swiped sideways (Dee, Dec 20
 * 2026). `selected` is the card showing; the freeze and money rows below follow it.
 */
export function CardPager({
  views,
  selected,
  onSelect,
  now,
}: {
  views: ChallengeView[];
  selected: ChallengeView;
  onSelect: (id: string) => void;
  now: Date;
}) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const ref = useRef<ScrollViewInstance>(null);
  const index = Math.max(
    0,
    views.findIndex((v) => v.c.id === selected.c.id),
  );

  // Keep the scroll position on the selected card when it changes from outside (or on first show).
  useEffect(() => {
    ref.current?.scrollTo({ x: index * width, animated: false });
  }, [index, width]);

  if (views.length === 1) return <CheckinCard v={views[0]} now={now} />;

  return (
    <View style={{ gap: 10 }}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -SIDE }}
        contentContainerStyle={{ alignItems: 'flex-start' }}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          const v = views[Math.min(views.length - 1, Math.max(0, i))];
          if (v && v.c.id !== selected.c.id) onSelect(v.c.id);
        }}>
        {views.map((v) => (
          <View key={v.c.id} style={{ width, paddingHorizontal: SIDE }}>
            <CheckinCard v={v} now={now} />
          </View>
        ))}
      </ScrollView>
      <View
        style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}
        accessibilityLabel={`Challenge ${index + 1} of ${views.length}. Swipe for the others.`}>
        {views.map((v, i) => (
          <View
            key={v.c.id}
            style={{
              width: i === index ? 18 : 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: i === index ? c.primary : c.borderStrong,
            }}
          />
        ))}
      </View>
    </View>
  );
}
