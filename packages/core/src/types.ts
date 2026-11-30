export type Unit = 'kg' | 'lb';
export type SetKind = 'warmup' | 'normal' | 'drop' | 'failure';
export type TrackingType = 'weight_reps' | 'reps_only' | 'duration' | 'distance_duration' | 'floors_duration';
export type Pain = 'none' | 'mild' | 'clear';
export type Form = 'clean' | 'ok' | 'poor';

export interface ExerciseMeta {
  id: string;
  name: string;
  primaryMuscle: string | null;
  secondaryMuscles: string[];
  trackingType: TrackingType;
  unit: Unit;
  increment: number;
}

/** One logged set. `load` is in `unit` exactly as entered. */
export interface SetRecord {
  kind: SetKind;
  load: number | null;
  unit: Unit;
  reps: number | null;
  rir?: number | null;
  durationS?: number | null;
}

export interface ExerciseFeedback {
  pain?: Pain;
  region?: string | null;
  form?: Form;
  rom?: 'full' | 'partial';
}

/** One exercise as performed in one session. */
export interface Performance {
  sessionId: string;
  date: string; // ISO timestamp of the session start
  exerciseId: string;
  status?: 'done' | 'partial' | 'skipped' | 'added';
  sets: SetRecord[];
  feedback?: ExerciseFeedback | null;
}

/** Target for one planned set, in the exercise unit. */
export interface Target {
  load: number | null;
  reps: number | null;
}

export interface Prescription {
  sets: number;
  repMin: number;
  repMax: number;
  targetRir?: number | null;
}

export interface Decision {
  targets: Target[];
  ruleId: string;
  ruleVersion: number;
  reason: string;
  inputs: Record<string, unknown>;
}

export interface SessionRecord {
  id: string;
  routineId: string | null;
  title: string;
  startedAt: string;
  endedAt: string | null;
  performances: Performance[];
}

export interface Absence {
  fromDate: string; // YYYY-MM-DD
  toDate: string | null;
  type: 'sick' | 'injury' | 'vacation' | 'travel' | 'no_time' | 'other';
}
