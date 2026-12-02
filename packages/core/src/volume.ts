import type { ExerciseMeta, SessionRecord } from './types';
import { isWorkSet } from './units';

/** Muscles that matter most for an athletic, aesthetic look (default priorities). */
export const PRIORITY_MUSCLES = ['shoulders', 'chest', 'lats', 'upper_back', 'biceps', 'triceps', 'quadriceps', 'hamstrings', 'calves'];
export const DEFAULT_FOCUS = PRIORITY_MUSCLES;

export function isHardSet(s: { kind: string; rir?: number | null }): boolean {
  return (s.kind === 'normal' || s.kind === 'failure') && (s.rir == null || s.rir <= 3);
}

/** Hard sets per muscle in [from, to). Primary counts 1, secondary 0.5. */
export function setsPerMuscle(sessions: SessionRecord[], meta: Map<string, ExerciseMeta>, fromIso: string, toIso: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sessions) {
    if (s.startedAt < fromIso || s.startedAt >= toIso) continue;
    for (const p of s.performances) {
      const m = meta.get(p.exerciseId);
      if (!m || m.trackingType === 'distance_duration' || m.trackingType === 'floors_duration') continue;
      const hard = p.sets.filter((x) => isWorkSet(x) && isHardSet(x)).length;
      if (!hard) continue;
      if (m.primaryMuscle) out.set(m.primaryMuscle, (out.get(m.primaryMuscle) ?? 0) + hard);
      for (const sm of m.secondaryMuscles) out.set(sm, (out.get(sm) ?? 0) + hard * 0.5);
    }
  }
  return out;
}

/** Days since each muscle was last trained with a hard set (primary only). */
export function daysSinceMuscle(sessions: SessionRecord[], meta: Map<string, ExerciseMeta>, nowIso: string): Map<string, number> {
  const last = new Map<string, string>();
  for (const s of sessions) {
    for (const p of s.performances) {
      const m = meta.get(p.exerciseId);
      if (!m?.primaryMuscle) continue;
      if (!p.sets.some((x) => isWorkSet(x) && isHardSet(x))) continue;
      const prev = last.get(m.primaryMuscle);
      if (!prev || s.startedAt > prev) last.set(m.primaryMuscle, s.startedAt);
    }
  }
  const now = new Date(nowIso).getTime();
  const out = new Map<string, number>();
  for (const [k, v] of last) out.set(k, Math.floor((now - new Date(v).getTime()) / 86400000));
  return out;
}

/** When each muscle last got a hard set as main muscle: end of that session (ISO), for recovery. */
export function lastHardByMuscle(sessions: SessionRecord[], meta: Map<string, ExerciseMeta>): Map<string, string> {
  const last = new Map<string, string>();
  for (const s of sessions) {
    const at = s.endedAt ?? s.startedAt;
    for (const p of s.performances) {
      const m = meta.get(p.exerciseId);
      if (!m?.primaryMuscle || m.trackingType === 'distance_duration' || m.trackingType === 'floors_duration') continue;
      if (!p.sets.some((x) => isWorkSet(x) && isHardSet(x))) continue;
      const prev = last.get(m.primaryMuscle);
      if (!prev || at > prev) last.set(m.primaryMuscle, at);
    }
  }
  return last;
}
