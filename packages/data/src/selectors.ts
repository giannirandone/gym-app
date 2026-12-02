import {
  averageCycleS,
  bestE1rm,
  DAY_RULES,
  evaluateDay,
  lastHardByMuscle,
  weightIncrease,
  type DayEval,
  type DaySession,
  type NextSessionSuggestion,
  type WeightIncrease,
  computeBests,
  DEFAULT_FOCUS,
  DEFAULT_SCHEDULE,
  detectPr,
  isWorkSet,
  ratePerWeek,
  sessionTiming,
  sessionVolumeKg,
  suggestNextSession,
  trendSeries,
  weeklyStreak,
  metricPoints,
  setsPerMuscle,
  type Absence,
  type ExerciseMeta,
  type Performance,
  type Prescription,
  type Rate,
  type ScheduleDefaults,
  type SessionRecord,
  type SessionTiming,
  type SetRecord,
  type StreakInfo,
  type TrendPoint,
} from '@gym/core';
import type {
  AbsenceRow,
  CarryNoteRow,
  ExercisePauseRow,
  ExerciseRow,
  GoalRow,
  MetricRow,
  Prefs,
  RoutineExerciseRow,
  RoutineRow,
  ScheduledSessionRow,
  SessionExerciseRow,
  SessionRow,
  SetLogRow,
  UserSettingsRow,
} from './rows';
import type { Store } from './store';

export const iso = (s: string) => new Date(s).toISOString();

export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function metaOf(e: ExerciseRow): ExerciseMeta {
  return {
    id: e.id,
    name: e.name,
    primaryMuscle: e.primary_muscle,
    secondaryMuscles: e.secondary_muscles ?? [],
    trackingType: e.tracking_type,
    unit: e.unit,
    increment: Number(e.increment) || 2.5,
  };
}

export function setRecord(s: SetLogRow): SetRecord {
  return {
    kind: s.kind,
    load: s.load_value == null ? null : Number(s.load_value),
    unit: s.load_unit,
    reps: s.reps,
    rir: s.rir,
    durationS: s.duration_s,
  };
}

export function rxOf(re: Pick<RoutineExerciseRow, 'targets' | 'rep_min' | 'rep_max' | 'target_rir'> | null, last?: Performance): Prescription {
  const workCount = last ? last.sets.filter(isWorkSet).length : 0;
  return {
    sets: re?.targets?.length || workCount || 3,
    repMin: re?.rep_min ?? 8,
    repMax: re?.rep_max ?? 12,
    targetRir: re?.target_rir ?? null,
  };
}

export interface E1rmPoint {
  date: string;
  sessionId: string;
  value: number;
  best: SetRecord;
}

export interface Derived {
  version: number;
  nowIso: string;
  exercises: ExerciseRow[];
  exerciseById: Map<string, ExerciseRow>;
  meta: Map<string, ExerciseMeta>;
  routines: RoutineRow[];
  activeRoutines: RoutineRow[];
  routineItems: Map<string, RoutineExerciseRow[]>;
  sessions: SessionRow[];
  doneSessions: SessionRow[];
  activeSession: SessionRow | null;
  sessionExercises: Map<string, SessionExerciseRow[]>;
  setsBySe: Map<string, SetLogRow[]>;
  records: SessionRecord[];
  recordById: Map<string, SessionRecord>;
  performances: Map<string, Performance[]>;
  lastNote: Map<string, { text: string; date: string }>;
  absences: AbsenceRow[];
  absenceRecs: Absence[];
  currentAbsence: AbsenceRow | null;
  /** sick or injured recently and not trained since: the start offers a lighter session */
  recentIllness: AbsenceRow | null;
  settings: UserSettingsRow | null;
  prefs: Prefs;
  schedule: ScheduleDefaults;
  focus: string[];
  weeklyGoal: number;
  gamification: boolean;
  carryNotes: Map<string, CarryNoteRow[]>;
  pauses: Map<string, ExercisePauseRow>;
  metrics: Map<string, MetricRow[]>;
  weightTrend: TrendPoint[];
  weightRate: Rate | null;
  goals: GoalRow[];
  upcoming: ScheduledSessionRow | null;
  scheduled: ScheduledSessionRow[];
  streak: StreakInfo;
  suggestion: NextSessionSuggestion | null;
  nextRoutine: RoutineRow | null;
  lastDoneByRoutine: Map<string, string>;
}

