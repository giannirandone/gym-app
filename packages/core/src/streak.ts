/** Monday-based week key in local time, e.g. "2026-11-30". */
export function weekKey(iso: string): string {
  const d = new Date(iso);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
}

function prevWeek(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y!, (m ?? 1) - 1, (d ?? 1) - 7);
  return weekKey(dt.toISOString());
}

export interface StreakInfo {
  /** Weeks in a row with the goal reached, ending last week (plus this week once reached) */
  current: number;
  /** Longest run so far */
  best: number;
  thisWeek: number;
  goal: number;
  /** Sessions per week, newest week first, for the last 12 weeks */
  recent: { week: string; count: number }[];
}

/**
 * Weeks in a row with the weekly goal reached. Honest by design: any week below the goal ends the
 * streak, including weeks with illness or holidays. The current week only counts once reached.
 */
export function weeklyStreak(sessionStarts: string[], goal: number, nowIso: string): StreakInfo {
  const perWeek = new Map<string, number>();
  for (const s of sessionStarts) perWeek.set(weekKey(s), (perWeek.get(weekKey(s)) ?? 0) + 1);
  const thisKey = weekKey(nowIso);
  const thisWeek = perWeek.get(thisKey) ?? 0;
  const keys = [...perWeek.keys()].sort();
  const recent: { week: string; count: number }[] = [];
  let k = thisKey;
  for (let i = 0; i < 12; i++) {
    recent.push({ week: k, count: perWeek.get(k) ?? 0 });
    k = prevWeek(k);
  }
  if (!keys.length) return { current: 0, best: 0, thisWeek, goal, recent };

  let current = thisWeek >= goal ? 1 : 0;
  let cursor = prevWeek(thisKey);
  while (cursor >= keys[0]!) {
    if ((perWeek.get(cursor) ?? 0) >= goal) current += 1;
    else break;
    cursor = prevWeek(cursor);
  }

  let best = 0;
  let run = 0;
  let w = keys[0]!;
  while (w <= thisKey) {
    if ((perWeek.get(w) ?? 0) >= goal) {
      run += 1;
      best = Math.max(best, run);
    } else if (w !== thisKey) {
      run = 0;
    }
    const [y, m, d] = w.split('-').map(Number);
    w = weekKey(new Date(y!, (m ?? 1) - 1, (d ?? 1) + 7).toISOString());
  }
  return { current, best: Math.max(best, current), thisWeek, goal, recent };
}
