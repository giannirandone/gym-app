import type { SetRecord } from './types';
import { roundToGrid } from './units';
import { num, tr } from './i18n';

export interface DropsetRule {
  /** Trigger when the last work set reaches at least this many reps. 1 or less: always after the last set. */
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

export const isAlwaysDrop = (rule: DropsetRule) => rule.triggerReps <= 1 && rule.triggerLoad == null;

/**
 * Suggest a drop set after the last planned set, or null.
 * A set with 3 or more reps in reserve was not hard enough: then the load should go up instead.
 */
export function suggestDropset(lastSet: SetRecord | undefined, rule: DropsetRule | null | undefined, increment: number): DropSuggestion | null {
  if (!rule || !lastSet || lastSet.load == null || lastSet.reps == null) return null;
  if (lastSet.rir != null && lastSet.rir >= 3) return null;
  if (lastSet.reps < rule.triggerReps) return null;
  if (rule.triggerLoad != null && lastSet.load < rule.triggerLoad - 1e-9) return null;
  const pct = rule.dropPct ?? 20;
  let load = roundToGrid(lastSet.load * (1 - pct / 100), increment, 'down');
  if (load >= lastSet.load) load = Math.max(0, lastSet.load - increment);
  if (load <= 0) return null;
  const loadText = `${num(load, 2)} ${lastSet.unit}`;
  const reason = isAlwaysDrop(rule)
    ? tr('drop.always', { load: loadText })
    : tr('drop.trigger', { reps: lastSet.reps, trigger: rule.triggerLoad != null ? `${rule.triggerReps} @ ${num(rule.triggerLoad, 2)}` : rule.triggerReps, load: loadText });
  return { load, reason };
}
