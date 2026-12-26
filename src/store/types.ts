import type { Checkin, Hold, Pause } from '@/lib/chain';
import type { LocalDate } from '@/lib/dates';
import type { HabitId, SpendPeriod } from '@/lib/habits';

export interface ReminderTime {
  hour: number;
  minute: number;
}

export interface Member {
  userId: string;
  name: string;
  emoji: string;
  joinedOn: LocalDate;
  /** The day they left or were removed; their earlier days still count. */
  leftOn: LocalDate | null;
  timeZone: string;
  isMe: boolean;
  /** The friend lets their name appear on other members' share cards. */
  allowNameOnCards: boolean;
  /** Days the group was on hold for this member, after their Pro ended. */
  holds?: Hold[];
}

export type CheerKind = 'proud' | 'keep_going' | 'inspiring';

/** A fellow member's recent milestone, for the card on Home. */
export interface FriendMilestone {
  id: string;
  userId: string;
  kind: 'chain' | 'complete' | 'money';
  value: number;
  reachedOn: LocalDate;
}

/** A cheer I sent, so the buttons show it was sent. */
export interface SentCheer {
  toUserId: string;
  milestoneId: string | null;
  kind: CheerKind;
  sentOn: LocalDate;
}

/** Extra data for a group challenge stored in Supabase. */
export interface RemoteInfo {
  inviteCode: string;
  ownerId: string;
  /** The group's start date. The Challenge's own startDate is when you joined. */
  challengeStart: LocalDate;
  /** The group's length. The Challenge's own lengthDays runs from when you joined. */
  lengthDays: number | null;
  members: Member[];
  /** Everyone's check-ins. Other people's slips arrive as 'reset' unless they share them. */
  groupCheckins: { userId: string; date: LocalDate; status: 'clean' | 'slipped' | 'reset' }[];
  groupFreezes: { userId: string; date: LocalDate }[];
  /** Other members' milestones from the last few days. */
  friendMilestones?: FriendMilestone[];
  /** Group milestone rows (user_id null), so cheers can point at them. */
  groupMilestoneIds?: Record<string, string>;
  cheersSent?: SentCheer[];
  /** The creator's words for the day's last reminder in this group. */
  eveningMessage?: string | null;
  /** Friends you've nudged today (UTC day, one nudge a day each). */
  nudgedToday?: string[];
  /** People you've blocked: no cheers or nudges either way. */
  blockedIds?: string[];
}

/**
 * A challenge. Solo challenges live only on the phone; group challenges
 * (remote set) are cached here from Supabase.
 */
export interface Challenge {
  id: string;
  habit: HabitId;
  customLabel: string | null;
  why: string | null;
  /** null = open-ended. */
  lengthDays: number | null;
  startDate: LocalDate;
  /** What the user usually spends per day, for money saved. */
  dailyCost: number | null;
  /** The period they entered it in ("$30 a week"); dailyCost is worked out from it. */
  spendPeriod?: SpendPeriod;
  moneyOn: boolean;
  /** The first reminder time, also kept on the server so it survives a reinstall. */
  reminder: ReminderTime;
  /** Every reminder time, up to four, empty for none (kept on the phone). Unset before 1.0.20. */
  reminders?: ReminderTime[];
  /** Pro: the reminder's own text. Kept on the phone only. */
  reminderMessage?: string | null;
  timeZone: string;
  checkins: Checkin[];
  freezes: LocalDate[];
  /** Pro pauses (solo challenges only). */
  pauses?: Pause[];
  createdAt: string;
  /** Set when the user ends or deletes an open-ended challenge early. */
  endedAt: string | null;
  /** The finish screen has been shown for this challenge. */
  finishSeen?: boolean;
  /** Said yes to being asked how it's going after finishing: the day they said it (lib/checkBacks.ts). */
  checkBackFrom?: LocalDate;
  /** Before `reminders`: the separate evening reminder. Only read by reminderTimes(). */
  eveningOn?: boolean;
  remote?: RemoteInfo | null;
}

export interface Settings {
  /** Brief, section 4: slips stay private by default. */
  showSlipsToGroup: boolean;
  /** Brief, section 5a: friends may show my name on their cards. Off by default. */
  allowNameOnFriendCards: boolean;
  alcoholNoticeSeen: boolean;
  /** Said yes to "Are you 18 or older?" for alcohol, smoking and vaping. */
  adultConfirmed?: boolean;
  /** The App Store rating prompt has been asked for (once ever). */
  reviewAsked?: boolean;
  /** Random id for this install, sent with feedback when signed out. */
  installId?: string;
  /** Before Challenge.reminders: a second, late reminder. Only read by reminderTimes(). */
  eveningReminder?: boolean;
  /** Its time. Default 9:30 PM. */
  eveningTime?: { hour: number; minute: number };
  /** Joined through a friend's invite on a new account: sees the 14-day trial. */
  referred?: boolean;
  /** Your progress toward free months for inviting friends. */
  referrals?: { joined: number; towardNext: number; monthsThisYear: number };
  /** Has Pro now (RevenueCat, or the Test Pro switch). */
  isPro: boolean;
  /**
   * The day Pro ended, while it stays ended (brief, section 6). Freezes earned
   * before it stay usable, and money kept stops counting at it.
   */
  proEndedOn?: LocalDate;
  /** Without Pro, the one solo challenge and one group you keep checking in to. */
  keptSoloId?: string;
  keptGroupId?: string;
  /** The App Store couldn't take the last payment; Pro keeps working while Apple retries. */
  billingIssue?: boolean;
  /** Where to manage the subscription (from RevenueCat). */
  manageUrl?: string;
  /** When Pro runs out (ISO), and whether it renews; for the heads-up 3 days before. */
  proExpiresAt?: string | null;
  proWillRenew?: boolean;
  /** ISO currency code for money kept; unset = Automatic, from the phone's region. */
  currency?: string;
  /** Test builds only: Pro switched on by hand in Settings. */
  testPro?: boolean;
  /** Which shared test account this phone is signed in as (test builds only). */
  testUser?: number;
  remindersOn: boolean;
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  /** The intro before onboarding has played once on this phone. */
  introSeen?: boolean;
  displayName: string | null;
  challenges: Challenge[];
  settings: Settings;
  /** Milestones already celebrated, as "challengeId:kind:value". */
  celebrated: string[];
  /** The day each group's chain last lit up here because everyone was in, by challenge id. */
  groupLit?: Record<string, LocalDate>;
  /** Signed-in Supabase user, if any. The session itself is kept by supabase-js. */
  userId: string | null;
}

export const initialState: AppState = {
  version: 1,
  onboarded: false,
  displayName: null,
  challenges: [],
  settings: { showSlipsToGroup: false, allowNameOnFriendCards: false, alcoholNoticeSeen: false, isPro: false, remindersOn: true },
  celebrated: [],
  userId: null,
};
