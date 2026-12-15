/**
 * Milestone share card (brief, section 5a). Laid out at 360 x 640 (story) or
 * 360 x 360 (square) points and captured at 1080 px wide, so it renders at
 * 1080 x 1920 or 1080 x 1080. Never shows slips or resets.
 */
import type { ComponentRef, Ref } from 'react';
import { Text, View } from 'react-native';

import { config } from '@/config';
import { rounded } from '@/theme';

import { Chain } from './Chain';
import { Logo } from './Logo';

export type CardFormat = 'story' | 'square' | 'light';

export interface CardContent {
  /** "30" or "$250" */
  big: string;
  /** "days" / "days. A full chain." / "kept" */
  unit: string;
  /** "without added sugar" (hidden when the habit toggle is off) */
  habitLine: string | null;
  /** "$214 kept" (only when the user turns it on) */
  moneyLine: string | null;
  /** "With Sara and Omar" (only names friends allowed) */
  friendsLine: string | null;
  links: number;
}

export const CARD_WIDTH = 360;
export const cardHeight = (f: CardFormat) => (f === 'square' ? 360 : 640);

export type CardRef = ComponentRef<typeof View>;

export function ShareCard({ content, format, ref }: { content: CardContent; format: CardFormat; ref?: Ref<CardRef> }) {
  const light = format === 'light';
  const square = format === 'square';
  const fg = light ? '#111827' : '#FFFFFF';
  const sub = light ? '#4B5563' : 'rgba(255,255,255,0.85)';
  const linkColor = light ? '#18181B' : '#D9F99D';
  const pad = square ? 30 : 36;

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width: CARD_WIDTH,
        height: cardHeight(format),
        backgroundColor: light ? '#FAFAF7' : '#18181B',
        padding: pad,
        justifyContent: 'space-between',
        overflow: 'hidden',
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ backgroundColor: light ? 'transparent' : '#FFFFFF', borderRadius: 12, padding: light ? 0 : 6 }}>
          <Logo size={square ? 34 : 40} onLight />
        </View>
        <Text style={{ color: fg, fontSize: 15, fontWeight: '700', letterSpacing: 1 }}>CLEAN CHAIN</Text>
      </View>

      <View style={{ gap: square ? 6 : 10 }}>
        <Text
          style={{ color: fg, fontFamily: rounded, fontWeight: '900', fontSize: square ? 92 : 128, lineHeight: square ? 96 : 132 }}
          adjustsFontSizeToFit
          numberOfLines={1}>
          {content.big}
        </Text>
        <Text style={{ color: fg, fontSize: square ? 24 : 30, fontWeight: '700', marginTop: -4 }}>{content.unit}</Text>
        {content.habitLine && <Text style={{ color: sub, fontSize: square ? 17 : 20 }}>{content.habitLine}</Text>}
        {content.moneyLine && <Text style={{ color: sub, fontSize: square ? 15 : 18, fontWeight: '600' }}>{content.moneyLine}</Text>}
      </View>

      {!square && (
        <View>
          <Chain links={Math.min(content.links, 21)} color={linkColor} scale={1.05} max={21} />
        </View>
      )}

      <View style={{ gap: 6 }}>
        {square && <Chain links={Math.min(content.links, 9)} color={linkColor} scale={0.85} max={9} />}
        {content.friendsLine && <Text style={{ color: sub, fontSize: 15 }}>{content.friendsLine}</Text>}
        <Text style={{ color: sub, fontSize: 14 }}>
          One link a day · {config.domain}
        </Text>
      </View>
    </View>
  );
}
