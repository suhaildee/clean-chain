/**
 * Group challenges, accounts and invites (brief, week 2). Talks to Supabase and
 * keeps a cached copy of each group challenge in the on-device store, so
 * screens read the same Challenge shape for solo and group.
 */
import * as AppleAuthentication from 'expo-apple-authentication';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { config } from '@/config';
import {
  ChallengeDraft,
  deleteAllData,
  deleteChallenge,
  getState,
  localChallenges,
  setRemoteChallenges,
  setRemoteHooks,
  addBlocked,
  addNudged,
  addSentCheers,
  isActive,
  onHoldIds,
  setUserId,
  updateSettings,
  updateChallenge,
} from '@/store/store';
import type { Challenge, CheerKind, Member, ReminderTime } from '@/store/types';

import { addDays, deviceTimeZone, diffDays, localDate, LocalDate } from './dates';
import { holdsAsPauses, type Hold } from './chain';
import type { HabitId } from './habits';
import { reminderTimes } from './reminderPlan';
import { supabase, supabaseConfigured } from './supabase';

export { supabaseConfigured };

const pad = (n: number) => String(n).padStart(2, '0');
const toTime = (r: { hour: number; minute: number }) => `${pad(r.hour)}:${pad(r.minute)}`;
const fromTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return { hour: h || 0, minute: m || 0 };
};

function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

/** Apple sign-in needs the real app: in Expo Go Apple issues tokens for Expo's bundle ID, not ours. */
export async function appleSignInAvailable(): Promise<boolean> {
  if (!supabaseConfigured || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return false;
  return AppleAuthentication.isAvailableAsync().catch(() => false);
}

/** Sign in with Apple (native sheet), then set up the profile. */
export async function signInWithApple(): Promise<string> {
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME],
  });
  if (!credential.identityToken) throw new Error('Apple did not return a sign-in token');
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
  fail(error);
  // Apple only shares the name the first time.
  return afterSignIn(data.user!.id, credential.fullName?.givenName ?? null);
}

/**
 * Sign in with Google through Supabase's web sign-in (PKCE), in an in-app
 * browser sheet. Works in Expo Go and in the real app. Returns null if the
 * user closed the sheet.
 */
export async function signInWithGoogle(): Promise<string | null> {
  const redirectTo = Linking.createURL('auth');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  fail(error);
  const result = await WebBrowser.openAuthSessionAsync(data.url!, redirectTo);
  if (result.type !== 'success') return null;
  const params = new URL(result.url).searchParams;
  const authError = params.get('error_description') ?? params.get('error');
  if (authError) throw new Error(authError);
  const code = params.get('code');
  if (!code) throw new Error('Google did not return a sign-in code');
  const session = await supabase.auth.exchangeCodeForSession(code);
  fail(session.error);
  const user = session.data.user!;
  const given = (user.user_metadata?.full_name as string | undefined)?.split(' ')[0] ?? null;
  return afterSignIn(user.id, given);
}

/** Keep the profile's name, timezone and slip setting in step with the phone. */
async function afterSignIn(userId: string, providerName: string | null): Promise<string> {
  const name = getState().displayName ?? providerName;
  const update: {
    timezone: string;
    display_name?: string;
    show_slips_to_group: boolean;
    allow_name_on_friend_cards: boolean;
  } = {
    timezone: deviceTimeZone(),
    show_slips_to_group: getState().settings.showSlipsToGroup,
    allow_name_on_friend_cards: getState().settings.allowNameOnFriendCards,
  };
  if (name) update.display_name = name.slice(0, 30);
  await supabase.from('profiles').update(update).eq('id', userId);
  setUserId(userId);
  return userId;
}

/** Restore the signed-in user on launch, if there is a saved session. */
export async function restoreSession(): Promise<void> {
  if (!supabaseConfigured) return;
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id ?? null;
  if (userId !== getState().userId) setUserId(userId);
  if (userId) {
    await supabase.from('profiles').update({ timezone: deviceTimeZone() }).eq('id', userId);
    await syncGroups().catch(() => {});
  }
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
  setUserId(null);
  if (getState().settings.testUser) updateSettings({ testUser: undefined });
}

