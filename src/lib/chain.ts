/**
 * Chain logic for Clean Chain. Pure functions only, no storage or UI, so it can
 * run on the device and in a Supabase edge function alike.
 *
 * Rules (brief, section 4):
 * - A check-in counts for the user's local date in their own timezone.
 * - Yesterday can still be checked in until 12:00 noon today. After that an
 *   unanswered day is "missed".
 * - Personal chain: consecutive clean days. A slipped or missed day resets it.
 * - Streak freezes (Pro): one is earned for every 7 clean days, up to 3 held. Spending one turns a missed day into a protected day,
 *   which keeps the chain going but adds no link.
 * - Group chain: consecutive days on which every member who had joined by that
 *   day checked in clean (or had that day protected by a freeze).
 * - A day that can still be answered is "pending": it neither adds to nor
 *   breaks a chain.
 */
import { addDays, dateRange, diffDays, LocalDate, zonedParts } from './dates';

export type CheckinStatus = 'clean' | 'slipped';
export type DayState = 'clean' | 'slipped' | 'missed' | 'frozen' | 'paused' | 'pending';

/** A Pro pause: up to 7 days in a row that neither count nor break the chain. */
export interface Pause {
  from: LocalDate;
  to: LocalDate;
}

export const MAX_PAUSE_DAYS = 7;

/**
 * A group on hold (brief, section 6, when Pro ends): the member can't check in,
 * and the days neither count nor break their chain or the group's. `to` is null
 * while the hold is still on.
 */
export interface Hold {
  from: LocalDate;
  to: LocalDate | null;
}

/** Holds as pauses, an open hold running on forever. */
export function holdsAsPauses(holds: Hold[] | undefined): Pause[] {
  return (holds ?? []).map((h) => ({ from: h.from, to: h.to ?? '9999-12-31' }));
}

export function isPaused(date: LocalDate, pauses: Pause[] | undefined): boolean {
  return !!pauses?.some((p) => date >= p.from && date <= p.to);
}

export interface Checkin {
  date: LocalDate;
  status: CheckinStatus;
  /** When it was answered (ISO), for the 5-minute undo. */
  at?: string;
}

export interface ChainInput {
  /** First day of the challenge for this person (their join date if later). */
  startDate: LocalDate;
  /** Length in days, or null for open-ended. */
  lengthDays: number | null;
  checkins: Checkin[];
  /** Dates protected by a chain freeze. */
  freezes?: LocalDate[];
  /** Pro pauses. */
  pauses?: Pause[];
  /** The person's IANA timezone. */
  timeZone: string;
  now: Date;
}

export interface Day {
  date: LocalDate;
  state: DayState;
}

export const LATE_CHECKIN_CUTOFF_HOUR = 12;
/** Clean days that earn one streak freeze. */
export const CLEAN_DAYS_PER_FREEZE = 7;

/** The last day of a challenge, or null when it is open-ended. */
export function endDate(startDate: LocalDate, lengthDays: number | null): LocalDate | null {
  return lengthDays == null ? null : addDays(startDate, lengthDays - 1);
}

/** Whole days between a challenge's last day and today: 0 when it ended yesterday or is still running. */
export function daysSinceEnd(startDate: LocalDate, lengthDays: number | null, today: LocalDate): number {
  const end = endDate(startDate, lengthDays);
  return end == null ? 0 : Math.max(0, diffDays(end, today) - 1);
}

/** Which day number today is (1-based). Can be <= 0 before the start. */
export function dayNumber(startDate: LocalDate, today: LocalDate): number {
  return diffDays(startDate, today) + 1;
}

/** Days still to go after today, or null for open-ended challenges. */
export function daysLeft(startDate: LocalDate, lengthDays: number | null, today: LocalDate): number | null {
  if (lengthDays == null) return null;
  return Math.max(0, lengthDays - dayNumber(startDate, today));
}

/** The dates a person may check in for right now. Most recent first. */
export function answerableDates(input: Pick<ChainInput, 'startDate' | 'lengthDays' | 'timeZone' | 'now' | 'pauses'>): LocalDate[] {
  const { date: today, hour } = zonedParts(input.now, input.timeZone);
  const end = endDate(input.startDate, input.lengthDays);
  const candidates = [today];
  if (hour < LATE_CHECKIN_CUTOFF_HOUR) candidates.push(addDays(today, -1));
  return candidates.filter((d) => d >= input.startDate && (end == null || d <= end) && !isPaused(d, input.pauses));
}

