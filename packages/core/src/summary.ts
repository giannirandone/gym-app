import type { ExerciseMeta, Performance, SessionRecord, SetRecord } from './types';
import { bestE1rm, computeBests, detectPr, type PrKind } from './records';
import { daysSinceMuscle, DEFAULT_FOCUS } from './volume';
import { isWorkSet, toKg } from './units';
import { weekKey } from './streak';
import { muscleName, tr } from './i18n';

export interface Recommendation {
  id: string;
  priority: number;
  kind: 'training' | 'recovery' | 'planning';
  title: string;
  why: string;
}

export interface PrHit {
  exerciseId: string;
  kinds: PrKind[];
  set: SetRecord;
}

/** Objective place of this session among the recent sessions of the same routine. */
export interface SessionRanking {
  /** sessions compared, including this one */
  of: number;
  /** 1 = highest volume */
  volumeRank: number;
  /** minutes, average of the compared earlier sessions */
  avgDurationMin: number | null;
}

export interface SessionSummary {
  durationMin: number | null;
  workSets: number;
  volumeKg: number;
  prs: PrHit[];
  previous: { date: string; volumeKg: number } | null;
  ranking?: SessionRanking | null;
  recommendations: Recommendation[];
}

export function sessionVolumeKg(perfs: Performance[]): number {
  let v = 0;
  for (const p of perfs) for (const s of p.sets) {
    if ((isWorkSet(s) || s.kind === 'drop') && s.load != null && s.reps != null) v += toKg(s.load, s.unit) * s.reps;
  }
  return Math.round(v);
}

function performancesOf(history: SessionRecord[], exerciseId: string): Performance[] {
  const out: Performance[] = [];
  const sorted = [...history].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  for (const s of sorted) for (const p of s.performances) if (p.exerciseId === exerciseId && p.sets.length) out.push(p);
  return out; // newest first
}

