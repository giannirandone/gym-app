import type { ExerciseMeta, Performance, SessionRecord, Unit } from './types';
import { e1rm, bestE1rm } from './records';
import { isWorkSet, toKg } from './units';
import { weekKey } from './streak';
import { weeklyMuscleSets } from './analysis';
import { muscleName, num, tr } from './i18n';
import { vtaperSeries, type DatedValue } from './body';

export type GoalSpec =
  | { kind: 'lift'; exerciseId: string; load: number; unit: Unit; reps: number }
  | { kind: 'body'; metric: string; target: number; unit: string; direction: 'down' | 'up'; start?: number | null }
  | { kind: 'habit'; perWeek: number; weeks: number }
  | { kind: 'volume'; muscle: string; sets: number }
  /** shoulder circumference / waist circumference, target chosen by you */
  | { kind: 'vtaper'; target: number; start?: number | null };

export interface GoalEval {
  achieved: boolean;
  /** first time the goal was met, if known */
  achievedAt: string | null;
  /** 0..1 */
  progress: number;
  current: string;
  target: string;
}

export interface GoalContext {
  performances: Map<string, Performance[]>;
  meta: Map<string, ExerciseMeta>;
  records: SessionRecord[];
  /** smoothed series per metric kind, oldest first */
  metricTrend: (metric: string) => { date: string; trend: number }[];
  nowIso: string;
  /** goal created at (ISO); habit and body goals count from here */
  since: string;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function goalTitle(g: GoalSpec, meta: Map<string, ExerciseMeta>, metricLabel: (k: string) => string = (k) => k): string {
  switch (g.kind) {
    case 'lift':
      return tr('goal.lift', { name: meta.get(g.exerciseId)?.name ?? tr('exercise.fallback'), load: `${num(g.load, 2)} ${g.unit}`, reps: g.reps });
    case 'body':
      return tr(g.direction === 'down' ? 'goal.body.down' : 'goal.body.up', { metric: metricLabel(g.metric), value: `${num(g.target, 1)} ${g.unit}` });
    case 'habit':
      return tr('goal.habit', { n: g.weeks, perWeek: g.perWeek });
    case 'volume':
      return tr('goal.volume', { muscle: muscleName(g.muscle), sets: g.sets });
    case 'vtaper':
      return tr('goal.vtaper', { v: num(g.target, 2) });
  }
}

export function evaluateGoal(g: GoalSpec, ctx: GoalContext): GoalEval {
  switch (g.kind) {
    case 'lift': {
      const perfs = [...(ctx.performances.get(g.exerciseId) ?? [])].sort((a, b) => (a.date < b.date ? -1 : 1));
      const targetKg = toKg(g.load, g.unit);
      const targetE = targetKg * (1 + g.reps / 30);
      let achievedAt: string | null = null;
      let bestE = 0;
      for (const p of perfs) {
        for (const s of p.sets) {
          if (!isWorkSet(s) || s.load == null || s.reps == null) continue;
          if (!achievedAt && toKg(s.load, s.unit) >= targetKg - 1e-6 && s.reps >= g.reps) achievedAt = p.date;
          const e = e1rm(s);
          if (e != null) bestE = Math.max(bestE, e);
        }
      }
      const last = perfs[perfs.length - 1];
      const lastE = last ? bestE1rm(last.sets) : null;
      return {
        achieved: !!achievedAt,
        achievedAt,
        progress: achievedAt ? 1 : clamp01(bestE / targetE),
        current: lastE != null ? `e1RM ${num(lastE, 1)} kg` : '–',
        target: `${num(g.load, 2)} ${g.unit} × ${g.reps}`,
      };
    }
    case 'body': {
      const series = ctx.metricTrend(g.metric);
      const since = ctx.since.slice(0, 10);
      const relevant = series.filter((p) => p.date >= since);
      const startVal = g.start ?? relevant[0]?.trend ?? series[series.length - 1]?.trend ?? null;
      const cur = series[series.length - 1]?.trend ?? null;
      let achievedAt: string | null = null;
      for (const p of relevant) {
        if ((g.direction === 'down' && p.trend <= g.target) || (g.direction === 'up' && p.trend >= g.target)) {
          achievedAt = `${p.date}T12:00:00.000Z`;
          break;
        }
      }
      let progress = 0;
      if (startVal != null && cur != null && startVal !== g.target) progress = clamp01((startVal - cur) / (startVal - g.target));
      return { achieved: !!achievedAt, achievedAt, progress: achievedAt ? 1 : progress, current: cur != null ? `${num(cur, 1)} ${g.unit}` : '–', target: `${num(g.target, 1)} ${g.unit}` };
    }
    case 'habit': {
      const perWeek = new Map<string, string[]>();
      for (const r of ctx.records) {
        if (r.startedAt < ctx.since) continue;
        const k = weekKey(r.startedAt);
        perWeek.set(k, [...(perWeek.get(k) ?? []), r.startedAt]);
      }
      let run = 0;
      let best = 0;
      let achievedAt: string | null = null;
      let cursor = weekKey(ctx.since);
      const end = weekKey(ctx.nowIso);
      while (cursor <= end) {
        const list = (perWeek.get(cursor) ?? []).sort();
        if (list.length >= g.perWeek) {
          run += 1;
          best = Math.max(best, run);
          if (!achievedAt && run >= g.weeks) achievedAt = list[g.perWeek - 1]!;
        } else if (cursor !== end) run = 0;
        const [y, m, d] = cursor.split('-').map(Number);
        cursor = weekKey(new Date(y!, (m ?? 1) - 1, (d ?? 1) + 7).toISOString());
      }
      return { achieved: !!achievedAt, achievedAt, progress: achievedAt ? 1 : clamp01(best / g.weeks), current: `${run}`, target: `${g.weeks}` };
    }
    case 'volume': {
      const { rows } = weeklyMuscleSets(ctx.records, ctx.meta, ctx.nowIso, 5);
      const avg = rows.find((r) => r.muscle === g.muscle)?.avg4 ?? 0;
      const achieved = avg >= g.sets;
      return { achieved, achievedAt: achieved ? ctx.nowIso : null, progress: clamp01(avg / g.sets), current: num(avg, 1), target: String(g.sets) };
    }
    case 'vtaper': {
      const series = vtaperSeries(ctx.metricTrend('shoulders'), ctx.metricTrend('waist'));
      const since = ctx.since.slice(0, 10);
      const relevant = series.filter((p) => p.date >= since);
      const cur = series[series.length - 1]?.ratio ?? null;
      const startVal = g.start ?? relevant[0]?.ratio ?? cur;
      const hit = relevant.find((p) => p.ratio >= g.target);
      let progress = 0;
      if (cur != null && startVal != null && g.target > startVal) progress = clamp01((cur - startVal) / (g.target - startVal));
      else if (cur != null && cur >= g.target) progress = 1;
      return { achieved: !!hit, achievedAt: hit ? `${hit.date}T12:00:00.000Z` : null, progress: hit ? 1 : progress, current: cur != null ? num(cur, 2) : '–', target: num(g.target, 2) };
    }
  }
}

export function metricPoints(rows: { local_date: string; value: number }[]): DatedValue[] {
  const byDay = new Map<string, number[]>();
  for (const r of rows) byDay.set(r.local_date, [...(byDay.get(r.local_date) ?? []), Number(r.value)]);
  return [...byDay.entries()].map(([date, vs]) => ({ date, value: vs.reduce((a, b) => a + b, 0) / vs.length })).sort((a, b) => (a.date < b.date ? -1 : 1));
}
