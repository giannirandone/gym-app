import type { ExerciseMeta, Performance, SessionRecord } from './types';
import { bestE1rm } from './records';
import { isHardSet, DEFAULT_FOCUS } from './volume';
import { isWorkSet } from './units';
import { weekKey } from './streak';
import { muscleName, num, tr } from './i18n';
import type { RefKey } from './refs';
import { RATE_RANGE, type Phase, type Rate } from './body';
import type { GoalSpec } from './goals';

const DAY = 86400000;

function mondayOf(iso: string): Date {
  const [y, m, d] = weekKey(iso).split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export interface MuscleWeeks {
  muscle: string;
  /** hard sets per week, oldest first (primary 1, secondary 0.5) */
  weeks: number[];
  /** average of the last 4 completed weeks */
  avg4: number;
}

/** Hard sets per muscle and week for the heatmap. The current week is the last column. */
export function weeklyMuscleSets(records: SessionRecord[], meta: Map<string, ExerciseMeta>, nowIso: string, weeks = 12): { weekStarts: string[]; rows: MuscleWeeks[] } {
  const thisMonday = mondayOf(nowIso);
  const weekStarts: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 7 * i);
    weekStarts.push(weekKey(d.toISOString()));
  }
  const index = new Map(weekStarts.map((w, i) => [w, i]));
  const grid = new Map<string, number[]>();
  const add = (m: string, i: number, v: number) => {
    let row = grid.get(m);
    if (!row) grid.set(m, (row = new Array(weeks).fill(0)));
    row[i]! += v;
  };
  for (const s of records) {
    const i = index.get(weekKey(s.startedAt));
    if (i == null) continue;
    for (const p of s.performances) {
      const m = meta.get(p.exerciseId);
      if (!m || m.trackingType === 'distance_duration' || m.trackingType === 'floors_duration') continue;
      const hard = p.sets.filter((x) => isWorkSet(x) && isHardSet(x)).length;
      if (!hard) continue;
      if (m.primaryMuscle) add(m.primaryMuscle, i, hard);
      for (const sm of m.secondaryMuscles) add(sm, i, hard * 0.5);
    }
  }
  const rows: MuscleWeeks[] = [...grid.entries()].map(([muscle, w]) => {
    const done = w.slice(Math.max(0, weeks - 5), weeks - 1);
    return { muscle, weeks: w.map((x) => Math.round(x * 10) / 10), avg4: done.length ? Math.round((done.reduce((a, b) => a + b, 0) / done.length) * 10) / 10 : 0 };
  });
  return { weekStarts, rows };
}

export type VolumeBand = 'none' | 'low' | 'moderate' | 'target' | 'high';

/**
 * Band limits in hard sets per muscle and week, counted fractionally (main muscle 1, secondary 0.5).
 * Each limit is one more detectable step of growth in the dose-response meta-regression of Pelland et
 * al. 2025: the minimum effective dose is about 4 sets, the next detectable step needs about 6 more
 * sets (10), the one after that about 8.5 more (18.5). Beyond that growth still rises on average, with
 * smaller returns per set, and above about 25 sets there are few studies. 10 is also the weekly volume
 * the ACSM position stand of 2026 recommends for muscle growth (10 sets or more per week).
 */
export const VOLUME_LOW = 4;
export const VOLUME_TARGET = 10;
export const VOLUME_HIGH = 18.5;

/** red below 4, yellow 4 to 9, green 10 to 18, blue from 19 ('none' = no set; the view decides). */
export function volumeBand(setsPerWeek: number): VolumeBand {
  if (setsPerWeek <= 0) return 'none';
  if (setsPerWeek < VOLUME_LOW) return 'low';
  if (setsPerWeek < VOLUME_TARGET) return 'moderate';
  if (setsPerWeek < VOLUME_HIGH) return 'target';
  return 'high';
}

/** How a cell of the heatmap or a point of the octagon is shown: a band, an open week or unrated. */
export type VolumeShade = VolumeBand | 'open' | 'other';

/**
 * Only rated muscles (focus and goal muscles) get a band; the others are shown neutral with their
 * number, since you did not make them a priority. A week that is still running is rated once it has
 * reached the recommendation (10 sets); before that it stays open, because the sets still to come
 * would change the color. A rated muscle without a set in a finished week is 'low'.
 */
