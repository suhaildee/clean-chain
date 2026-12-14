import { View } from 'react-native';

/** Two rounded links joined together, teal and mint (brief, section 5). */
export function Logo({ size = 96 }: { size?: number }) {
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
          borderColor: '#0F766E',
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
          borderColor: '#34D399',
          transform: [{ rotate: '-18deg' }],
        }}
      />
    </View>
  );
}