/** Test builds only: sign in as one of the shared test accounts, so groups can be tried without Apple or Google. */
export async function signInAsTester(n: number): Promise<string> {
  if (!config.testBuild || !config.testPassword) throw new Error('Test accounts aren’t set up in this build.');
  if (getState().userId) await supabase.auth.signOut();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: `tester${n}@test.cleanchain.invalid`,
    password: config.testPassword,
  });
  if (error) throw error;
  updateSettings({ testUser: n });
  const id = await afterSignIn(data.user.id, `Tester ${n}`);
  await syncGroups().catch(() => {});
  return id;
}

/** Deletes the account and all its data on the server, then everything on the phone (brief, section 8). */
export async function deleteAccount(): Promise<void> {
  if (getState().userId) {
    const { error } = await supabase.rpc('delete_my_account');
    fail(error);
    await supabase.auth.signOut();
  }
  deleteAllData();
}

/** Keep the server profile in step with settings on the phone. */
export async function updateProfile(patch: {
  timezone?: string;
  display_name?: string;
  show_slips_to_group?: boolean;
  allow_name_on_friend_cards?: boolean;
}) {
  const userId = getState().userId;
  if (!userId) return;
  await supabase.from('profiles').update(patch).eq('id', userId);
}

// ---------------------------------------------------------------------------
// Reading groups
// ---------------------------------------------------------------------------

function parseHolds(raw: unknown): Hold[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((h) =>
    h && typeof h === 'object' && typeof (h as Hold).from === 'string'
      ? [{ from: (h as Hold).from, to: typeof (h as Hold).to === 'string' ? (h as Hold).to : null }]
      : [],
  );
}

/**
 * Keep the server's holds in step with which groups are on hold on this phone
 * (brief, section 6): put a group on hold when Pro ends, take it off when Pro
 * comes back or you pick it instead. Friends then see you left out of the group
 * chain rather than missing.
 */
let holdSyncing = false;
export async function syncHolds(): Promise<void> {
  const me = getState().userId;
  if (!me || holdSyncing) return;
  const held = onHoldIds();
  const changes = getState()
    .challenges.filter((c) => c.remote && isActive(c))
    .flatMap((c) => {
      const open = !!c.remote!.members.find((m) => m.isMe)?.holds?.some((h) => h.to == null);
      const want = held.has(c.id);
      return open === want ? [] : [{ id: c.id, on: want }];
    });
  if (changes.length === 0) return;
  holdSyncing = true;
  try {
    for (const ch of changes) fail((await supabase.rpc('set_on_hold', { p_challenge: ch.id, p_on: ch.on })).error);
    await syncGroups();
  } finally {
    holdSyncing = false;
  }
}

