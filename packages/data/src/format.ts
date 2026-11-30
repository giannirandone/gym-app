import type { Target, Unit } from '@gym/core';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MON_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

const two = (n: number) => String(n).padStart(2, '0');

/** "Mo, 30.11." */
export function fmtDay(iso: string | Date): string {
  const d = new Date(iso);
  return `${WD[d.getDay()]}, ${two(d.getDate())}.${two(d.getMonth() + 1)}.`;
}

/** "Montag, 30. November" */
export function fmtDayLong(iso: string | Date): string {
  const d = new Date(iso);
  return `${WD_LONG[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`;
}

/** "30. Nov 2026" */
export function fmtDate(iso: string | Date): string {
  const d = new Date(iso);
  return `${d.getDate()}. ${MON_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** "30.11." */
export function fmtShortDate(iso: string | Date): string {
  const d = new Date(iso);
  return `${two(d.getDate())}.${two(d.getMonth() + 1)}.`;
}

/** "19:30" */
export function fmtTime(iso: string | Date): string {
  const d = new Date(iso);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** "heute", "gestern", "vor 3 Tagen", "in 2 Tagen" (calendar days) */
export function fmtRelativeDay(iso: string | Date, now: Date = new Date()): string {
  const d = new Date(iso);
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((a - b) / 86400000);
  if (diff === 0) return 'heute';
  if (diff === -1) return 'gestern';
  if (diff === 1) return 'morgen';
  if (diff < 0) return `vor ${-diff} Tagen`;
  return `in ${diff} Tagen`;
}

/** German number: 22,5 */
export function fmtNum(v: number | null | undefined, maxDecimals = 2): string {
  if (v == null || !Number.isFinite(v)) return '–';
  const f = 10 ** maxDecimals;
  const r = Math.round(v * f) / f;
  return String(r).replace('.', ',');
}

/** Parses "22,5" or "22.5"; empty → null */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

export function fmtLoad(v: number | null | undefined, unit: Unit): string {
  return v == null ? '–' : `${fmtNum(v)} ${unit}`;
}

export function fmtTarget(t: Target | null | undefined, unit: Unit): string {
  if (!t) return '–';
  const load = t.load == null ? null : fmtLoad(t.load, unit);
  const reps = t.reps == null ? null : `${t.reps}`;
  if (load && reps) return `${load} × ${reps}`;
  return load ?? (reps ? `${reps} Wdh.` : '–');
}

/** 75 → "1 h 15 min", 45 → "45 min" */
export function fmtMinutes(min: number | null | undefined): string {
  if (min == null) return '–';
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${two(m % 60)} min`;
}

/** 95 → "1:35" */
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
}

export function fmtVolume(kg: number): string {
  if (kg >= 10000) return `${fmtNum(kg / 1000, 1)} t`;
  return `${Math.round(kg).toLocaleString('de-DE')} kg`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
