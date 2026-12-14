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

  const times = new Map<string, { hour: number; minute: number }>();
  for (const c of activeChallenges(state)) times.set(`${c.reminder.hour}:${c.reminder.minute}`, c.reminder);

  for (const t of times.values()) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Clean today?', body: "One tap adds today's link." },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: t.hour,
        minute: t.minute,
        channelId: 'checkin',
      },
    });
  }
}
