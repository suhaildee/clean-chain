/**
 * The daily local reminder (brief, section 2). One notification per distinct
 * check-in time across active challenges, rescheduled whenever things change.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { endDate, isPaused } from '@/lib/chain';
import { viewChallenge } from '@/lib/challengeView';
import { addDays, deviceTimeZone, localDate } from '@/lib/dates';
import { activeChallenges, getState, onHoldIds } from '@/store/store';

/** Reminders are scheduled a week ahead and refreshed whenever the app opens. */
const DAYS_AHEAD = 7;

/**
 * The evening reminder (brief, section 4): one gentle nudge late in the day,
 * only while today is still unanswered, at a time each person picks.
 */
export const EVENING = { hour: 21, minute: 30 };

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function notificationsAllowed(): Promise<boolean> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

export async function askForNotifications(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return next.granted;
}

export async function rescheduleReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const state = getState();
  if (!state.settings.remindersOn) return;
  if (!(await notificationsAllowed())) return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('checkin', {
      name: 'Daily check-in',
      // eslint-disable-next-line import/namespace -- re-exported enum the plugin can't follow
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  // One reminder per time a day, for the next week. A day is skipped once
  // every challenge at that time is answered (brief, section 5b), and a Pro
  // custom message is used when it's the only challenge at that time.
  const now = new Date();
  const tz = deviceTimeZone();
  const today = localDate(now, tz);
  // A challenge on hold (Pro ended) can't be checked in, so it gets no reminders.
  const held = onHoldIds(state, now);
  const active = activeChallenges(state, now).filter((c) => !held.has(c.id));
  await scheduleProNotes(now);
  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    const date = addDays(today, offset);
    const byTime = new Map<string, { t: { hour: number; minute: number }; messages: (string | null)[] }>();
    for (const c of active) {
      if (c.checkins.some((x) => x.date === date)) continue;
      if (isPaused(date, c.pauses)) continue;
      const end = endDate(c.startDate, c.lengthDays);
      if (date < c.startDate || (end != null && date > end)) continue;
      const key = `${c.reminder.hour}:${c.reminder.minute}`;
      const entry = byTime.get(key) ?? { t: c.reminder, messages: [] };
      entry.messages.push(state.settings.isPro ? c.reminderMessage?.trim() || null : null);
      byTime.set(key, entry);
    }
    // Evening reminder, at your own time, for challenges that still need
    // that day's answer and have it switched on. Never before the day's
    // normal reminder for those challenges.
    if (state.settings.eveningReminder !== false) {
      const pending = active.filter(
        (c) =>
          c.eveningOn !== false &&
          !c.checkins.some((x) => x.date === date) &&
          !isPaused(date, c.pauses) &&
          date >= c.startDate &&
          (endDate(c.startDate, c.lengthDays) ?? date) >= date,
      );
      const t = state.settings.eveningTime ?? EVENING;
      const mins = t.hour * 60 + t.minute;
      const latestNormal = Math.max(-1, ...pending.map((c) => c.reminder.hour * 60 + c.reminder.minute));
      const [y, m, d] = date.split('-').map(Number);
      const when = new Date(y, m - 1, d, t.hour, t.minute, 0, 0);
      if (pending.length > 0 && when > now && mins > latestNormal) {
        // Today we know the chain; later days we don't yet, so no number.
        const chain = offset === 0 ? Math.max(0, ...pending.map((c) => viewChallenge(c, now).chain)) : 0;
        // A group's own words, when it's the only one waiting.
        const groupWords = pending.length === 1 ? pending[0].remote?.eveningMessage?.trim() || null : null;
        await Notifications.scheduleNotificationAsync({
          content: {
            title: chain > 1 ? `Your ${chain}-day chain is waiting` : "Today's link is still open",
            body: groupWords ?? 'No rush. You can answer until noon tomorrow.',
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'checkin' },
        });
      }
    }
    for (const { t, messages } of byTime.values()) {
      const [y, m, d] = date.split('-').map(Number);
      const when = new Date(y, m - 1, d, t.hour, t.minute, 0, 0);
      if (when <= now) continue;
      const custom = messages.length === 1 ? messages[0] : null;
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Clean today?', body: custom ?? "One tap adds today's link." },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'checkin' },
      });
    }
  }
}

/** Days before Pro runs out (without renewing) for the one gentle heads-up. */
const HEADS_UP_DAYS = 3;
/** Days after Pro ended for the one "welcome back" note. */
const WELCOME_BACK_DAYS = 14;

/**
 * When Pro ends (brief, section 6): one note 3 days before, if it won't renew,
 * and one friendly "welcome back" two weeks after. Nothing more.
 */
async function scheduleProNotes(now: Date) {
  const s = getState().settings;
  if (s.testPro) return;
  if (s.isPro && s.proExpiresAt && s.proWillRenew === false) {
    const when = new Date(new Date(s.proExpiresAt).getTime() - HEADS_UP_DAYS * 86400000);
    when.setHours(10, 0, 0, 0);
    if (when > now) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Pro ends in 3 days',
          body: 'Your chains, history and money kept all stay. Extra groups go on hold until you renew.',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'checkin' },
      });
    }
  }
  if (!s.isPro && s.proEndedOn) {
    const [y, m, d] = addDays(s.proEndedOn, WELCOME_BACK_DAYS).split('-').map(Number);
    const when = new Date(y, m - 1, d, 18, 0, 0, 0);
    if (when > now) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Your chains are still here',
          body: 'Pick up Pro again any time. There’s a welcome-back offer waiting.',
          data: { url: '/paywall?reason=welcome' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'checkin' },
      });
    }
  }
}
