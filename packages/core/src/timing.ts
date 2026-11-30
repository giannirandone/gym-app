/** Timing of a session from the completion time of each set. */

export interface TimedSet {
  completedAt: string | null;
  kind: string;
}

export interface TimedExercise {
  id: string;
  name: string;
  sets: TimedSet[];
  /** sets still planned but not done */
  remaining: number;
}

export interface ExerciseTiming {
  id: string;
  name: string;
  sets: number;
  /** minutes from the previous exercise's last set (or the session start) to this exercise's last set */
  minutes: number | null;
  /** average seconds between consecutive sets of this exercise */
  avgRestS: number | null;
}

export interface SessionTiming {
  elapsedMin: number;
  doneSets: number;
  remainingSets: number;
  /** average seconds per set including the rest, from this session or the fallback */
  cycleS: number | null;
  predictedEnd: string | null;
  exercises: ExerciseTiming[];
  /** seconds between consecutive sets in the whole session, in order */
  gapsS: number[];
}

/**
 * `fallbackCycleS` comes from earlier sessions (or the planned rest plus 40 s) and is used until
 * three sets of this session give a better estimate.
 */
export function sessionTiming(startedAt: string, exercises: TimedExercise[], nowIso: string, fallbackCycleS: number | null): SessionTiming {
  const start = Date.parse(startedAt);
  const now = Date.parse(nowIso);
  const all = exercises
    .flatMap((e) => e.sets.filter((s) => s.completedAt).map((s) => Date.parse(s.completedAt!)))
    .sort((a, b) => a - b);
  const gapsS: number[] = [];
  for (let i = 1; i < all.length; i++) gapsS.push(Math.round((all[i]! - all[i - 1]!) / 1000));
  // ignore outliers above 15 min (phone forgotten, set logged later)
  const usable = gapsS.filter((g) => g > 5 && g < 900);
  const own = usable.length >= 2 ? usable.reduce((a, b) => a + b, 0) / usable.length : null;
  const cycleS = own ?? fallbackCycleS;
  const remainingSets = exercises.reduce((n, e) => n + Math.max(0, e.remaining), 0);
  const doneSets = all.length;
  const lastAt = all.length ? all[all.length - 1]! : start;
  const predictedEnd = cycleS != null && remainingSets > 0 ? new Date(Math.max(now, lastAt) + remainingSets * cycleS * 1000).toISOString() : remainingSets === 0 && doneSets ? new Date(lastAt).toISOString() : null;

  let prevEnd = start;
  const timings: ExerciseTiming[] = exercises.map((e) => {
    const ts = e.sets.filter((s) => s.completedAt).map((s) => Date.parse(s.completedAt!)).sort((a, b) => a - b);
    if (!ts.length) return { id: e.id, name: e.name, sets: 0, minutes: null, avgRestS: null };
    const rests: number[] = [];
    for (let i = 1; i < ts.length; i++) rests.push((ts[i]! - ts[i - 1]!) / 1000);
    const last = ts[ts.length - 1]!;
    const minutes = Math.max(0, Math.round((last - Math.min(prevEnd, ts[0]!)) / 60000));
    prevEnd = Math.max(prevEnd, last);
    return { id: e.id, name: e.name, sets: ts.length, minutes, avgRestS: rests.length ? Math.round(rests.reduce((a, b) => a + b, 0) / rests.length) : null };
  });

  return { elapsedMin: Math.max(0, Math.round((now - start) / 60000)), doneSets, remainingSets, cycleS: cycleS == null ? null : Math.round(cycleS), predictedEnd, exercises: timings, gapsS };
}

/** Average seconds per set over earlier sessions (only sessions with timestamps). */
export function averageCycleS(sessions: { sets: (string | null)[] }[]): number | null {
  const all: number[] = [];
  for (const s of sessions) {
    const ts = s.sets.filter((x): x is string => !!x).map(Date.parse).sort((a, b) => a - b);
    for (let i = 1; i < ts.length; i++) {
      const g = (ts[i]! - ts[i - 1]!) / 1000;
      if (g > 5 && g < 900) all.push(g);
    }
  }
  return all.length >= 5 ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null;
}
