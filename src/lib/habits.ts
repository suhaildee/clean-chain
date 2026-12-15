import type { SFSymbol } from 'expo-symbols';

export type HabitId = 'sugar' | 'alcohol' | 'junk' | 'social' | 'vaping' | 'custom';

export interface Habit {
  id: HabitId;
  /** Shown in the picker. */
  title: string;
  /** Short noun for copy: "30 days without added sugar". */
  without: string;
  symbol: SFSymbol;
  /**
   * The habit costs money, so Pro users can track money kept (brief, section 6).
   * Off for habits with no price, like added sugar or social media.
   */
  costs: boolean;
  pro?: boolean;
}

/** In the order the brief asks for. */
export const HABITS: Habit[] = [
  { id: 'sugar', title: 'No added sugar', without: 'added sugar', symbol: 'birthday.cake', costs: false },
  { id: 'alcohol', title: 'No alcohol', without: 'alcohol', symbol: 'wineglass', costs: true },
  { id: 'junk', title: 'No junk food', without: 'junk food', symbol: 'takeoutbag.and.cup.and.straw', costs: true },
  { id: 'social', title: 'No social media', without: 'social media', symbol: 'iphone', costs: false },
  { id: 'vaping', title: 'No vaping or smoking', without: 'vaping or smoking', symbol: 'smoke', costs: true },
  { id: 'custom', title: 'Something else', without: '', symbol: 'pencil', costs: true, pro: true },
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

/** Money kept only applies to habits that cost money. */
export function habitCosts(id: HabitId): boolean {
  return habitById(id).costs;
}