export function volumeShade(setsPerWeek: number, opts: { rated: boolean; running?: boolean }): VolumeShade {
  if (!opts.rated) return setsPerWeek > 0 ? 'other' : 'none';
  if (opts.running && setsPerWeek < VOLUME_TARGET) return 'open';
  return setsPerWeek > 0 ? volumeBand(setsPerWeek) : 'low';
}

/** ISO 8601 calendar week of a local date ("KW 47"). */
export function isoWeek(at: string | Date): { year: number; week: number } {
  const d = typeof at === 'string' ? new Date(at) : at;
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const start = Date.UTC(t.getUTCFullYear(), 0, 1);
  return { year: t.getUTCFullYear(), week: Math.ceil(((t.getTime() - start) / DAY + 1) / 7) };
}

export interface ExerciseTrend {
  exerciseId: string;
  /** percent change of the estimated 1RM per 4 weeks (least squares), null with too few points */
  pctPer4Weeks: number | null;
  sessions: number;
  /** sessions in a row without a new best e1RM */
  sinceBest: number;
  last: number | null;
  best: number | null;
}

/** Trend of the estimated 1RM over the last `days`. Needs 3 sessions spread over 14 days or more. */
export function exerciseTrend(exerciseId: string, perfs: Performance[], nowIso: string, days = 56): ExerciseTrend {
  const pts = perfs
    .map((p) => ({ t: Date.parse(p.date), v: bestE1rm(p.sets) }))
    .filter((p): p is { t: number; v: number } => p.v != null)
    .sort((a, b) => a.t - b.t);
  const out: ExerciseTrend = { exerciseId, pctPer4Weeks: null, sessions: pts.length, sinceBest: 0, last: null, best: null };
  if (!pts.length) return out;
  out.last = Math.round(pts[pts.length - 1]!.v * 10) / 10;
  let best = -Infinity;
  let since = 0;
  for (const p of pts) {
    if (p.v > best + 1e-6) {
      best = p.v;
      since = 0;
    } else since += 1;
  }
  out.best = Math.round(best * 10) / 10;
  out.sinceBest = since;
  const from = Date.parse(nowIso) - days * DAY;
  const win = pts.filter((p) => p.t >= from);
  if (win.length < 3) return out;
  const span = (win[win.length - 1]!.t - win[0]!.t) / DAY;
  if (span < 14) return out;
  const mx = win.reduce((a, p) => a + p.t, 0) / win.length;
  const my = win.reduce((a, p) => a + p.v, 0) / win.length;
  let n = 0;
  let d = 0;
  for (const p of win) {
    n += (p.t - mx) * (p.v - my);
    d += (p.t - mx) ** 2;
  }
  if (!d) return out;
  const perDay = (n / d) * DAY;
  out.pctPer4Weeks = Math.round(((perDay * 28) / my) * 1000) / 10;
  return out;
}

/** Share of logged work sets with 4 or more reps in reserve. Null when fewer than 10 sets carry an RIR. */
export function effortShare(records: SessionRecord[], nowIso: string, days = 28): { pctFar: number; sets: number } | null {
  const from = Date.parse(nowIso) - days * DAY;
  let withRir = 0;
  let far = 0;
  for (const s of records) {
    if (Date.parse(s.startedAt) < from) continue;
    for (const p of s.performances) for (const x of p.sets) {
      if (!isWorkSet(x) || x.rir == null) continue;
      withRir += 1;
      if (x.rir >= 4) far += 1;
    }
  }
  if (withRir < 10) return null;
  return { pctFar: Math.round((far / withRir) * 100), sets: withRir };
}

export interface Lever {
  id: string;
  kind: 'volume' | 'stall' | 'adherence' | 'effort' | 'rate';
  /** higher = more promising; deterministic, only used for ordering */
  score: number;
  title: string;
  why: string;
  action: string;
  ref: RefKey | null;
  /** title of your own goal this lever serves, if any */
  goal: string | null;
}

/** Your goals as far as levers can use them. */
export interface LeverGoal {
  title: string;
  spec: GoalSpec;
}

