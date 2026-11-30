import type { Performance, SetRecord } from './types';
import { isWorkSet, toKg } from './units';

/** Estimated 1RM (Epley) in kg, with RIR as reserve. Only sets up to 15 reps count. */
export function e1rm(set: SetRecord): number | null {
  if (set.load == null || set.reps == null || set.reps <= 0 || set.reps > 15) return null;
  const kg = toKg(set.load, set.unit);
  return kg * (1 + (set.reps + (set.rir ?? 0)) / 30);
}

export function bestE1rm(sets: SetRecord[]): number | null {
  let best: number | null = null;
  for (const s of sets) {
    if (!isWorkSet(s) && s.kind !== 'drop') continue;
    const v = e1rm(s);
    if (v != null && (best == null || v > best)) best = v;
  }
  return best;
}

export interface Bests {
  maxLoadKg: number | null;
  maxE1rm: number | null;
  repsAtLoad: Map<number, number>; // kg rounded to 0.1 -> max reps
}

export function computeBests(history: Performance[]): Bests {
  const b: Bests = { maxLoadKg: null, maxE1rm: null, repsAtLoad: new Map() };
  for (const p of history) {
    for (const s of p.sets) {
      if (!isWorkSet(s) || s.load == null || s.reps == null) continue;
      const kg = toKg(s.load, s.unit);
      if (b.maxLoadKg == null || kg > b.maxLoadKg + 1e-9) b.maxLoadKg = kg;
      const e = e1rm(s);
      if (e != null && (b.maxE1rm == null || e > b.maxE1rm)) b.maxE1rm = e;
      const key = Math.round(kg * 10) / 10;
      b.repsAtLoad.set(key, Math.max(b.repsAtLoad.get(key) ?? 0, s.reps));
    }
  }
  return b;
}

export type PrKind = 'e1rm' | 'load' | 'reps';

/** Which records a new set breaks, compared with all earlier history. */
export function detectPr(set: SetRecord, bests: Bests): PrKind[] {
  if (!isWorkSet(set) || set.load == null || set.reps == null) return [];
  const out: PrKind[] = [];
  const kg = toKg(set.load, set.unit);
  if (bests.maxLoadKg == null) return []; // first time ever: no record noise
  if (kg > bests.maxLoadKg + 1e-6) out.push('load');
  const e = e1rm(set);
  if (e != null && bests.maxE1rm != null && e > bests.maxE1rm + 1e-6) out.push('e1rm');
  const key = Math.round(kg * 10) / 10;
  const prev = bests.repsAtLoad.get(key);
  if (prev != null && set.reps > prev) out.push('reps');
  return out;
}
