import { describe, expect, it } from '@jest/globals';

import type { Day } from '../chain';
import { couldBuy, healthInfo, healthProgress, monthGrid, moneyOverTime, sample, shiftMonth } from '../insights';

describe('calendar heatmap', () => {
  it('lays out a month Monday first with each day state', () => {
    const days: Day[] = [
      { date: '2026-12-01', state: 'clean' },
      { date: '2026-12-02', state: 'slipped' },
    ];
    const weeks = monthGrid('2026-12', days, '2026-12-02');
    // 1 Dec 2026 is a Tuesday, so one padding cell first.
    expect(weeks[0][0].date).toBeNull();
    expect(weeks[0][1]).toEqual({ date: '2026-12-01', day: 1, state: 'clean', today: false });
    expect(weeks[0][2].today).toBe(true);
    expect(weeks.flat().filter((c) => c.date).length).toBe(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('moves between months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });
});

describe('money over time', () => {
  it('adds the daily amount on clean days only', () => {
    const days: Day[] = [
      { date: '2026-12-01', state: 'clean' },
      { date: '2026-12-02', state: 'slipped' },
      { date: '2026-12-03', state: 'clean' },
      { date: '2026-12-04', state: 'pending' },
    ];
    expect(moneyOverTime(days, 4.5).map((p) => p.total)).toEqual([4.5, 4.5, 9]);
  });

  it('samples long series and keeps the last point', () => {
    const s = sample([...Array(100).keys()], 24);
    expect(s.length).toBe(24);
    expect(s.at(-1)).toBe(99);
  });

  it('suggests something it could buy', () => {
    expect(couldBuy(2)).toBeNull();
    expect(couldBuy(350)).toBe('a weekend away');
  });
});

describe('health milestones', () => {
  it('only exists for smoking and vaping', () => {
    expect(healthInfo('custom')).toBeNull();
    expect(healthInfo('social')?.title).toBe("What's changing for you");
    expect(healthInfo('alcohol')?.caution).toBeTruthy();
    expect(healthInfo('smoking')?.source).toBe('NHS (UK)');
    expect(healthInfo('vaping')).toBe(healthInfo('vape'));
  });

  it('shows what is reached and what is next', () => {
    const p = healthProgress(healthInfo('smoking')!, 3);
    expect(p.reached.map((m) => m.day)).toEqual([1, 2, 3]);
    expect(p.next?.day).toBe(14);
  });
});
