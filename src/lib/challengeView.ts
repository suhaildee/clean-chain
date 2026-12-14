/** Everything a screen needs to show one challenge, computed from the store. */
import {
  answerableDates,
  canFreeze,
  currentChain,
  dayNumber,
  daysLeft,
  Day,
  longestChain,
  moneySaved,
  resolveDays,
  totalCleanDays,
} from './chain';
import { addDays, localDate, LocalDate } from './dates';
import { habitTitle } from './habits';

import type { Challenge } from '@/store/types';

export interface ChallengeView {
  c: Challenge;
  title: string;
  today: LocalDate;
  days: Day[];
  chain: number;
  longest: number;
  cleanDays: number;
  money: number;
  dayNo: number;
  left: number | null;
  /** Dates still waiting for an answer, oldest first (yesterday before today). */
  toAnswer: LocalDate[];
  todayAnswered: boolean;
  /** Yesterday, if it was missed and a freeze could protect it. */
  freezable: LocalDate | null;
  /** 0 to 1 through the challenge (0 when open-ended). */
  progress: number;
}

export function viewChallenge(c: Challenge, now: Date): ChallengeView {
  const today = localDate(now, c.timeZone);
  const days = resolveDays({ ...c, now });
  const answered = new Set(c.checkins.map((x) => x.date));
  const toAnswer = answerableDates({ ...c, now })
    .filter((d) => !answered.has(d))
    .sort();
  const yesterday = addDays(today, -1);
  const dayNo = Math.max(1, dayNumber(c.startDate, today));
  return {
    c,
    title: habitTitle(c.habit, c.customLabel),
    today,
    days,
    chain: currentChain(days),
    longest: longestChain(days),
    cleanDays: totalCleanDays(days),
    money: c.moneyOn ? moneySaved(days, c.dailyCost) : 0,
    dayNo: c.lengthDays ? Math.min(dayNo, c.lengthDays) : dayNo,
    left: daysLeft(c.startDate, c.lengthDays, today),
    toAnswer,
    todayAnswered: answered.has(today),
    freezable: canFreeze(days, c.freezes, yesterday) ? yesterday : null,
    progress: c.lengthDays ? Math.min(1, dayNo / c.lengthDays) : 0,
  };
}
