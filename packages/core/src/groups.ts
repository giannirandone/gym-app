import type { ExerciseMeta, SessionRecord } from './types';
import { isWorkSet } from './units';
import { isHardSet } from './volume';
import { tr } from './i18n';

/**
 * Eight body areas for the octagon, clockwise from the top: pushing muscles on the right,
 * pulling muscles on the left, legs and trunk at the bottom.
 */
export const MUSCLE_GROUPS: { key: string; muscles: string[] }[] = [
  { key: 'shoulders', muscles: ['shoulders'] },
  { key: 'chest', muscles: ['chest'] },
  { key: 'triceps', muscles: ['triceps'] },
  { key: 'legsFront', muscles: ['quadriceps', 'adductors'] },
  { key: 'core', muscles: ['abdominals', 'lower_back'] },
  { key: 'legsBack', muscles: ['hamstrings', 'glutes', 'abductors', 'calves'] },
  { key: 'biceps', muscles: ['biceps', 'forearms'] },
  { key: 'back', muscles: ['lats', 'upper_back', 'traps'] },
];

export const GROUP_OF = new Map<string, string>(MUSCLE_GROUPS.flatMap((g) => g.muscles.map((m) => [m, g.key] as [string, string])));

export const groupName = (key: string) => tr(`group.${key}`);

/**
 * Hard sets per body area in [fromIso, toIso). A set counts once per area: 1 if the area holds the
 * exercise's main muscle, 0.5 if it only holds a secondary muscle (a row is not counted twice for "back").
 */
export function groupSets(records: SessionRecord[], meta: Map<string, ExerciseMeta>, fromIso: string, toIso: string): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(MUSCLE_GROUPS.map((g) => [g.key, 0]));
  for (const s of records) {
    if (s.startedAt < fromIso || s.startedAt >= toIso) continue;
    for (const p of s.performances) {
      const m = meta.get(p.exerciseId);
      if (!m || m.trackingType === 'distance_duration' || m.trackingType === 'floors_duration') continue;
      const hard = p.sets.filter((x) => isWorkSet(x) && isHardSet(x)).length;
      if (!hard) continue;
      const share = new Map<string, number>();
      const pg = m.primaryMuscle ? GROUP_OF.get(m.primaryMuscle) : undefined;
      if (pg) share.set(pg, 1);
      for (const sm of m.secondaryMuscles) {
        const g = GROUP_OF.get(sm);
        if (g && !share.has(g)) share.set(g, 0.5);
      }
      for (const [g, f] of share) out[g] = (out[g] ?? 0) + hard * f;
    }
  }
  return out;
}

export interface GroupSnapshot {
  sessionId: string;
  title: string;
  startedAt: string;
  /** hard sets per week and area, averaged over the window that ends with this session */
  values: Record<string, number>;
  total: number;
}

/**
 * One snapshot per session: the distribution of the `days` before and including that session, as
 * sets per week. Two weeks cover a four-day split done twice a week, so single weeks do not swing.
 */
export function groupSnapshots(records: SessionRecord[], meta: Map<string, ExerciseMeta>, days = 14): GroupSnapshot[] {
  const sorted = [...records].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  return sorted.map((r) => {
    const to = new Date(Date.parse(r.startedAt) + 1000).toISOString();
    const from = new Date(Date.parse(r.startedAt) - days * 86400000 + 1000).toISOString();
    const raw = groupSets(sorted, meta, from, to);
    const values: Record<string, number> = {};
    let total = 0;
    for (const g of MUSCLE_GROUPS) {
      const v = Math.round(((raw[g.key] ?? 0) * 7 * 10) / days) / 10;
      values[g.key] = v;
      total += v;
    }
    return { sessionId: r.id, title: r.title, startedAt: r.startedAt, values, total: Math.round(total * 10) / 10 };
  });
}

/** Key figures of one snapshot: upper vs lower body and push vs pull, as shares of the sets. */
export function groupBalance(values: Record<string, number>): { upperPct: number | null; pushPct: number | null } {
  const v = (k: string) => values[k] ?? 0;
  const upper = v('shoulders') + v('chest') + v('triceps') + v('biceps') + v('back');
  const lower = v('legsFront') + v('legsBack');
  const push = v('shoulders') + v('chest') + v('triceps');
  const pull = v('back') + v('biceps');
  return {
    upperPct: upper + lower > 0 ? Math.round((upper / (upper + lower)) * 100) : null,
    pushPct: push + pull > 0 ? Math.round((push / (push + pull)) * 100) : null,
  };
}