export async function syncGroups(): Promise<void> {
  const me = getState().userId;
  if (!me) return;

  const { data: mine, error: e1 } = await supabase
    .from('challenge_members')
    .select('challenge_id, reminder_time')
    .eq('user_id', me)
    .is('left_on', null);
  fail(e1);
  const ids = (mine ?? []).map((m) => m.challenge_id);
  if (ids.length === 0) {
    setRemoteChallenges([]);
    return;
  }

  const [challenges, members, freezes, myCheckins] = await Promise.all([
    supabase.from('challenges').select('*').in('id', ids),
    supabase.from('challenge_members').select('challenge_id, user_id, joined_on, left_on, holds').in('challenge_id', ids),
    supabase.from('freezes').select('challenge_id, user_id, date').in('challenge_id', ids),
    supabase.from('checkins').select('challenge_id, date, status').eq('user_id', me).in('challenge_id', ids),
  ]);
  fail(challenges.error);
  fail(members.error);
  fail(freezes.error);
  fail(myCheckins.error);

  const userIds = [...new Set((members.data ?? []).map((m) => m.user_id))];
  const profiles = await supabase
    .from('profiles')
    .select('id, display_name, avatar_emoji, timezone, allow_name_on_friend_cards')
    .in('id', userIds);
  fail(profiles.error);
  const profileById = new Map((profiles.data ?? []).map((p) => [p.id, p]));

  const groupCheckins = await Promise.all(ids.map((id) => supabase.rpc('group_checkins', { p_challenge: id })));

  // Recent milestones (mine, friends' and the group's) and cheers I sent.
  const since = addDays(localDate(new Date(), deviceTimeZone()), -3);
  const [milestones, sent] = await Promise.all([
    supabase
      .from('milestones')
      .select('id, challenge_id, user_id, kind, value, reached_on')
      .in('challenge_id', ids)
      .gte('reached_on', since),
    supabase
      .from('cheers')
      .select('challenge_id, to_user_id, milestone, kind, created_at')
      .eq('from_user_id', me)
      .in('challenge_id', ids)
      .gte('created_at', new Date(Date.now() - 4 * 86400000).toISOString()),
  ]);
  fail(milestones.error);
  fail(sent.error);
  const utcToday = new Date().toISOString().slice(0, 10);
  const [nudged, blocks] = await Promise.all([
    supabase.from('nudges').select('to_user_id').eq('from_user_id', me).eq('day', utcToday),
    supabase.from('blocks').select('blocked_id').eq('blocker_id', me),
  ]);
  fail(nudged.error);
  fail(blocks.error);
  const nudgedToday = [...new Set((nudged.data ?? []).map((n) => n.to_user_id))];
  const blockedIds = (blocks.data ?? []).map((b) => b.blocked_id);

  const reminderById = new Map((mine ?? []).map((m) => [m.challenge_id, fromTime(m.reminder_time)]));
  const existing = new Map(getState().challenges.map((c) => [c.id, c]));

  const result: Challenge[] = (challenges.data ?? []).map((row) => {
    const idx = ids.indexOf(row.id);
    const gc = groupCheckins[idx]?.data ?? [];
    const memberRows = (members.data ?? []).filter((m) => m.challenge_id === row.id);
    const memberList: Member[] = memberRows.map((m) => {
      const p = profileById.get(m.user_id);
      return {
        userId: m.user_id,
        name: m.user_id === me ? 'You' : p?.display_name || 'Friend',
        emoji: p?.avatar_emoji ?? '🙂',
        joinedOn: m.joined_on,
        leftOn: m.left_on,
        timeZone: p?.timezone ?? 'UTC',
        isMe: m.user_id === me,
        allowNameOnCards: p?.allow_name_on_friend_cards ?? false,
        holds: parseHolds(m.holds),
      };
    });
    const myJoin = memberRows.find((m) => m.user_id === me)?.joined_on ?? row.start_date;
    const old = existing.get(row.id);
    const reminder = reminderById.get(row.id) ?? { hour: 21, minute: 0 };
    return {
      id: row.id,
      habit: row.habit_type as HabitId,
      customLabel: row.custom_label,
      why: old?.why ?? null, // kept on the phone only
      reminderMessage: old?.reminderMessage ?? null,
      // More days for the group: it runs again, and finishes again.
      ...(old?.remote?.lengthDays === row.length_days ? { finishSeen: old.finishSeen, checkBackFrom: old.checkBackFrom } : {}),
      eveningOn: old?.eveningOn,
      reminders: old ? old.reminders : [reminder],
      // Your own chain counts from the day you joined, to the group's last day.
      startDate: myJoin > row.start_date ? myJoin : row.start_date,
      lengthDays: row.length_days == null ? null : Math.max(1, row.length_days - Math.max(0, diffDays(row.start_date, myJoin))),
      // The server keeps cents; keep the phone's finer amount when it rounds to the same.
      dailyCost:
        old?.dailyCost != null && row.daily_cost != null && Math.abs(old.dailyCost - row.daily_cost) < 0.006
          ? old.dailyCost
          : row.daily_cost,
      spendPeriod: old?.spendPeriod,
      moneyOn: old?.moneyOn ?? row.daily_cost != null,
      reminder,
      timeZone: deviceTimeZone(),
      checkins: (myCheckins.data ?? [])
        .filter((c) => c.challenge_id === row.id)
        .map((c) => ({ date: c.date, status: c.status as 'clean' | 'slipped' })),
      freezes: (freezes.data ?? []).filter((f) => f.challenge_id === row.id && f.user_id === me).map((f) => f.date),
      // Days the group was on hold for me count like a pause: no answers, and the chain doesn't break.
      pauses: holdsAsPauses(memberList.find((m) => m.isMe)?.holds),
      createdAt: row.created_at,
      endedAt: null,
      remote: {
        inviteCode: row.invite_code,
        ownerId: row.owner_id,
        challengeStart: row.start_date,
        lengthDays: row.length_days,
        members: memberList,
        groupCheckins: gc.map((c) => ({ userId: c.user_id, date: c.date, status: c.status as 'clean' | 'slipped' | 'reset' })),
        groupFreezes: (freezes.data ?? []).filter((f) => f.challenge_id === row.id).map((f) => ({ userId: f.user_id, date: f.date })),
        friendMilestones: (milestones.data ?? [])
          .filter((m) => m.challenge_id === row.id && m.user_id && m.user_id !== me && ['chain', 'complete', 'money'].includes(m.kind))
          .map((m) => ({
            id: m.id,
            userId: m.user_id!,
            kind: m.kind as 'chain' | 'complete' | 'money',
            value: m.value,
            reachedOn: m.reached_on,
          })),
        groupMilestoneIds: Object.fromEntries(
          (milestones.data ?? []).filter((m) => m.challenge_id === row.id && m.user_id == null).map((m) => [`${m.kind}:${m.value}`, m.id]),
        ),
        cheersSent: (sent.data ?? [])
          .filter((x) => x.challenge_id === row.id)
          .map((x) => ({
            toUserId: x.to_user_id,
            milestoneId: x.milestone,
            kind: x.kind as CheerKind,
            sentOn: localDate(new Date(x.created_at), deviceTimeZone()),
          })),
        nudgedToday,
        blockedIds,
        eveningMessage: row.evening_message,
      },
    } satisfies Challenge;
  });
  setRemoteChallenges(result);
}

