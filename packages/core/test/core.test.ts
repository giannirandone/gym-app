import { describe, expect, it } from 'vitest';
import {
  checkLoad, comebackAdjust, detectEnteredUnit, detectPr, computeBests, e1rm, nextTargets,
  suggestDropset, suggestNextSession, summarizeSession, weeklyStreak, roundToGrid, setLang,
  computeBadges, evaluateGoal, levers, navyBodyFat, ratePerWeek, sessionTiming, trendSeries, volumeBand, weeklyMuscleSets,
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
  it('22-42 days: 80 % and one set less; illness does not stack on top', () => {
    const r = comebackAdjust([{ load: 55, reps: 12 }, { load: 55, reps: 12 }, { load: 55, reps: 10 }], 30, 'severe', 5);
    expect(r.targets).toEqual([{ load: 45, reps: 12 }, { load: 45, reps: 12 }]);
  });
  it('after illness alone: 90 % and RIR +1', () => {
    const r = comebackAdjust([{ load: 50, reps: 12 }], 3, 'sick', 2.5);
    expect(r.targets).toEqual([{ load: 45, reps: 12 }]);
    expect(r.rirBonus).toBe(1);
    expect(r.reason).toBe('Nach Krankheit: 90 % Gewicht, Ziel-RIR plus 1.');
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
  it('any week below the goal breaks the streak, illness included', () => {
    const starts = ['2026-11-02T18:00:00Z', '2026-11-04T18:00:00Z', '2026-11-16T18:00:00Z', '2026-11-18T18:00:00Z', '2026-11-24T18:00:00Z', '2026-11-26T18:00:00Z'];
    const s = weeklyStreak(starts, 2, '2026-11-30T10:00:00Z');
    expect(s.current).toBe(2);
    expect(s.best).toBe(2);
    expect(s.thisWeek).toBe(0);
    expect(s.recent[1]).toEqual({ week: '2026-11-23', count: 2 });
  });
  it('suggests the next slot after 48 h at the standard time (weekdays 19:00, weekends 16:00)', () => {
    const r = suggestNextSession('2026-11-30T20:00:00Z', '2026-11-30T20:30:00Z');
    const d = new Date(r.start);
    expect(d.getDay()).toBe(4); // Wed 21:00 is past 19:00, so Thursday
    expect(d.getHours()).toBe(19);
    const we = suggestNextSession('2026-12-03T12:00:00Z', '2026-12-03T13:00:00Z');
    const w = new Date(we.start);
    expect(w.getDay()).toBe(6);
    expect(w.getHours()).toBe(16);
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

describe('1.1 engine', () => {
  it('moves an off-grid load to the next grid value instead of a full step on top', () => {
    const curl = machine('curl', 2.5, 'kg', 'biceps');
    const d = nextTargets(curl, { sets: 3, repMin: 10, repMax: 15 }, perf('curl', sets('kg', [16.3, 15], [16.3, 15], [16.3, 15])));
    expect(d.targets[0]?.load).toBe(17.5);
  });
  it('uses reps in reserve: far from failure means one more rep in every set', () => {
    const vt = machine('vt', 5);
    const s: SetRecord[] = [{ kind: 'normal', load: 50, unit: 'kg', reps: 10, rir: 3 }, { kind: 'normal', load: 50, unit: 'kg', reps: 9, rir: 4 }];
    const d = nextTargets(vt, { sets: 2, repMin: 8, repMax: 12 }, perf('vt', s));
    expect(d.ruleId).toBe('add-rep-reserve');
    expect(d.targets).toEqual([{ load: 50, reps: 11 }, { load: 50, reps: 10 }]);
  });
  it('drop set: always after the last set, but not when the set was easy', () => {
    const rule = { triggerReps: 1, dropPct: 25 };
    expect(suggestDropset({ kind: 'normal', load: 20, unit: 'kg', reps: 11 }, rule, 2.5)?.load).toBe(15);
    expect(suggestDropset({ kind: 'normal', load: 20, unit: 'kg', reps: 11, rir: 3 }, rule, 2.5)).toBeNull();
  });
  it('English texts', () => {
    setLang('en');
    const r = comebackAdjust([{ load: 50, reps: 12 }], 3, 'sick', 2.5);
    expect(r.reason).toBe('After being ill: 90 % load, target RIR plus 1.');
    setLang('de');
  });
  it('volume bands follow 10 to 20 hard sets per week', () => {
    expect(volumeBand(0)).toBe('none');
    expect(volumeBand(4)).toBe('low');
    expect(volumeBand(9.5)).toBe('moderate');
    expect(volumeBand(10)).toBe('target');
    expect(volumeBand(24)).toBe('high');
  });
  it('heatmap and levers: a focus muscle below 10 sets comes first', () => {
    const meta = new Map<string, ExerciseMeta>([['vt', machine('vt', 5, 'kg', 'lats')]]);
    const recs: SessionRecord[] = ['2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24'].map((d, i) => ({
      id: `s${i}`, routineId: 'r', title: 'A', startedAt: `${d}T18:00:00Z`, endedAt: `${d}T19:00:00Z`, performances: [perf('vt', sets('kg', [50, 10], [50, 10], [50, 10]))],
    }));
    const h = weeklyMuscleSets(recs, meta, '2026-11-30T12:00:00Z', 5);
    expect(h.rows.find((r) => r.muscle === 'lats')?.avg4).toBe(3);
    const l = levers({ records: recs, meta, performances: new Map(), focus: ['lats'], weeklyGoal: 1, nowIso: '2026-11-30T12:00:00Z' });
    expect(l[0]?.id).toBe('volume');
    expect(l[0]?.ref).toBe('volume');
  });
  it('body: smoothed trend, weekly rate and the Navy estimate', () => {
    const pts = Array.from({ length: 29 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, value: 80 - i * 0.05 }));
    const tr = trendSeries(pts);
    const rate = ratePerWeek(tr);
    expect(rate && rate.perWeek).toBeLessThan(0);
    expect(navyBodyFat('m', 180, 85, 38)).toBeGreaterThan(10);
    expect(navyBodyFat('m', 180, 85, 38)).toBeLessThan(25);
  });
  it('timing: predicted end from the own pace', () => {
    const t = sessionTiming('2026-11-30T18:00:00Z', [
      { id: 'a', name: 'A', remaining: 2, sets: [{ completedAt: '2026-11-30T18:02:00Z', kind: 'normal' }, { completedAt: '2026-11-30T18:04:00Z', kind: 'normal' }, { completedAt: '2026-11-30T18:06:00Z', kind: 'normal' }] },
    ], '2026-11-30T18:06:30Z', null);
    expect(t.cycleS).toBe(120);
    expect(t.predictedEnd).toBe('2026-11-30T18:10:30.000Z');
  });
  it('badges and goals come from the history only', () => {
    const sessions = Array.from({ length: 10 }, (_, i) => ({ startedAt: `2026-10-${String(i * 2 + 1).padStart(2, '0')}T18:00:00Z`, volumeKg: 2000 }));
    const b = computeBadges({ sessions, prDates: [], weeklyGoal: 1, goals: [] });
    expect(b.earned.map((x) => x.id)).toEqual(expect.arrayContaining(['sessions-10', 'volume-10']));
    const g = evaluateGoal({ kind: 'lift', exerciseId: 'vt', load: 55, unit: 'kg', reps: 12 }, {
      performances: new Map([['vt', [perf('vt', sets('kg', [55, 12]))]]]), meta: new Map(), records: [], metricTrend: () => [], nowIso: '2026-11-30T12:00:00Z', since: '2026-11-01T00:00:00Z',
    });
    expect(g.achieved).toBe(true);
  });
});