const byPos = (a: { position: number }, b: { position: number }) => a.position - b.position;

function group<T, K>(rows: T[], keyOf: (r: T) => K): Map<K, T[]> {
  const m = new Map<K, T[]>();
  for (const r of rows) {
    const k = keyOf(r);
    const list = m.get(k);
    if (list) list.push(r);
    else m.set(k, [r]);
  }
  return m;
}

export function derive(store: Store, now: Date = new Date()): Derived {
  const nowIso = now.toISOString();
  const today = localDate(now);

  const exercises = [...store.all('exercises')].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const meta = new Map(exercises.map((e) => [e.id, metaOf(e)]));

  const routines = [...store.all('routines')].sort(byPos);
  const activeRoutines = routines.filter((r) => !r.archived);
  const routineItems = group(store.all('routine_exercises').filter((r) => exerciseById.has(r.exercise_id)), (r) => r.routine_id);
  for (const list of routineItems.values()) list.sort(byPos);

  const sessions = [...store.all('sessions')].sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const doneSessions = sessions.filter((s) => s.status === 'done').reverse();
  const activeSession = sessions.find((s) => s.status === 'active') ?? null;

  const sessionExercises = group(store.all('session_exercises'), (r) => r.session_id);
  for (const list of sessionExercises.values()) list.sort(byPos);
  const setsBySe = group(store.all('set_logs'), (r) => r.session_exercise_id);
  for (const list of setsBySe.values()) list.sort(byPos);

  const recordOf = (s: SessionRow): SessionRecord => ({
    id: s.id,
    routineId: s.routine_id,
    title: s.title,
    startedAt: iso(s.started_at),
    endedAt: s.ended_at ? iso(s.ended_at) : null,
    performances: (sessionExercises.get(s.id) ?? [])
      .filter((se) => exerciseById.has(se.exercise_id))
      .map((se) => ({
        sessionId: s.id,
        date: iso(s.started_at),
        exerciseId: se.exercise_id,
        status: se.status,
        sets: (setsBySe.get(se.id) ?? []).map(setRecord),
        feedback: se.feedback,
      })),
  });

  const records = doneSessions.map(recordOf);
  const recordById = new Map(records.map((r) => [r.id, r]));
  if (activeSession) recordById.set(activeSession.id, recordOf(activeSession));

  const performances = new Map<string, Performance[]>();
  const lastNote = new Map<string, { text: string; date: string }>();
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i]!;
    for (const p of r.performances) {
      if (p.sets.length) {
        const list = performances.get(p.exerciseId);
        if (list) list.push(p);
        else performances.set(p.exerciseId, [p]);
      }
    }
    for (const se of sessionExercises.get(r.id) ?? []) {
      if (se.notes && !lastNote.has(se.exercise_id)) lastNote.set(se.exercise_id, { text: se.notes, date: r.startedAt });
    }
  }

  const absences = [...store.all('absences')].sort((a, b) => (a.from_date < b.from_date ? 1 : -1));
  const absenceRecs: Absence[] = absences.map((a) => ({ fromDate: a.from_date, toDate: a.to_date, type: a.type }));
  const currentAbsence = absences.find((a) => a.from_date <= today && (a.to_date == null || a.to_date >= today)) ?? null;

  const doneAfter = (ymd: string) => doneSessions.some((s) => localDate(new Date(s.started_at)) >= ymd);
  const cutoff = localDate(new Date(now.getTime() - 14 * 86400000));
  const recentIllness =
    absences.find(
      (a) => (a.type === 'sick' || a.type === 'injury') && a.from_date <= today && (a.to_date == null || a.to_date >= cutoff) && !doneAfter(a.from_date),
    ) ?? null;

  const settings = store.all('user_settings')[0] ?? null;
  const prefs: Prefs = (settings?.prefs as Prefs) ?? {};
  const schedule: ScheduleDefaults = { ...DEFAULT_SCHEDULE, ...(prefs.schedule ?? {}) };
  const focus = prefs.focusMuscles?.length ? prefs.focusMuscles : DEFAULT_FOCUS;
  const weeklyGoal = settings?.weekly_goal ?? 2;
  const gamification = settings?.gamification ?? true;

  const carryNotes = group(
    store.all('carry_notes').filter((c) => !c.resolved_at),
    (c) => c.exercise_id,
  );
  const pauses = new Map<string, ExercisePauseRow>();
  for (const p of store.all('exercise_pauses')) {
    if (p.ended_at) continue;
    if (p.from_date > today) continue;
    if (p.until_date && p.until_date < today) continue;
    pauses.set(p.exercise_id, p);
  }

  const metrics = group(
    [...store.all('metrics')].sort((a, b) => (a.local_date === b.local_date ? Date.parse(a.measured_at) - Date.parse(b.measured_at) : a.local_date < b.local_date ? -1 : 1)),
    (m) => m.kind,
  );
  const weightTrend = trendSeries(metricPoints(metrics.get('weight') ?? []));
  const weightRate = ratePerWeek(weightTrend);
  const goals = [...store.all('goals')].filter((g) => !g.archived).sort((a, b) => (a.created_at < b.created_at ? -1 : 1));

  const scheduled = [...store.all('scheduled_sessions')].sort((a, b) => Date.parse(a.planned_start) - Date.parse(b.planned_start));
  const upcoming =
    [...store.all('scheduled_sessions')]
      .filter((s) => s.status === 'confirmed' && Date.parse(s.planned_start) > now.getTime() - 3 * 3600_000)
      .sort((a, b) => Date.parse(a.planned_start) - Date.parse(b.planned_start))[0] ?? null;

  const starts = doneSessions.map((s) => iso(s.started_at));
  const streak = weeklyStreak(starts, weeklyGoal, nowIso);

  const lastDoneByRoutine = new Map<string, string>();
  for (const s of doneSessions) if (s.routine_id) lastDoneByRoutine.set(s.routine_id, iso(s.started_at));
  // Rotation: the active routine that was done longest ago (never done first)
  const nextRoutine =
    [...activeRoutines].sort((a, b) => {
      const la = lastDoneByRoutine.get(a.id) ?? '';
      const lb = lastDoneByRoutine.get(b.id) ?? '';
      return la === lb ? a.position - b.position : la < lb ? -1 : 1;
    })[0] ?? null;

  // Next session: muscles of the next routine rest two days after their last hard sets
  const last = doneSessions[doneSessions.length - 1];
  const nextMuscles = nextRoutine
    ? (routineItems.get(nextRoutine.id) ?? []).filter((re) => !pauses.has(re.exercise_id)).map((re) => meta.get(re.exercise_id)?.primaryMuscle).filter((m): m is string => !!m)
    : [];
  const suggestion = last
    ? suggestNextSession(iso(last.ended_at ?? last.started_at), nowIso, {
        schedule,
        recovery: nextRoutine && nextMuscles.length ? { lastHard: lastHardByMuscle(records, meta), next: nextMuscles, nextTitle: nextRoutine.name } : null,
      })
    : null;

  return {
    version: store.version,
    nowIso,
    exercises,
    exerciseById,
    meta,
    routines,
    activeRoutines,
    routineItems,
    sessions,
    doneSessions,
    activeSession,
    sessionExercises,
    setsBySe,
    records,
    recordById,
    performances,
    lastNote,
    absences,
    absenceRecs,
    currentAbsence,
    recentIllness,
    settings,
    prefs,
    schedule,
    focus,
    weeklyGoal,
    gamification,
    carryNotes,
    pauses,
    metrics,
    weightTrend,
    weightRate,
    goals,
    upcoming,
    scheduled,
    streak,
    suggestion,
    nextRoutine,
    lastDoneByRoutine,
  };
}

