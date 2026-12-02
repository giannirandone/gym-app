/** Body metrics: smoothed trend, rate of change and estimates that need only a tape measure. */

export interface DatedValue {
  /** YYYY-MM-DD */
  date: string;
  value: number;
}

export interface TrendPoint extends DatedValue {
  trend: number;
}

const dayNo = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y!, (m ?? 1) - 1, d ?? 1) / 86400000;
};

/**
 * Exponentially smoothed trend for irregular measurements. With daily weigh-ins it behaves like a
 * 10 % daily smoothing (time constant about 9.5 days), so single days with water or salt barely move it.
 */
export function trendSeries(points: DatedValue[], tauDays = 9.5): TrendPoint[] {
  const sorted = [...points].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const out: TrendPoint[] = [];
  let trend: number | null = null;
  let last: number | null = null;
  for (const p of sorted) {
    const t = dayNo(p.date);
    if (trend == null || last == null) trend = p.value;
    else {
      const a = 1 - Math.exp(-Math.max(0, t - last) / tauDays);
      trend = trend + a * (p.value - trend);
    }
    last = t;
    out.push({ ...p, trend: Math.round(trend * 100) / 100 });
  }
  return out;
}

export interface Rate {
  /** per week, in the unit of the values */
  perWeek: number;
  /** per week, in percent of the current trend value */
  pctPerWeek: number;
  days: number;
  points: number;
}

/** Least-squares slope of the trend over the last `days`. Needs 3 points spread over at least 10 days. */
export function ratePerWeek(series: TrendPoint[], days = 28): Rate | null {
  if (!series.length) return null;
  const end = dayNo(series[series.length - 1]!.date);
  const win = series.filter((p) => dayNo(p.date) >= end - days);
  if (win.length < 3) return null;
  const xs = win.map((p) => dayNo(p.date));
  const span = Math.max(...xs) - Math.min(...xs);
  if (span < 10) return null;
  const ys = win.map((p) => p.trend);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  if (den === 0) return null;
  const perDay = num / den;
  const current = ys[ys.length - 1]!;
  return { perWeek: perDay * 7, pctPerWeek: current ? (perDay * 7 * 100) / current : 0, days: Math.round(span), points: win.length };
}

export type Sex = 'm' | 'f';

/**
 * US Navy circumference method (Hodgdon & Beckett 1984), metric form. Typical error is several
 * percentage points, so it is shown as a range and only used for trends.
 */
export function navyBodyFat(sex: Sex, heightCm: number, waistCm: number, neckCm: number, hipCm?: number | null): number | null {
  if (!(heightCm > 0) || !(waistCm > 0) || !(neckCm > 0)) return null;
  let bf: number;
  if (sex === 'm') {
    if (waistCm - neckCm <= 0) return null;
    bf = 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450;
  } else {
    if (!hipCm || waistCm + hipCm - neckCm <= 0) return null;
    bf = 495 / (1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.221 * Math.log10(heightCm)) - 450;
  }
  if (!Number.isFinite(bf) || bf < 2 || bf > 60) return null;
  return Math.round(bf * 10) / 10;
}

/** Fat-free mass index: fat-free mass / height². */
export function ffmi(weightKg: number, bodyFatPct: number, heightCm: number): number | null {
  if (!(weightKg > 0) || !(heightCm > 0) || !(bodyFatPct >= 0)) return null;
  const h = heightCm / 100;
  return Math.round(((weightKg * (1 - bodyFatPct / 100)) / (h * h)) * 10) / 10;
}

/** Median FFMI of 18–34-year-olds in a Swiss sample (Schutz et al. 2002). */
export const FFMI_MEDIAN_YOUNG: Record<Sex, number> = { m: 18.9, f: 15.4 };

/** Waist-to-height ratio; 0.5 is the boundary value from Ashwell et al. 2012. */
export function waistToHeight(waistCm: number, heightCm: number): number | null {
  if (!(waistCm > 0) || !(heightCm > 0)) return null;
  return Math.round((waistCm / heightCm) * 1000) / 1000;
}

export type Phase = 'bulk' | 'cut' | 'maintain';

/** Recommended weekly change in percent of body weight (bulk: Iraki 2019, cut: Helms 2014). */
export const RATE_RANGE: Record<Exclude<Phase, 'maintain'>, [number, number]> = {
  bulk: [0.25, 0.5],
  cut: [0.5, 1.0],
};

/**
 * V-taper as shoulder circumference divided by waist circumference, per shoulder measurement, paired
 * with the waist trend closest in time (at most `maxGapDays` apart). It is your own yardstick: there is
 * no study value for an "ideal"; the often quoted 1.618 is a fitness convention.
 */
export function vtaperSeries(shoulders: { date: string; trend: number }[], waist: { date: string; trend: number }[], maxGapDays = 21): { date: string; ratio: number }[] {
  const out: { date: string; ratio: number }[] = [];
  for (const s of shoulders) {
    let best: { trend: number; gap: number } | null = null;
    for (const w of waist) {
      const gap = Math.abs(dayNo(w.date) - dayNo(s.date));
      if (gap <= maxGapDays && (!best || gap < best.gap)) best = { trend: w.trend, gap };
    }
    if (best && best.trend > 0) out.push({ date: s.date, ratio: Math.round((s.trend / best.trend) * 1000) / 1000 });
  }
  return out;
}
