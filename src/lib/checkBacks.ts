/**
 * "How's it going?" after a finished challenge (Dee, Dec 26 2026): one message
 * after a week and one after a month, only for people who said yes. Worked out
 * without touching the phone's notifications so it can be tested.
 */
import type { Challenge } from '@/store/types';
import { addDays, diffDays, type LocalDate } from './dates';

const AFTER_WEEK = 7;
const AFTER_MONTH = 30;
/** Early evening, when there's time to answer. */
const HOUR = 18;
/** iOS keeps 64 scheduled notifications per app, and reminders use up to 60. */
const MAX_SCHEDULED = 3;

export interface PlannedCheckBack {
  when: Date;
  title: string;
  body: string;
  challengeId: string;
}

/** The two days the messages come, for someone who says yes on `from`. */
export function checkBackDates(from: LocalDate): { week: LocalDate; month: LocalDate } {
  return { week: addDays(from, AFTER_WEEK), month: addDays(from, AFTER_MONTH) };
}

const sameHabit = (a: Challenge, b: Challenge) => a.habit === b.habit && (a.customLabel ?? '') === (b.customLabel ?? '');

export function planCheckBacks(all: Challenge[], active: Challenge[], now: Date): PlannedCheckBack[] {
  const out: PlannedCheckBack[] = [];
  for (const c of all) {
    // Back on the same habit already: the daily check-in asks instead.
    if (!c.checkBackFrom || active.some((a) => sameHabit(a, c))) continue;
    const length = c.remote ? c.remote.lengthDays : c.lengthDays;
    const { week, month } = checkBackDates(c.checkBackFrom);
    for (const [date, ago] of [
      [week, 'a week'],
      [month, 'a month'],
    ]) {
      const [y, m, d] = date.split('-').map(Number);
      const when = new Date(y, m - 1, d, HOUR, 0, 0, 0);
      if (when <= now) continue;
      out.push({
        when,
        title: 'How’s it going?',
        // Never names the habit: anyone can read a lock screen.
        body: `It’s been ${ago} since your ${length ? `${length}-day ` : ''}challenge. No rush to answer.`,
        challengeId: c.id,
      });
    }
  }
  return out.sort((a, b) => a.when.getTime() - b.when.getTime()).slice(0, MAX_SCHEDULED);
}

/** "a week", "3 weeks", "a month": how long since they said yes. */
export function sinceWords(from: LocalDate, today: LocalDate): string {
  const days = diffDays(from, today);
  if (days < 11) return 'a week';
  if (days < 26) return `${Math.round(days / 7)} weeks`;
  if (days < 45) return 'a month';
  return `${Math.round(days / 30)} months`;
}
