import type { SetRecord } from './types';
import { roundToGrid } from './units';

export interface DropsetRule {
  /** Trigger when the last work set reaches at least this many reps */
  triggerReps: number;
  /** Optional: only at or above this load (exercise unit) */
  triggerLoad?: number | null;
  /** Drop in percent of the load, default 20 */
  dropPct?: number;
  maxDrops?: number;
}

export interface DropSuggestion {
  load: number;
  reason: string;
}

/** Suggest a drop set after the last planned set, or null. */
export function suggestDropset(lastSet: SetRecord | undefined, rule: DropsetRule | null | undefined, increment: number): DropSuggestion | null {
  if (!rule || !lastSet || lastSet.load == null || lastSet.reps == null) return null;
  if (lastSet.reps < rule.triggerReps) return null;
  if (rule.triggerLoad != null && lastSet.load < rule.triggerLoad - 1e-9) return null;
  const pct = rule.dropPct ?? 20;
  let load = roundToGrid(lastSet.load * (1 - pct / 100), increment, 'down');
  if (load >= lastSet.load) load = Math.max(0, lastSet.load - increment);
  if (load <= 0) return null;
  return {
    load,
    reason: `Letzter Satz mit ${lastSet.reps} Wdh. erreicht den Auslöser (${rule.triggerReps}${rule.triggerLoad != null ? ` bei ${rule.triggerLoad}` : ''}): Dropsatz mit ${String(load).replace('.', ',')} bis kurz vor dem Versagen.`,
  };
}