export function canCheckIn(input: ChainInput, date: LocalDate): boolean {
  return answerableDates(input).includes(date);
}

/**
 * The state of every day from the start up to today (or the end of the
 * challenge, whichever is first).
 */
export function resolveDays(input: ChainInput): Day[] {
  const today = zonedParts(input.now, input.timeZone).date;
  const end = endDate(input.startDate, input.lengthDays);
  const last = end != null && end < today ? end : today;
  const open = new Set(answerableDates(input));
  const byDate = new Map(input.checkins.map((c) => [c.date, c.status]));
  const frozen = new Set(input.freezes ?? []);

  return dateRange(input.startDate, last).map((date) => {
    const status = byDate.get(date);
    if (status) return { date, state: status };
    if (isPaused(date, input.pauses)) return { date, state: 'paused' };
    if (open.has(date)) return { date, state: 'pending' };
    if (frozen.has(date)) return { date, state: 'frozen' };
    return { date, state: 'missed' };
  });
}

function chainFromEnd(states: DayState[]): number {
  let links = 0;
  for (let i = states.length - 1; i >= 0; i--) {
    const s = states[i];
    if (s === 'pending' || s === 'frozen' || s === 'paused') continue;
    if (s === 'clean') links++;
    else break;
  }
  return links;
}

/** Current personal chain length, in links. */
export function currentChain(days: Day[]): number {
  return chainFromEnd(days.map((d) => d.state));
}

/** Longest personal chain ever reached in these days. */
export function longestChain(days: Day[]): number {
  let best = 0;
  let run = 0;
  for (const d of days) {
    if (d.state === 'clean') run++;
    else if (d.state === 'slipped' || d.state === 'missed') run = 0;
    best = Math.max(best, run);
  }
  return best;
}

export function totalCleanDays(days: Day[]): number {
  return days.filter((d) => d.state === 'clean').length;
}

/** Money kept: clean days times the daily cost. */
export function moneySaved(days: Day[], dailyCost: number | null | undefined): number {
  if (!dailyCost || dailyCost <= 0) return 0;
  return Math.round(totalCleanDays(days) * dailyCost * 100) / 100;
}

/**
 * Streak freezes ready to spend: one per 7 clean days, minus those used, never
 * more than `cap` at a time.
 */
export function freezesAvailable(days: Day[], freezes: LocalDate[], cap: number, earnedBefore?: LocalDate | null): number {
  const counted = earnedBefore === undefined ? days : days.filter((d) => earnedBefore != null && d.date < earnedBefore);
  const earned = Math.floor(totalCleanDays(counted) / CLEAN_DAYS_PER_FREEZE);
  return Math.max(0, Math.min(cap, earned - freezes.length));
}

/** Clean days still needed for the next freeze. */
export function cleanDaysToNextFreeze(days: Day[]): number {
  return CLEAN_DAYS_PER_FREEZE - (totalCleanDays(days) % CLEAN_DAYS_PER_FREEZE);
}

/** Whether a freeze can protect `date`: the day must be missed and a freeze ready. */
export function canFreeze(days: Day[], freezes: LocalDate[], date: LocalDate, cap: number, earnedBefore?: LocalDate | null): boolean {
  const day = days.find((d) => d.date === date);
  if (!day || day.state !== 'missed') return false;
  return freezesAvailable(days, freezes, cap, earnedBefore) > 0;
}

export interface GroupMember {
  joinedOn: LocalDate;
  /** The day they left (or were removed). Their days before it still count. */
  leftOn?: LocalDate | null;
  timeZone: string;
  checkins: Checkin[];
  freezes?: LocalDate[];
  /** Days this member's group was on hold for them (Pro ended). */
  holds?: Hold[];
}

export interface GroupInput {
  startDate: LocalDate;
  lengthDays: number | null;
  members: GroupMember[];
  now: Date;
}

/**
 * The group's state for each challenge day. A day is clean when every member
 * who had joined by then was clean (or frozen); pending while anyone can still
 * answer; broken ('missed') when anyone slipped or missed.
 *
 * Brief, section 5b: a member who left counts only before the day they left,
 * a member whose group is on hold (their Pro ended) is left out of those days,
 * and a member who misses 2 days in a row is "paused": the first missed day
 * breaks the chain, later missed days don't count until they check in again.
 */
