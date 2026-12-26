/**
 * The local reminders (brief, section 2), rescheduled whenever things change.
 * What to schedule is decided in reminderPlan.ts.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { viewChallenge } from '@/lib/challengeView';
import { planCheckBacks } from '@/lib/checkBacks';
import { addDays, deviceTimeZone, localDate } from '@/lib/dates';
import { planReminders } from '@/lib/reminderPlan';
import { activeChallenges, getState, onHoldIds } from '@/store/store';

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

let running: Promise<void> = Promise.resolve();

/** One run at a time: two at once could each add the same reminders. */
export function rescheduleReminders(): Promise<void> {
  running = running.catch(() => {}).then(reschedule);
  return running;
}

async function reschedule(): Promise<void> {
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

  const now = new Date();
  // A challenge on hold (Pro ended) can't be checked in, so it gets no reminders.
  const held = onHoldIds(state, now);
  await scheduleProNotes(now);
  await scheduleCheckBacks(now);
  const plan = planReminders({
    challenges: activeChallenges(state, now).filter((c) => !held.has(c.id)),
    settings: state.settings,
    today: localDate(now, deviceTimeZone()),
    now,
    daysAhead: DAYS_AHEAD,
    chainOf: (c) => viewChallenge(c, now).chain,
  });
  for (const { when, title, body } of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'checkin' },
    });
  }
}

/** "How's it going?" after a finished challenge, for people who said yes. */
async function scheduleCheckBacks(now: Date) {
  const state = getState();
  for (const { when, title, body, challengeId } of planCheckBacks(state.challenges, activeChallenges(state, now), now)) {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data: { url: `/check-back?id=${challengeId}` } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'checkin' },
    });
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