// ---------------------------------------------------------------------------
// Creating and joining
// ---------------------------------------------------------------------------

export async function createGroupChallenge(draft: ChallengeDraft): Promise<{ id: string; inviteCode: string }> {
  const me = getState().userId;
  if (!me) throw new Error('Sign in first');
  const today = localDate(new Date(), deviceTimeZone());
  const { data, error } = await supabase
    .from('challenges')
    .insert({
      owner_id: me,
      habit_type: draft.habit,
      custom_label: draft.customLabel,
      length_days: draft.lengthDays,
      start_date: today,
      daily_cost: draft.moneyOn ? draft.dailyCost : null,
    })
    .select('id, invite_code')
    .single();
  fail(error);
  const m = await supabase
    .from('challenge_members')
    .insert({ challenge_id: data!.id, user_id: me, joined_on: today, reminder_time: toTime(draft.reminder) });
  fail(m.error);
  await syncGroups();
  if (draft.reminders) updateChallenge(data!.id, { reminders: draft.reminders });
  return { id: data!.id, inviteCode: data!.invite_code };
}

export interface InvitePreview {
  challengeId: string;
  habit: HabitId;
  customLabel: string | null;
  lengthDays: number | null;
  startDate: LocalDate;
  ownerName: string;
  memberCount: number;
}

export async function previewInvite(code: string): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('preview_invite', { p_code: code.trim() });
  fail(error);
  const row = data?.[0];
  if (!row) return null;
  return {
    challengeId: row.challenge_id,
    habit: row.habit_type as HabitId,
    customLabel: row.custom_label,
    lengthDays: row.length_days,
    startDate: row.start_date,
    ownerName: row.owner_name,
    memberCount: row.member_count,
  };
}

export async function joinByCode(code: string, reminder = { hour: 21, minute: 0 }): Promise<string> {
  const { data, error } = await supabase.rpc('join_challenge', { p_code: code.trim(), p_reminder: toTime(reminder) });
  fail(error);
  await syncGroups();
  notifyJoined(data!).catch(() => {});
  return data!;
}

export function inviteMessage(c: Challenge): string {
  const code = c.remote?.inviteCode ?? '';
  return `Join my Clean Chain challenge. One link a day, together.\n${config.inviteUrl(code)}\nOr open Clean Chain and enter code ${code}.`;
}

