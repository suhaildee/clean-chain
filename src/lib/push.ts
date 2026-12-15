/**
 * Expo push token for "a friend joined" and cheers. Needs an EAS project ID
 * (set by `eas init` in app.json under extra.eas.projectId).
 */
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

import { savePushToken } from './groups';
import { notificationsAllowed } from './reminders';

export async function registerForPush(): Promise<void> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return;
  if (!(await notificationsAllowed())) return;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  await savePushToken(data);
}
