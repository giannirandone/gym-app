import { getLang, type Target, type Unit } from '@gym/core';

const NAMES = {
  de: {
    wd: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    wdLong: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
    mon: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    monShort: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
    today: 'heute', yesterday: 'gestern', tomorrow: 'morgen', ago: (n: number) => `vor ${n} Tagen`, inDays: (n: number) => `in ${n} Tagen`, reps: 'Wdh.',
  },
  en: {
    wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    wdLong: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    mon: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    today: 'today', yesterday: 'yesterday', tomorrow: 'tomorrow', ago: (n: number) => `${n} days ago`, inDays: (n: number) => `in ${n} days`, reps: 'reps',
  },
};

const L = () => NAMES[getLang()];
const two = (n: number) => String(n).padStart(2, '0');
const isDe = () => getLang() === 'de';

/** "Mo, 30.11." · "Mon, 30 Nov" */
export function fmtDay(iso: string | Date): string {
  const d = new Date(iso);
  return isDe() ? `${L().wd[d.getDay()]}, ${two(d.getDate())}.${two(d.getMonth() + 1)}.` : `${L().wd[d.getDay()]}, ${d.getDate()} ${L().monShort[d.getMonth()]}`;
}

/** "Montag, 30. November" · "Monday, 30 November" */
export function fmtDayLong(iso: string | Date): string {
  const d = new Date(iso);
  return isDe() ? `${L().wdLong[d.getDay()]}, ${d.getDate()}. ${L().mon[d.getMonth()]}` : `${L().wdLong[d.getDay()]}, ${d.getDate()} ${L().mon[d.getMonth()]}`;
}

/** "30. Nov 2026" · "30 Nov 2026" */
export function fmtDate(iso: string | Date): string {
  const d = new Date(iso);
  return isDe() ? `${d.getDate()}. ${L().monShort[d.getMonth()]} ${d.getFullYear()}` : `${d.getDate()} ${L().monShort[d.getMonth()]} ${d.getFullYear()}`;
}

/** "30.11." · "30/11" */
export function fmtShortDate(iso: string | Date): string {
  const d = new Date(iso);
  return isDe() ? `${two(d.getDate())}.${two(d.getMonth() + 1)}.` : `${d.getDate()}/${d.getMonth() + 1}`;
}

/** "November 2026" */
export function fmtMonth(iso: string | Date): string {
  const d = new Date(iso);
  return `${L().mon[d.getMonth()]} ${d.getFullYear()}`;
}

/** "Nov" */
export function fmtMonthShort(iso: string | Date): string {
  return L().monShort[new Date(iso).getMonth()]!;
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
  if (diff === 0) return L().today;
  if (diff === -1) return L().yesterday;
  if (diff === 1) return L().tomorrow;
  if (diff < 0) return L().ago(-diff);
  return L().inDays(diff);
}

/** 22,5 (de) · 22.5 (en) */
export function fmtNum(v: number | null | undefined, maxDecimals = 2): string {
  if (v == null || !Number.isFinite(v)) return '–';
  const f = 10 ** maxDecimals;
  const r = Math.round(v * f) / f;
  return isDe() ? String(r).replace('.', ',') : String(r);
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
  return load ?? (reps ? `${reps} ${L().reps}` : '–');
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
  const r = Math.round(kg);
  return `${isDe() ? r.toLocaleString('de-DE') : r.toLocaleString('en-US')} kg`;
}
