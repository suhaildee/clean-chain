import { describe, expect, test } from '@jest/globals';

import {
  answerableDates,
  canCheckIn,
  canFreeze,
  Checkin,
  currentChain,
  dayNumber,
  daysLeft,
  endDate,
  groupChain,
  groupMilestonesNow,
  longestChain,
  moneySaved,
  newMilestones,
  cleanDaysToNextFreeze,
  freezesAvailable,
  holdsAsPauses,
  resolveDays,
  resolveGroupDays,
  totalCleanDays,
} from '../chain';
import { addDays, dateRange, diffDays, localDate } from '../dates';

const clean = (...dates: string[]): Checkin[] => dates.map((date) => ({ date, status: 'clean' }));
const cleanRange = (from: string, to: string) => clean(...dateRange(from, to));
const LDN = 'Europe/London';
const NY = 'America/New_York';
const TKY = 'Asia/Tokyo';

describe('dates', () => {
  test('local date follows the timezone', () => {
    const instant = new Date('2026-12-14T23:30:00Z');
    expect(localDate(instant, LDN)).toBe('2026-12-14');
    expect(localDate(instant, TKY)).toBe('2026-12-15');
    expect(localDate(instant, NY)).toBe('2026-12-14');
  });

  test('day arithmetic survives DST changes', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(diffDays('2026-10-24', '2026-10-26')).toBe(2);
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('challenge dates', () => {
  test('end date, day number and days left', () => {
    expect(endDate('2026-12-03', 30)).toBe('2027-01-01');
    expect(endDate('2026-12-03', null)).toBeNull();
    expect(dayNumber('2026-12-03', '2026-12-14')).toBe(12);
    expect(daysLeft('2026-12-03', 30, '2026-12-14')).toBe(18);
    expect(daysLeft('2026-12-03', null, '2026-12-14')).toBeNull();
  });
});

describe('personal chain', () => {
  const base = { startDate: '2026-12-01', lengthDays: 30, timeZone: LDN };

  test('counts consecutive clean days; today unanswered is pending', () => {
    const now = new Date('2026-12-05T20:00:00Z');
    const days = resolveDays({ ...base, now, checkins: cleanRange('2026-12-01', '2026-12-04') });
    expect(days.map((d) => d.state)).toEqual(['clean', 'clean', 'clean', 'clean', 'pending']);
    expect(currentChain(days)).toBe(4);
  });

  test('a slip resets the chain', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const checkins: Checkin[] = [
      ...clean('2026-12-01', '2026-12-02', '2026-12-03'),
      { date: '2026-12-04', status: 'slipped' },
      ...clean('2026-12-05', '2026-12-06'),
    ];
    const days = resolveDays({ ...base, now, checkins });
    expect(currentChain(days)).toBe(2);
    expect(longestChain(days)).toBe(3);
    expect(totalCleanDays(days)).toBe(5);
  });

  test('a missed day resets the chain', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const days = resolveDays({ ...base, now, checkins: clean('2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05') });
    expect(days[2].state).toBe('missed');
    expect(currentChain(days)).toBe(2);
  });

  test('a challenge that started mid-week counts from its own start', () => {
    const start = '2026-12-09'; // a Wednesday
    const now = new Date('2026-12-13T21:00:00Z'); // Sunday evening
    const days = resolveDays({ ...base, startDate: start, now, checkins: cleanRange(start, '2026-12-13') });
    expect(days).toHaveLength(5);
    expect(days[0].date).toBe(start);
    expect(currentChain(days)).toBe(5);
  });

  test('days after a challenge has ended are not counted', () => {
    const now = new Date('2026-12-20T12:00:00Z');
    const days = resolveDays({ ...base, lengthDays: 7, now, checkins: cleanRange('2026-12-01', '2026-12-07') });
    expect(days).toHaveLength(7);
    expect(currentChain(days)).toBe(7);
  });
});

describe('late check-in', () => {
  const base = { startDate: '2026-12-01', lengthDays: null, timeZone: LDN, checkins: cleanRange('2026-12-01', '2026-12-04') };

  test('yesterday is still open before noon', () => {
    const now = new Date('2026-12-06T11:59:00Z');
    expect(answerableDates({ ...base, now })).toEqual(['2026-12-06', '2026-12-05']);
    const days = resolveDays({ ...base, now });
    expect(days.slice(-2).map((d) => d.state)).toEqual(['pending', 'pending']);
    expect(currentChain(days)).toBe(4); // pending days don't break it
  });

  test('yesterday is missed from noon', () => {
    const now = new Date('2026-12-06T12:00:00Z');
    expect(answerableDates({ ...base, now })).toEqual(['2026-12-06']);
    expect(canCheckIn({ ...base, now }, '2026-12-05')).toBe(false);
    const days = resolveDays({ ...base, now });
    expect(days.find((d) => d.date === '2026-12-05')?.state).toBe('missed');
    expect(currentChain(days)).toBe(0);
  });

  test("noon is judged in the user's own timezone", () => {
    // 16:00 UTC is 11:00 in New York (still open) and 01:00 next day in Tokyo.
    const now = new Date('2026-12-06T16:00:00Z');
    expect(answerableDates({ ...base, timeZone: NY, now })).toEqual(['2026-12-06', '2026-12-05']);
    expect(answerableDates({ ...base, timeZone: TKY, now })).toEqual(['2026-12-07', '2026-12-06']);
  });

  test('the day before the start is never answerable', () => {
    const now = new Date('2026-12-01T09:00:00Z');
    expect(answerableDates({ ...base, now })).toEqual(['2026-12-01']);
  });

  test('a late check-in on the last day of a challenge still counts', () => {
    const now = new Date('2026-12-08T09:00:00Z');
    expect(answerableDates({ ...base, lengthDays: 7, now })).toEqual(['2026-12-07']);
  });
});

describe('chain freeze', () => {
  const base = { startDate: '2026-12-01', lengthDays: null, timeZone: LDN };
  const now = new Date('2026-12-06T20:00:00Z');
  const checkins = clean('2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06');

  test('a frozen day keeps the chain going without adding a link', () => {
    const days = resolveDays({ ...base, now, checkins, freezes: ['2026-12-03'] });
    expect(days[2].state).toBe('frozen');
    expect(currentChain(days)).toBe(5);
    expect(longestChain(days)).toBe(5);
  });

  test('one freeze earned per 7 clean days, up to the cap', () => {
    const week = clean('2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30');
    const d6 = resolveDays({ ...base, startDate: '2026-11-24', now, checkins: week.slice(0, 6) });
    expect(freezesAvailable(d6, [], 2)).toBe(0);
    expect(cleanDaysToNextFreeze(d6)).toBe(1);
    const days = resolveDays({ ...base, startDate: '2026-11-24', now, checkins: [...week, ...checkins] });
    // 12 clean days: one freeze earned.
    expect(freezesAvailable(days, [], 2)).toBe(1);
    expect(freezesAvailable(days, [], 0)).toBe(0);
    expect(cleanDaysToNextFreeze(days)).toBe(2);
  });

  test('only missed days can be frozen, and only with a freeze ready', () => {
    const week = clean('2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30');
    const days = resolveDays({ ...base, startDate: '2026-11-24', now, checkins: [...week, ...checkins] });
    expect(canFreeze(days, [], '2026-12-03', 2)).toBe(true);
    expect(canFreeze(days, [], '2026-12-02', 2)).toBe(false); // clean, not missed
    expect(canFreeze(days, ['2026-11-20'], '2026-12-03', 2)).toBe(false); // already spent
    const early = resolveDays({ ...base, now, checkins });
    expect(canFreeze(early, [], '2026-12-03', 2)).toBe(false); // only 5 clean days
  });
});

describe('money saved', () => {
  test('clean days times daily cost', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const days = resolveDays({
      startDate: '2026-12-01',
      lengthDays: null,
      timeZone: LDN,
      now,
      checkins: cleanRange('2026-12-01', '2026-12-05'),
    });
    expect(moneySaved(days, 8.5)).toBe(42.5);
    expect(moneySaved(days, null)).toBe(0);
  });
});

