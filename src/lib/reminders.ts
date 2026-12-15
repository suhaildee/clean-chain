/**
 * The daily local reminder (brief, section 2). One notification per distinct
 * check-in time across active challenges, rescheduled whenever things change.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { activeChallenges, getState } from '@/store/store';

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

  // One reminder per time. A Pro custom message is used when it's the only
  // challenge at that time.
  const times = new Map<string, { t: { hour: number; minute: number }; messages: (string | null)[] }>();
  for (const c of activeChallenges(state)) {
    const key = `${c.reminder.hour}:${c.reminder.minute}`;
    const entry = times.get(key) ?? { t: c.reminder, messages: [] };
    entry.messages.push(state.settings.isPro ? c.reminderMessage?.trim() || null : null);
    times.set(key, entry);
  }

  for (const { t, messages } of times.values()) {
    const custom = messages.length === 1 ? messages[0] : null;
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Clean today?', body: custom ?? "One tap adds today's link." },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: t.hour,
        minute: t.minute,
        channelId: 'checkin',
      },
    });
  }
}