const minutes = (s: SessionRecord) => (s.endedAt ? Math.round((Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 60000) : null);

export function rankSession(session: SessionRecord, earlier: SessionRecord[], window = 10): SessionRanking | null {
  if (!session.routineId) return null;
  const same = earlier
    .filter((h) => h.routineId === session.routineId && h.startedAt < session.startedAt)
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
    .slice(0, window - 1);
  if (!same.length) return null;
  const mine = sessionVolumeKg(session.performances);
  const vols = same.map((s) => sessionVolumeKg(s.performances));
  const volumeRank = 1 + vols.filter((v) => v > mine).length;
  const durs = same.map(minutes).filter((m): m is number => m != null && m > 0);
  const avgDurationMin = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : null;
  return { of: same.length + 1, volumeRank, avgDurationMin };
}

export function summarizeSession(input: {
  session: SessionRecord;
  history: SessionRecord[];
  meta: Map<string, ExerciseMeta>;
  weeklyGoal: number;
  nowIso: string;
  focus?: string[];
}): SessionSummary {
  const { session, history, meta, weeklyGoal, nowIso } = input;
  const focus = input.focus?.length ? input.focus : DEFAULT_FOCUS;
  const earlier = history.filter((h) => h.id !== session.id && h.startedAt < session.startedAt);
  const durationMin = minutes(session);
  const workSets = session.performances.reduce((n, p) => n + p.sets.filter(isWorkSet).length, 0);
  const volumeKg = sessionVolumeKg(session.performances);

  // records
  const prs: PrHit[] = [];
  for (const p of session.performances) {
    const bests = computeBests(performancesOf(earlier, p.exerciseId));
    let bestHit: PrHit | null = null;
    for (const s of p.sets) {
      const kinds = detectPr(s, bests);
      if (kinds.length && (!bestHit || kinds.length > bestHit.kinds.length)) bestHit = { exerciseId: p.exerciseId, kinds, set: s };
    }
    if (bestHit) prs.push(bestHit);
  }

  const prevSame = [...earlier].filter((h) => session.routineId && h.routineId === session.routineId).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];
  const previous = prevSame ? { date: prevSame.startedAt, volumeKg: sessionVolumeKg(prevSame.performances) } : null;
  const ranking = rankSession(session, earlier);

  const recs: Recommendation[] = [];
  const name = (id: string) => meta.get(id)?.name ?? tr('exercise.fallback');

  // pain
  for (const p of session.performances) {
    if (p.feedback?.pain !== 'clear' && p.feedback?.pain !== 'mild') continue;
    const before = performancesOf(earlier, p.exerciseId)[0];
    const repeated = before?.feedback?.pain === 'clear' || before?.feedback?.pain === 'mild';
    if (repeated) {
      recs.push({ id: `pain-repeat-${p.exerciseId}`, priority: 100, kind: 'training', title: tr('rec.painRepeat.title', { name: name(p.exerciseId) }), why: tr('rec.painRepeat.why') });
    } else if (p.feedback?.pain === 'clear') {
      recs.push({ id: `pain-${p.exerciseId}`, priority: 60, kind: 'training', title: tr('rec.pain.title', { name: name(p.exerciseId) }), why: tr('rec.pain.why') });
    }
  }

  // gaps in focus muscles: one that dropped out, one never trained
  const all = [...earlier, session];
  const gaps = daysSinceMuscle(all, meta, nowIso);
  const dropped = focus.filter((m) => (gaps.get(m) ?? -1) >= 21).sort((a, b) => gaps.get(b)! - gaps.get(a)!)[0];
  const never = focus.find((m) => !gaps.has(m));
  for (const m of [dropped, never]) {
    if (!m) continue;
    const d = gaps.get(m);
    const title = d == null ? tr('rec.gapNever.title', { muscle: muscleName(m) }) : tr('rec.gap.title', { muscle: muscleName(m), n: Math.floor(d / 7) });
    recs.push({ id: `gap-${m}`, priority: d == null ? 70 : 80, kind: 'training', title, why: tr('rec.gap.why') });
  }

  // stagnation (only for exercises done today)
  for (const p of session.performances) {
    const m = meta.get(p.exerciseId);
    if (!m || m.trackingType !== 'weight_reps') continue;
    if (!p.sets.some(isWorkSet)) continue;
    const series = [p, ...performancesOf(earlier, p.exerciseId)].map((x) => bestE1rm(x.sets)).filter((x): x is number => x != null);
    if (series.length < 4) continue;
    const recent = Math.max(...series.slice(0, 3));
    const before = Math.max(...series.slice(3));
    if (recent <= before + 1e-6) {
      recs.push({ id: `stall-${p.exerciseId}`, priority: 50, kind: 'training', title: tr('rec.stall.title', { name: m.name }), why: tr('rec.stall.why') });
    }
  }

  // weekly goal
  const wk = weekKey(session.startedAt);
  const thisWeek = all.filter((h) => weekKey(h.startedAt) === wk).length;
  if (thisWeek < weeklyGoal) {
    const left = weeklyGoal - thisWeek;
    recs.push({ id: 'week-goal', priority: 40, kind: 'planning', title: tr('rec.week.title', { n: left }), why: tr('rec.week.why', { goal: weeklyGoal, done: thisWeek }) });
  } else {
    recs.push({ id: 'week-goal-done', priority: 20, kind: 'planning', title: tr('rec.weekDone.title'), why: tr('rec.weekDone.why', { goal: weeklyGoal, done: thisWeek }) });
  }

  if (durationMin != null && durationMin > 90) {
    recs.push({ id: 'long-session', priority: 30, kind: 'planning', title: tr('rec.long.title', { n: durationMin }), why: tr('rec.long.why') });
  }

  recs.sort((a, b) => b.priority - a.priority);
  return { durationMin, workSets, volumeKg, prs, previous, ranking, recommendations: recs.slice(0, 3) };
}

