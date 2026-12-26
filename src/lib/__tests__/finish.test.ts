import { beforeEach, describe, expect, jest, test } from '@jest/globals';

import { currentChain, resolveDays } from '../chain';
import { checkBackDates, planCheckBacks, sinceWords } from '../checkBacks';
import { addDays, dateRange } from '../dates';
import { chainRun, chainRunSize } from '../glowScenes';
import type { Challenge } from '@/store/types';

jest.mock('expo-sqlite/kv-store', () => ({ Storage: { getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {} } }));

// eslint-disable-next-line import/first -- after the storage mock
import { createChallenge, deleteAllData, extendChallenge, getState, checkIn, setCheckBack } from '@/store/store';

const draft = {
  habit: 'alcohol' as const,
  customLabel: null,
  why: null,
  lengthDays: 7,
  dailyCost: null,
  moneyOn: false,
  reminder: { hour: 21, minute: 0 },
};
const noon = (d: string, h = 15) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`);
const START = '2026-12-01';

/** A finished 7-day challenge, every day clean. */
function finished(): Challenge {
  const c = createChallenge(draft, noon(START));
  for (const d of dateRange(START, addDays(START, 6))) checkIn(c.id, d, 'clean', noon(d));
  return getState().challenges.find((x) => x.id === c.id)!;
}
const chainOn = (id: string, now: Date) => currentChain(resolveDays({ ...getState().challenges.find((x) => x.id === id)!, now }));
const get = (id: string) => getState().challenges.find((x) => x.id === id)!;

beforeEach(() => deleteAllData());

describe('keep my chain going', () => {
  test('the day after the end, the chain carries on', () => {
    const c = finished();
    extendChallenge(c.id, 7, noon('2026-12-08'));
    expect(get(c.id)).toMatchObject({ lengthDays: 14, finishSeen: false });
    expect(get(c.id).pauses).toBeUndefined();
    checkIn(c.id, '2026-12-08', 'clean', noon('2026-12-08'));
    expect(chainOn(c.id, noon('2026-12-08'))).toBe(8);
  });

  test('days later, the days in between neither count nor break it', () => {
    const c = finished();
    setCheckBack(c.id, '2026-12-08');
    extendChallenge(c.id, 7, noon('2026-12-11'));
    expect(chainOn(c.id, noon('2026-12-11'))).toBe(7);
    // Seven full days from today: the 11th to the 17th.
    expect(addDays(START, get(c.id).lengthDays! - 1)).toBe('2026-12-17');
    expect(get(c.id).checkBackFrom).toBeUndefined();
    checkIn(c.id, '2026-12-11', 'clean', noon('2026-12-11'));
    expect(chainOn(c.id, noon('2026-12-11'))).toBe(8);
  });

  test('no end date', () => {
    const c = finished();
    extendChallenge(c.id, null, noon('2026-12-08'));
    expect(get(c.id).lengthDays).toBeNull();
  });
});

describe('how’s it going?', () => {
  test('only for people who said yes: a week and a month later, at 6 PM', () => {
    const c = finished();
    expect(planCheckBacks([c], [], noon('2026-12-08'))).toEqual([]);
    setCheckBack(c.id, '2026-12-08');
    const plan = planCheckBacks([get(c.id)], [], noon('2026-12-08'));
    expect(plan.map((p) => p.when)).toEqual([new Date(2026, 11, 15, 18), new Date(2027, 0, 7, 18)]);
    expect(checkBackDates('2026-12-08')).toEqual({ week: '2026-12-15', month: '2027-01-07' });
    // The lock screen never names the habit.
    for (const p of plan) expect(`${p.title} ${p.body}`).not.toMatch(/alcohol/i);
    expect(planCheckBacks([get(c.id)], [], noon('2026-12-20'))).toHaveLength(1);
  });

  test('quiet once the same habit is running again', () => {
    const c = finished();
    setCheckBack(c.id, '2026-12-08');
    const again = createChallenge(draft, noon('2026-12-09'));
    expect(planCheckBacks(getState().challenges, [again], noon('2026-12-09'))).toEqual([]);
  });

  test('says how long it has been', () => {
    expect(['2026-12-15', '2026-12-29', '2027-01-07', '2027-02-08'].map((d) => sinceWords('2026-12-08', d))).toEqual([
      'a week',
      '3 weeks',
      'a month',
      '2 months',
    ]);
  });
});

describe('the finished chain lighting up', () => {
  test('draws for any length and kind, with a place for the link that waits', () => {
    for (const kind of ['finish', 'next', 'calm'] as const)
      for (const n of [0, 1, 7, 30, 365]) {
        const scene = chainRun(n, 411, kind);
        expect(scene.layers.length).toBeGreaterThanOrEqual(kind === 'next' || n > 0 ? 1 : 0);
        expect(JSON.stringify(scene)).not.toMatch(/null|NaN/);
        expect(scene.layers.some((l) => l.nm === 'waiting')).toBe(kind === 'next');
      }
    expect(chainRunSize(30, 411, 'finish')).toMatchObject({ shown: 30, rows: 3 });
    expect(chainRunSize(33, 411, 'next')).toMatchObject({ shown: 32, rows: 3 });
  });
});
