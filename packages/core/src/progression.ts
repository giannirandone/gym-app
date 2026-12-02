import type { Decision, ExerciseMeta, Performance, Prescription, Target } from './types';
import { e1rm } from './records';
import { isWorkSet, stepDown, stepUp, toKg } from './units';
import { num, tr } from './i18n';

export const PROGRESSION_RULE = { id: 'double-progression', version: 2 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function workSets(p: Performance) {
  return p.sets.filter((s) => isWorkSet(s) && s.load != null && s.reps != null);
}

function decision(targets: Target[], reason: string, inputs: Record<string, unknown>, ruleId: string = PROGRESSION_RULE.id): Decision {
  return { targets, ruleId, ruleVersion: PROGRESSION_RULE.version, reason, inputs };
}

function fill(targets: Target[], count: number): Target[] {
  const out = targets.slice(0, Math.max(count, 1));
  while (out.length < count && out.length > 0) out.push({ ...out[out.length - 1]! });
  return out;
}

/**
 * Next targets for one exercise after a performance (double progression, the "3 × 12, then more weight" rule).
 * Loads stay in the exercise unit and always land on the equipment grid; an off-grid load from an import
 * moves to the next grid value instead of jumping a full step on top of it.
 * Reps in reserve fine-tune it: 3 or more in reserve means faster progress, all sets at 0 means hold.
 * Never changes which exercise is done: only loads and reps.
 */
export function nextTargets(meta: ExerciseMeta, rx: Prescription, last: Performance, previous: Performance[] = []): Decision {
  const inputs: Record<string, unknown> = { last: last.sets, repMin: rx.repMin, repMax: rx.repMax, sets: rx.sets, increment: meta.increment, unit: meta.unit };

  if (meta.trackingType !== 'weight_reps') {
    const t = last.sets.filter(isWorkSet).map((s) => ({ load: s.load, reps: s.reps }));
    return decision(fill(t, rx.sets), tr('prog.nonWeighted'), inputs, 'non-weighted-hold');
  }

  const work = workSets(last);
  if (work.length === 0) return decision([], tr('prog.noData'), inputs, 'no-data');

  const prev: Target[] = work.map((s) => ({ load: s.load, reps: s.reps }));
  const fb = last.feedback ?? {};

  if (fb.pain === 'clear') return decision(fill(prev, rx.sets), tr('prog.holdPain'), { ...inputs, pain: fb.pain }, 'hold-pain');
  if (fb.form === 'poor') return decision(fill(prev, rx.sets), tr('prog.holdForm'), { ...inputs, form: fb.form }, 'hold-form');

  const withRir = work.filter((s) => s.rir != null);
  const allReserve = withRir.length === work.length && work.every((s) => (s.rir ?? 0) >= 3);

  const allTop = work.length >= rx.sets && work.every((s) => (s.reps ?? 0) >= rx.repMax);
  if (allTop) {
    const steps = allReserve ? 2 : 1;
    const targets = work.map((s) => {
      const load = stepUp(s.load as number, meta.increment, steps);
      const est = e1rm(s);
      // reps reachable at the new load with about 1 rep in reserve, within the range
      let reps = rx.repMin;
      if (est != null) {
        const repsToFailure = 30 * (est / toKg(load, s.unit) - 1);
        reps = clamp(Math.floor(repsToFailure) - 1, rx.repMin, rx.repMax);
      }
      return { load, reps };
    });
    const loadText = `${num(targets[0]!.load as number, 2)} ${meta.unit}`;
    return decision(fill(targets, rx.sets), tr(steps === 2 ? 'prog.increase2' : 'prog.increase', { repMax: rx.repMax, load: loadText }), { ...inputs, steps }, 'increase');
  }

  // Below the range twice in a row -> one step back
  const lastBelow = work.every((s) => (s.reps ?? 0) < rx.repMin);
  const before = previous.length > 0 ? workSets(previous[0]!) : [];
  const beforeBelow = before.length > 0 && before.every((s) => (s.reps ?? 0) < rx.repMin);
  if (lastBelow && beforeBelow) {
    const targets = work.map((s) => ({ load: stepDown(s.load as number, meta.increment), reps: rx.repMin }));
    const loadText = `${num(targets[0]!.load as number, 2)} ${meta.unit}`;
    return decision(fill(targets, rx.sets), tr('prog.decrease', { repMin: rx.repMin, load: loadText }), inputs, 'decrease');
  }

  const targets = prev.map((t) => ({ ...t }));
  const allFailure = withRir.length === work.length && work.every((s) => s.rir === 0);
  if (allFailure) return decision(fill(targets, rx.sets), tr('prog.holdFailure'), inputs, 'hold-failure');

  if (allReserve) {
    // far from failure: every set gets one more rep (within the range)
    const up = targets.map((t) => ({ ...t, reps: Math.min(rx.repMax, (t.reps ?? 0) + 1) }));
    return decision(fill(up, rx.sets), tr('prog.addRepReserve'), inputs, 'add-rep-reserve');
  }

  // In range: keep loads, add one rep to the weakest set
  let idx = -1;
  let worst = Infinity;
  targets.forEach((t, i) => {
    const r = t.reps ?? 0;
    if (r < rx.repMax && r < worst) {
      worst = r;
      idx = i;
    }
  });
  if (idx >= 0) targets[idx] = { ...targets[idx]!, reps: Math.min(rx.repMax, (targets[idx]!.reps ?? 0) + 1) };
  return decision(fill(targets, rx.sets), lastBelow ? tr('prog.addRepBelow', { repMin: rx.repMin }) : tr('prog.addRep'), inputs, 'add-rep');
}
