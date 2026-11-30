import type { Target, Unit } from '@gym/core';
import { fmtNum } from '@gym/data';

/** "55 kg × 12/12/10" or "55×12 · 50×10 kg" */
export function compactTargets(ts: Target[], unit: Unit): string {
  if (!ts.length) return '–';
  const loads = new Set(ts.map((t) => t.load));
  const reps = ts.map((t) => (t.reps == null ? '–' : String(t.reps))).join('/');
  if (loads.size === 1) {
    const l = ts[0]!.load;
    return l == null ? `${reps} Wdh.` : `${fmtNum(l)} ${unit} × ${reps}`;
  }
  return ts.map((t) => `${t.load == null ? '–' : fmtNum(t.load)}×${t.reps ?? '–'}`).join(' · ') + ` ${unit}`;
}

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export function monthLabel(iso: string): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
