/** Everything a screen needs to show one challenge, computed from the store. */
import {
  answerableDates,
  canFreeze,
  cleanDaysToNextFreeze,
  currentChain,
  dayNumber,
  daysLeft,
  Day,
  freezesAvailable,
  longestChain,
  moneySaved,
  resolveDays,
  resolveGroupDays,
  totalCleanDays,
} from './chain';
import { addDays, localDate, LocalDate } from './dates';
import { habitCosts, habitTitle } from './habits';

import { freezeRules, getState, onHoldIds } from '@/store/store';
import type { Challenge, Settings } from '@/store/types';

/** What Pro gives right now: on, ended on a day, or never had. */
export type ProState = Pick<Settings, 'isPro' | 'proEndedOn'>;

export function moneyTracked(c: Challenge): boolean {
  return c.moneyOn && !!c.dailyCost && habitCosts(c.habit);
}

export interface ChallengeView {
  c: Challenge;
  title: string;
  today: LocalDate;
  days: Day[];
  chain: number;
  longest: number;
  cleanDays: number;
  /** Money kept is tracked: a habit that costs money, with a daily spend. */
  moneyTracked: boolean;
  /** Show money kept: tracked, and Pro now or before (then the total stops at the day Pro ended). */
  showMoney: boolean;
  /** Pro ended, so money kept stopped counting at that day. */
  moneyStopped: boolean;
  money: number;
  dayNo: number;
  /** The challenge's full length (the group's, for groups). */
  total: number | null;
  left: number | null;
  /** Dates still waiting for an answer, oldest first (yesterday before today). */
  toAnswer: LocalDate[];
  todayAnswered: boolean;
  /** Yesterday, if it was missed and a freeze could protect it. */
  freezable: LocalDate | null;
  /** Yesterday, if it was missed (for the Pro freeze card free users see). */
  missedYesterday: LocalDate | null;
  /** Streak freezes ready to spend, and clean days until the next one. */
  freezes: { available: number; cap: number; nextIn: number };
  /** 0 to 1 through the challenge (0 when open-ended). */
  progress: number;
  /** On hold since Pro ended: shown, but no check-ins until renewing or keeping this one. */
  onHold: boolean;
  group: GroupView | null;
}

export interface MemberView {
  userId: string;
  name: string;
  emoji: string;
  isMe: boolean;
  chain: number;
  /** Checked in for their own "today". */
  checkedInToday: boolean;
  /** Their chain restarted on their latest answered day. */
  restarted: boolean;
  /** Missed two days in a row: left out of the group chain until they check in. */
  paused: boolean;
}

export interface GroupView {
  chain: number;
  /** The group's days, for group milestones. */
  days: Day[];
  /** Money the whole group kept: everyone's clean days times the daily spend. */
  money: number;
  members: MemberView[];
  /** Other members who've checked in today, for "Sara checked in. Your turn." */
  othersDone: MemberView[];
}

function viewGroup(c: Challenge, now: Date, moneyUntil: LocalDate | null): GroupView | null {
  const r = c.remote;
  if (!r) return null;
  const members = r.members.map((m) => ({
    m,
    checkins: r.groupCheckins
      .filter((x) => x.userId === m.userId)
      .map((x) => ({
        date: x.date,
        status: x.status === 'clean' ? ('clean' as const) : ('slipped' as const),
      })),
    freezes: r.groupFreezes.filter((f) => f.userId === m.userId).map((f) => f.date),
  }));
  const lengthDays = r.lengthDays;
  const groupDays = resolveGroupDays({
    startDate: r.challengeStart,
    lengthDays,
    now,
    members: members.map((x) => ({
      joinedOn: x.m.joinedOn,
      leftOn: x.m.leftOn,
      timeZone: x.m.timeZone,
      checkins: x.checkins,
      freezes: x.freezes,
    })),
  });
  const chain = currentChain(groupDays);
  const views: MemberView[] = members
    .filter(({ m }) => m.leftOn == null)
    .map(({ m, checkins, freezes }) => {
      const start = m.joinedOn > r.challengeStart ? m.joinedOn : r.challengeStart;
      const days = resolveDays({
        startDate: start,
        lengthDays: lengthDays == null ? null : lengthDays - Math.max(0, dayNumber(r.challengeStart, start) - 1),
        checkins,
        freezes,
        timeZone: m.timeZone,
        now,
      });
      const answered = days.filter((d) => d.state !== 'pending');
      const last = answered[answered.length - 1];
      const prev = answered[answered.length - 2];
      return {
        userId: m.userId,
        name: m.name,
        emoji: m.emoji,
        isMe: m.isMe,
        chain: currentChain(days),
        checkedInToday: checkins.some((x) => x.date === localDate(now, m.timeZone)),
        restarted: last?.state === 'slipped' || last?.state === 'missed',
        paused: last?.state === 'missed' && prev?.state === 'missed',
      };
    });
  views.sort((a, b) => Number(b.isMe) - Number(a.isMe));
  return {
    chain,
    days: groupDays,
    money: moneyTracked(c)
      ? r.groupCheckins.filter((x) => x.status === 'clean' && (moneyUntil == null || x.date < moneyUntil)).length * (c.dailyCost ?? 0)
      : 0,
    members: views,
    othersDone: views.filter((v) => !v.isMe && v.checkedInToday),
  };
}

export function viewChallenge(c: Challenge, now: Date, pro: ProState = getState().settings): ChallengeView {
  const today = localDate(now, c.timeZone);
  const days = resolveDays({ ...c, now });
  const answered = new Set(c.checkins.map((x) => x.date));
  const toAnswer = answerableDates({ ...c, now })
    .filter((d) => !answered.has(d))
    .sort();
  const yesterday = addDays(today, -1);
  const start = c.remote?.challengeStart ?? c.startDate;
  const total = c.remote ? c.remote.lengthDays : c.lengthDays;
  const dayNo = Math.max(1, dayNumber(start, today));
  const rules = freezeRules(pro as Settings);
  const moneyUntil = !pro.isPro && pro.proEndedOn ? pro.proEndedOn : null;
  return {
    c,
    title: habitTitle(c.habit, c.customLabel),
    today,
    days,
    chain: currentChain(days),
    longest: longestChain(days),
    cleanDays: totalCleanDays(days),
    moneyTracked: moneyTracked(c),
    showMoney: moneyTracked(c) && (pro.isPro || !!pro.proEndedOn),
    moneyStopped: moneyTracked(c) && moneyUntil != null,
    money: moneyTracked(c) ? moneySaved(moneyUntil ? days.filter((d) => d.date < moneyUntil) : days, c.dailyCost) : 0,
    dayNo: total ? Math.min(dayNo, total) : dayNo,
    total,
    left: daysLeft(start, total, today),
    toAnswer,
    todayAnswered: answered.has(today),
    freezable: canFreeze(days, c.freezes, yesterday, rules.cap, rules.earnedBefore) ? yesterday : null,
    missedYesterday: days.find((d) => d.date === yesterday)?.state === 'missed' ? yesterday : null,
    freezes: {
      available: freezesAvailable(days, c.freezes, rules.cap, rules.earnedBefore),
      cap: rules.cap,
      nextIn: cleanDaysToNextFreeze(days),
    },
    progress: total ? Math.min(1, dayNo / total) : 0,
    onHold: onHoldIds(undefined, now).has(c.id),
    group: viewGroup(c, now, moneyUntil),
  };
}
