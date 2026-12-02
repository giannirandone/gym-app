import {
  comebackAdjust,
  computeBests,
  daysBetween,
  detectPr,
  getLang,
  isWorkSet,
  nextTargets,
  suggestNextSession,
  summarizeSession,
  tr,
  type Decision,
  type ExerciseFeedback,
  type GoalSpec,
  type Illness,
  type Performance,
  type SetKind,
  type Target,
  type TrackingType,
  type Unit,
} from '@gym/core';
import { newId } from './ids';
import type {
  AbsenceRow,
  AbsenceType,
  AnyRow,
  BaseRow,
  ExercisePlan,
  ExerciseRow,
  GoalRow,
  MetricRow,
  NextTargetChange,
  Prefs,
  RoutineExerciseRow,
  SessionExerciseRow,
  SessionRow,
  SetLogRow,
  StoredSummary,
  TableName,
} from './rows';
import { STARTER_EXERCISES } from './catalog';
import { metricDef, type ImportRow } from './metrics';
import { derive, iso, localDate, metaOf, rxOf, setRecord, type Derived } from './selectors';
import type { Store } from './store';

interface UndoEntry {
  label: string;
  rows: { table: TableName; row: AnyRow }[];
}

export interface SetInput {
  kind?: SetKind;
  load: number | null;
  unit: Unit;
  reps: number | null;
  rir?: number | null;
  durationS?: number | null;
  distanceM?: number | null;
}

const isWork = (s: { kind: SetKind }) => s.kind === 'normal' || s.kind === 'failure';

/** All reads and writes of the app go through here. */
export class Gym {
  private cached: Derived | null = null;
  private undoStack: UndoEntry[] = [];

  constructor(
    readonly store: Store,
    private userId: () => string | null,
    private clock: () => Date = () => new Date(),
  ) {}

  /** Derived view of the data, recomputed only when the store changed. */
  get d(): Derived {
    if (!this.cached || this.cached.version !== this.store.version) this.cached = derive(this.store, this.clock());
    return this.cached;
  }

  private base(): BaseRow {
    const now = this.clock().toISOString();
    return { id: newId(), user_id: this.userId(), created_at: now, updated_at: now, deleted_at: null };
  }

  // ---------------------------------------------------------------- undo

  /** Remember rows before a change, so `undo()` can put them back. */
  private remember(label: string, items: { table: TableName; id: string }[]): void {
    const rows = items
      .map(({ table, id }) => ({ table, row: this.store.get(table, id) as AnyRow | undefined }))
      .filter((x): x is { table: TableName; row: AnyRow } => !!x.row)
      .map((x) => ({ table: x.table, row: { ...x.row } }));
    if (!rows.length) return;
    this.undoStack.push({ label, rows });
    if (this.undoStack.length > 20) this.undoStack.shift();
  }

  /** Label of the change that `undo()` would revert, or null. */
  get undoLabel(): string | null {
    return this.undoStack[this.undoStack.length - 1]?.label ?? null;
  }

  undo(): boolean {
    const e = this.undoStack.pop();
    if (!e) return false;
    for (const { table, row } of e.rows) this.store.put(table, { ...row } as never);
    return true;
  }

  // ---------------------------------------------------------------- sessions

