import type { Target } from './types';
import { roundToGrid } from './units';
import { tr } from './i18n';

export const COMEBACK_RULE = { id: 'comeback', version: 2 } as const;

export type Illness = 'none' | 'sick' | 'mild' | 'severe';

export interface ComebackResult {
  targets: Target[];
  factor: number;
  setsRemoved: number;
  rirBonus: number;
  applies: boolean;
  reason: string;
}

/**
 * Re-entry after a break or illness. Simple, adjustable rules of thumb (not study values):
 * <=10 days: unchanged · 11-21: 90 %, RIR +1 · 22-42: 80 %, -1 set, RIR +1 · >42: 70 %, -1 set, RIR +2.
 * After illness: at least 90 % and RIR +1 (severe: one set less). Break and illness do not stack:
 * the stronger reduction wins.
 * `daysSince` counts from the later of the last performance and the last time the targets were set,
 * so targets chosen deliberately after a break are not reduced again.
 */
export function comebackAdjust(targets: Target[], daysSince: number | null, illness: Illness, increment: number): ComebackResult {
  let factor = 1;
  let setsRemoved = 0;
  let rirBonus = 0;
  if (daysSince != null) {
    if (daysSince > 42) { factor = 0.7; setsRemoved = 1; rirBonus = 2; }
    else if (daysSince > 21) { factor = 0.8; setsRemoved = 1; rirBonus = 1; }
    else if (daysSince > 10) { factor = 0.9; rirBonus = 1; }
  }
  const sick = illness !== 'none';
  if (sick) {
    factor = Math.min(factor, 0.9);
    rirBonus = Math.max(rirBonus, 1);
    if (illness === 'severe') setsRemoved = Math.max(setsRemoved, 1);
  }
  const applies = factor < 1 || setsRemoved > 0;
  if (!applies) return { targets, factor, setsRemoved, rirBonus, applies, reason: tr('cb.none') };
  const keep = Math.max(1, targets.length - setsRemoved);
  const adjusted = targets.slice(0, keep).map((t) => ({
    load: t.load == null ? null : Math.max(0, Math.min(t.load, roundToGrid(t.load * factor, increment, 'nearest'))),
    reps: t.reps,
  }));
  const why: string[] = [];
  if (daysSince != null && daysSince > 10) why.push(tr('cb.days', { n: daysSince }));
  if (sick) why.push(tr('cb.sick'));
  const what = [tr('cb.load', { pct: Math.round(factor * 100) })];
  if (setsRemoved) what.push(tr('cb.sets', { n: setsRemoved }));
  if (rirBonus) what.push(tr('cb.rir', { n: rirBonus }));
  const head = why.join(', ');
  const reason = `${head.charAt(0).toUpperCase()}${head.slice(1)}: ${what.join(', ')}.`;
  return { targets: adjusted, factor, setsRemoved, rirBonus, applies, reason };
}

export function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso);
  const b = new Date(bIso);
  const da = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const db = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round(Math.abs(db - da) / 86400000);
}
