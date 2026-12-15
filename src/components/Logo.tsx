import { View } from 'react-native';

import { useColors } from '@/theme';

/**
 * Two rounded links joined together: graphite and lime (lime and pale lime in
 * dark mode). `onLight` keeps the light colours, for share cards.
 */
export function Logo({ size = 96, onLight = false }: { size?: number; onLight?: boolean }) {
  const c = useColors();
  const first = onLight ? '#18181B' : c.primary;
  const second = onLight ? '#84CC16' : c.accent;
  const w = size * 0.62;
  const h = size * 0.4;
  const b = size * 0.11;
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Clean Chain"
      style={{ width: size, height: size * 0.62, justifyContent: 'center' }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: size * 0.04,
          width: w,
          height: h,
          borderRadius: h / 2,
          borderWidth: b,
          borderColor: first,
          transform: [{ rotate: '-18deg' }],
        }}
      />
      <View
        style={{
          position: 'absolute',
          right: 0,
          bottom: size * 0.04,
          width: w,
          height: h,
          borderRadius: h / 2,
          borderWidth: b,
          borderColor: second,
          transform: [{ rotate: '-18deg' }],
        }}
      />
    </View>
  );
}
