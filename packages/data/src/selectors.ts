import {
  bestE1rm,
  isWorkSet,
  suggestNextSession,
  weeklyStreak,
  type Absence,
  type ExerciseMeta,
  type Performance,
  type Prescription,
  type SessionRecord,
  type SetRecord,
  type StreakInfo,
} from '@gym/core';
import type {
  AbsenceRow,
  BodyMeasurementRow,
  CarryNoteRow,
  ExercisePauseRow,
  ExerciseRow,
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
  settings: UserSettingsRow | null;
  weeklyGoal: number;
  gamification: boolean;
  carryNotes: Map<string, CarryNoteRow[]>;
  pauses: Map<string, ExercisePauseRow>;
  body: BodyMeasurementRow[];
  upcoming: ScheduledSessionRow | null;
  streak: StreakInfo;
  suggestion: { start: string; alternatives: string[]; reason: string } | null;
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

  const settings = store.all('user_settings')[0] ?? null;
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

  const body = [...store.all('body_measurements')].sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at));

  const upcoming =
    [...store.all('scheduled_sessions')]
      .filter((s) => s.status === 'confirmed' && Date.parse(s.planned_start) > now.getTime() - 3 * 3600_000)
      .sort((a, b) => Date.parse(a.planned_start) - Date.parse(b.planned_start))[0] ?? null;

  const starts = doneSessions.map((s) => iso(s.started_at));
  const streak = weeklyStreak(starts, absenceRecs, weeklyGoal, nowIso);
  const last = doneSessions[doneSessions.length - 1];
  const suggestion = last ? suggestNextSession(starts, iso(last.ended_at ?? last.started_at), nowIso) : null;

  const lastDoneByRoutine = new Map<string, string>();
  for (const s of doneSessions) if (s.routine_id) lastDoneByRoutine.set(s.routine_id, iso(s.started_at));
  // Rotation: the active routine that was done longest ago (never done first)
  const nextRoutine =
    [...activeRoutines].sort((a, b) => {
      const la = lastDoneByRoutine.get(a.id) ?? '';
      const lb = lastDoneByRoutine.get(b.id) ?? '';
      return la === lb ? a.position - b.position : la < lb ? -1 : 1;
    })[0] ?? null;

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
    settings,
    weeklyGoal,
    gamification,
    carryNotes,
    pauses,
    body,
    upcoming,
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
