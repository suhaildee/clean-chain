/**
 * Which reminders to schedule, worked out without touching the phone's
 * notifications so it can be tested. Each challenge has its own list of times
 * (Dee, Dec 23 2026); every one of them stays quiet once that day is answered.
 */
import { endDate, isPaused } from '@/lib/chain';
import { addDays, LocalDate } from '@/lib/dates';
import type { Challenge, ReminderTime, Settings } from '@/store/types';

/** Reminder times a challenge can have in a day. */
export const MAX_REMINDERS = 4;
/** iOS keeps 64 scheduled notifications per app; the rest is left for other notes. */
const MAX_SCHEDULED = 60;
/** When the evening reminder came before each challenge had its own list. */
const OLD_EVENING: ReminderTime = { hour: 21, minute: 30 };

const mins = (t: ReminderTime) => t.hour * 60 + t.minute;

/**
 * A challenge's reminder times, in the order they were added. Challenges from
 * before the list existed keep their daily reminder and, if it was on, the
 * evening one (which never came before the daily one).
 */
export function reminderTimes(c: Challenge, s: Settings): ReminderTime[] {
  if (c.reminders) return c.reminders;
  const evening = s.eveningTime ?? OLD_EVENING;
  const hasEvening = s.eveningReminder !== false && c.eveningOn !== false && mins(evening) > mins(c.reminder);
  return hasEvening ? [c.reminder, evening] : [c.reminder];
}

/** A sensible next time to offer: the first of these that isn't near one already picked. */
export function suggestReminder(times: ReminderTime[]): ReminderTime {
  const options = [
    { hour: 12, minute: 30 },
    { hour: 18, minute: 0 },
    { hour: 21, minute: 30 },
    { hour: 8, minute: 30 },
    { hour: 15, minute: 0 },
  ];
  return options.find((o) => times.every((t) => Math.abs(mins(t) - mins(o)) >= 60)) ?? options[0];
}

export interface PlannedReminder {
  when: Date;
  title: string;
  body: string;
}

export function planReminders(input: {
  /** Active challenges that can be answered (none on hold). */
  challenges: Challenge[];
  settings: Settings;
  today: LocalDate;
  now: Date;
  daysAhead: number;
  chainOf: (c: Challenge) => number;
}): PlannedReminder[] {
  const { challenges, settings, today, now, daysAhead, chainOf } = input;
  const out: PlannedReminder[] = [];
  for (let offset = 0; offset < daysAhead; offset++) {
    const date = addDays(today, offset);
    const [y, m, d] = date.split('-').map(Number);
    // Challenges that share a time share one notification.
    const byTime = new Map<number, { c: Challenge; last: boolean; only: boolean }[]>();
    for (const c of challenges) {
      if (c.checkins.some((x) => x.date === date) || isPaused(date, c.pauses)) continue;
      const end = endDate(c.startDate, c.lengthDays);
      if (date < c.startDate || (end != null && date > end)) continue;
      const times = [...new Set(reminderTimes(c, settings).map(mins))].sort((a, b) => a - b);
      times.forEach((t, i) => {
        const at = byTime.get(t) ?? [];
        at.push({ c, last: i === times.length - 1, only: times.length === 1 });
        byTime.set(t, at);
      });
    }
    for (const [t, at] of byTime) {
      const when = new Date(y, m - 1, d, Math.floor(t / 60), t % 60, 0, 0);
      if (when <= now) continue;
      const one = at.length === 1 ? at[0] : null;
      // Your own words (Pro), and on the day's last reminder the group's.
      const own = one && settings.isPro ? one.c.reminderMessage?.trim() || null : null;
      const group = one?.last ? one.c.remote?.eveningMessage?.trim() || null : null;
      if (at.every((x) => x.last && !x.only)) {
        // Today we know the chain; later days we don't yet, so no number.
        const chain = offset === 0 ? Math.max(0, ...at.map((x) => chainOf(x.c))) : 0;
        out.push({
          when,
          title: chain > 1 ? `Your ${chain}-day chain is waiting` : "Today's link is still open",
          body: group ?? own ?? 'No rush. You can answer until noon tomorrow.',
        });
      } else {
        out.push({ when, title: 'Clean today?', body: own ?? group ?? "One tap adds today's link." });
      }
    }
  }
  return out.sort((a, b) => a.when.getTime() - b.when.getTime()).slice(0, MAX_SCHEDULED);
}
