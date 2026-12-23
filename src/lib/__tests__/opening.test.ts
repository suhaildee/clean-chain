import { describe, expect, it, jest } from '@jest/globals';

import { endOpening, openingFor, playOpening } from '../opening';

jest.mock('@/store/store', () => ({ getState: () => ({ onboarded: false }) }));

describe('opening animation', () => {
  it('plays the intro once, only before onboarding', () => {
    expect(openingFor({ onboarded: false })).toBe('intro');
    expect(openingFor({ onboarded: false, introSeen: true })).toBe('quick');
    expect(openingFor({ onboarded: true })).toBe('quick');
    expect(openingFor({ onboarded: true, introSeen: true })).toBe('quick');
  });

  it('can be replayed and ended', () => {
    expect(() => {
      playOpening('intro');
      endOpening();
    }).not.toThrow();
  });
});
