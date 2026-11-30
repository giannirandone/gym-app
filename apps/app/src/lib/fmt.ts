import type { Target, Unit } from '@gym/core';
import { fmtNum } from '@gym/data';
import { t } from './i18n';

/** "55 kg × 12/12/10" or "55×12 · 50×10 kg" */
export function compactTargets(ts: Target[], unit: Unit): string {
  if (!ts.length) return '–';
  const loads = new Set(ts.map((x) => x.load));
  const reps = ts.map((x) => (x.reps == null ? '–' : String(x.reps))).join('/');
  if (loads.size === 1) {
    const l = ts[0]!.load;
    return l == null ? `${reps} ${t('ui.reps')}` : `${fmtNum(l)} ${unit} × ${reps}`;
  }
  return ts.map((x) => `${x.load == null ? '–' : fmtNum(x.load)}×${x.reps ?? '–'}`).join(' · ') + ` ${unit}`;
}