describe('group chain', () => {
  const start = '2026-12-01';

  test('counts days when every member was clean', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const members = [
      { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-06') },
      {
        joinedOn: start,
        timeZone: LDN,
        checkins: [
          ...cleanRange(start, '2026-12-02'),
          { date: '2026-12-03', status: 'slipped' as const },
          ...cleanRange('2026-12-04', '2026-12-06'),
        ],
      },
    ];
    expect(groupChain({ startDate: start, lengthDays: 30, members, now })).toBe(3);
  });

  test('waits for members who have not answered yet', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const members = [
      { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-06') },
      { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-05') },
    ];
    const days = resolveGroupDays({ startDate: start, lengthDays: 30, members, now });
    expect(days[days.length - 1].state).toBe('pending');
    expect(groupChain({ startDate: start, lengthDays: 30, members, now })).toBe(5);
  });

  test('members in different timezones', () => {
    // 2026-12-06 23:30 UTC: Tokyo is already on the 7th, New York still on the 6th.
    const now = new Date('2026-12-06T23:30:00Z');
    const members = [
      { joinedOn: start, timeZone: TKY, checkins: cleanRange(start, '2026-12-06') }, // 7th still open
      { joinedOn: start, timeZone: NY, checkins: cleanRange(start, '2026-12-06') },
    ];
    const days = resolveGroupDays({ startDate: start, lengthDays: 30, members, now });
    expect(days[days.length - 1]).toEqual({ date: '2026-12-07', state: 'pending' });
    expect(groupChain({ startDate: start, lengthDays: 30, members, now })).toBe(6);
  });

  test('a member who joined late only counts from their join date', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const members = [
      { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-06') },
      { joinedOn: '2026-12-04', timeZone: LDN, checkins: cleanRange('2026-12-04', '2026-12-06') },
    ];
    expect(groupChain({ startDate: start, lengthDays: 30, members, now })).toBe(6);
  });

  test('a missed day by one member breaks the group chain, a freeze protects it', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const a = { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-06') };
    const b = { joinedOn: start, timeZone: LDN, checkins: clean('2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06') };
    expect(groupChain({ startDate: start, lengthDays: 30, members: [a, b], now })).toBe(3);
    expect(groupChain({ startDate: start, lengthDays: 30, members: [a, { ...b, freezes: ['2026-12-03'] }], now })).toBe(6);
  });

  test('a member who left only counts before the day they left', () => {
    const now = new Date('2026-12-06T20:00:00Z');
    const a = { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-06') };
    // b was clean until the 3rd, then left on the 4th and stopped answering.
    const b = { joinedOn: start, timeZone: LDN, leftOn: '2026-12-04', checkins: cleanRange(start, '2026-12-03') };
    expect(groupChain({ startDate: start, lengthDays: 30, members: [a, b], now })).toBe(6);
    // Without leaving, b's first missed day (the 4th) would have broken it.
    expect(groupChain({ startDate: start, lengthDays: 30, members: [a, { ...b, leftOn: null }], now })).toBe(1); // the 5th; b's 6th is still open
  });

  test('a member who misses 2 days in a row is paused: the first miss breaks, later ones do not', () => {
    const now = new Date('2026-12-08T20:00:00Z');
    const a = { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-08') };
    const b = { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-03') }; // misses from the 4th
    const days = resolveGroupDays({ startDate: start, lengthDays: 30, members: [a, b], now });
    expect(days.find((d) => d.date === '2026-12-04')?.state).toBe('missed');
    expect(groupChain({ startDate: start, lengthDays: 30, members: [a, b], now })).toBe(3); // 5th to 7th; b's 8th still open
    // b checks in again on the 8th: counted again from then.
    const back = { ...b, checkins: [...b.checkins, { date: '2026-12-08', status: 'clean' as const }] };
    expect(groupChain({ startDate: start, lengthDays: 30, members: [a, back], now })).toBe(4);
  });
});

describe('milestones', () => {
  const base = { startDate: '2026-12-01', timeZone: LDN };

  test('reaching 7 days', () => {
    const now = new Date('2026-12-07T20:00:00Z');
    const before = resolveDays({ ...base, lengthDays: 30, now, checkins: cleanRange('2026-12-01', '2026-12-06') });
    const after = resolveDays({ ...base, lengthDays: 30, now, checkins: cleanRange('2026-12-01', '2026-12-07') });
    expect(newMilestones(before, after, { lengthDays: 30 })).toEqual([{ kind: 'chain', value: 7 }]);
  });

  test('finishing a challenge and money milestones', () => {
    const now = new Date('2026-12-07T20:00:00Z');
    const before = resolveDays({ ...base, lengthDays: 7, now, checkins: cleanRange('2026-12-01', '2026-12-06') });
    const after = resolveDays({ ...base, lengthDays: 7, now, checkins: cleanRange('2026-12-01', '2026-12-07') });
    expect(newMilestones(before, after, { lengthDays: 7, dailyCost: 8, moneyOn: true })).toEqual([
      { kind: 'money', value: 50 },
      { kind: 'complete', value: 7 },
      { kind: 'chain', value: 7 },
    ]);
  });

  test('no money milestones when money saved is off', () => {
    const now = new Date('2026-12-07T20:00:00Z');
    const before = resolveDays({ ...base, lengthDays: null, now, checkins: cleanRange('2026-12-01', '2026-12-06') });
    const after = resolveDays({ ...base, lengthDays: null, now, checkins: cleanRange('2026-12-01', '2026-12-07') });
    expect(newMilestones(before, after, { lengthDays: null, dailyCost: 8, moneyOn: false })).toEqual([{ kind: 'chain', value: 7 }]);
  });
});

describe('group milestones', () => {
  const day = (date: string, state: 'clean' | 'missed' | 'frozen' | 'pending') => ({ date, state });
  const run = (n: number, state: 'clean' | 'frozen' = 'clean') =>
    dateRange('2026-12-01', addDays('2026-12-01', n - 1)).map((d) => day(d, state));

  test('chain milestones up to the current group chain, biggest first', () => {
    expect(groupMilestonesNow(run(15), null)).toEqual([
      { kind: 'group_chain', value: 14 },
      { kind: 'group_chain', value: 7 },
    ]);
    expect(groupMilestonesNow(run(6), null)).toEqual([]);
  });

  test('finishing needs every day clean or frozen', () => {
    const done = run(7);
    expect(groupMilestonesNow(done, 7)[0]).toEqual({ kind: 'group_complete', value: 7 });
    const broken = [...run(6), day('2026-12-07', 'missed')];
    expect(groupMilestonesNow(broken, 7)).toEqual([]);
    const notYet = [...run(6), day('2026-12-07', 'pending')];
    expect(groupMilestonesNow(notYet, 7)).toEqual([]);
  });
});

describe('pause (Pro)', () => {
  const base = { startDate: '2026-12-01', lengthDays: 30, timeZone: LDN };

  test('paused days neither count nor break the chain', () => {
    const now = new Date('2026-12-08T20:00:00Z');
    const checkins = [...cleanRange('2026-12-01', '2026-12-03'), ...cleanRange('2026-12-07', '2026-12-08')];
    const days = resolveDays({ ...base, now, checkins, pauses: [{ from: '2026-12-04', to: '2026-12-06' }] });
    expect(days.slice(3, 6).map((d) => d.state)).toEqual(['paused', 'paused', 'paused']);
    expect(currentChain(days)).toBe(5);
    expect(longestChain(days)).toBe(5);
    expect(totalCleanDays(days)).toBe(5);
  });

  test('a paused day cannot be checked in', () => {
    const now = new Date('2026-12-05T09:00:00Z');
    expect(answerableDates({ ...base, now, pauses: [{ from: '2026-12-04', to: '2026-12-05' }] })).toEqual([]);
  });
});

describe('when Pro ends', () => {
  const start = '2026-12-01';
  const now = new Date('2026-12-20T20:00:00Z');

  test('freezes earned before Pro ended stay; later clean days earn none', () => {
    const days = resolveDays({ startDate: start, lengthDays: null, timeZone: LDN, now, checkins: cleanRange(start, '2026-12-19') });
    // 19 clean days: 2 freezes with Pro.
    expect(freezesAvailable(days, [], 3)).toBe(2);
    // Pro ended on the 8th: only the 7 clean days before it count.
    expect(freezesAvailable(days, [], 3, '2026-12-08')).toBe(1);
    expect(freezesAvailable(days, ['2026-12-10'], 3, '2026-12-08')).toBe(0);
    // Never had Pro.
    expect(freezesAvailable(days, [], 0, null)).toBe(0);
  });

  test('a member on hold is left out of the group chain, not counted as missing', () => {
    const members = [
      { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-20') },
      { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-09'), holds: [{ from: '2026-12-10', to: null }] },
    ];
    expect(groupChain({ startDate: start, lengthDays: null, members, now })).toBe(20);
  });

  test('back from hold: the hold days neither count nor break the chain', () => {
    const members = [
      { joinedOn: start, timeZone: LDN, checkins: cleanRange(start, '2026-12-20') },
      {
        joinedOn: start,
        timeZone: LDN,
        checkins: [...cleanRange(start, '2026-12-09'), ...cleanRange('2026-12-15', '2026-12-20')],
        holds: [{ from: '2026-12-10', to: '2026-12-14' }],
      },
    ];
    expect(groupChain({ startDate: start, lengthDays: null, members, now })).toBe(20);
    const mine = resolveDays({
      startDate: start,
      lengthDays: null,
      timeZone: LDN,
      now,
      checkins: members[1].checkins,
      pauses: holdsAsPauses(members[1].holds),
    });
    expect(currentChain(mine)).toBe(15);
  });
});