/** Muscles a goal depends on: volume goals name one, a V-taper needs shoulders and back width. */
export function goalMuscles(spec: GoalSpec): string[] {
  if (spec.kind === 'volume') return [spec.muscle];
  if (spec.kind === 'vtaper') return ['shoulders', 'lats'];
  return [];
}

/**
 * Muscles the analysis rates: your focus muscles (the defaults if you chose none) plus the muscles your
 * goals depend on. Heatmap, octagon and levers use the same list.
 */
export function ratedMuscles(focus: string[] | null | undefined, goals: GoalSpec[]): string[] {
  const base = focus?.length ? focus : DEFAULT_FOCUS;
  return [...new Set([...base, ...goals.flatMap(goalMuscles)])];
}

/** Goals score higher: a lever that serves one of your goals comes first among equals. */
const GOAL_BONUS = 15;

export interface LeverInput {
  records: SessionRecord[];
  meta: Map<string, ExerciseMeta>;
  performances: Map<string, Performance[]>;
  focus?: string[];
  weeklyGoal: number;
  nowIso: string;
  phase?: Phase | null;
  weightRate?: Rate | null;
  goals?: LeverGoal[];
}

/**
 * The measures with the largest expected effect, at most `limit`. Only rules with a clear basis:
 * weekly volume below 10 hard sets in a focus muscle (diminishing returns make the first sets the
 * most valuable), stalled exercises, missed sessions, sets far from failure, body weight changing
 * outside the recommended range for the chosen phase.
 */
