import type { Checkin } from '@/lib/chain';
import type { LocalDate } from '@/lib/dates';
import type { HabitId } from '@/lib/habits';

export interface ReminderTime {
  hour: number;
  minute: number;
}

/** A challenge kept on the phone (solo mode). Group challenges arrive in week 2. */
export interface Challenge {
  id: string;
  habit: HabitId;
  customLabel: string | null;
  why: string | null;
  /** null = open-ended. */
  lengthDays: number | null;
  startDate: LocalDate;
  /** What the user usually spends per day, for money saved. */
  dailyCost: number | null;
  moneyOn: boolean;
  reminder: ReminderTime;
  timeZone: string;
  checkins: Checkin[];
  freezes: LocalDate[];
  createdAt: string;
  /** Set when the user ends or deletes an open-ended challenge early. */
  endedAt: string | null;
}

export interface Settings {
  /** Brief, section 4: slips stay private by default. */
  showSlipsToGroup: boolean;
  alcoholNoticeSeen: boolean;
  /** Set once RevenueCat is wired up (week 3). A dev toggle in Settings for now. */
  isPro: boolean;
  remindersOn: boolean;
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  displayName: string | null;
  challenges: Challenge[];
  settings: Settings;
  /** Milestones already celebrated, as "challengeId:kind:value". */
  celebrated: string[];
}

export const initialState: AppState = {
  version: 1,
  onboarded: false,
  displayName: null,
  challenges: [],
  settings: { showSlipsToGroup: false, alcoholNoticeSeen: false, isPro: false, remindersOn: true },
  celebrated: [],
};