export async function leaveGroup(challengeId: string): Promise<void> {
  const me = getState().userId;
  const c = getState().challenges.find((x) => x.id === challengeId);
  if (!me || !c?.remote) return;
  // Your past days stay in the group; if you created it, it passes to the
  // longest-standing member (or ends if you were the last one).
  const { error } = await supabase.rpc('leave_challenge', { p_challenge: challengeId });
  fail(error);
  deleteChallenge(challengeId);
}

/** The creator removes someone. Their past days stay; they stop counting from today. */
export async function removeMember(challengeId: string, userId: string): Promise<void> {
  const { error } = await supabase.rpc('remove_member', { p_challenge: challengeId, p_user: userId });
  fail(error);
  await syncGroups();
}

export async function updateGroupReminder(challengeId: string, reminder: { hour: number; minute: number }) {
  const me = getState().userId;
  if (!me) return;
  await supabase
    .from('challenge_members')
    .update({ reminder_time: toTime(reminder) })
    .eq('challenge_id', challengeId)
    .eq('user_id', me);
}

// ---------------------------------------------------------------------------
// Moving solo challenges into the account
// ---------------------------------------------------------------------------

/** Uploads every solo challenge on the phone into the account, then removes the local copies. */
export async function moveSoloToAccount(): Promise<number> {
  const solo = localChallenges(getState()).filter((c) => !c.endedAt);
  const moved: { id: string; reminders: ReminderTime[] }[] = [];
  for (const c of solo) {
    const { data, error } = await supabase.rpc('import_solo_challenge', {
      p: {
        habit_type: c.habit,
        custom_label: c.customLabel,
        length_days: c.lengthDays,
        start_date: c.startDate,
        daily_cost: c.moneyOn ? c.dailyCost : null,
        reminder_time: toTime(c.reminder),
        checkins: c.checkins.map((x) => ({ date: x.date, status: x.status })),
        freezes: c.freezes,
      },
    });
    fail(error);
    if (data) moved.push({ id: data, reminders: reminderTimes(c, getState().settings) });
    deleteChallenge(c.id);
  }
  await syncGroups();
  for (const { id, reminders } of moved) updateChallenge(id, { reminders });
  return solo.length;
}

// ---------------------------------------------------------------------------
// Push notifications
// ---------------------------------------------------------------------------

export async function savePushToken(token: string) {
  const me = getState().userId;
  if (!me) return;
  await supabase.from('push_tokens').upsert({ user_id: me, token, updated_at: new Date().toISOString() });
}

/** Tells the rest of the group that you joined (edge function `notify-join`). */
async function notifyJoined(challengeId: string) {
  await supabase.functions.invoke('notify-join', { body: { challengeId } });
}

// ---------------------------------------------------------------------------
// Writes from the store (check-ins and freezes)
// ---------------------------------------------------------------------------

setRemoteHooks({
  checkin: (c, date, status) => {
    const me = getState().userId;
    if (!me) return;
    supabase
      .from('checkins')
      .upsert({ challenge_id: c.id, user_id: me, date, status }, { onConflict: 'challenge_id,user_id,date' })
      .then(({ error }) => {
        // On failure, reload from the server so the phone shows the truth.
        if (error) syncGroups().catch(() => {});
      });
  },
  undo: (c, date) => {
    const me = getState().userId;
    if (!me) return;
    supabase
      .from('checkins')
      .delete()
      .match({ challenge_id: c.id, user_id: me, date })
      .then(({ error }) => {
        if (error) syncGroups().catch(() => {});
      });
  },
  freeze: (c, date) => {
    supabase.rpc('use_freeze', { p_challenge: c.id, p_date: date }).then(({ error }) => {
      if (error) syncGroups().catch(() => {});
    });
  },
  milestones: (c, items, reachedOn) => {
    const me = getState().userId;
    if (!me) return;
    // A unique index keeps one row per milestone. One insert each, so a row
    // another member already wrote (error 23505) doesn't block the rest.
    for (const m of items) {
      supabase
        .from('milestones')
        .insert({ challenge_id: c.id, user_id: m.group ? null : me, kind: m.kind, value: m.value, reached_on: reachedOn })
        .then(() => {});
    }
  },
});

