import { describe, expect, test } from '@jest/globals';

import type { Challenge, Settings } from '@/store/types';
import { planReminders, reminderTimes, suggestReminder } from '../reminderPlan';

const at = (hour: number, minute = 0) => ({ hour, minute });
const settings: Settings = {
  showSlipsToGroup: false,
  allowNameOnFriendCards: false,
  alcoholNoticeSeen: false,
  isPro: false,
  remindersOn: true,
};
const challenge = (patch: Partial<Challenge> = {}): Challenge => ({
  id: 'a',
  habit: 'sugar',
  customLabel: null,
  why: null,
  lengthDays: 30,
  startDate: '2026-12-12',
  dailyCost: null,
  moneyOn: false,
  reminder: at(21),
  reminders: [at(21)],
  timeZone: 'UTC',
  checkins: [],
  freezes: [],
  createdAt: '2026-12-12T00:00:00Z',
  endedAt: null,
  ...patch,
});
const plan = (challenges: Challenge[], daysAhead = 1, s = settings, now = new Date(2026, 11, 23, 9, 0)) =>
  planReminders({ challenges, settings: s, today: '2026-12-23', now, daysAhead, chainOf: () => 12 });
const times = (p: ReturnType<typeof plan>) => p.map((x) => `${x.when.getHours()}:${String(x.when.getMinutes()).padStart(2, '0')}`);

describe('reminder times', () => {
  test('challenges from before the list keep the daily and evening reminders', () => {
    const old = challenge({ reminders: undefined });
    expect(reminderTimes(old, settings)).toEqual([at(21), at(21, 30)]);
    expect(reminderTimes(old, { ...settings, eveningTime: at(22, 15) })).toEqual([at(21), at(22, 15)]);
    expect(reminderTimes(old, { ...settings, eveningReminder: false })).toEqual([at(21)]);
    expect(reminderTimes({ ...old, eveningOn: false }, settings)).toEqual([at(21)]);
    // The evening one never came before the daily one.
    expect(reminderTimes({ ...old, reminder: at(22) }, settings)).toEqual([at(22)]);
  });

  test('a new time is one that is not already there', () => {
    expect(suggestReminder([at(21)])).toEqual(at(12, 30));
    expect(suggestReminder([at(21), at(12, 30), at(18)])).toEqual(at(8, 30));
  });
});

describe('planned reminders', () => {
  test('each time once a day, in order, and doubles only once', () => {
    expect(times(plan([challenge({ reminders: [at(21), at(12, 30), at(21)] })]))).toEqual(['12:30', '21:00']);
  });

  test('none is allowed, and passed times are skipped', () => {
    expect(plan([challenge({ reminders: [] })])).toEqual([]);
    expect(times(plan([challenge({ reminders: [at(8), at(21)] })]))).toEqual(['21:00']);
  });

  test('an answered day stays quiet, the next day does not', () => {
    const p = plan([challenge({ reminders: [at(12), at(21)], checkins: [{ date: '2026-12-23', status: 'clean' }] })], 2);
    expect(p.map((x) => x.when.getDate())).toEqual([24, 24]);
  });

  test('the last of several has the calm words; a single one asks', () => {
    expect(plan([challenge()])[0].title).toBe('Clean today?');
    const two = plan([challenge({ reminders: [at(12), at(21)] })]);
    expect(two.map((x) => x.title)).toEqual(['Clean today?', 'Your 12-day chain is waiting']);
  });

  test('challenges at the same time share one reminder', () => {
    const p = plan([challenge(), challenge({ id: 'b', reminders: [at(12), at(21)] })]);
    expect(times(p)).toEqual(['12:00', '21:00']);
    expect(p[1].title).toBe('Clean today?');
  });

  test("the group's words come on its last reminder", () => {
    const remote = { eveningMessage: 'Nearly there, team' } as Challenge['remote'];
    const p = plan([challenge({ remote, reminders: [at(12), at(21)] })]);
    expect(p.map((x) => x.body)).toEqual(["One tap adds today's link.", 'Nearly there, team']);
  });

  test('stops at the last day and stays under the iOS limit', () => {
    expect(plan([challenge({ lengthDays: 13 })], 7)).toHaveLength(2);
    const many = Array.from({ length: 5 }, (_, i) => challenge({ id: String(i), reminders: [at(10, i), at(12, i), at(18, i), at(21, i)] }));
    expect(plan(many, 7)).toHaveLength(60);
  });
});
