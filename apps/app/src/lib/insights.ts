import { computeBadges, evaluateGoal, goalTitle, levers, ratedMuscles, type GoalEval, type GoalSpec } from '@gym/core';
import { metricTrend, prDates, sessionVolumes, type GoalRow } from '@gym/data';
import { useEffect, useMemo } from 'react';
import { useGym } from './gym';
import { t } from './i18n';

export const metricLabel = (kind: string) => {
  const k = `metric.${kind}`;
  const v = t(k);
  return v === k ? kind : v;
};

export function useGoalEvals(): { goal: GoalRow; title: string; ev: GoalEval }[] {
  const { d, gym } = useGym();
  const list = useMemo(
    () =>
      d.goals.map((goal) => {
        const spec = goal.params as GoalSpec;
        const ev = evaluateGoal(spec, {
          performances: d.performances,
          meta: d.meta,
          records: d.records,
          metricTrend: (k) => metricTrend(d, k),
          nowIso: d.nowIso,
          since: goal.created_at,
        });
        return { goal, title: goal.title || goalTitle(spec, d.meta, metricLabel), ev };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.version],
  );
  // remember the first time a goal was met (badge date); lift goals keep the date of the set
  useEffect(() => {
    for (const { goal, ev } of list) if (ev.achieved && !goal.achieved_at && ev.achievedAt) gym.markGoalAchieved(goal.id, ev.achievedAt);
  }, [list, gym]);
  return list;
}

export function useBadges() {
  const { d } = useGym();
  return useMemo(
    () =>
      computeBadges({
        sessions: sessionVolumes(d),
        prDates: prDates(d),
        weeklyGoal: d.weeklyGoal,
        goals: d.goals.map((g) => ({ id: g.id, title: g.title || goalTitle(g.params as GoalSpec, d.meta, metricLabel), achievedAt: g.achieved_at })),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.version],
  );
}

export function useLevers(limit = 3) {
  const { d } = useGym();
  return useMemo(
    () =>
      levers(
        {
          records: d.records,
          meta: d.meta,
          performances: d.performances,
          focus: d.focus,
          weeklyGoal: d.weeklyGoal,
          nowIso: d.nowIso,
          phase: d.prefs.phase ?? null,
          weightRate: d.weightRate,
          goals: d.goals.map((g) => ({ title: g.title || goalTitle(g.params as GoalSpec, d.meta, metricLabel), spec: g.params as GoalSpec })),
        },
        limit,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.version, limit],
  );
}

/** Muscles the analysis rates (focus plus the muscles of your goals), the same list the levers use. */
export function useRatedMuscles(): string[] {
  const { d } = useGym();
  return useMemo(
    () => ratedMuscles(d.focus, d.goals.map((g) => g.params as GoalSpec)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [d.version],
  );
}
