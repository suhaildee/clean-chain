import type { SFSymbol } from 'expo-symbols';

/**
 * 'vaping' is the old combined "vaping or smoking" habit. It stays so existing
 * challenges keep working, but new ones pick 'smoking' or 'vape' (Dee, Dec 17 2026).
 */
export type HabitId = 'sugar' | 'alcohol' | 'junk' | 'social' | 'smoking' | 'vape' | 'vaping' | 'custom';

/** How people think about what a habit costs: cigarettes by the day, a vape by the week. */
export type SpendPeriod = 'day' | 'week' | 'month';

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
  /** The period people usually think in when they say what it costs. */
  spendPeriod?: SpendPeriod;
  pro?: boolean;
  /** Kept for existing challenges, not offered for new ones. */
  legacy?: boolean;
}

/** In the order the brief asks for. */
export const HABITS: Habit[] = [
  { id: 'sugar', title: 'No added sugar', without: 'added sugar', symbol: 'birthday.cake', costs: false },
  { id: 'alcohol', title: 'No alcohol', without: 'alcohol', symbol: 'wineglass', costs: true, spendPeriod: 'week' },
  { id: 'junk', title: 'No junk food', without: 'junk food', symbol: 'takeoutbag.and.cup.and.straw', costs: true },
  { id: 'social', title: 'No social media', without: 'social media', symbol: 'iphone', costs: false },
  { id: 'smoking', title: 'No smoking', without: 'smoking', symbol: 'smoke', costs: true, spendPeriod: 'day' },
  { id: 'vape', title: 'No vaping', without: 'vaping', symbol: 'cloud', costs: true, spendPeriod: 'week' },
  { id: 'vaping', title: 'No vaping or smoking', without: 'vaping or smoking', symbol: 'smoke', costs: true, legacy: true },
  { id: 'custom', title: 'Something else', without: '', symbol: 'pencil', costs: true, pro: true },
];

/** The habits offered when starting a new challenge. */
export const PICKER_HABITS = HABITS.filter((h) => !h.legacy);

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

export function defaultSpendPeriod(id: HabitId): SpendPeriod {
  return habitById(id).spendPeriod ?? 'day';
}

/** Money kept only applies to habits that cost money. */
export function habitCosts(id: HabitId): boolean {
  return habitById(id).costs;
}
