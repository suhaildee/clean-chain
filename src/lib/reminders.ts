/**
 * The daily local reminder (brief, section 2). One notification per distinct
 * check-in time across active challenges, rescheduled whenever things change.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { endDate, isPaused } from '@/lib/chain';
import { addDays, deviceTimeZone, localDate } from '@/lib/dates';
import { activeChallenges, getState } from '@/store/store';

/** Reminders are scheduled a week ahead and refreshed whenever the app opens. */
const DAYS_AHEAD = 7;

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
  const active = activeChallenges(state, now);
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
