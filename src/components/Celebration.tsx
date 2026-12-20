import { milestoneBurst } from '@/lib/scenes';

import { Motion } from './Motion';

/** The big milestones that get the full celebration (brief, section 5a). */
export const BIG_MILESTONES = [7, 30, 100, 365] as const;

export function isBigMilestone(kind: string, value: number): boolean {
  return kind === 'chain' && (BIG_MILESTONES as readonly number[]).includes(value);
}

/** A calm line for each big milestone. No confetti words, no pressure. */
export function bigMilestoneLine(value: number): string {
  if (value === 7) return 'One whole week.';
  if (value === 30) return 'A whole month.';
  if (value === 100) return 'A hundred days.';
  if (value === 365) return 'A full year.';
  return 'days in a row.';
}

/**
 * Little links and dots burst out from behind the milestone number, fall away
 * and leave a soft glow (lib/scenes.ts). With Reduce Motion, only the glow.
 */
export function Celebration({ size = 260 }: { size?: number }) {
  // Absolute children are centred by the parent's alignment, behind the number.
  return <Motion scene={milestoneBurst} style={{ position: 'absolute', width: size * 1.7, height: size * 1.7 }} />;
}
