import { describe, expect, it } from 'vitest';
import {
  checkLoad, comebackAdjust, detectEnteredUnit, detectPr, computeBests, e1rm, nextTargets,
  suggestDropset, suggestNextSession, summarizeSession, weeklyStreak, roundToGrid,
  type ExerciseMeta, type Performance, type SessionRecord, type SetRecord,
} from '../src';

const machine = (id: string, inc: number, unit: 'kg' | 'lb' = 'kg', primary = 'lats'): ExerciseMeta => ({
  id, name: id, primaryMuscle: primary, secondaryMuscles: [], trackingType: 'weight_reps', unit, increment: inc,
});
const sets = (unit: 'kg' | 'lb', ...pairs: [number, number][]): SetRecord[] =>
  pairs.map(([load, reps]) => ({ kind: 'normal', load, unit, reps }));
const perf = (exerciseId: string, s: SetRecord[], extra: Partial<Performance> = {}): Performance => ({
  sessionId: 's', date: '2026-11-10T20:35:39Z', exerciseId, sets: s, ...extra,
});

describe('double progression', () => {
  const vt = machine('vertikale-traktion', 5);
  const rx = { sets: 3, repMin: 8, repMax: 12 };

  it('golden: 55 kg x 12/12/9 on 10.11. becomes 55 kg x 12/12/10', () => {
    const d = nextTargets(vt, rx, perf(vt.id, sets('kg', [55, 12], [55, 12], [55, 9])));
    expect(d.ruleId).toBe('add-rep');
    expect(d.targets).toEqual([{ load: 55, reps: 12 }, { load: 55, reps: 12 }, { load: 55, reps: 10 }]);
  });

  it('all sets at the top of the range: one step up, reps from estimated 1RM', () => {
    const d = nextTargets(vt, rx, perf(vt.id, sets('kg', [50, 12], [50, 12], [50, 12])));
    expect(d.ruleId).toBe('increase');
    expect(d.targets).toEqual([{ load: 55, reps: 8 }, { load: 55, reps: 8 }, { load: 55, reps: 8 }]);
  });

  it('keeps lb machines in lb on their own grid', () => {
    const lp = machine('beinpresse', 5, 'lb', 'quadriceps');
    const d = nextTargets(lp, { sets: 3, repMin: 12, repMax: 15 }, perf(lp.id, sets('lb', [160, 12], [160, 12], [170, 15])));
    expect(d.targets).toEqual([{ load: 160, reps: 13 }, { load: 160, reps: 12 }, { load: 170, reps: 15 }]);
  });

  it('holds on clear pain and on poor form', () => {
    const last = perf(vt.id, sets('kg', [50, 12], [50, 12], [50, 12]), { feedback: { pain: 'clear' } });
    expect(nextTargets(vt, rx, last).ruleId).toBe('hold-pain');
    const poor = perf(vt.id, sets('kg', [50, 12], [50, 12], [50, 12]), { feedback: { form: 'poor' } });
    expect(nextTargets(vt, rx, poor).ruleId).toBe('hold-form');
  });

  it('steps back after two sessions below the range', () => {
    const last = perf(vt.id, sets('kg', [60, 6], [60, 5]));
    const before = perf(vt.id, sets('kg', [60, 7], [60, 6]));
    const d = nextTargets(vt, { sets: 2, repMin: 8, repMax: 12 }, last, [before]);
    expect(d.ruleId).toBe('decrease');
    expect(d.targets).toEqual([{ load: 55, reps: 8 }, { load: 55, reps: 8 }]);
  });

  it('fills missing planned sets with the last target', () => {
    const d = nextTargets(vt, { sets: 3, repMin: 8, repMax: 12 }, perf(vt.id, sets('kg', [50, 12], [50, 12])));
    expect(d.targets).toHaveLength(3);
  });
});

describe('comeback after a break', () => {
  it('11-21 days: 90 % rounded on the grid', () => {
    const r = comebackAdjust([{ load: 55, reps: 12 }, { load: 55, reps: 12 }], 12, 'none', 5);
    expect(r.targets).toEqual([{ load: 50, reps: 12 }, { load: 50, reps: 12 }]);
    expect(r.rirBonus).toBe(1);
  });
  it('22-42 days: 80 % and one set less; illness removes another', () => {
    const r = comebackAdjust([{ load: 55, reps: 12 }, { load: 55, reps: 12 }, { load: 55, reps: 10 }], 30, 'severe', 5);
    expect(r.targets).toEqual([{ load: 45, reps: 12 }]);
  });
  it('short breaks change nothing', () => {
    expect(comebackAdjust([{ load: 55, reps: 12 }], 4, 'none', 5).applies).toBe(false);
  });
});