// ---------------------------------------------------------------------------
// Cheers (brief, section 5a): presets only, one quiet push each
// ---------------------------------------------------------------------------

export const CHEERS: { kind: CheerKind; label: string }[] = [
  { kind: 'proud', label: 'Proud of you' },
  { kind: 'keep_going', label: 'Keep going' },
  { kind: 'inspiring', label: 'Inspiring' },
];

/**
 * Send a cheer to one or more fellow members. A cheer already sent today to
 * the same person for the same milestone is skipped by the server.
 */
export async function sendCheer(c: Challenge, toUserIds: string[], kind: CheerKind, milestoneId: string | null = null) {
  const me = getState().userId;
  if (!me || !c.remote || toUserIds.length === 0) return;
  const today = localDate(new Date(), deviceTimeZone());
  addSentCheers(
    c.id,
    toUserIds.map((toUserId) => ({ toUserId, milestoneId, kind, sentOn: today })),
  );
  const results = await Promise.all(
    toUserIds.map((to) =>
      supabase
        .from('cheers')
        .insert({ challenge_id: c.id, from_user_id: me, to_user_id: to, kind, milestone: milestoneId })
        .select('id')
        .single(),
    ),
  );
  // 23505: already cheered them today for this. That's fine, just no new push.
  const failed = results.find((r) => r.error && r.error.code !== '23505');
  if (failed?.error) {
    syncGroups().catch(() => {});
    throw new Error(failed.error.message);
  }
  const ids = results.flatMap((r) => (r.data ? [r.data.id] : []));
  if (ids.length > 0) await supabase.functions.invoke('notify-cheer', { body: { cheerIds: ids } }).catch(() => {});
}

// ---------------------------------------------------------------------------
// Nudges, blocking and reporting (brief, section 5b)
// ---------------------------------------------------------------------------

/** One quiet nudge a day to a friend who hasn't checked in yet. */
export async function sendNudge(c: Challenge, toUserId: string): Promise<void> {
  const me = getState().userId;
  if (!me || !c.remote) return;
  addNudged(c.id, toUserId);
  const { data, error } = await supabase
    .from('nudges')
    .insert({ challenge_id: c.id, from_user_id: me, to_user_id: toUserId })
    .select('id')
    .single();
  if (error?.code === '23505') return; // already nudged them today
  if (error) {
    syncGroups().catch(() => {});
    throw new Error(error.message);
  }
  await supabase.functions.invoke('notify-nudge', { body: { nudgeId: data.id } }).catch(() => {});
}

export async function blockUser(userId: string): Promise<void> {
  const me = getState().userId;
  if (!me) return;
  addBlocked(userId);
  const { error } = await supabase.from('blocks').insert({ blocker_id: me, blocked_id: userId });
  if (error && error.code !== '23505') throw new Error(error.message);
}

export type ReportReason = 'name_or_emoji' | 'harassment' | 'spam' | 'other';

export async function reportUser(userId: string, challengeId: string | null, reason: ReportReason, details?: string) {
  const me = getState().userId;
  if (!me) return;
  const { error } = await supabase
    .from('reports')
    .insert({ reporter_id: me, reported_id: userId, challenge_id: challengeId, reason, details: details?.slice(0, 500) || null });
  fail(error);
}

/** The creator gives the whole group more days (null = open-ended). */
export async function extendGroup(c: Challenge, moreDays: number | null): Promise<void> {
  if (!c.remote) return;
  const length = moreDays == null || c.remote.lengthDays == null ? null : c.remote.lengthDays + moreDays;
  const { error } = await supabase.from('challenges').update({ length_days: length }).eq('id', c.id);
  fail(error);
  await syncGroups();
}

/** The creator sets the words of the group's last reminder of the day (null = default). */
export async function setEveningMessage(c: Challenge, message: string | null): Promise<void> {
  if (!c.remote) return;
  const { error } = await supabase
    .from('challenges')
    .update({ evening_message: message?.trim().slice(0, 80) || null })
    .eq('id', c.id);
  fail(error);
  await syncGroups();
}
