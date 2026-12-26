/**
 * Solo-mode store. Everything lives on the phone (brief, section 9) in
 * expo-sqlite's key-value store, so there is no account and no server.
 */
import { setMoneyCurrency } from '@/lib/money';
import { Storage } from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import {
  answerableDates,
  canFreeze,
  CheckinStatus,
  daysSinceEnd,
  endDate,
  GroupMilestone,
  isPaused,
  MAX_PAUSE_DAYS,
  Pause,
  Milestone,
  newMilestones,
  resolveDays,
} from '@/lib/chain';
import { config } from '@/config';
import { addDays, deviceTimeZone, localDate, LocalDate } from '@/lib/dates';
import { habitCosts, HabitId, SpendPeriod } from '@/lib/habits';
import { reminderTimes } from '@/lib/reminderPlan';

import { AppState, Challenge, initialState, ReminderTime, SentCheer, Settings } from './types';

const KEY = 'cleanchain/state/v1';

function load(): AppState {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw) as AppState;
    return { ...initialState, ...parsed, settings: { ...initialState.settings, ...parsed.settings } };
  } catch {
    return initialState;
  }
}

let state: AppState = load();
setMoneyCurrency(state.settings.currency);
const listeners = new Set<() => void>();

function set(next: AppState) {
  state = next;
  setMoneyCurrency(next.settings.currency);
  Storage.setItemSync(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

export function getState(): AppState {
  return state;
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Select a slice of state. Return existing objects, not new ones, or React re-renders forever. */
export function useAppState<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(subscribe, () => select(state));
}

function id(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function isActive(c: Challenge, now = new Date()): boolean {
  if (c.endedAt) return false;
  const end = endDate(c.startDate, c.lengthDays);
  return end == null || localDate(now, c.timeZone) <= end;
}

export function activeChallenges(s: AppState, now = new Date()): Challenge[] {
  return s.challenges.filter((c) => isActive(c, now));
}

/**
 * Without Pro you check in to one solo challenge and one group (brief, section 6).
 * After Pro ends, any others are on hold: still shown, but no check-ins until
 * you renew or pick that one instead. Never-Pro users can't have more, so this
 * only ever holds anything after Pro ends.
 */
export function onHoldIds(s: AppState = state, now = new Date()): Set<string> {
  if (s.settings.isPro) return new Set();
  const active = activeChallenges(s, now).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const held = new Set<string>();
  for (const [list, kept] of [
    [active.filter((c) => !c.remote), s.settings.keptSoloId],
    [active.filter((c) => !!c.remote), s.settings.keptGroupId],
  ] as const) {
    const keep = list.find((c) => c.id === kept) ?? list[0];
    for (const c of list) if (c !== keep) held.add(c.id);
  }
  return held;
}

/** Check in to this one instead of the other solo challenge (or group) you kept. */
export function keepChallenge(c: Challenge) {
  updateSettings(c.remote ? { keptGroupId: c.id } : { keptSoloId: c.id });
}

/**
 * How many freezes you can hold, and which clean days earn them. With Pro, all
 * of them. After Pro ends, the ones earned before it ended stay usable (brief,
 * section 6). Never Pro: none.
 */
export function freezeRules(s: Settings): { cap: number; earnedBefore?: LocalDate | null } {
  if (s.isPro) return { cap: config.pro.maxFreezes };
  if (s.proEndedOn) return { cap: config.pro.maxFreezes, earnedBefore: s.proEndedOn };
  return { cap: config.free.maxFreezes, earnedBefore: null };
}

/** Pro on or off. Ending it ends any pause early and keeps the day it ended. */
export function setPro(isPro: boolean, endedOn?: LocalDate) {
  const was = state.settings.isPro;
  if (isPro === was) return;
  if (isPro) {
    updateSettings({ isPro: true, proEndedOn: undefined, keptSoloId: undefined, keptGroupId: undefined });
    return;
  }
  const today = localDate(new Date(), deviceTimeZone());
  const ended = endedOn && endedOn < today ? endedOn : today;
  updateSettings({ isPro: false, proEndedOn: ended });
  // A paused challenge picks up again today, where it stopped.
  for (const c of state.challenges) if (!c.remote && currentPause(c)) endPause(c.id);
}

export function daysFor(c: Challenge, now = new Date()) {
  return resolveDays({ ...c, now });
}

export interface ChallengeDraft {
  habit: HabitId;
  customLabel: string | null;
  why: string | null;
  lengthDays: number | null;
  dailyCost: number | null;
  spendPeriod?: SpendPeriod;
  moneyOn: boolean;
  reminder: ReminderTime;
  reminders?: ReminderTime[];
}

export function createChallenge(draft: ChallengeDraft, now = new Date()): Challenge {
  const timeZone = deviceTimeZone();
  const challenge: Challenge = {
    ...draft,
    id: id(),
    timeZone,
    startDate: localDate(now, timeZone),
    checkins: [],
    freezes: [],
    createdAt: now.toISOString(),
    endedAt: null,
  };
  set({
    ...state,
    onboarded: true,
    challenges: [challenge, ...state.challenges],
    settings: draft.habit === 'alcohol' ? { ...state.settings, alcoholNoticeSeen: true } : state.settings,
  });
  return challenge;
}

/**
 * Record (or change) a check-in. Returns the milestones it newly reached that
 * have not been celebrated yet.
 */
interface RemoteHooks {
  checkin: (c: Challenge, date: LocalDate, status: CheckinStatus) => void;
  undo: (c: Challenge, date: LocalDate) => void;
  freeze: (c: Challenge, date: LocalDate) => void;
  /** Record milestones so the group can see them (user null = the group's). */
  milestones: (c: Challenge, items: { kind: string; value: number; group: boolean }[], reachedOn: LocalDate) => void;
}
let remoteHooks: RemoteHooks = { checkin: () => {}, undo: () => {}, freeze: () => {}, milestones: () => {} };
/** The groups service registers how group changes are sent to Supabase. */
export function setRemoteHooks(hooks: RemoteHooks) {
  remoteHooks = hooks;
}

export function checkIn(challengeId: string, date: LocalDate, status: CheckinStatus, now = new Date()): Milestone[] {
  const c = state.challenges.find((x) => x.id === challengeId);
  if (!c) throw new Error('Challenge not found');
  if (!answerableDates({ ...c, now }).includes(date)) throw new Error('That day can no longer be checked in');
  if (onHoldIds(state, now).has(c.id)) throw new Error('This challenge is on hold');

  const before = daysFor(c, now);
  const updated: Challenge = {
    ...c,
    checkins: [...c.checkins.filter((x) => x.date !== date), { date, status, at: now.toISOString() }],
  };
  const after = daysFor(updated, now);
  const reached = newMilestones(before, after, {
    ...updated,
    // Money milestones are Pro, for habits that cost money.
    moneyOn: updated.moneyOn && state.settings.isPro && habitCosts(updated.habit),
  }).filter((m) => !state.celebrated.includes(`${c.id}:${m.kind}:${m.value}`));
  if (updated.remote && state.userId) {
    const me = state.userId;
    updated.remote = {
      ...updated.remote,
      groupCheckins: [...updated.remote.groupCheckins.filter((x) => !(x.userId === me && x.date === date)), { userId: me, date, status }],
    };
  }
  set({
    ...state,
    challenges: state.challenges.map((x) => (x.id === c.id ? updated : x)),
    celebrated: [...state.celebrated, ...reached.map((m) => `${c.id}:${m.kind}:${m.value}`)],
  });
  if (updated.remote) {
    remoteHooks.checkin(updated, date, status);
    if (reached.length > 0)
      remoteHooks.milestones(
        updated,
        reached.map((m) => ({ ...m, group: false })),
        date,
      );
  }
  return reached;
}

export const UNDO_MINUTES = 5;

/** The check-in that can still be undone (answered in the last 5 minutes), if any. */
export function undoableCheckin(c: Challenge, now = new Date()) {
  return c.checkins.find((x) => x.at && now.getTime() - new Date(x.at).getTime() < UNDO_MINUTES * 60_000) ?? null;
}

/** Undo an answer given in the last 5 minutes. */
export function undoCheckIn(challengeId: string, date: LocalDate, now = new Date()): boolean {
  const c = state.challenges.find((x) => x.id === challengeId);
  const ci = c?.checkins.find((x) => x.date === date);
  if (!c || !ci || undoableCheckin({ ...c, checkins: [ci] }, now) == null) return false;
  const me = state.userId;
  const updated: Challenge = {
    ...c,
    checkins: c.checkins.filter((x) => x.date !== date),
    remote:
      c.remote && me
        ? { ...c.remote, groupCheckins: c.remote.groupCheckins.filter((x) => !(x.userId === me && x.date === date)) }
        : c.remote,
  };
  set({ ...state, challenges: state.challenges.map((x) => (x.id === c.id ? updated : x)) });
  if (c.remote) remoteHooks.undo(c, date);
  return true;
}

/**
 * Pro: pause a solo challenge for up to 7 days, starting today (or tomorrow if
 * today is already answered). Paused days don't count and don't break the chain.
 */
export function startPause(challengeId: string, days: number, now = new Date()): boolean {
  const c = state.challenges.find((x) => x.id === challengeId);
  if (!c || c.remote || !state.settings.isPro) return false;
  const today = localDate(now, deviceTimeZone());
  if (isPaused(today, c.pauses) || (c.pauses ?? []).some((p) => p.from > today)) return false;
  const from = c.checkins.some((x) => x.date === today) ? addDays(today, 1) : today;
  const n = Math.max(1, Math.min(MAX_PAUSE_DAYS, Math.round(days)));
  const pause: Pause = { from, to: addDays(from, n - 1) };
  set({ ...state, challenges: state.challenges.map((x) => (x.id === c.id ? { ...x, pauses: [...(x.pauses ?? []), pause] } : x)) });
  return true;
}

/** The pause running now or about to start, if any. */
export function currentPause(c: Challenge, now = new Date()): Pause | null {
  const today = localDate(now, deviceTimeZone());
  return (c.pauses ?? []).find((p) => p.to >= today) ?? null;
}

/** End the pause early. Today counts again from now. */
export function endPause(challengeId: string, now = new Date()) {
  const c = state.challenges.find((x) => x.id === challengeId);
  if (!c) return;
  const today = localDate(now, deviceTimeZone());
  const pauses = (c.pauses ?? []).flatMap((p) => {
    if (p.to < today) return [p];
    if (p.from >= today) return [];
    return [{ ...p, to: addDays(today, -1) }];
  });
  set({ ...state, challenges: state.challenges.map((x) => (x.id === c.id ? { ...x, pauses } : x)) });
}

/**
 * Days follow the phone's current time zone (brief, section 5b), so travelling
 * never makes a double or missing day. Call at launch and when the app returns.
 */
export function followDeviceTimeZone(): boolean {
  const tz = deviceTimeZone();
  if (!state.challenges.some((c) => c.timeZone !== tz)) return false;
  set({ ...state, challenges: state.challenges.map((c) => (c.timeZone === tz ? c : { ...c, timeZone: tz })) });
  return true;
}

export function applyFreeze(challengeId: string, date: LocalDate, now = new Date()): boolean {
  const c = state.challenges.find((x) => x.id === challengeId);
  if (!c) return false;
  const { cap, earnedBefore } = freezeRules(state.settings);
  if (!canFreeze(daysFor(c, now), c.freezes, date, cap, earnedBefore)) return false;
  set({
    ...state,
    challenges: state.challenges.map((x) => (x.id === c.id ? { ...x, freezes: [...x.freezes, date] } : x)),
  });
  if (c.remote) remoteHooks.freeze(c, date);
  return true;
}

export function updateChallenge(
  challengeId: string,
  patch: Partial<Pick<Challenge, 'reminder' | 'reminders' | 'reminderMessage' | 'why' | 'dailyCost' | 'spendPeriod' | 'moneyOn'>>,
) {
  set({
    ...state,
    challenges: state.challenges.map((x) => (x.id === challengeId ? { ...x, ...patch } : x)),
  });
}

export function endChallenge(challengeId: string, now = new Date()) {
  set({
    ...state,
    challenges: state.challenges.map((x) => (x.id === challengeId ? { ...x, endedAt: now.toISOString() } : x)),
  });
}

/** Ran its full length (not ended early) and the finish screen hasn't shown yet. */
export function needsFinish(c: Challenge, now = new Date()): boolean {
  const end = endDate(c.startDate, c.lengthDays);
  return !c.endedAt && !c.finishSeen && end != null && localDate(now, c.timeZone) > end;
}

export function markFinishSeen(challengeId: string) {
  set({ ...state, challenges: state.challenges.map((x) => (x.id === challengeId ? { ...x, finishSeen: true } : x)) });
}

/**
 * Solo: keep the same chain going for more days, counted from today (null =
 * open-ended). Days between the end and today were nobody's to answer, so they
 * count like a pause and don't break the chain.
 */
export function extendChallenge(challengeId: string, moreDays: number | null, now = new Date()) {
  set({
    ...state,
    challenges: state.challenges.map((x) => {
      if (x.id !== challengeId || x.remote) return x;
      const today = localDate(now, x.timeZone);
      const gap = daysSinceEnd(x.startDate, x.lengthDays, today);
      return {
        ...x,
        lengthDays: moreDays == null || x.lengthDays == null ? null : x.lengthDays + gap + moreDays,
        pauses: gap > 0 ? [...(x.pauses ?? []), { from: addDays(today, -gap), to: addDays(today, -1) }] : x.pauses,
        finishSeen: false,
        checkBackFrom: undefined,
      };
    }),
  });
}

/** After finishing: ask how it's going later (from this day), or don't (null). */
export function setCheckBack(challengeId: string, from: LocalDate | null) {
  set({
    ...state,
    challenges: state.challenges.map((x) => (x.id === challengeId ? { ...x, checkBackFrom: from ?? undefined } : x)),
  });
}

/** The same challenge again, starting today, as a fresh chain. */
export function draftFrom(c: Challenge): ChallengeDraft {
  return {
    habit: c.habit,
    customLabel: c.customLabel,
    why: c.why,
    lengthDays: c.remote ? c.remote.lengthDays : c.lengthDays,
    dailyCost: c.dailyCost,
    spendPeriod: c.spendPeriod,
    moneyOn: c.moneyOn,
    reminder: c.reminder,
    reminders: reminderTimes(c, state.settings),
  };
}

export function deleteChallenge(challengeId: string) {
  set({ ...state, challenges: state.challenges.filter((x) => x.id !== challengeId) });
}

/** Onboarding finished without a local challenge (the first challenge was a group). */
export function markOnboarded() {
  if (!state.onboarded) set({ ...state, onboarded: true });
}

/** The intro before onboarding plays once (components/Opening.tsx). */
export function markIntroSeen() {
  if (!state.introSeen) set({ ...state, introSeen: true });
}

/**
 * Mark group milestones as celebrated on this phone (and record them for the
 * group). Returns the ones that were new here.
 */
export function celebrateGroupMilestones(challengeId: string, items: GroupMilestone[], now = new Date()): GroupMilestone[] {
  const c = state.challenges.find((x) => x.id === challengeId);
  if (!c?.remote) return [];
  const fresh = items.filter((m) => !state.celebrated.includes(`${c.id}:${m.kind}:${m.value}`));
  if (fresh.length === 0) return [];
  set({ ...state, celebrated: [...state.celebrated, ...fresh.map((m) => `${c.id}:${m.kind}:${m.value}`)] });
  remoteHooks.milestones(
    c,
    fresh.map((m) => ({ ...m, group: true })),
    localDate(now, c.timeZone),
  );
  return fresh;
}

/** The group's chain has lit up for this day on this phone, so it doesn't play again. */
export function markGroupLit(challengeId: string, date: LocalDate) {
  if (state.groupLit?.[challengeId] === date) return;
  set({ ...state, groupLit: { ...state.groupLit, [challengeId]: date } });
}

/** Remember cheers just sent, until the next sync brings them from the server. */
export function addSentCheers(challengeId: string, cheers: SentCheer[]) {
  set({
    ...state,
    challenges: state.challenges.map((x) =>
      x.id === challengeId && x.remote ? { ...x, remote: { ...x.remote, cheersSent: [...(x.remote.cheersSent ?? []), ...cheers] } } : x,
    ),
  });
}

export function addNudged(challengeId: string, userId: string) {
  set({
    ...state,
    challenges: state.challenges.map((x) =>
      x.remote ? { ...x, remote: { ...x.remote, nudgedToday: [...(x.remote.nudgedToday ?? []), userId] } } : x,
    ),
  });
}

export function addBlocked(userId: string) {
  set({
    ...state,
    challenges: state.challenges.map((x) =>
      x.remote ? { ...x, remote: { ...x.remote, blockedIds: [...(x.remote.blockedIds ?? []), userId] } } : x,
    ),
  });
}

/** Replace every cached group challenge with a fresh copy from Supabase. */
export function setRemoteChallenges(remote: Challenge[]) {
  set({ ...state, challenges: [...state.challenges.filter((x) => !x.remote), ...remote] });
}

export function setUserId(userId: string | null) {
  set({
    ...state,
    userId,
    // Signing out removes cached group data from the phone.
    challenges: userId ? state.challenges : state.challenges.filter((x) => !x.remote),
  });
}

/** Solo challenges that can move into the account. */
export function localChallenges(s: AppState): Challenge[] {
  return s.challenges.filter((x) => !x.remote);
}

export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function setDisplayName(name: string | null) {
  set({ ...state, displayName: name?.trim() || null });
}

/** Removes everything stored on this phone (brief, section 8). */
export function deleteAllData() {
  Storage.removeItemSync(KEY);
  set(initialState);
}