export function resolveGroupDays(input: GroupInput): Day[] {
  if (input.members.length === 0) return [];
  const perMember = input.members.map((m) => {
    const start = m.joinedOn > input.startDate ? m.joinedOn : input.startDate;
    const days = resolveDays({
      startDate: start,
      lengthDays: input.lengthDays == null ? null : input.lengthDays - diffDays(input.startDate, start),
      checkins: m.checkins,
      freezes: m.freezes,
      pauses: holdsAsPauses(m.holds),
      timeZone: m.timeZone,
      now: input.now,
    });
    return { start, leftOn: m.leftOn ?? null, map: new Map(days.map((d) => [d.date, d.state])) };
  });

  // The group's days run up to the latest "today" among members, so a member
  // ahead in time doesn't wait for one behind.
  const lastDates = perMember.map((m) => [...m.map.keys()].pop()).filter((d): d is LocalDate => !!d);
  if (lastDates.length === 0) return [];
  const last = lastDates.reduce((a, b) => (a > b ? a : b));

  return dateRange(input.startDate, last).map((date) => {
    const states = perMember
      .filter((m) => m.start <= date && (m.leftOn == null || date < m.leftOn))
      .filter((m) => m.map.get(date) !== 'paused') // on hold: left out, like a member who left
      .filter((m) => !(m.map.get(date) === 'missed' && m.map.get(addDays(date, -1)) === 'missed'))
      .map((m) => m.map.get(date) ?? 'pending'); // behind in time: still pending
    let state: DayState;
    if (states.length === 0) state = 'pending';
    else if (states.some((s) => s === 'slipped' || s === 'missed')) state = 'missed';
    else if (states.some((s) => s === 'pending')) state = 'pending';
    else if (states.every((s) => s === 'frozen')) state = 'frozen';
    else state = 'clean';
    return { date, state };
  });
}

export function groupChain(input: GroupInput): number {
  return currentChain(resolveGroupDays(input));
}

export const PERSONAL_MILESTONES = [3, 7, 14, 21, 30, 50, 100, 365] as const;
export const GROUP_MILESTONES = [7, 14, 30, 100] as const;
export const MONEY_MILESTONES = [50, 100, 250, 500] as const;

export type Milestone = { kind: 'chain'; value: number } | { kind: 'complete'; value: number } | { kind: 'money'; value: number };

export type GroupMilestone = { kind: 'group_chain' | 'group_complete'; value: number };

/**
 * Group milestones the group has reached as of now: each chain milestone at or
 * below the current group chain, plus finishing when every day of a fixed-length
 * challenge is answered and none broke. Biggest first. The app shows the ones
 * it hasn't celebrated yet, so every member sees the moment on their next open.
 */
export function groupMilestonesNow(days: Day[], lengthDays: number | null): GroupMilestone[] {
  const out: GroupMilestone[] = [];
  const chain = currentChain(days);
  for (const m of GROUP_MILESTONES) if (chain >= m) out.push({ kind: 'group_chain', value: m });
  if (lengthDays != null && days.length === lengthDays && days.every((d) => d.state === 'clean' || d.state === 'frozen')) {
    out.push({ kind: 'group_complete', value: lengthDays });
  }
  return out.reverse();
}

/**
 * Milestones newly reached by moving from `before` to `after` days (for example,
 * around a check-in). Returns the biggest first.
 */
export function newMilestones(
  before: Day[],
  after: Day[],
  opts: { lengthDays: number | null; dailyCost?: number | null; moneyOn?: boolean },
): Milestone[] {
  const out: Milestone[] = [];
  const c0 = currentChain(before);
  const c1 = currentChain(after);
  for (const m of PERSONAL_MILESTONES) if (c0 < m && c1 >= m) out.push({ kind: 'chain', value: m });

  if (opts.lengthDays != null) {
    const done = (days: Day[]) => days.length === opts.lengthDays && days.every((d) => d.state !== 'pending');
    if (!done(before) && done(after)) out.push({ kind: 'complete', value: opts.lengthDays });
  }

  if (opts.moneyOn && opts.dailyCost) {
    const m0 = moneySaved(before, opts.dailyCost);
    const m1 = moneySaved(after, opts.dailyCost);
    for (const m of MONEY_MILESTONES) if (m0 < m && m1 >= m) out.push({ kind: 'money', value: m });
  }
  return out.reverse();
}
