import { isOnGrid, roundToGrid } from './units';
import { num, tr } from './i18n';

export interface PlausibilityWarning {
  message: string;
  suggestion: number | null;
}

/**
 * Catch likely typos at entry time, e.g. 76.8 instead of 36.8.
 * Returns null when the value looks fine.
 */
export function checkLoad(value: number, lastValue: number | null, increment: number): PlausibilityWarning | null {
  if (!(value >= 0)) return { message: tr('pl.invalid'), suggestion: null };
  if (lastValue != null && lastValue > 0) {
    const change = Math.abs(value - lastValue) / lastValue;
    if (change > 0.4) {
      // try a one-digit slip: e.g. 76.8 vs 36.8
      const s = String(value);
      let suggestion: number | null = null;
      for (let i = 0; i < s.length && suggestion == null; i++) {
        if (!/\d/.test(s[i]!)) continue;
        for (let d = 0; d <= 9; d++) {
          const cand = Number(s.slice(0, i) + d + s.slice(i + 1));
          if (Number.isFinite(cand) && cand > 0 && Math.abs(cand - lastValue) / lastValue <= 0.15) { suggestion = cand; break; }
        }
      }
      return {
        message: tr('pl.change', { pct: Math.round(change * 100), last: num(lastValue, 2) }),
        suggestion,
      };
    }
  }
  if (!isOnGrid(value, increment)) {
    return { message: tr('pl.grid', { inc: num(increment, 2) }), suggestion: roundToGrid(value, increment) };
  }
  return null;
}
