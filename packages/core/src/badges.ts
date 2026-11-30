import { weekKey } from './streak';
import { tr } from './i18n';

export type BadgeFamily = 'streak' | 'sessions' | 'prs' | 'volume' | 'goal';

export interface Badge {
  id: string;
  family: BadgeFamily;
  /** threshold reached (weeks, sessions, records, tonnes); 0 for goals */
  value: number;
  title: string;
  desc: string;
  achievedAt: string;
}

export interface NextBadge {
  family: Exclude<BadgeFamily, 'goal'>;
  title: string;
  current: number;
  target: number;
}

export const BADGE_STEPS: Record<Exclude<BadgeFamily, 'goal'>, number[]> = {
  streak: [4, 8, 12, 26, 52, 104],
  sessions: [10, 25, 50, 100, 250, 500, 1000],
  prs: [10, 25, 50, 100, 250, 500],
  volume: [10, 50, 100, 250, 500, 1000, 2500],
};

export interface BadgeInput {
  /** finished sessions: start time and volume in kg */
  sessions: { startedAt: string; volumeKg: number }[];
  /** time of every record set */
  prDates: string[];
  weeklyGoal: number;
  goals: { id: string; title: string; achievedAt: string | null }[];
}

/** Badges are derived from the history only, so they never disagree with the data. */
export function computeBadges(input: BadgeInput): { earned: Badge[]; next: NextBadge[] } {
  const sessions = [...input.sessions].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  const earned: Badge[] = [];
  const next: NextBadge[] = [];

  // sessions
  const sSteps = BADGE_STEPS.sessions;
  for (const n of sSteps) {
    const s = sessions[n - 1];
    if (s) earned.push({ id: `sessions-${n}`, family: 'sessions', value: n, title: tr('badge.sessions.title', { n }), desc: tr('badge.sessions.desc', { n }), achievedAt: s.startedAt });
  }
  const nextS = sSteps.find((n) => sessions.length < n);
  if (nextS) next.push({ family: 'sessions', title: tr('badge.sessions.title', { n: nextS }), current: sessions.length, target: nextS });

  // records
  const prs = [...input.prDates].sort();
  for (const n of BADGE_STEPS.prs) {
    const d = prs[n - 1];
    if (d) earned.push({ id: `prs-${n}`, family: 'prs', value: n, title: tr('badge.prs.title', { n }), desc: tr('badge.prs.desc', { n }), achievedAt: d });
  }
  const nextP = BADGE_STEPS.prs.find((n) => prs.length < n);
  if (nextP) next.push({ family: 'prs', title: tr('badge.prs.title', { n: nextP }), current: prs.length, target: nextP });

  // volume (tonnes)
  let total = 0;
  const vSteps = [...BADGE_STEPS.volume];
  for (const s of sessions) {
    total += s.volumeKg;
    while (vSteps.length && total >= vSteps[0]! * 1000) {
      const n = vSteps.shift()!;
      earned.push({ id: `volume-${n}`, family: 'volume', value: n, title: tr('badge.volume.title', { n }), desc: tr('badge.volume.desc', { n }), achievedAt: s.startedAt });
    }
  }
  if (vSteps.length) next.push({ family: 'volume', title: tr('badge.volume.title', { n: vSteps[0]! }), current: Math.floor(total / 1000), target: vSteps[0]! });

  // streak: the session that completed the weekly goal marks the week
  const goal = Math.max(1, input.weeklyGoal);
  const byWeek = new Map<string, string[]>();
  for (const s of sessions) {
    const k = weekKey(s.startedAt);
    const list = byWeek.get(k) ?? [];
    list.push(s.startedAt);
    byWeek.set(k, list);
  }
  const weeks = [...byWeek.keys()].sort();
  let run = 0;
  let best = 0;
  let prev: string | null = null;
  const stSteps = [...BADGE_STEPS.streak];
  for (const w of weeks) {
    const list = byWeek.get(w)!;
    const reached = list.length >= goal;
    const consecutive = prev != null && isNextWeek(prev, w);
    if (reached) {
      run = consecutive ? run + 1 : 1;
      prev = w;
      best = Math.max(best, run);
      while (stSteps.length && run >= stSteps[0]!) {
        const n = stSteps.shift()!;
        earned.push({ id: `streak-${n}`, family: 'streak', value: n, title: tr('badge.streak.title', { n }), desc: tr('badge.streak.desc', { n }), achievedAt: list[goal - 1]! });
      }
    } else {
      run = 0;
      prev = null;
    }
  }
  if (stSteps.length) next.push({ family: 'streak', title: tr('badge.streak.title', { n: stSteps[0]! }), current: best, target: stSteps[0]! });

  for (const g of input.goals) {
    if (g.achievedAt) earned.push({ id: `goal-${g.id}`, family: 'goal', value: 0, title: tr('badge.goal.title'), desc: tr('badge.goal.desc', { goal: g.title }), achievedAt: g.achievedAt });
  }

  earned.sort((a, b) => (a.achievedAt < b.achievedAt ? 1 : -1));
  return { earned, next };
}

function isNextWeek(a: string, b: string): boolean {
  const [y, m, d] = a.split('-').map(Number);
  return weekKey(new Date(y!, (m ?? 1) - 1, (d ?? 1) + 7).toISOString()) === b;
}
