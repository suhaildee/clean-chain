import { Platform, useColorScheme } from 'react-native';

/**
 * "Graphite and lime" (Dee's pick, Dec 2026, renders board 10): near-black
 * buttons and chain, lime for today's link. Slips stay amber, never red.
 */
const light = {
  primary: '#18181B',
  primaryPressed: '#3F3F46',
  onPrimary: '#FFFFFF',
  accent: '#84CC16',
  bg: '#FAFAF7',
  card: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  border: '#E5E7EB',
  borderStrong: '#D1D5DB',
  tint: '#F7FEE7',
  track: '#E5E7EB',
  amber: '#F59E0B',
  amberText: '#B45309',
  amberBg: '#FEF3C7',
  freeze: '#38BDF8',
  freezeBg: 'rgba(56,189,248,.12)',
  linkOnPrimary: '#D9F99D',
  /** Soft glow behind a new link. */
  glow: 'rgba(132,204,22,0.3)',
  halo: '#ECFCCB',
  shadow: 'rgba(17,24,39,0.07)',
};

// In dark mode near-black buttons would vanish, so lime leads instead.
const dark: typeof light = {
  ...light,
  primary: '#A3E635',
  primaryPressed: '#84CC16',
  onPrimary: '#1A2E05',
  accent: '#D9F99D',
  bg: '#0B1412',
  card: '#13201D',
  text: '#F4F4F5',
  muted: '#A1A1AA',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.18)',
  tint: 'rgba(163,230,53,0.12)',
  track: 'rgba(255,255,255,0.12)',
  amber: '#FBBF24',
  amberText: '#FBBF24',
  amberBg: 'rgba(251,191,36,0.14)',
  linkOnPrimary: '#1A2E05',
  glow: 'rgba(163,230,53,0.3)',
  halo: 'rgba(163,230,53,0.14)',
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
export const avatarColors = ['#3F6212', '#D97706', '#4F46E5', '#0369A1', '#BE185D', '#4D7C0F'];