  /** Plan for one routine exercise: stored targets, adjusted after a break or illness. */
  planFor(re: RoutineExerciseRow, illness: Illness = 'none'): ExercisePlan {
    const d = this.d;
    const ex = d.exerciseById.get(re.exercise_id);
    const perfs = d.performances.get(re.exercise_id) ?? [];
    let base: Target[] = Array.isArray(re.targets) ? re.targets : [];
    let reason = re.targets_reason;
    if (!base.length && perfs[0] && ex) {
      const dec = nextTargets(metaOf(ex), rxOf(re, perfs[0]), perfs[0], perfs.slice(1));
      base = dec.targets;
      reason = dec.reason;
    }
    // targets set after the last performance already account for the break
    const lastPerf = perfs[0]?.date ?? null;
    const setAt = re.targets_updated_at ? iso(re.targets_updated_at) : null;
    const ref = lastPerf && setAt ? (setAt > lastPerf ? setAt : lastPerf) : (lastPerf ?? null);
    const daysSince = ref ? daysBetween(ref, this.clock().toISOString()) : null;
    const cb = comebackAdjust(base, daysSince, illness, Number(ex?.increment) || 2.5);
    return {
      routineExerciseId: re.id,
      repMin: re.rep_min,
      repMax: re.rep_max,
      restSeconds: re.rest_seconds,
      targetRir: re.target_rir == null ? null : re.target_rir + (cb.applies ? cb.rirBonus : 0),
      targets: cb.targets,
      baseTargets: base,
      reason: cb.applies ? cb.reason : reason,
      comeback: cb.applies ? { factor: cb.factor, setsRemoved: cb.setsRemoved, rirBonus: cb.rirBonus } : null,
      dropset: re.dropset,
      notes: re.notes,
    };
  }

  /** Starts right away. `illness` comes from the optional prompt after a sick day; nothing is asked otherwise. */
  startSession(routineId: string | null, opts: { variant?: 'full' | 'short'; illness?: Illness } = {}): string {
    const d = this.d;
    const routine = routineId ? this.store.get('routines', routineId) : undefined;
    const variant = opts.variant ?? 'full';
    const illness = opts.illness ?? 'none';
    const checkin = illness !== 'none' ? { illness } : null;
    const session: SessionRow = {
      ...this.base(),
      routine_id: routine ? routine.id : null,
      title: routine?.name ?? tr('free.title'),
      started_at: this.clock().toISOString(),
      ended_at: null,
      tz: timeZone(),
      status: 'active',
      variant,
      rating: null,
      notes: null,
      checkin,
      summary: null,
      source: 'app',
      external_id: null,
    };
    const items = routine ? (d.routineItems.get(routine.id) ?? []) : [];
    const chosen = variant === 'short' && items.some((i) => i.is_core) ? items.filter((i) => i.is_core) : items;
    const plans = chosen.map((re) => this.planFor(re, illness));
    this.store.put('sessions', session);
    chosen.forEach((re, idx) => {
      const pause = d.pauses.get(re.exercise_id);
      this.store.put('session_exercises', {
        ...this.base(),
        session_id: session.id,
        exercise_id: re.exercise_id,
        position: idx,
        superset_group: re.superset_group,
        status: pause ? 'skipped' : 'done',
        skip_reason: pause ? 'paused' : null,
        feedback: null,
        notes: null,
        plan: plans[idx]!,
      });
    });
    return session.id;
  }