export function levers(input: LeverInput, limit = 3): Lever[] {
  const { records, meta, nowIso, weeklyGoal } = input;
  const goals = input.goals ?? [];
  const goalFor = (pred: (g: LeverGoal) => boolean) => goals.find(pred)?.title ?? null;
  const muscleGoal = (m: string) => goalFor((g) => goalMuscles(g.spec).includes(m));
  const focus = ratedMuscles(input.focus, goals.map((g) => g.spec));
  const out: Lever[] = [];

  // volume in focus muscles (average of the last 4 completed weeks), one lever for all of them
  const { rows } = weeklyMuscleSets(records, meta, nowIso, 5);
  const avg = new Map(rows.map((r) => [r.muscle, r.avg4]));
  const trained = records.some((r) => Date.parse(r.startedAt) >= Date.parse(nowIso) - 28 * DAY);
  if (trained) {
    // muscles behind one of your goals come first, then the largest gap
    const low = focus
      .map((m) => ({ m, sets: avg.get(m) ?? 0, goal: muscleGoal(m) }))
      .filter((x) => x.sets < VOLUME_TARGET)
      .sort((a, b) => Number(!!b.goal) - Number(!!a.goal) || a.sets - b.sets || a.m.localeCompare(b.m));
    if (low.length) {
      const first = low[0]!;
      const missing = Math.ceil(VOLUME_TARGET - first.sets);
      const list = low.slice(0, 5).map((x) => `${muscleName(x.m)} ${num(x.sets, 1)}`).join(' · ');
      out.push({
        id: 'volume',
        kind: 'volume',
        score: 60 + missing * 3 + (first.goal ? GOAL_BONUS : 0),
        title: low.length === 1 ? tr('lever.volume.title', { muscle: muscleName(first.m), sets: num(first.sets, 1) }) : tr('lever.volumeMany.title', { n: low.length }),
        why: low.length === 1 ? tr('lever.volume.why') : tr('lever.volumeMany.why', { list }),
        action: tr('lever.volume.action', { muscle: muscleName(first.m), missing }),
        ref: 'volume',
        goal: first.goal,
      });
    }
  }

  // stalled exercises (done in the last 4 weeks, 3+ sessions without a new best)
  for (const [exerciseId, perfs] of input.performances) {
    const m = meta.get(exerciseId);
    if (!m || m.trackingType !== 'weight_reps') continue;
    const recent = perfs.filter((p) => Date.parse(p.date) >= Date.parse(nowIso) - 28 * DAY);
    if (!recent.length || perfs.length < 4) continue;
    const t = exerciseTrend(exerciseId, perfs, nowIso);
    if (t.sinceBest >= 3) {
      const goal = goalFor((g) => g.spec.kind === 'lift' && g.spec.exerciseId === exerciseId);
      out.push({ id: `stall-${exerciseId}`, kind: 'stall', score: 50 + t.sinceBest + (goal ? GOAL_BONUS : 0), title: tr('lever.stall.title', { name: m.name, n: t.sinceBest }), why: tr('lever.stall.why'), action: tr('lever.stall.action'), ref: null, goal });
    }
  }

  // sessions per week vs goal (last 4 completed weeks)
  const thisMonday = mondayOf(nowIso).getTime();
  const from = thisMonday - 28 * DAY;
  const inWindow = records.filter((r) => Date.parse(r.startedAt) >= from && Date.parse(r.startedAt) < thisMonday).length;
  const firstEver = records.length ? Math.min(...records.map((r) => Date.parse(r.startedAt))) : null;
  if (firstEver != null && firstEver < from) {
    const avgPerWeek = inWindow / 4;
    if (avgPerWeek < weeklyGoal - 0.25) {
      const goal = goalFor((g) => g.spec.kind === 'habit');
      out.push({ id: 'adherence', kind: 'adherence', score: 55 + (weeklyGoal - avgPerWeek) * 10 + (goal ? GOAL_BONUS : 0), title: tr('lever.adherence.title', { avg: num(avgPerWeek, 1), goal: weeklyGoal }), why: tr('lever.adherence.why'), action: tr('lever.adherence.action'), ref: 'volume', goal });
    }
  }

  // effort: share of sets with 4+ reps in reserve
  const eff = effortShare(records, nowIso);
  if (eff && eff.pctFar >= 30) {
    out.push({ id: 'effort', kind: 'effort', score: 45 + eff.pctFar / 5, title: tr('lever.effort.title', { pct: eff.pctFar }), why: tr('lever.effort.why'), action: tr('lever.effort.action'), ref: 'failure', goal: null });
  }

  // body weight rate vs phase
  const rate = input.weightRate;
  if (rate && input.phase && input.phase !== 'maintain') {
    const [lo, hi] = RATE_RANGE[input.phase];
    const r = input.phase === 'bulk' ? rate.pctPerWeek : -rate.pctPerWeek;
    const show = Math.abs(rate.pctPerWeek);
    const title = tr(rate.pctPerWeek >= 0 ? 'lever.rate.bulk.title' : 'lever.rate.cut.title', { rate: num(show, 2) });
    const goal = goalFor((g) => (g.spec.kind === 'body' && (g.spec.metric === 'weight' || g.spec.metric === 'waist')) || g.spec.kind === 'vtaper');
    const bonus = goal ? GOAL_BONUS : 0;
    if (input.phase === 'bulk' && r > hi) out.push({ id: 'rate', kind: 'rate', score: 40 + bonus, title, why: tr('lever.rate.fast.why', { lo: num(lo, 2), hi: num(hi, 2) }), action: tr('lever.rate.action'), ref: 'bulk', goal });
    else if (input.phase === 'bulk' && r < lo) out.push({ id: 'rate', kind: 'rate', score: 35 + bonus, title, why: tr('lever.rate.slow.why', { lo: num(lo, 2), hi: num(hi, 2) }), action: tr('lever.rate.action'), ref: 'bulk', goal });
    else if (input.phase === 'cut' && r > hi) out.push({ id: 'rate', kind: 'rate', score: 45 + bonus, title, why: tr('lever.rate.cutFast.why', { hi: num(hi, 2) }), action: tr('lever.rate.action'), ref: 'cut', goal });
    else if (input.phase === 'cut' && r < lo) out.push({ id: 'rate', kind: 'rate', score: 30 + bonus, title, why: tr('lever.rate.slow.why', { lo: num(lo, 2), hi: num(hi, 2) }), action: tr('lever.rate.action'), ref: 'cut', goal });
  }

  return out.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, limit);
}

/** Days with at least one finished session in the last `days`, for the calendar heatmap. */
export function trainingDays(records: SessionRecord[], nowIso: string, days = 182): Map<string, number> {
  const from = Date.parse(nowIso) - days * DAY;
  const out = new Map<string, number>();
  for (const r of records) {
    const t = Date.parse(r.startedAt);
    if (t < from) continue;
    const d = new Date(t);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}
