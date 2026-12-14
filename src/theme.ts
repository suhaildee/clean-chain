import { Platform, useColorScheme } from 'react-native';

/** Brief, section 5. Never red for slips. */
const light = {
  primary: '#0F766E',
  primaryPressed: '#0B5A54',
  onPrimary: '#FFFFFF',
  accent: '#34D399',
  bg: '#FAFAF7',
  card: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  border: '#E5E7EB',
  borderStrong: '#D1D5DB',
  tint: '#ECFDF5',
  track: '#E5E7EB',
  amber: '#F59E0B',
  amberText: '#B45309',
  amberBg: '#FEF3C7',
  freeze: '#38BDF8',
  freezeBg: 'rgba(56,189,248,.12)',
  linkOnPrimary: '#A7F3D0',
  shadow: 'rgba(17,24,39,0.07)',
};

const dark: typeof light = {
  ...light,
  primaryPressed: '#115E57',
  bg: '#0B1412',
  card: '#13201D',
  text: '#F3F4F1',
  muted: '#9DAAA5',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.18)',
  tint: 'rgba(52,211,153,0.12)',
  track: 'rgba(255,255,255,0.12)',
  amber: '#FBBF24',
  amberText: '#FBBF24',
  amberBg: 'rgba(251,191,36,0.14)',
  shadow: 'rgba(0,0,0,0)',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Rounded system font for big numbers (SF Pro Rounded on iOS). */
export const rounded = Platform.select({ ios: 'ui-rounded', default: undefined });

export const radius = { card: 20, button: 18, option: 16, tag: 8 };

/** Avatar colours for friends (not semantic). */
export const avatarColors = ['#0F766E', '#D97706', '#4F46E5', '#0369A1', '#BE185D', '#4D7C0F'];
