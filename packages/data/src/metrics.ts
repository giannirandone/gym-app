/** Kinds of measured values and the CSV import. A new kind is one line here, nothing else. */

export type MetricCategory = 'body' | 'sleep' | 'activity';

export interface MetricDef {
  kind: string;
  unit: string;
  decimals: number;
  category: MetricCategory;
  min: number;
  max: number;
  /** step for the plus/minus buttons */
  step: number;
  /** smoothed trend line (noisy values like weight) */
  trend: boolean;
}

export const METRICS: MetricDef[] = [
  { kind: 'weight', unit: 'kg', decimals: 1, category: 'body', min: 25, max: 350, step: 0.1, trend: true },
  { kind: 'waist', unit: 'cm', decimals: 1, category: 'body', min: 40, max: 220, step: 0.5, trend: true },
  { kind: 'neck', unit: 'cm', decimals: 1, category: 'body', min: 20, max: 70, step: 0.5, trend: false },
  { kind: 'hip', unit: 'cm', decimals: 1, category: 'body', min: 50, max: 220, step: 0.5, trend: false },
  { kind: 'chest', unit: 'cm', decimals: 1, category: 'body', min: 50, max: 200, step: 0.5, trend: false },
  { kind: 'shoulders', unit: 'cm', decimals: 1, category: 'body', min: 60, max: 200, step: 0.5, trend: false },
  { kind: 'arm', unit: 'cm', decimals: 1, category: 'body', min: 15, max: 70, step: 0.5, trend: false },
  { kind: 'thigh', unit: 'cm', decimals: 1, category: 'body', min: 30, max: 110, step: 0.5, trend: false },
  { kind: 'calf', unit: 'cm', decimals: 1, category: 'body', min: 20, max: 70, step: 0.5, trend: false },
  { kind: 'body_fat', unit: '%', decimals: 1, category: 'body', min: 2, max: 60, step: 0.5, trend: true },
  { kind: 'sleep_hours', unit: 'h', decimals: 1, category: 'sleep', min: 0, max: 16, step: 0.25, trend: false },
  { kind: 'sleep_quality', unit: '/5', decimals: 0, category: 'sleep', min: 1, max: 5, step: 1, trend: false },
  { kind: 'steps', unit: '', decimals: 0, category: 'activity', min: 0, max: 100000, step: 500, trend: false },
  { kind: 'resting_hr', unit: 'bpm', decimals: 0, category: 'activity', min: 25, max: 140, step: 1, trend: false },
];

export const METRIC_BY_KIND = new Map(METRICS.map((m) => [m.kind, m]));

export function metricDef(kind: string): MetricDef {
  return METRIC_BY_KIND.get(kind) ?? { kind, unit: '', decimals: 1, category: 'body', min: -1e9, max: 1e9, step: 1, trend: false };
}

// ---------------------------------------------------------------- CSV

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
  delimiter: string;
}

export function parseCsv(text: string): ParsedCsv {
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const firstLine = clean.split('\n').find((l) => l.trim()) ?? '';
  const counts = [',', ';', '\t'].map((d) => ({ d, n: splitLine(firstLine, d).length }));
  const delimiter = counts.sort((a, b) => b.n - a.n)[0]!.d;
  const lines: string[][] = [];
  let field = '';
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]!;
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); lines.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); lines.push(row); }
  const nonEmpty = lines.filter((l) => l.some((x) => x.trim()));
  return { headers: (nonEmpty[0] ?? []).map((h) => h.trim()), rows: nonEmpty.slice(1), delimiter };
}

function splitLine(line: string, d: string): string[] {
  return line.split(d);
}

export interface ColumnMap {
  index: number;
  header: string;
  kind: string | null;
  /** multiply the raw value by this (lb → kg, in → cm, min → h) */
  factor: number;
}

const norm = (h: string) => h.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

const RULES: [RegExp, string][] = [
  [/^(sleep_?quality|schlafqualitat|schlaf_qualitat)/, 'sleep_quality'],
  [/(sleep|schlaf)/, 'sleep_hours'],
  [/(body_?fat|fat_?percent|fat_pct|kfa|korperfett|bodyfat|^fat$|^bf)/, 'body_fat'],
  [/(weight|gewicht|body_?mass|^mass)/, 'weight'],
  [/(waist|taille|bauchumfang)/, 'waist'],
  [/(neck|hals)/, 'neck'],
  [/(hip|huft)/, 'hip'],
  [/(chest|brust)/, 'chest'],
  [/(shoulder|schulter)/, 'shoulders'],
  [/(bicep|^arm|oberarm|upper_arm)/, 'arm'],
  [/(thigh|oberschenkel)/, 'thigh'],
  [/(calf|calves|wade)/, 'calf'],
  [/(steps|schritte)/, 'steps'],
  [/(resting_?hr|ruhepuls|resting_heart)/, 'resting_hr'],
];

const DATE_HEADER = /^(date|datum|day|tag|time|timestamp|zeit|start_time|created_at|measured_at|date_time|datetime)$/;