/** Best estimated 1RM per session, oldest first. */
export function e1rmSeries(d: Derived, exerciseId: string): E1rmPoint[] {
  const out: E1rmPoint[] = [];
  const perfs = d.performances.get(exerciseId) ?? [];
  for (let i = perfs.length - 1; i >= 0; i--) {
    const p = perfs[i]!;
    const v = bestE1rm(p.sets);
    if (v == null) continue;
    let best = p.sets[0]!;
    let bv = -1;
    for (const s of p.sets) {
      const e = bestE1rm([s]);
      if (e != null && e > bv) {
        bv = e;
        best = s;
      }
    }
    out.push({ date: p.date, sessionId: p.sessionId, value: Math.round(v * 10) / 10, best });
  }
  return out;
}

/** Hard sets per ISO week (Monday) for the last n weeks, oldest first. */
export function sessionsPerWeek(d: Derived, weeks: number, now: Date = new Date()): { week: string; count: number }[] {
  const out: { week: string; count: number }[] = [];
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * i);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    const count = d.doneSessions.filter((s) => {
      const t = Date.parse(s.started_at);
      return t >= start.getTime() && t < end.getTime();
    }).length;
    out.push({ week: localDate(start), count });
  }
  return out;
}

/** Smoothed series of one metric kind (raw daily means plus trend), oldest first. */
export function metricTrend(d: Derived, kind: string): TrendPoint[] {
  if (kind === 'weight') return d.weightTrend;
  return trendSeries(metricPoints(d.metrics.get(kind) ?? []));
}

