import type { Absence } from './types';

/** Monday-based week key in local time, e.g. "2026-11-30". */
export function weekKey(iso: string): string {
  const d = new Date(iso);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
}

function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

/** A week counts as frozen when absences cover at least 3 of its days. */
function frozenWeeks(absences: Absence[]): Set<string> {
  const counts = new Map<string, number>();
  for (const a of absences) {
    const from = parseLocalDate(a.fromDate);
    const to = parseLocalDate(a.toDate ?? a.fromDate);
    for (let d = new Date(from); d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const k = weekKey(d.toISOString());
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  const out = new Set<string>();
  for (const [k, n] of counts) if (n >= 3) out.add(k);
  return out;
}

export interface StreakInfo {
  current: number;
  thisWeek: number;
  goal: number;
  thisWeekFrozen: boolean;
}

/** Weeks in a row with the weekly goal reached. Sick or vacation weeks freeze, they do not break. */
export function weeklyStreak(sessionStarts: string[], absences: Absence[], goal: number, nowIso: string): StreakInfo {
  const perWeek = new Map<string, number>();
  for (const s of sessionStarts) perWeek.set(weekKey(s), (perWeek.get(weekKey(s)) ?? 0) + 1);
  const frozen = frozenWeeks(absences);
  const now = new Date(nowIso);
  const thisKey = weekKey(nowIso);
  const thisWeek = perWeek.get(thisKey) ?? 0;
  const firstKey = [...perWeek.keys()].sort()[0];
  let current = thisWeek >= goal ? 1 : 0;
  if (!firstKey) return { current: 0, thisWeek, goal, thisWeekFrozen: frozen.has(thisKey) };
  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
  for (let i = 0; i < 520; i++) {
    const k = weekKey(cursor.toISOString());
    if (k < firstKey) break;
    const n = perWeek.get(k) ?? 0;
    if (n >= goal) current += 1;
    else if (!frozen.has(k)) break;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 7);
  }
  return { current, thisWeek, goal, thisWeekFrozen: frozen.has(thisKey) };
}