/** Guess which column holds the date and which kind each other column is. */
export function guessColumns(headers: string[]): { date: number | null; columns: ColumnMap[] } {
  let date: number | null = null;
  const columns: ColumnMap[] = [];
  headers.forEach((h, index) => {
    const n = norm(h);
    if (date == null && (DATE_HEADER.test(n) || /date|datum/.test(n))) {
      date = index;
      return;
    }
    let kind: string | null = null;
    for (const [re, k] of RULES) if (re.test(n)) { kind = k; break; }
    let factor = 1;
    if (kind === 'weight' && /lb|pound/.test(n)) factor = 0.45359237;
    if (kind && kind !== 'weight' && kind !== 'body_fat' && /(^|_)(in|inch|inches)($|_)/.test(n)) factor = 2.54;
    if (kind === 'sleep_hours' && /min/.test(n)) factor = 1 / 60;
    columns.push({ index, header: h, kind, factor });
  });
  return { date, columns };
}

const MON: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, mrz: 3, maer: 3, apr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, dez: 12,
};

/** Parse common date formats into a local date and time. Returns null when unclear. */
export function parseDateCell(raw: string): { date: string; time: string | null } | null {
  const s = raw.trim();
  if (!s) return null;
  const two = (n: number) => String(n).padStart(2, '0');
  const ok = (y: number, m: number, d: number) => y > 1900 && y < 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
  const timeOf = (t: string | undefined) => {
    const m = t ? /(\d{1,2}):(\d{2})/.exec(t) : null;
    return m ? `${two(Number(m[1]))}:${m[2]}` : null;
  };
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](.*))?$/.exec(s);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!ok(y, mo, d)) return null;
    if (m[4] && /Z|[+-]\d{2}:?\d{2}$/.test(m[4])) {
      const dt = new Date(s);
      if (!Number.isNaN(dt.getTime())) return { date: `${dt.getFullYear()}-${two(dt.getMonth() + 1)}-${two(dt.getDate())}`, time: `${two(dt.getHours())}:${two(dt.getMinutes())}` };
    }
    return { date: `${y}-${two(mo)}-${two(d)}`, time: timeOf(m[4]) };
  }
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?:,?\s+(.*))?$/.exec(s);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    const [d, mo] = [Number(m[1]), Number(m[2])];
    return ok(y, mo, d) ? { date: `${y}-${two(mo)}-${two(d)}`, time: timeOf(m[4]) } : null;
  }
  m = /^(\d{1,2})\.?\s+([A-Za-zäÄ]{3,})\.?,?\s+(\d{4})(?:,?\s+(.*))?$/.exec(s);
  if (m) {
    const mo = MON[norm(m[2]!).slice(0, 3)] ?? MON[norm(m[2]!).slice(0, 4)];
    const [d, y] = [Number(m[1]), Number(m[3])];
    return mo && ok(y, mo, d) ? { date: `${y}-${two(mo)}-${two(d)}`, time: timeOf(m[4]) } : null;
  }
  m = /^([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(.*))?$/.exec(s);
  if (m) {
    const mo = MON[norm(m[1]!).slice(0, 3)];
    const [d, y] = [Number(m[2]), Number(m[3])];
    return mo && ok(y, mo, d) ? { date: `${y}-${two(mo)}-${two(d)}`, time: timeOf(m[4]) } : null;
  }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(.*))?$/.exec(s);
  if (m) {
    // day/month (European); a first number above 12 or a second above 12 settles it
    let [a, b] = [Number(m[1]), Number(m[2])];
    if (b > 12 && a <= 12) [a, b] = [b, a];
    const y = Number(m[3]);
    return ok(y, b, a) ? { date: `${y}-${two(b)}-${two(a)}`, time: timeOf(m[4]) } : null;
  }
  return null;
}

export interface ImportRow {
  kind: string;
  local_date: string;
  measured_at: string;
  value: number;
  unit: string | null;
}

export function buildImport(parsed: ParsedCsv, dateCol: number, columns: ColumnMap[]): { rows: ImportRow[]; skipped: number } {
  const rows: ImportRow[] = [];
  let skipped = 0;
  for (const r of parsed.rows) {
    const when = parseDateCell(r[dateCol] ?? '');
    if (!when) { skipped++; continue; }
    const [y, mo, d] = when.date.split('-').map(Number);
    const [hh, mm] = (when.time ?? '08:00').split(':').map(Number);
    const at = new Date(y!, (mo ?? 1) - 1, d ?? 1, hh ?? 8, mm ?? 0).toISOString();
    let any = false;
    for (const c of columns) {
      if (!c.kind) continue;
      const raw = (r[c.index] ?? '').trim().replace(',', '.');
      if (!raw) continue;
      const v = Number(raw) * c.factor;
      const def = metricDef(c.kind);
      if (!Number.isFinite(v) || v < def.min || v > def.max) continue;
      rows.push({ kind: c.kind, local_date: when.date, measured_at: at, value: Math.round(v * 1000) / 1000, unit: def.unit || null });
      any = true;
    }
    if (!any) skipped++;
  }
  return { rows, skipped };
}