/** Latest value of a metric kind, or null. */
export function latestMetric(d: Derived, kind: string): MetricRow | null {
  const list = d.metrics.get(kind);
  return list?.length ? list[list.length - 1]! : null;
}

/** Start time of every set that set a record when it was done, oldest first (history replayed in order). */
export function prDates(d: Derived): string[] {
  const out: string[] = [];
  for (const [, perfs] of d.performances) {
    const ordered = [...perfs].reverse(); // oldest first
    for (let i = 1; i < ordered.length; i++) {
      const bests = computeBests(ordered.slice(0, i));
      if (ordered[i]!.sets.some((s) => detectPr(s, bests).length > 0)) out.push(ordered[i]!.date);
    }
  }
  return out.sort();
}

export function sessionVolumes(d: Derived): { startedAt: string; volumeKg: number }[] {
  return d.records.map((r) => ({ startedAt: r.startedAt, volumeKg: sessionVolumeKg(r.performances) }));
}

/** Timing of a session; the pace of earlier sessions of the same routine serves until 3 sets are logged. */
export function timingOf(d: Derived, sessionId: string, nowIso: string): SessionTiming | null {
  const session = d.sessions.find((s) => s.id === sessionId);
  if (!session) return null;
  const ses = d.sessionExercises.get(sessionId) ?? [];
  const exercises = ses.map((se) => {
    const sets = d.setsBySe.get(se.id) ?? [];
    const planned = se.status === 'skipped' ? 0 : (se.plan?.targets.length ?? 0);
    const work = sets.filter((s) => s.kind === 'normal' || s.kind === 'failure').length;
    return {
      id: se.id,
      name: d.exerciseById.get(se.exercise_id)?.name ?? '',
      sets: sets.map((s) => ({ completedAt: s.completed_at, kind: s.kind })),
      remaining: Math.max(0, planned - work),
    };
  });
  const earlier = d.doneSessions
    .filter((s) => s.id !== sessionId && s.routine_id && s.routine_id === session.routine_id)
    .slice(-5)
    .map((s) => ({ sets: (d.sessionExercises.get(s.id) ?? []).flatMap((se) => (d.setsBySe.get(se.id) ?? []).map((x) => x.completed_at)) }));
  let fallback = averageCycleS(earlier);
  if (fallback == null) {
    const rests = ses.map((se) => se.plan?.restSeconds).filter((x): x is number => typeof x === 'number' && x > 0);
    fallback = rests.length ? Math.round(rests.reduce((a, b) => a + b, 0) / rests.length + 40) : 120;
  }
  return sessionTiming(session.started_at, exercises, session.status === 'active' ? nowIso : (session.ended_at ?? nowIso), fallback);
}

/** Average timing of earlier sessions of a routine (minutes and seconds per set), for comparison. */
export function routinePace(d: Derived, routineId: string | null, excludeId: string): { avgMin: number | null; cycleS: number | null } {
  if (!routineId) return { avgMin: null, cycleS: null };
  const list = d.doneSessions.filter((s) => s.routine_id === routineId && s.id !== excludeId && s.ended_at).slice(-5);
  const mins = list.map((s) => (Date.parse(s.ended_at!) - Date.parse(s.started_at)) / 60000).filter((m) => m > 5 && m < 300);
  const cycleS = averageCycleS(list.map((s) => ({ sets: (d.sessionExercises.get(s.id) ?? []).flatMap((se) => (d.setsBySe.get(se.id) ?? []).map((x) => x.completed_at)) })));
  return { avgMin: mins.length ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : null, cycleS };
}

/**
 * "Train shorter": which open exercises to drop first. Core exercises stay; among the rest, those
 * whose primary muscle already has the most hard sets this week go first.
 */
