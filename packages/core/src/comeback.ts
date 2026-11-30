import type { Target } from './types';
import { roundToGrid } from './units';

export const COMEBACK_RULE = { id: 'comeback', version: 1 } as const;

export interface ComebackResult {
  targets: Target[];
  factor: number;
  setsRemoved: number;
  rirBonus: number;
  applies: boolean;
  reason: string;
}

/**
 * Re-entry after a break. Simple, adjustable rules of thumb (not study values):
 * <=10 days: unchanged · 11-21: 90 %, RIR +1 · 22-42: 80 %, -1 set, RIR +1 · >42: 70 %, -1 set, RIR +2.
 * Reported illness removes one more set in the first session.
 */
export function comebackAdjust(targets: Target[], daysSince: number | null, illness: 'none' | 'mild' | 'severe', increment: number): ComebackResult {
  let factor = 1;
  let setsRemoved = 0;
  let rirBonus = 0;
  if (daysSince != null) {
    if (daysSince > 42) { factor = 0.7; setsRemoved = 1; rirBonus = 2; }
    else if (daysSince > 21) { factor = 0.8; setsRemoved = 1; rirBonus = 1; }
    else if (daysSince > 10) { factor = 0.9; rirBonus = 1; }
  }
  if (illness === 'severe') setsRemoved += 1;
  if (illness === 'mild' && setsRemoved === 0 && factor === 1) { factor = 0.95; }
  const applies = factor < 1 || setsRemoved > 0;
  if (!applies) {
    return { targets, factor, setsRemoved, rirBonus, applies, reason: 'Kein Wiedereinstieg nötig.' };
  }
  const keep = Math.max(1, targets.length - setsRemoved);
  const adjusted = targets.slice(0, keep).map((t) => ({
    load: t.load == null ? null : Math.max(0, Math.min(t.load, roundToGrid(t.load * factor, increment, 'nearest'))),
    reps: t.reps,
  }));
  const parts: string[] = [];
  if (daysSince != null) parts.push(`${daysSince} Tage seit der letzten Ausführung`);
  if (illness !== 'none') parts.push(illness === 'severe' ? 'richtig krank gewesen' : 'leicht krank gewesen');
  const reason = `${parts.join(', ')}: ${Math.round(factor * 100)} % Gewicht${setsRemoved ? `, ${setsRemoved} Satz weniger` : ''}${rirBonus ? `, Ziel-RIR plus ${rirBonus}` : ''}.`;
  return { targets: adjusted, factor, setsRemoved, rirBonus, applies, reason };
}

export function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso);
  const b = new Date(bIso);
  const da = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const db = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round(Math.abs(db - da) / 86400000);
}