describe('drop sets, plausibility, units', () => {
  it('turns the note "Dropsatz ab 22.5 bei 15 Reps" into a suggestion', () => {
    const s = suggestDropset({ kind: 'normal', load: 22.5, unit: 'kg', reps: 15 }, { triggerReps: 15, triggerLoad: 22.5 }, 2.5);
    expect(s?.load).toBe(17.5);
    expect(suggestDropset({ kind: 'normal', load: 22.5, unit: 'kg', reps: 12 }, { triggerReps: 15, triggerLoad: 22.5 }, 2.5)).toBeNull();
  });
  it('catches a one-digit typo like 76.8 instead of 36.8', () => {
    const w = checkLoad(76.8, 36.8, 0.1);
    expect(w?.suggestion).toBe(36.8);
    expect(checkLoad(55, 55, 5)).toBeNull();
    expect(checkLoad(57, 55, 5)?.suggestion).toBe(55);
  });
  it('recovers what was typed from Hevy kg floats', () => {
    expect(detectEnteredUnit(72.57486550970236)).toEqual({ value: 160, unit: 'lb' });
    expect(detectEnteredUnit(22.5)).toEqual({ value: 22.5, unit: 'kg' });
    expect(roundToGrid(49.5, 5)).toBe(50);
  });
});

describe('records', () => {
  it('e1RM uses Epley with RIR', () => {
    expect(e1rm({ kind: 'normal', load: 50, unit: 'kg', reps: 12 })).toBeCloseTo(70);
    expect(e1rm({ kind: 'normal', load: 50, unit: 'kg', reps: 10, rir: 2 })).toBeCloseTo(70);
  });
  it('detects load, e1RM and rep records', () => {
    const b = computeBests([perf('x', sets('kg', [50, 12], [50, 10]))]);
    expect(detectPr({ kind: 'normal', load: 55, unit: 'kg', reps: 10 }, b)).toEqual(['load', 'e1rm']);
    expect(detectPr({ kind: 'normal', load: 50, unit: 'kg', reps: 13 }, b)).toEqual(['e1rm', 'reps']);
  });
});

describe('streak and scheduling', () => {
  it('sick weeks freeze the streak instead of breaking it', () => {
    const starts = ['2026-11-02T18:00:00Z', '2026-11-04T18:00:00Z', '2026-11-16T18:00:00Z', '2026-11-18T18:00:00Z', '2026-11-24T18:00:00Z', '2026-11-26T18:00:00Z'];
    const withSick = weeklyStreak(starts, [{ fromDate: '2026-11-09', toDate: '2026-11-15', type: 'sick' }], 2, '2026-11-30T10:00:00Z');
    expect(withSick.current).toBe(3);
    const without = weeklyStreak(starts, [], 2, '2026-11-30T10:00:00Z');
    expect(without.current).toBe(2);
  });
  it('suggests the next slot after 48 h at the usual weekday time', () => {
    const starts = ['2026-11-10T18:30:00Z', '2026-11-04T18:30:00Z', '2026-10-28T18:30:00Z']; // 19:30 Berlin
    const r = suggestNextSession(starts, '2026-11-30T20:00:00Z', '2026-11-30T20:30:00Z');
    const d = new Date(r.start);
    expect(d.getDay()).toBe(4); // Thursday
    expect(d.getHours()).toBe(19);
    expect(d.getMinutes()).toBe(30);
  });
});

describe('session summary', () => {
  it('finds records, gaps and the weekly goal, at most three recommendations', () => {
    const meta = new Map<string, ExerciseMeta>([
      ['vt', machine('vt', 5, 'kg', 'lats')],
      ['curl', machine('curl', 1, 'kg', 'biceps')],
    ]);
    const old: SessionRecord = { id: 'a', routineId: 'r', title: 'Full Body', startedAt: '2026-09-08T18:00:00Z', endedAt: '2026-09-08T19:00:00Z', performances: [
      perf('vt', sets('kg', [50, 12], [50, 12])), perf('curl', sets('kg', [18, 12])),
    ] };
    const cur: SessionRecord = { id: 'b', routineId: 'r', title: 'Full Body', startedAt: '2026-11-30T18:00:00Z', endedAt: '2026-11-30T19:40:00Z', performances: [
      perf('vt', sets('kg', [55, 12], [55, 11])),
    ] };
    const s = summarizeSession({ session: cur, history: [old], meta, weeklyGoal: 2, nowIso: '2026-11-30T19:45:00Z' });
    expect(s.prs[0]?.kinds).toContain('load');
    expect(s.recommendations.length).toBeLessThanOrEqual(3);
    expect(s.recommendations.map((r) => r.id)).toContain('gap-biceps');
    expect(s.recommendations[0]?.title).toBe('Bizeps: seit 11 Wochen ohne Satz');
    expect(s.durationMin).toBe(100);
  });
});
