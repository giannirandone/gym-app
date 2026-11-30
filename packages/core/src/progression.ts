import type { Decision, ExerciseMeta, Performance, Prescription, Target } from './types';
import { e1rm } from './records';
import { isWorkSet, roundToGrid, toKg } from './units';

export const PROGRESSION_RULE = { id: 'double-progression', version: 1 } as const;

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
 * Next targets for one exercise after a performance (double progression).
 * Loads stay in the exercise unit and always land on the equipment grid.
 * Never changes which exercise is done: only loads and reps.
 */
export function nextTargets(
  meta: ExerciseMeta,
  rx: Prescription,
  last: Performance,
  previous: Performance[] = [],
): Decision {
  const inputs: Record<string, unknown> = { last: last.sets, repMin: rx.repMin, repMax: rx.repMax, sets: rx.sets, increment: meta.increment, unit: meta.unit };

  if (meta.trackingType !== 'weight_reps') {
    const t = last.sets.map((s) => ({ load: s.load, reps: s.reps }));
    return decision(fill(t, rx.sets), 'Kein Gewicht im Spiel, Ziel bleibt wie zuletzt.', inputs, 'non-weighted-hold');
  }

  const work = workSets(last);
  if (work.length === 0) {
    return decision([], 'Keine Arbeitssätze erfasst, Ziel bleibt unverändert.', inputs, 'no-data');
  }

  const prev: Target[] = work.map((s) => ({ load: s.load, reps: s.reps }));
  const fb = last.feedback ?? {};

  if (fb.pain === 'clear') {
    return decision(fill(prev, rx.sets), 'Deutlicher Schmerz gemeldet: Gewicht und Wiederholungen bleiben, keine Steigerung.', { ...inputs, pain: fb.pain }, 'hold-pain');
  }
  if (fb.form === 'poor') {
    return decision(fill(prev, rx.sets), 'Ausführung war unsauber: Gewicht bleibt, erst sauber wiederholen.', { ...inputs, form: fb.form }, 'hold-form');
  }

  const allTop = work.length >= rx.sets && work.every((s) => (s.reps ?? 0) >= rx.repMax);
  if (allTop) {
    const allEasy = work.every((s) => s.rir != null && s.rir >= 3);
    const steps = allEasy ? 2 : 1;
    const targets = work.map((s) => {
      const load = roundToGrid((s.load as number) + steps * meta.increment, meta.increment, 'up');
      const est = e1rm(s);
      // reps reachable at the new load with ~1 rep in reserve, within the range
      let reps = rx.repMin;
      if (est != null) {
        const repsToFailure = 30 * (est / toKg(load, s.unit) - 1);
        reps = clamp(Math.floor(repsToFailure) - 1, rx.repMin, rx.repMax);
      }
      return { load, reps };
    });
    return decision(
      fill(targets, rx.sets),
      `Alle Sätze am oberen Ende (${rx.repMax} Wdh.): Gewicht steigt um ${steps === 2 ? 'zwei Stufen' : 'eine Stufe'}.`,
      { ...inputs, steps },
      'increase',
    );
  }

  // Below the range twice in a row -> one step back
  const lastBelow = work.every((s) => (s.reps ?? 0) < rx.repMin);
  const before = previous.length > 0 ? workSets(previous[0]!) : [];
  const beforeBelow = before.length > 0 && before.every((s) => (s.reps ?? 0) < rx.repMin);
  if (lastBelow && beforeBelow) {
    const targets = work.map((s) => ({
      load: Math.max(0, roundToGrid((s.load as number) - meta.increment, meta.increment, 'down')),
      reps: rx.repMin,
    }));
    return decision(fill(targets, rx.sets), `Zweimal unter ${rx.repMin} Wdh.: eine Stufe zurück.`, inputs, 'decrease');
  }

  // In range: keep loads, add one rep to the weakest set
  const allMaxEffort = work.every((s) => s.rir === 0);
  const targets = prev.map((t) => ({ ...t }));
  let reason = 'Im Wiederholungsbereich: Gewicht bleibt, eine Wiederholung mehr im schwächsten Satz.';
  if (allMaxEffort) {
    reason = 'Alle Sätze bis zum Versagen (RIR 0): Gewicht und Wiederholungen bleiben.';
  } else {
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
  }
  const filled = fill(targets, rx.sets);
  return decision(filled, reason, inputs, 'add-rep');
}