export interface ScheduleDefaults {
  /** "19:00" */
  weekday: string;
  /** "16:00" */
  weekend: string;
}

export const DEFAULT_SCHEDULE: ScheduleDefaults = { weekday: '19:00', weekend: '16:00' };

const parseHm = (s: string, fallback: number) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s ?? '');
  return m ? Number(m[1]) + Number(m[2]) / 60 : fallback;
};

/**
 * Rest per muscle before it is trained hard again, in calendar days: ACSM recommends at least 48 h
 * between sessions for any single muscle group (Garber et al. 2011). Monday evening -> Wednesday.
 */
export const RECOVERY_DAYS = 2;

export interface RecoveryInfo {
  /** end of the session in which each muscle last got a hard set as main muscle (ISO) */
  lastHard: Map<string, string>;
  /** main muscles of the next routine */
  next: string[];
  nextTitle?: string | null;
}

export interface NextSessionSuggestion {
  start: string;
  alternatives: string[];
  reason: string;
  /** muscles that set the date, empty if none had to wait */
  waitFor: string[];
}

/**
 * Suggest the next session at your standard time. With the muscles of the last sessions and of the
 * next routine: a muscle trained hard rests two calendar days, other muscles may go the next day
 * (never twice on one day). Without them: a flat 48 h.
 */
export function suggestNextSession(
  lastEndIso: string,
  nowIso: string,
  opts: { recoveryHours?: number; schedule?: ScheduleDefaults; recovery?: RecoveryInfo | null } = {},
): NextSessionSuggestion {
  const sch = opts.schedule ?? DEFAULT_SCHEDULE;
  const wkHour = parseHm(sch.weekday, 19);
  const weHour = parseHm(sch.weekend, 16);
  const slotOn = (day: Date) => {
    const d = new Date(day);
    const h = d.getDay() === 0 || d.getDay() === 6 ? weHour : wkHour;
    d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
    return d;
  };
  const midnight = (t: number, plusDays = 0) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plusDays).getTime();
  };
  const notBefore = new Date(nowIso).getTime() + 1800000;
  const times = { wk: sch.weekday, we: sch.weekend };

  let earliest: number;
  let reason: string;
  let waitFor: string[] = [];
  const rec = opts.recovery;
  if (rec && rec.next.length) {
    const nextDay = midnight(Date.parse(lastEndIso), 1);
    const waits: { m: string; day: number }[] = [];
    for (const m of new Set(rec.next)) {
      const at = rec.lastHard.get(m);
      if (at) waits.push({ m, day: midnight(Date.parse(at), RECOVERY_DAYS) });
    }
    const day = Math.max(nextDay, ...waits.map((w) => w.day));
    waitFor = day > nextDay ? waits.filter((w) => w.day === day).map((w) => w.m) : [];
    earliest = Math.max(day, notBefore);
    const next = rec.nextTitle || tr('suggest.nextFallback');
    if (waitFor.length) {
      const names = waitFor.map(muscleName);
      const list = names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ');
      reason = tr('suggest.wait', { muscles: list, next, ...times });
    } else if (waits.length) reason = tr('suggest.rested', { next, ...times });
    else reason = tr('suggest.other', { next, ...times });
  } else {
    const recovery = opts.recoveryHours ?? 48;
    earliest = Math.max(new Date(lastEndIso).getTime() + recovery * 3600000, notBefore);
    reason = tr('suggest.reason', { h: recovery, ...times });
  }
  let first = slotOn(new Date(earliest));
  while (first.getTime() < earliest) first = slotOn(new Date(midnight(first.getTime(), 1)));
  const alt1 = slotOn(new Date(midnight(first.getTime(), 1)));
  const alt2 = slotOn(new Date(midnight(first.getTime(), 2)));
  return { start: first.toISOString(), alternatives: [alt1.toISOString(), alt2.toISOString()], reason, waitFor };
}
