/**
 * Stats insights (Dee, Dec 17 2026): the calendar heatmap, money kept over
 * time with what it could buy, and general health milestones for smoking and
 * vaping. Pure functions, so they are tested without the UI.
 */
import type { Day, DayState } from './chain';
import { addDays, type LocalDate } from './dates';
import type { HabitId } from './habits';

// ---------- Calendar heatmap ----------

export interface MonthCell {
  /** null = padding before the 1st or after the last day. */
  date: LocalDate | null;
  day: number | null;
  /** null = outside the challenge (before it started, or not reached yet). */
  state: DayState | null;
  today: boolean;
}

/** "2026-12" for a date. */
export function monthOf(d: LocalDate): string {
  return d.slice(0, 7);
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Weeks of a month, Monday first, with each day's state from the chain. */
export function monthGrid(month: string, days: Day[], today: LocalDate): MonthCell[][] {
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const byDate = new Map(days.map((d) => [d.date, d.state]));

  const cells: MonthCell[] = Array.from({ length: lead }, () => ({ date: null, day: null, state: null, today: false }));
  for (let i = 0; i < count; i++) {
    const date = addDays(first, i);
    cells.push({ date, day: i + 1, state: byDate.get(date) ?? null, today: date === today });
  }
  while (cells.length % 7) cells.push({ date: null, day: null, state: null, today: false });

  const weeks: MonthCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

// ---------- Money over time ----------

export interface MoneyPoint {
  date: LocalDate;
  total: number;
}

/** Running total of money kept, one point per day of the challenge so far. */
export function moneyOverTime(days: Day[], dailyCost: number): MoneyPoint[] {
  let total = 0;
  return days
    .filter((d) => d.state !== 'pending')
    .map((d) => {
      if (d.state === 'clean') total += dailyCost;
      return { date: d.date, total: Math.round(total * 100) / 100 };
    });
}

/** At most `n` points, evenly spread and always ending on the latest. */
export function sample<T>(points: T[], n: number): T[] {
  if (points.length <= n) return points;
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(points[Math.round((i * (points.length - 1)) / (n - 1))]);
  return out;
}

/** Rough everyday things an amount could pay for. Amounts are in the user's own currency. */
const TREATS: { min: number; text: string }[] = [
  { min: 2000, text: 'a holiday' },
  { min: 800, text: 'a new phone' },
  { min: 300, text: 'a weekend away' },
  { min: 120, text: 'concert tickets' },
  { min: 60, text: 'a nice dinner out' },
  { min: 25, text: 'a cinema trip with snacks' },
  { min: 10, text: 'a good lunch' },
  { min: 4, text: 'a coffee' },
];

export function couldBuy(amount: number): string | null {
  return TREATS.find((t) => amount >= t.min)?.text ?? null;
}

// ---------- Health milestones ----------

export interface HealthMilestone {
  day: number;
  text: string;
}

export interface HealthInfo {
  /** Card title: the body for most habits, the mind for social media. */
  title: string;
  icon: 'heart.fill' | 'brain.head.profile';
  milestones: HealthMilestone[];
  source: string;
  sourceUrl: string;
  /** A second source, when one milestone comes from another study. */
  source2?: { name: string; url: string };
  /** Shown above the timeline, e.g. alcohol withdrawal for heavy drinkers. */
  caution?: string;
}

const BODY = { title: "What's happening in your body", icon: 'heart.fill' } as const;

/**
 * General information only, never medical advice (brief, section 8). Smoking
 * follows the NHS quit-smoking timeline. Vaping has less research, so it only
 * covers nicotine withdrawal, from Australia's Department of Health.
 */
const SMOKING: HealthInfo = {
  ...BODY,
  source: 'NHS (UK)',
  sourceUrl: 'https://www.nhs.uk/better-health/quit-smoking/',
  milestones: [
    { day: 1, text: 'Within 8 hours, oxygen levels recover and the carbon monoxide in your blood halves.' },
    { day: 2, text: "After 48 hours, carbon monoxide is down to a non-smoker's level. Taste and smell start to improve." },
    { day: 3, text: 'After 72 hours, breathing often feels easier and energy picks up.' },
    { day: 14, text: 'Between 2 and 12 weeks, circulation improves.' },
    { day: 28, text: '28 days smoke-free makes quitting for good much more likely.' },
    { day: 90, text: 'Between 3 and 9 months, coughing and wheezing ease as lung function improves by up to 10%.' },
    { day: 365, text: "After a year, the risk of a heart attack is about half a smoker's." },
  ],
};

const VAPING: HealthInfo = {
  ...BODY,
  source: 'Australian Government Department of Health',
  sourceUrl: 'https://www.health.gov.au/topics/smoking-vaping-and-tobacco/how-to-quit/what-it-feels-like',
  milestones: [
    { day: 1, text: 'The first week is usually the hardest. Cravings come and go, and each one passes.' },
    { day: 7, text: 'First week done. Cravings tend to come less often from here.' },
    { day: 14, text: 'After the first couple of weeks, the chances of staying vape-free are much higher.' },
    { day: 30, text: 'After about a month, most people feel much better.' },
  ],
};

/** Alcohol: NSW Health's timeline (Dec 2026). Heavy daily drinkers get a caution first. */
const ALCOHOL: HealthInfo = {
  ...BODY,
  source: 'NSW Health',
  sourceUrl: 'https://yourroom.health.nsw.gov.au/whats-new/Pages/health-benefits-when-you-stop-drinking.aspx',
  caution: 'If you drink heavily every day, talk to a doctor before stopping. Withdrawal can be serious.',
  milestones: [
    { day: 1, text: 'Alcohol takes about 24 hours to leave your body, and dehydration starts to ease.' },
    { day: 7, text: 'After a week, sleep often improves and mornings can feel more energetic.' },
    { day: 30, text: 'After a few weeks, most people start to feel better. Bloating and heartburn often settle within four weeks.' },
    { day: 180, text: 'Liver repair starts within weeks. For moderate drinkers, damage may be fully reversed by about six months.' },
    { day: 365, text: 'Longer term, the risk of heart disease, stroke, type 2 diabetes and several cancers goes down.' },
  ],
};

/** Added sugar: the evidence is softer, so it's one study's findings, said as such. */
const SUGAR: HealthInfo = {
  ...BODY,
  source: 'a Monell Chemical Senses Center study (2016)',
  sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/26607941/',
  milestones: [
    { day: 60, text: 'In one study, after about two months of cutting sugar, people found low-sugar foods tasted sweeter.' },
    { day: 90, text: 'By three months, people in that study rated sweet foods about 40% sweeter than those who kept eating sugar.' },
  ],
};

/** Junk food: one recent trial on less processed food. */
const JUNK: HealthInfo = {
  ...BODY,
  source: 'a UCL trial (2025)',
  sourceUrl: 'https://www.ucl.ac.uk/news/2025/aug/less-processed-diet-may-be-more-beneficial-weight-loss',
  milestones: [
    {
      day: 56,
      text: 'In one trial, people who ate mostly unprocessed food for 8 weeks had fewer cravings and found them easier to resist.',
    },
  ],
};

/** Social media: the mind, not the body. */
const SOCIAL: HealthInfo = {
  title: "What's changing for you",
  icon: 'brain.head.profile',
  source: 'the University of Bath',
  sourceUrl: 'https://www.bath.ac.uk/announcements/social-media-break-improves-mental-health-new-study/',
  source2: {
    name: 'JAMA Network Open (via NPR)',
    url: 'https://www.npr.org/2025/12/02/nx-s1-5627156/social-media-digital-detox-depression-anxiety',
  },
  milestones: [
    {
      day: 7,
      text: 'In one trial, a week off social media lifted wellbeing and eased anxiety and low mood. In another, young adults also slept better after a week.',
    },
  ],
};

export function healthInfo(habit: HabitId): HealthInfo | null {
  if (habit === 'smoking') return SMOKING;
  if (habit === 'vape' || habit === 'vaping') return VAPING;
  if (habit === 'alcohol') return ALCOHOL;
  if (habit === 'sugar') return SUGAR;
  if (habit === 'junk') return JUNK;
  if (habit === 'social') return SOCIAL;
  return null; // custom: we can't know the habit
}

/** Milestones reached after `days` clean days in a row, and the next one. */
export function healthProgress(info: HealthInfo, days: number) {
  const reached = info.milestones.filter((m) => days >= m.day);
  const next = info.milestones.find((m) => days < m.day) ?? null;
  return { reached, next };
}