export function shortenSuggestion(d: Derived, sessionId: string, nowIso: string): string[] {
  const ses = (d.sessionExercises.get(sessionId) ?? []).filter((se) => se.status !== 'skipped' && !(d.setsBySe.get(se.id) ?? []).length);
  if (!ses.length) return [];
  const now = new Date(nowIso);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).toISOString();
  const week = setsPerMuscle(d.records, d.meta, monday, nowIso);
  const coreIds = new Set<string>();
  for (const se of ses) {
    const re = se.plan?.routineExerciseId ? [...d.routineItems.values()].flat().find((r) => r.id === se.plan!.routineExerciseId) : null;
    if (re?.is_core) coreIds.add(se.id);
  }
  const optional = ses.filter((se) => !coreIds.has(se.id));
  const pool = optional.length ? optional : ses;
  const score = (se: SessionExerciseRow) => week.get(d.meta.get(se.exercise_id)?.primaryMuscle ?? '') ?? 0;
  const sorted = [...pool].sort((a, b) => score(b) - score(a) || b.position - a.position);
  return sorted.slice(0, Math.max(1, Math.ceil(pool.length / 2))).map((se) => se.id);
}

export interface DayInfo extends DayEval {
  /** local date YYYY-MM-DD */
  date: string;
  sessions: { id: string; title: string }[];
  /** exercises with a new top weight in the rep range: the star */
  increases: WeightIncrease[];
  /** a confirmed appointment passed without a session */
  missed: boolean;
}

/**
 * One entry per day with a finished session or a missed appointment in the last `days`.
 * Planned sets come from the session's plan; sessions imported without a plan are measured
 * against their routine as it is today.
 */
export function trainingDayInfo(d: Derived, days = 371): Map<string, DayInfo> {
  const from = Date.parse(d.nowIso) - days * 86400000;
  const groups = new Map<string, { sessions: DaySession[]; increases: WeightIncrease[] }>();
  for (const r of d.records) {
    if (Date.parse(r.startedAt) < from) continue;
    const ses = d.sessionExercises.get(r.id) ?? [];
    const items = r.routineId ? (d.routineItems.get(r.routineId) ?? []) : [];
    let planned: Map<string, number> | null = null;
    const withPlan = ses.filter((se) => se.plan && se.status !== 'added');
    if (withPlan.length) {
      planned = new Map();
      for (const se of withPlan) {
        if (se.skip_reason === 'paused') continue;
        const n = se.plan!.targets.length;
        if (n > 0) planned.set(se.exercise_id, (planned.get(se.exercise_id) ?? 0) + n);
      }
    } else if (items.length) {
      planned = new Map();
      for (const re of items) {
        const n = Array.isArray(re.targets) && re.targets.length ? re.targets.length : 3;
        planned.set(re.exercise_id, (planned.get(re.exercise_id) ?? 0) + n);
      }
    }
    const increases: WeightIncrease[] = [];
    for (const p of r.performances) {
      const m = d.meta.get(p.exerciseId);
      if (!m || m.trackingType !== 'weight_reps') continue;
      const se = ses.find((x) => x.exercise_id === p.exerciseId);
      const repMin = se?.plan?.repMin ?? items.find((i) => i.exercise_id === p.exerciseId)?.rep_min ?? DAY_RULES.defaultRepMin;
      const earlier = (d.performances.get(p.exerciseId) ?? []).filter((x) => x.date < r.startedAt);
      const hit = weightIncrease(p, earlier, repMin);
      if (hit) increases.push(hit);
    }
    const key = localDate(new Date(r.startedAt));
    const g = groups.get(key) ?? { sessions: [], increases: [] };
    g.sessions.push({ id: r.id, title: r.title, startedAt: r.startedAt, planned, performances: r.performances });
    g.increases.push(...increases);
    groups.set(key, g);
  }
  const out = new Map<string, DayInfo>();
  for (const [date, g] of groups) {
    out.set(date, { ...evaluateDay(g.sessions), date, sessions: g.sessions.map((s) => ({ id: s.id, title: s.title })), increases: g.increases, missed: false });
  }
  // appointments that passed without a session: red
  const now = Date.parse(d.nowIso);
  for (const s of d.scheduled) {
    const t = Date.parse(s.planned_start);
    if (t < from || t > now - 12 * 3600_000) continue;
    if (s.status !== 'confirmed' && s.status !== 'missed') continue;
    const date = localDate(new Date(t));
    if (out.has(date)) continue;
    out.set(date, { color: 'red', done: 0, planned: null, share: null, workSets: 0, short: [], date, sessions: [], increases: [], missed: true });
  }
  return out;
}
