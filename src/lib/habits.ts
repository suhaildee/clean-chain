import type { SFSymbol } from 'expo-symbols';

export type HabitId = 'sugar' | 'alcohol' | 'junk' | 'social' | 'vaping' | 'custom';

export interface Habit {
  id: HabitId;
  /** Shown in the picker. */
  title: string;
  /** Short noun for copy: "30 days without added sugar". */
  without: string;
  symbol: SFSymbol;
  /** Money saved on by default (brief, section 4). */
  moneyByDefault: boolean;
  pro?: boolean;
}

/** In the order the brief asks for. */
export const HABITS: Habit[] = [
  { id: 'sugar', title: 'No added sugar', without: 'added sugar', symbol: 'birthday.cake', moneyByDefault: false },
  { id: 'alcohol', title: 'No alcohol', without: 'alcohol', symbol: 'wineglass', moneyByDefault: true },
  { id: 'junk', title: 'No junk food', without: 'junk food', symbol: 'takeoutbag.and.cup.and.straw', moneyByDefault: true },
  { id: 'social', title: 'No social media', without: 'social media', symbol: 'iphone', moneyByDefault: false },
  { id: 'vaping', title: 'No vaping or smoking', without: 'vaping or smoking', symbol: 'smoke', moneyByDefault: true },
  { id: 'custom', title: 'Something else', without: '', symbol: 'pencil', moneyByDefault: false, pro: true },
];

export function habitById(id: HabitId): Habit {
  return HABITS.find((h) => h.id === id) ?? HABITS[0];
}

/** Display name of a challenge's habit, using the custom label where there is one. */
export function habitTitle(id: HabitId, customLabel?: string | null): string {
  if (id === 'custom') return customLabel?.trim() ? `No ${customLabel.trim()}` : 'Custom habit';
  return habitById(id).title;
}

export function habitWithout(id: HabitId, customLabel?: string | null): string {
  if (id === 'custom') return customLabel?.trim() || 'it';
  return habitById(id).without;
}

export const LENGTH_PRESETS = [7, 21, 30, 40] as const;
export const CUSTOM_QUICK_PICKS = [14, 60, 90, 100, 365] as const;
export const MIN_CUSTOM_DAYS = 2;
export const MAX_CUSTOM_DAYS = 365;
