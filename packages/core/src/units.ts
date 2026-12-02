import type { SetRecord, Unit } from './types';
import { num } from './i18n';

export const LB_TO_KG = 0.45359237;

export function toKg(value: number, unit: Unit): number {
  return unit === 'lb' ? value * LB_TO_KG : value;
}

export function fromKg(kg: number, unit: Unit): number {
  return unit === 'lb' ? kg / LB_TO_KG : kg;
}

/** Round to the nearest step of the equipment grid (in the exercise unit). */
export function roundToGrid(value: number, increment: number, mode: 'nearest' | 'down' | 'up' = 'nearest'): number {
  if (!(increment > 0)) return value;
  const q = value / increment;
  const n = mode === 'down' ? Math.floor(q + 1e-9) : mode === 'up' ? Math.ceil(q - 1e-9) : Math.round(q);
  return Math.round(n * increment * 1000) / 1000;
}

export function isOnGrid(value: number, increment: number): boolean {
  if (!(increment > 0)) return true;
  const q = value / increment;
  return Math.abs(q - Math.round(q)) < 1e-6;
}

export function formatLoad(value: number | null | undefined, unit: Unit): string {
  if (value == null) return '–';
  return `${num(value, 2)} ${unit}`;
}

/** Next step above the current load. An off-grid load (e.g. 16.3 with 2.5 steps) goes to the next grid value. */
export function stepUp(load: number, increment: number, steps = 1): number {
  if (!(increment > 0)) return load;
  let v = isOnGrid(load, increment) ? load + increment : roundToGrid(load, increment, 'up');
  for (let i = 1; i < steps; i++) v += increment;
  return Math.round(v * 1000) / 1000;
}

/** Next step below the current load, never below 0. */
export function stepDown(load: number, increment: number): number {
  if (!(increment > 0)) return load;
  const v = isOnGrid(load, increment) ? load - increment : roundToGrid(load, increment, 'down');
  return Math.max(0, Math.round(v * 1000) / 1000);
}

export function isWorkSet(s: SetRecord): boolean {
  return s.kind === 'normal' || s.kind === 'failure';
}

/** Convert a Hevy kg float back to what was typed: integer lb if it maps cleanly, else kg. */
export function detectEnteredUnit(kg: number): { value: number; unit: Unit } {
  const lb = kg / LB_TO_KG;
  const halfKg = Math.abs(kg * 2 - Math.round(kg * 2)) < 1e-6;
  if (!halfKg && Math.abs(lb - Math.round(lb)) < 0.01) return { value: Math.round(lb), unit: 'lb' };
  // Hevy converts with 2.20462 lb/kg: odd lb steps (72.5 lb, 36.8 lb) come back exact to 0.1 lb, typed kg values never do
  const hevyLb = kg * 2.20462;
  if (!halfKg && Math.abs(hevyLb * 10 - Math.round(hevyLb * 10)) < 1e-6) return { value: Math.round(hevyLb * 10) / 10, unit: 'lb' };
  return { value: Math.round(kg * 1000) / 1000, unit: 'kg' };
}
