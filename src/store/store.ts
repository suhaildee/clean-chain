/**
 * Solo-mode store. Everything lives on the phone (brief, section 9) in
 * expo-sqlite's key-value store, so there is no account and no server.
 */
import { Storage } from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

import {
  answerableDates,
  canFreeze,
  CheckinStatus,
  endDate,
  GroupMilestone,
  Milestone,
  newMilestones,
  resolveDays,
} from '@/lib/chain';
import { deviceTimeZone, localDate, LocalDate } from '@/lib/dates';
import { habitCosts, HabitId } from '@/lib/habits';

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
const listeners = new Set<() => void>();

function set(next: AppState) {
  state = next;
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

export function daysFor(c: Challenge, now = new Date()) {
  return resolveDays({ ...c, now });
}

export interface ChallengeDraft {
  habit: HabitId;
  customLabel: string | null;
  why: string | null;
  lengthDays: number | null;
  dailyCost: number | null;
  moneyOn: boolean;
  reminder: ReminderTime;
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
  freeze: (c: Challenge, date: LocalDate) => void;
  /** Record milestones so the group can see them (user null = the group's). */
  milestones: (c: Challenge, items: { kind: string; value: number; group: boolean }[], reachedOn: LocalDate) => void;
}
let remoteHooks: RemoteHooks = { checkin: () => {}, freeze: () => {}, milestones: () => {} };
/** The groups service registers how group changes are sent to Supabase. */
export function setRemoteHooks(hooks: RemoteHooks) {
  remoteHooks = hooks;
}

export function checkIn(challengeId: string, date: LocalDate, status: CheckinStatus, now = new Date()): Milestone[] {
  const c = state.challenges.find((x) => x.id === challengeId);
  if (!c) throw new Error('Challenge not found');
  if (!answerableDates({ ...c, now }).includes(date)) throw new Error('That day can no longer be checked in');

  const before = daysFor(c, now);
  const updated: Challenge = {
    ...c,
    checkins: [...c.checkins.filter((x) => x.date !== date), { date, status }],
  };
  const after = daysFor(updated, now);
  const reached = newMilestones(before, after, {
    ...updated,
    // Money milestones are Pro, for habits that cost money.
    moneyOn: updated.moneyOn && state.settings.isPro && habitCosts(updated.habit),
  }).filter(
    (m) => !state.celebrated.includes(`${c.id}:${m.kind}:${m.value}`),
  );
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
    if (reached.length > 0) remoteHooks.milestones(updated, reached.map((m) => ({ ...m, group: false })), date);
  }
  return reached;
}

export function applyFreeze(challengeId: string, date: LocalDate, now = new Date()): boolean {
  const c = state.challenges.find((x) => x.id === challengeId);
  if (!c || !state.settings.isPro) return false;
  if (!canFreeze(daysFor(c, now), c.freezes, date)) return false;
  set({
    ...state,
    challenges: state.challenges.map((x) => (x.id === c.id ? { ...x, freezes: [...x.freezes, date] } : x)),
  });
  if (c.remote) remoteHooks.freeze(c, date);
  return true;
}

export function updateChallenge(challengeId: string, patch: Partial<Pick<Challenge, 'reminder' | 'reminderMessage' | 'why' | 'dailyCost' | 'moneyOn'>>) {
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

export function deleteChallenge(challengeId: string) {
  set({ ...state, challenges: state.challenges.filter((x) => x.id !== challengeId) });
}

/** Onboarding finished without a local challenge (the first challenge was a group). */
export function markOnboarded() {
  if (!state.onboarded) set({ ...state, onboarded: true });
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
  remoteHooks.milestones(c, fresh.map((m) => ({ ...m, group: true })), localDate(now, c.timeZone));
  return fresh;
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
