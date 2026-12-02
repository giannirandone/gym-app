import type { Performance, SetRecord, Unit } from './types';
import { isWorkSet, toKg } from './units';

/**
 * Training days at a glance. The color says how much of the plan got done (duty), the star says
 * whether a weight went up (progress). Both are definitions, not science: see DAY_RULES.
 */
export type DayColor = 'blue' | 'green' | 'yellow' | 'red';

export const DAY_RULES = {
  /** share of planned work sets for green */
  green: 0.95,
  /** every exercise needs at least this many work sets for green (or all of them, if fewer were planned) */
  greenMinSets: 2,
  /** below this share the day counts as "only went through the motions" */
  red: 1 / 3,
  /** sessions without a plan: fewer work sets than this are red */
  freeMinSets: 4,
  /** a heavier set only counts as an increase with at least this many reps when no rep range is known */
  defaultRepMin: 6,
} as const;

export interface DaySession {
  id: string;
  title: string;
  startedAt: string;
  /** planned work sets per exercise id; null when nothing was planned (free session) */
  planned: Map<string, number> | null;
  performances: Performance[];
}

export interface DayEval {
  color: DayColor;
  /** planned work sets that were done (capped per exercise), and all planned work sets; null without a plan */
  done: number;
  planned: number | null;
  share: number | null;
  /** all logged work sets of the day */
  workSets: number;
  /** exercises of the plan with fewer work sets than needed for green */
  short: string[];
}

const workOf = (p: Performance | undefined) => (p ? p.sets.filter(isWorkSet).length : 0);

/** Color of one day from its sessions (usually one). */
export function evaluateDay(sessions: DaySession[]): DayEval {
  let planned = 0;
  let done = 0;
  let anyPlan = false;
  let workSets = 0;
  const short: string[] = [];
  let freeOk = true;
  for (const s of sessions) {
    const byEx = new Map<string, Performance>();
    for (const p of s.performances) byEx.set(p.exerciseId, p);
    workSets += s.performances.reduce((n, p) => n + workOf(p), 0);
    if (s.planned && s.planned.size) {
      anyPlan = true;
      for (const [exId, n] of s.planned) {
        if (n <= 0) continue;
        const w = workOf(byEx.get(exId));
        planned += n;
        done += Math.min(w, n);
        if (w < Math.min(DAY_RULES.greenMinSets, n)) short.push(exId);
      }
    } else {
      for (const p of s.performances) if (workOf(p) > 0 && workOf(p) < DAY_RULES.greenMinSets) freeOk = false;
    }
  }
  if (anyPlan && planned > 0) {
    const share = done / planned;
    const color: DayColor = share >= 1 ? 'blue' : share >= DAY_RULES.green && !short.length ? 'green' : share >= DAY_RULES.red ? 'yellow' : 'red';
    return { color, done, planned, share, workSets, short };
  }
  const color: DayColor = workSets < DAY_RULES.freeMinSets ? 'red' : freeOk ? 'green' : 'yellow';
  return { color, done: workSets, planned: null, share: null, workSets, short };
}

export interface WeightIncrease {
  exerciseId: string;
  load: number;
  unit: Unit;
  reps: number;
  /** heaviest earlier load with at least repMin reps, in kg */
  previousKg: number;
}

/**
 * A weight increase: a work set heavier than every earlier work set of the same exercise that
 * reached the bottom of the rep range. Heavy singles below the range do not count, and neither does
 * returning to an old weight after a break.
 */
export function weightIncrease(perf: Performance, earlier: Performance[], repMin: number = DAY_RULES.defaultRepMin): WeightIncrease | null {
  let best = -Infinity;
  for (const p of earlier) {
    for (const s of p.sets) {
      if (!isWorkSet(s) || s.load == null || s.reps == null || s.reps < repMin) continue;
      best = Math.max(best, toKg(s.load, s.unit));
    }
  }
  if (best === -Infinity) return null;
  let hit: SetRecord | null = null;
  for (const s of perf.sets) {
    if (!isWorkSet(s) || s.load == null || s.reps == null || s.reps < repMin) continue;
    const kg = toKg(s.load, s.unit);
    if (kg > best + 0.01 && (!hit || kg > toKg(hit.load as number, hit.unit))) hit = s;
  }
  return hit ? { exerciseId: perf.exerciseId, load: hit.load as number, unit: hit.unit, reps: hit.reps as number, previousKg: Math.round(best * 100) / 100 } : null;
}
