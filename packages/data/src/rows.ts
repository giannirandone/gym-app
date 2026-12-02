import type { DropsetRule, ExerciseFeedback, GoalSpec, Lang, Phase, ScheduleDefaults, SessionSummary, SetKind, Sex, Target, TrackingType, Unit } from '@gym/core';

/** Push order respects foreign keys: parents before children. */
export const TABLES = [
  'exercises',
  'routines',
  'routine_exercises',
  'sessions',
  'session_exercises',
  'set_logs',
  'carry_notes',
  'exercise_pauses',
  'absences',
  'metrics',
  'goals',
  'scheduled_sessions',
  'user_settings',
] as const;

export type TableName = (typeof TABLES)[number];

export interface BaseRow {
  id: string;
  user_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ExerciseRow extends BaseRow {
  name: string;
  name_en: string | null;
  hevy_template_id: string | null;
  primary_muscle: string | null;
  secondary_muscles: string[];
  equipment: string | null;
  tracking_type: TrackingType;
  load_convention: 'total' | 'per_hand' | 'per_side';
  unit: Unit;
  increment: number;
  settings: Record<string, string>;
  notes: string | null;
}

export interface RoutineRow extends BaseRow {
  name: string;
  position: number;
  notes: string | null;
  archived: boolean;
  /** Id in the source system (Hevy), null for routines created in the app */
  external_id: string | null;
}

export interface RoutineExerciseRow extends BaseRow {
  routine_id: string;
  exercise_id: string;
  position: number;
  superset_group: number | null;
  rep_min: number | null;
  rep_max: number | null;
  target_rir: number | null;
  rest_seconds: number;
  is_core: boolean;
  notes: string | null;
  dropset: DropsetRule | null;
  targets: Target[];
  targets_reason: string | null;
  /** when targets were last set (engine, you or an import) */
  targets_updated_at: string | null;
}

export type Illness = 'none' | 'sick' | 'mild' | 'severe';

export interface Checkin {
  illness: Illness;
  energy?: 'low' | 'ok' | 'high' | null;
  note?: string | null;
}

export interface ExercisePlan {
  routineExerciseId: string | null;
  repMin: number | null;
  repMax: number | null;
  restSeconds: number;
  targetRir: number | null;
  targets: Target[];
  /** Targets before any comeback reduction */
  baseTargets: Target[];
  reason: string | null;
  comeback: { factor: number; setsRemoved: number; rirBonus: number } | null;
  dropset: DropsetRule | null;
  /** Instructions from the routine (technique, superset hints, warm-up) */
  notes?: string | null;
}

export interface NextTargetChange {
  exerciseId: string;
  before: Target[];
  after: Target[];
  reason: string;
  ruleId: string;
  /** set when the change is in another routine that holds the same exercise */
  routineId?: string | null;
}

export interface StoredSummary extends SessionSummary {
  next: NextTargetChange[];
  /** waitFor: muscles that set the date (missing in summaries before 1.2) */
  suggestion: { start: string; alternatives: string[]; reason: string; waitFor?: string[] } | null;
}

export interface SessionRow extends BaseRow {
  routine_id: string | null;
  title: string;
  started_at: string;
  ended_at: string | null;
  tz: string;
  status: 'active' | 'done' | 'abandoned';
  variant: 'full' | 'short';
  rating: number | null;
  notes: string | null;
  checkin: Checkin | null;
  summary: StoredSummary | null;
  source: 'app' | 'hevy';
  /** Id in the source system (Hevy), null for sessions logged in the app */
  external_id: string | null;
}

export type SessionExerciseStatus = 'done' | 'partial' | 'skipped' | 'added';

export interface SessionExerciseRow extends BaseRow {
  session_id: string;
  exercise_id: string;
  position: number;
  superset_group: number | null;
  status: SessionExerciseStatus;
  skip_reason: string | null;
  feedback: ExerciseFeedback | null;
  notes: string | null;
  plan: ExercisePlan | null;
}

export interface SetLogRow extends BaseRow {
  session_exercise_id: string;
  position: number;
  kind: SetKind;
  load_value: number | null;
  load_unit: Unit;
  reps: number | null;
  rir: number | null;
  duration_s: number | null;
  distance_m: number | null;
  completed_at: string | null;
  target: Target | null;
  is_pr: boolean;
}

export interface CarryNoteRow extends BaseRow {
  exercise_id: string;
  text: string;
  created_session_id: string | null;
  resolved_at: string | null;
}

export interface ExercisePauseRow extends BaseRow {
  exercise_id: string;
  reason: string | null;
  region: string | null;
  from_date: string;
  until_date: string | null;
  ended_at: string | null;
}

export type AbsenceType = 'sick' | 'injury' | 'vacation' | 'travel' | 'no_time' | 'other';

export interface AbsenceRow extends BaseRow {
  from_date: string;
  to_date: string | null;
  type: AbsenceType;
  note: string | null;
}

/** One measured value of any kind (weight, waist, sleep, ...). New kinds need no new table. */
export interface MetricRow extends BaseRow {
  kind: string;
  local_date: string;
  measured_at: string;
  value: number;
  unit: string | null;
  /** 'app', 'import:<file>', 'health-connect', ... */
  source: string;
  meta: Record<string, unknown> | null;
}

export interface GoalRow extends BaseRow {
  kind: GoalSpec['kind'];
  title: string | null;
  params: GoalSpec;
  target_date: string | null;
  achieved_at: string | null;
  archived: boolean;
}

export interface ScheduledSessionRow extends BaseRow {
  routine_id: string | null;
  planned_start: string;
  duration_min: number | null;
  status: 'proposed' | 'confirmed' | 'done' | 'missed' | 'moved';
  session_id: string | null;
}

export type ThemePref = 'system' | 'dark' | 'light';

export interface Prefs {
  theme?: ThemePref;
  lang?: Lang;
  phase?: Phase;
  focusMuscles?: string[];
  sex?: Sex;
  birthYear?: number;
  schedule?: ScheduleDefaults;
  /** minutes before a planned session; 0 = off */
  reminderMin?: number;
  restAlerts?: boolean;
  onboardingDone?: boolean;
  tourDone?: boolean;
  seenBadges?: string[];
  [key: string]: unknown;
}

export interface UserSettingsRow extends BaseRow {
  weekly_goal: number;
  gamification: boolean;
  height_cm: number | null;
  prefs: Prefs;
}

export interface RowMap {
  exercises: ExerciseRow;
  routines: RoutineRow;
  routine_exercises: RoutineExerciseRow;
  sessions: SessionRow;
  session_exercises: SessionExerciseRow;
  set_logs: SetLogRow;
  carry_notes: CarryNoteRow;
  exercise_pauses: ExercisePauseRow;
  absences: AbsenceRow;
  metrics: MetricRow;
  goals: GoalRow;
  scheduled_sessions: ScheduledSessionRow;
  user_settings: UserSettingsRow;
}

export type AnyRow = RowMap[TableName];

export const ABSENCE_TYPES: AbsenceType[] = ['sick', 'injury', 'vacation', 'travel', 'no_time', 'other'];

/** Codes for skipped exercises; the app translates them. Older entries hold free text. */
export const SKIP_REASONS = ['busy', 'pain', 'no_time', 'no_energy', 'deliberate'] as const;
export type SkipReason = (typeof SKIP_REASONS)[number] | 'paused' | 'short';
