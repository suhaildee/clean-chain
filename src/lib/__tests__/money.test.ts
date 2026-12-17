import { describe, expect, it } from '@jest/globals';

import { PICKER_HABITS, defaultSpendPeriod, habitTitle } from '../habits';
import { fromPerDay, perDay } from '../money';

describe('spend periods', () => {
  it('turns week and month spend into a daily amount', () => {
    expect(perDay(12, 'day')).toBe(12);
    expect(perDay(35, 'week')).toBe(5);
    expect(perDay(120, 'month')).toBeCloseTo(3.9425, 4);
  });

  it('shows the amount back in the period it was typed in', () => {
    expect(fromPerDay(perDay(30, 'week'), 'week')).toBe(30);
    expect(fromPerDay(perDay(120, 'month'), 'month')).toBe(120);
  });
});

describe('smoking and vaping', () => {
  it('offers them separately and keeps the old combined habit for existing challenges', () => {
    const ids = PICKER_HABITS.map((h) => h.id);
    expect(ids).toContain('smoking');
    expect(ids).toContain('vape');
    expect(ids).not.toContain('vaping');
    expect(habitTitle('vaping')).toBe('No vaping or smoking');
  });

  it('asks about vaping by the week and smoking by the day', () => {
    expect(defaultSpendPeriod('vape')).toBe('week');
    expect(defaultSpendPeriod('smoking')).toBe('day');
  });
});