  /** Exercise added during a session, targets from its own history. */
  addExerciseToSession(sessionId: string, exerciseId: string): string {
    const d = this.d;
    const ex = d.exerciseById.get(exerciseId);
    const perfs = d.performances.get(exerciseId) ?? [];
    const reRef = [...this.store.all('routine_exercises')].filter((r) => r.exercise_id === exerciseId).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0] ?? null;
    let targets: Target[] = [];
    let reason: string | null = null;
    if (ex && perfs[0]) {
      const dec = nextTargets(metaOf(ex), rxOf(reRef, perfs[0]), perfs[0], perfs.slice(1));
      targets = dec.targets;
      reason = dec.reason;
    }
    if (!targets.length) targets = [{ load: null, reps: null }, { load: null, reps: null }, { load: null, reps: null }];
    const list = d.sessionExercises.get(sessionId) ?? [];
    const row: SessionExerciseRow = {
      ...this.base(),
      session_id: sessionId,
      exercise_id: exerciseId,
      position: list.length ? Math.max(...list.map((x) => x.position)) + 1 : 0,
      superset_group: null,
      status: 'added',
      skip_reason: null,
      feedback: null,
      notes: null,
      plan: {
        routineExerciseId: null,
        repMin: reRef?.rep_min ?? 8,
        repMax: reRef?.rep_max ?? 12,
        restSeconds: reRef?.rest_seconds ?? 90,
        targetRir: reRef?.target_rir ?? null,
        targets,
        baseTargets: targets,
        reason,
        comeback: null,
        dropset: reRef?.dropset ?? null,
        notes: reRef?.notes ?? null,
      },
    };
    this.store.put('session_exercises', row);
    return row.id;
  }

  logSet(seId: string, input: SetInput): SetLogRow | undefined {
    const se = this.store.get('session_exercises', seId);
    if (!se) return undefined;
    const d = this.d;
    const sets = d.setsBySe.get(seId) ?? [];
    const kind = input.kind ?? 'normal';
    const workIndex = sets.filter(isWork).length;
    const target = isWork({ kind }) ? (se.plan?.targets[workIndex] ?? null) : null;
    const row: SetLogRow = {
      ...this.base(),
      session_exercise_id: seId,
      position: sets.length ? Math.max(...sets.map((s) => s.position)) + 1 : 0,
      kind,
      load_value: input.load,
      load_unit: input.unit,
      reps: input.reps,
      rir: input.rir ?? null,
      duration_s: input.durationS ?? null,
      distance_m: input.distanceM ?? null,
      completed_at: this.clock().toISOString(),
      target,
      is_pr: false,
    };
    row.is_pr = this.isPr(se, row);
    this.store.put('set_logs', row);
    if (se.status === 'skipped') this.store.patch('session_exercises', seId, { status: 'done', skip_reason: null });
    return row;
  }

  updateSet(setId: string, changes: Partial<Pick<SetLogRow, 'kind' | 'load_value' | 'load_unit' | 'reps' | 'rir' | 'duration_s' | 'distance_m'>>, undoLabel?: string): void {
    const cur = this.store.get('set_logs', setId);
    if (!cur) return;
    if (undoLabel) this.remember(undoLabel, [{ table: 'set_logs', id: setId }]);
    const se = this.store.get('session_exercises', cur.session_exercise_id);
    const next = { ...cur, ...changes };
    if (se) next.is_pr = this.isPr(se, next);
    this.store.put('set_logs', next);
  }

  deleteSet(setId: string, undoLabel?: string): void {
    if (undoLabel) this.remember(undoLabel, [{ table: 'set_logs', id: setId }]);
    this.store.remove('set_logs', setId);
  }

  private isPr(se: SessionExerciseRow, s: SetLogRow): boolean {
    const session = this.store.get('sessions', se.session_id);
    if (!session) return false;
    const start = iso(session.started_at);
    const history = (this.d.performances.get(se.exercise_id) ?? []).filter((p) => p.sessionId !== session.id && p.date < start);
    return detectPr(setRecord(s), computeBests(history)).length > 0;
  }

  skipExercise(seId: string, reason: string | null): void {
    this.store.patch('session_exercises', seId, { status: 'skipped', skip_reason: reason });
  }

  unskipExercise(seId: string): void {
    const se = this.store.get('session_exercises', seId);
    if (se) this.store.patch('session_exercises', seId, { status: se.plan?.routineExerciseId ? 'done' : 'added', skip_reason: null });
  }

  removeSessionExercise(seId: string, undoLabel?: string): void {
    const sets = this.d.setsBySe.get(seId) ?? [];
    if (undoLabel) this.remember(undoLabel, [{ table: 'session_exercises', id: seId }, ...sets.map((s) => ({ table: 'set_logs' as const, id: s.id }))]);
    for (const s of sets) this.store.remove('set_logs', s.id);
    this.store.remove('session_exercises', seId);
  }

  /** "Train shorter": skip the given open exercises and mark the session as short. */
  shortenSession(sessionId: string, seIds: string[]): void {
    this.remember('short', [{ table: 'sessions', id: sessionId }, ...seIds.map((id) => ({ table: 'session_exercises' as const, id }))]);
    for (const id of seIds) this.store.patch('session_exercises', id, { status: 'skipped', skip_reason: 'short' });
    this.store.patch('sessions', sessionId, { variant: 'short' });
  }

  setFeedback(seId: string, fb: ExerciseFeedback): void {
    const se = this.store.get('session_exercises', seId);
    if (!se) return;
    const merged: ExerciseFeedback = { ...(se.feedback ?? {}), ...fb };
    this.store.patch('session_exercises', seId, { feedback: merged });
  }

  setExerciseNote(seId: string, notes: string | null): void {
    this.store.patch('session_exercises', seId, { notes: notes?.trim() ? notes.trim() : null });
  }

  addCarryNote(exerciseId: string, text: string, sessionId: string | null): void {
    if (!text.trim()) return;
    this.store.put('carry_notes', { ...this.base(), exercise_id: exerciseId, text: text.trim(), created_session_id: sessionId, resolved_at: null });
  }

  resolveCarryNote(id: string): void {
    this.store.patch('carry_notes', id, { resolved_at: this.clock().toISOString() });
  }

  /** Ends the session: statuses, summary, recommendations and next targets of the routine. */
  finishSession(sessionId: string, opts: { rating?: number | null; notes?: string | null } = {}): StoredSummary | null {
    const session = this.store.get('sessions', sessionId);
    if (!session) return null;
    const before = this.d;
    const ses = before.sessionExercises.get(sessionId) ?? [];
    for (const se of ses) {
      const sets = before.setsBySe.get(se.id) ?? [];
      const work = sets.filter(isWork).length;
      const planned = se.plan?.targets.length ?? 0;
      let status = se.status;
      if (!sets.length) status = 'skipped';
      else if (se.status === 'added') status = 'added';
      else if (planned && work < planned) status = 'partial';
      else status = 'done';
      if (status !== se.status) this.store.patch('session_exercises', se.id, { status });
    }
    const endedAt = this.clock().toISOString();
    this.store.patch('sessions', sessionId, { ended_at: endedAt, status: 'done', rating: opts.rating ?? session.rating, notes: opts.notes ?? session.notes });

    const d = this.d;
    const record = d.recordById.get(sessionId);
    if (!record) return null;
    const history = d.records.filter((r) => r.id !== sessionId);
    const summary = summarizeSession({ session: record, history, meta: d.meta, weeklyGoal: d.weeklyGoal, nowIso: endedAt, focus: d.focus });

    // Every routine that holds an exercise moves on with it: the session's own routine and all other
    // active routines (same exercise on day A and day C: C continues from what you did on A).
    const next: NextTargetChange[] = [];
    const own = session.routine_id;
    const activeIds = new Set(d.activeRoutines.map((r) => r.id));
    for (const perf of record.performances) {
      if (!perf.sets.length) continue;
      const ex = d.exerciseById.get(perf.exerciseId);
      if (!ex) continue;
      const se = ses.find((x) => x.exercise_id === perf.exerciseId);
      const previous = (d.performances.get(perf.exerciseId) ?? []).filter((p) => p.sessionId !== sessionId);
      const holders = [...d.routineItems.entries()].filter(([rid]) => rid === own || activeIds.has(rid)).flatMap(([, items]) => items.filter((i) => i.exercise_id === perf.exerciseId));
      for (const re of holders) {
        const isOwn = re.routine_id === own;
        let dec: Decision = nextTargets(metaOf(ex), rxOf(re, perf), perf, previous);
        if (isOwn && se?.plan?.comeback && se.plan.baseTargets.length && metPlan(perf, se.plan.targets) && dec.ruleId !== 'hold-pain') {
          dec = { targets: se.plan.baseTargets, ruleId: 'comeback-return', ruleVersion: 1, reason: tr('cb.return'), inputs: {} };
        }
        if (!dec.targets.length) continue;
        const reason = isOwn ? dec.reason : `${tr('prog.fromRoutine', { routine: session.title })} ${dec.reason}`;
        next.push({ exerciseId: perf.exerciseId, before: isOwn ? (se?.plan?.targets ?? re.targets) : re.targets, after: dec.targets, reason, ruleId: dec.ruleId, routineId: isOwn ? null : re.routine_id });
        this.store.patch('routine_exercises', re.id, { targets: dec.targets, targets_reason: reason, targets_updated_at: endedAt });
      }
    }
    const after = this.d;
    const suggestion = after.suggestion ? { start: after.suggestion.start, alternatives: after.suggestion.alternatives, reason: after.suggestion.reason, waitFor: after.suggestion.waitFor } : suggestNextSession(endedAt, endedAt, { schedule: d.schedule });
    const stored: StoredSummary = { ...summary, next, suggestion };
    this.store.patch('sessions', sessionId, { summary: stored });

    // a planned session around this time is now done
    const start = Date.parse(session.started_at);
    for (const s of this.store.all('scheduled_sessions')) {
      if (s.status === 'confirmed' && Math.abs(Date.parse(s.planned_start) - start) < 12 * 3600_000) {
        this.store.patch('scheduled_sessions', s.id, { status: 'done', session_id: sessionId });
      }
    }
    return stored;
  }

  /** Drop an unfinished session. Without logged sets it disappears completely. */
  discardSession(sessionId: string): void {
    const ses = this.d.sessionExercises.get(sessionId) ?? [];
    const hasSets = ses.some((se) => (this.d.setsBySe.get(se.id) ?? []).length > 0);
    if (hasSets) {
      this.store.patch('sessions', sessionId, { status: 'abandoned', ended_at: this.clock().toISOString() });
      return;
    }
    for (const se of ses) this.store.remove('session_exercises', se.id);
    this.store.remove('sessions', sessionId);
  }

  deleteSession(sessionId: string, undoLabel?: string): void {
    if (undoLabel) {
      const ses = this.d.sessionExercises.get(sessionId) ?? [];
      this.remember(undoLabel, [
        { table: 'sessions', id: sessionId },
        ...ses.map((se) => ({ table: 'session_exercises' as const, id: se.id })),
        ...ses.flatMap((se) => (this.d.setsBySe.get(se.id) ?? []).map((x) => ({ table: 'set_logs' as const, id: x.id }))),
      ]);
    }
    for (const se of this.d.sessionExercises.get(sessionId) ?? []) {
      for (const s of this.d.setsBySe.get(se.id) ?? []) this.store.remove('set_logs', s.id);
      this.store.remove('session_exercises', se.id);
    }
    this.store.remove('sessions', sessionId);
  }

  updateSession(sessionId: string, changes: Partial<Pick<SessionRow, 'title' | 'rating' | 'notes'>>, undoLabel?: string): void {
    if (undoLabel) this.remember(undoLabel, [{ table: 'sessions', id: sessionId }]);
    this.store.patch('sessions', sessionId, changes);
  }

  // ---------------------------------------------------------------- planning

  scheduleSession(plannedStart: string, routineId: string | null, durationMin: number | null = null): void {
    for (const s of this.store.all('scheduled_sessions')) {
      if (s.status === 'confirmed' && Date.parse(s.planned_start) > this.clock().getTime()) this.store.patch('scheduled_sessions', s.id, { status: 'moved' });
    }
    this.store.put('scheduled_sessions', { ...this.base(), routine_id: routineId, planned_start: plannedStart, duration_min: durationMin, status: 'confirmed', session_id: null });
  }

  moveScheduled(id: string, plannedStart: string): void {
    this.store.patch('scheduled_sessions', id, { planned_start: plannedStart });
  }

  cancelScheduled(id: string): void {
    this.store.remove('scheduled_sessions', id);
  }

  // ---------------------------------------------------------------- absences & body

  addAbsence(a: { fromDate: string; toDate: string | null; type: AbsenceType; note?: string | null }): void {
    const row: AbsenceRow = { ...this.base(), from_date: a.fromDate, to_date: a.toDate, type: a.type, note: a.note ?? null };
    this.store.put('absences', row);
  }

  endAbsence(id: string, toDate: string = localDate(this.clock())): void {
    this.store.patch('absences', id, { to_date: toDate });
  }

  deleteAbsence(id: string): void {
    this.store.remove('absences', id);
  }

  /** One value per kind and day from the app: a second entry on the same day replaces it. */
  addMetric(kind: string, date: string, value: number, opts: { source?: string; unit?: string | null; meta?: Record<string, unknown> | null } = {}): string {
    const source = opts.source ?? 'app';
    const existing = this.store.all('metrics').find((m) => m.kind === kind && m.local_date === date && m.source === source);
    if (existing) {
      this.store.patch('metrics', existing.id, { value, meta: opts.meta ?? existing.meta });
      return existing.id;
    }
    const now = this.clock();
    const [y, mo, da] = date.split('-').map(Number);
    const at = new Date(y!, (mo ?? 1) - 1, da ?? 1, now.getHours(), now.getMinutes());
    const row: MetricRow = {
      ...this.base(),
      kind,
      local_date: date,
      measured_at: at.toISOString(),
      value,
      unit: opts.unit ?? (metricDef(kind).unit || null),
      source,
      meta: opts.meta ?? null,
    };
    this.store.put('metrics', row);
    return row.id;
  }

  deleteMetric(id: string, undoLabel?: string): void {
    if (undoLabel) this.remember(undoLabel, [{ table: 'metrics', id }]);
    this.store.remove('metrics', id);
  }

  /** Import from another app. Same kind, day and source again: updated, not duplicated. */
  importMetrics(rows: ImportRow[], source: string): { added: number; updated: number; unchanged: number } {
    const res = { added: 0, updated: 0, unchanged: 0 };
    const index = new Map(this.store.all('metrics').filter((m) => m.source === source).map((m) => [`${m.kind}|${m.local_date}`, m]));
    for (const r of rows) {
      const key = `${r.kind}|${r.local_date}`;
      const cur = index.get(key);
      if (cur) {
        if (Math.abs(Number(cur.value) - r.value) < 1e-9) res.unchanged++;
        else {
          this.store.patch('metrics', cur.id, { value: r.value, measured_at: r.measured_at });
          res.updated++;
        }
        continue;
      }
      const row: MetricRow = { ...this.base(), kind: r.kind, local_date: r.local_date, measured_at: r.measured_at, value: r.value, unit: r.unit, source, meta: null };
      this.store.put('metrics', row);
      index.set(key, row);
      res.added++;
    }
    return res;
  }

  // ---------------------------------------------------------------- goals

  addGoal(spec: GoalSpec, title: string | null = null, targetDate: string | null = null): string {
    const row: GoalRow = { ...this.base(), kind: spec.kind, title, params: spec, target_date: targetDate, achieved_at: null, archived: false };
    this.store.put('goals', row);
    return row.id;
  }

  updateGoal(id: string, changes: Partial<Pick<GoalRow, 'title' | 'params' | 'target_date' | 'archived'>>): void {
    this.store.patch('goals', id, changes);
  }

  /** Persist the first time a goal was met (used for the badge date). */
  markGoalAchieved(id: string, at: string): void {
    const g = this.store.get('goals', id);
    if (g && !g.achieved_at) this.store.patch('goals', id, { achieved_at: at });
  }

  deleteGoal(id: string, undoLabel?: string): void {
    if (undoLabel) this.remember(undoLabel, [{ table: 'goals', id }]);
    this.store.remove('goals', id);
  }

  // ---------------------------------------------------------------- routines & exercises

  createRoutine(name: string): string {
    const routines = this.store.all('routines');
    const row = { ...this.base(), name: name.trim() || tr('routine.new'), position: routines.length ? Math.max(...routines.map((r) => r.position)) + 1 : 0, notes: null, archived: false, external_id: null };
    this.store.put('routines', row);
    return row.id;
  }

  updateRoutine(id: string, changes: Partial<{ name: string; notes: string | null; archived: boolean }>): void {
    this.store.patch('routines', id, changes);
  }

  deleteRoutine(id: string): void {
    for (const re of this.d.routineItems.get(id) ?? []) this.store.remove('routine_exercises', re.id);
    this.store.remove('routines', id);
  }

  moveRoutine(id: string, dir: -1 | 1): void {
    const list = this.d.routines;
    swapPositions(this.store, 'routines', list, id, dir);
  }

  addRoutineExercise(routineId: string, exerciseId: string): string {
    const d = this.d;
    const ex = d.exerciseById.get(exerciseId);
    const items = d.routineItems.get(routineId) ?? [];
    const perfs = d.performances.get(exerciseId) ?? [];
    const weighted = ex?.tracking_type === 'weight_reps';
    const repMin = weighted ? 8 : null;
    const repMax = weighted ? 12 : null;
    let targets: Target[] = [];
    let reason: string | null = null;
    if (ex && perfs[0]) {
      const dec = nextTargets(metaOf(ex), { sets: 3, repMin: repMin ?? 8, repMax: repMax ?? 12 }, perfs[0], perfs.slice(1));
      targets = dec.targets;
      reason = dec.reason;
    }
    if (!targets.length) targets = Array.from({ length: weighted ? 3 : 1 }, () => ({ load: null, reps: repMin }));
    const row: RoutineExerciseRow = {
      ...this.base(),
      routine_id: routineId,
      exercise_id: exerciseId,
      position: items.length ? Math.max(...items.map((i) => i.position)) + 1 : 0,
      superset_group: null,
      rep_min: repMin,
      rep_max: repMax,
      target_rir: null,
      rest_seconds: 90,
      is_core: true,
      notes: null,
      dropset: null,
      targets,
      targets_reason: reason ?? tr('reason.added'),
      targets_updated_at: this.clock().toISOString(),
    };
    this.store.put('routine_exercises', row);
    return row.id;
  }

  updateRoutineExercise(id: string, changes: Partial<Pick<RoutineExerciseRow, 'rep_min' | 'rep_max' | 'target_rir' | 'rest_seconds' | 'is_core' | 'notes' | 'dropset' | 'superset_group' | 'targets' | 'targets_reason'>>): void {
    const extra = changes.targets ? { targets_updated_at: this.clock().toISOString() } : {};
    this.store.patch('routine_exercises', id, { ...changes, ...extra });
  }

  setRoutineExerciseSets(id: string, count: number): void {
    const re = this.store.get('routine_exercises', id);
    if (!re) return;
    const n = Math.max(1, Math.min(10, Math.round(count)));
    const targets = re.targets.slice(0, n);
    while (targets.length < n) targets.push({ ...(targets[targets.length - 1] ?? { load: null, reps: re.rep_min }) });
    this.store.patch('routine_exercises', id, { targets, targets_reason: tr('reason.sets'), targets_updated_at: this.clock().toISOString() });
  }

  setRoutineTarget(id: string, index: number, t: Target): void {
    const re = this.store.get('routine_exercises', id);
    if (!re) return;
    const targets = re.targets.map((x, i) => (i === index ? t : x));
    this.store.patch('routine_exercises', id, { targets, targets_reason: tr('reason.manual'), targets_updated_at: this.clock().toISOString() });
  }

  moveRoutineExercise(id: string, dir: -1 | 1): void {
    const re = this.store.get('routine_exercises', id);
    if (!re) return;
    swapPositions(this.store, 'routine_exercises', this.d.routineItems.get(re.routine_id) ?? [], id, dir);
  }

  removeRoutineExercise(id: string, undoLabel?: string): void {
    if (undoLabel) this.remember(undoLabel, [{ table: 'routine_exercises', id }]);
    this.store.remove('routine_exercises', id);
  }

  createExercise(e: { name: string; primaryMuscle: string | null; secondaryMuscles?: string[]; equipment?: string | null; trackingType?: TrackingType; unit?: Unit; increment?: number }): string {
    const row: ExerciseRow = {
      ...this.base(),
      name: e.name.trim(),
      name_en: null,
      hevy_template_id: null,
      primary_muscle: e.primaryMuscle,
      secondary_muscles: e.secondaryMuscles ?? [],
      equipment: e.equipment ?? 'machine',
      tracking_type: e.trackingType ?? 'weight_reps',
      load_convention: 'total',
      unit: e.unit ?? 'kg',
      increment: e.increment ?? 2.5,
      settings: {},
      notes: null,
    };
    this.store.put('exercises', row);
    return row.id;
  }

  updateExercise(id: string, changes: Partial<Pick<ExerciseRow, 'name' | 'primary_muscle' | 'secondary_muscles' | 'equipment' | 'tracking_type' | 'unit' | 'increment' | 'settings' | 'notes'>>): void {
    this.store.patch('exercises', id, changes);
  }

  pauseExercise(exerciseId: string, p: { reason?: string | null; untilDate?: string | null; region?: string | null }): void {
    this.store.put('exercise_pauses', {
      ...this.base(),
      exercise_id: exerciseId,
      reason: p.reason ?? null,
      region: p.region ?? null,
      from_date: localDate(this.clock()),
      until_date: p.untilDate ?? null,
      ended_at: null,
    });
  }

  endPause(id: string): void {
    this.store.patch('exercise_pauses', id, { ended_at: this.clock().toISOString() });
  }

  // ---------------------------------------------------------------- settings

  ensureSettings(initial: Prefs = {}): void {
    if (this.store.all('user_settings').length) return;
    // id = user id: two devices creating settings at the same time end up with the same row
    const base = this.base();
    this.store.put('user_settings', { ...base, id: this.userId() ?? base.id, weekly_goal: 2, gamification: true, height_cm: null, prefs: { ...initial } });
  }

  updateSettings(changes: Partial<{ weekly_goal: number; gamification: boolean; height_cm: number | null }>): void {
    this.ensureSettings();
    const s = this.store.all('user_settings')[0];
    if (s) this.store.patch('user_settings', s.id, changes);
  }

  updatePrefs(changes: Partial<Prefs>): void {
    this.ensureSettings();
    const s = this.store.all('user_settings')[0];
    if (s) this.store.patch('user_settings', s.id, { prefs: { ...(s.prefs ?? {}), ...changes } });
  }

  /** New accounts get a starter library of exercises (never routines: the plan stays the user's choice). */
  ensureStarterExercises(): number {
    if (this.store.all('exercises').length) return 0;
    const en = getLang() === 'en';
    for (const c of STARTER_EXERCISES) {
      const row: ExerciseRow = {
        ...this.base(),
        name: en ? c.en : c.de,
        name_en: c.en,
        hevy_template_id: null,
        primary_muscle: c.primary,
        secondary_muscles: c.secondary,
        equipment: c.equipment,
        tracking_type: c.tracking ?? 'weight_reps',
        load_convention: c.equipment === 'dumbbell' ? 'per_hand' : 'total',
        unit: 'kg',
        increment: c.increment,
        settings: {},
        notes: null,
      };
      this.store.put('exercises', row);
    }
    return STARTER_EXERCISES.length;
  }
}

function metPlan(perf: Performance, targets: Target[]): boolean {
  const work = perf.sets.filter(isWorkSet);
  if (!targets.length || work.length < targets.length) return false;
  return targets.every((t, i) => t.reps == null || (work[i]?.reps ?? 0) >= t.reps);
}

function swapPositions(store: Store, table: 'routines' | 'routine_exercises', list: { id: string; position: number }[], id: string, dir: -1 | 1): void {
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  // normalise first, so equal positions cannot block a move
  list.forEach((x, k) => {
    if (x.position !== k) store.patch(table, x.id, { position: k } as never);
  });
  store.patch(table, list[i]!.id, { position: j } as never);
  store.patch(table, list[j]!.id, { position: i } as never);
}

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin';
  } catch {
    return 'Europe/Berlin';
  }
}
