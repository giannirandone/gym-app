import { describe, expect, it } from 'vitest';
import {
  checkLoad, comebackAdjust, detectEnteredUnit, detectPr, computeBests, e1rm, nextTargets,
  suggestDropset, suggestNextSession, summarizeSession, weeklyStreak, roundToGrid, setLang,
  computeBadges, evaluateGoal, levers, navyBodyFat, ratePerWeek, sessionTiming, trendSeries, volumeBand, weeklyMuscleSets,
  evaluateDay, groupSets, groupSnapshots, isoWeek, lastHardByMuscle, vtaperSeries, weightIncrease,
  volumeShade, ratedMuscles, DEFAULT_FOCUS,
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

  it('says so when the last time was below the range', () => {
    const d = nextTargets(vt, { sets: 3, repMin: 12, repMax: 20 }, perf(vt.id, sets('kg', [30, 8])));
    expect(d.ruleId).toBe('add-rep');
    expect(d.reason).toContain('Unter 12 Wdh.');
    expect(d.targets).toEqual([{ load: 30, reps: 9 }, { load: 30, reps: 9 }, { load: 30, reps: 9 }]);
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
    expect(detectEnteredUnit(16.69221906723154)).toEqual({ value: 36.8, unit: 'lb' });
    expect(detectEnteredUnit(32.88548593408388)).toEqual({ value: 72.5, unit: 'lb' });
    expect(detectEnteredUnit(16.3)).toEqual({ value: 16.3, unit: 'kg' });
    expect(detectEnteredUnit(76.8)).toEqual({ value: 76.8, unit: 'kg' });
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
  it('volume bands follow the detectable steps of the dose response: 4, 10, 18.5', () => {
    expect(volumeBand(0)).toBe('none');
    expect(volumeBand(3.5)).toBe('low');
    expect(volumeBand(4)).toBe('moderate');
    expect(volumeBand(9.5)).toBe('moderate');
    expect(volumeBand(10)).toBe('target');
    expect(volumeBand(18)).toBe('target');
    expect(volumeBand(18.5)).toBe('high');
    expect(volumeBand(24)).toBe('high');
  });
  it('only rated muscles get a band, and a running week only once it reached the recommendation', () => {
    // a muscle you did not prioritize is shown neutral, whatever the number
    expect(volumeShade(1.5, { rated: false })).toBe('other');
    expect(volumeShade(12, { rated: false })).toBe('other');
    expect(volumeShade(0, { rated: false })).toBe('none');
    // finished week: the bands, and no set at all is red
    expect(volumeShade(0, { rated: true })).toBe('low');
    expect(volumeShade(6, { rated: true })).toBe('moderate');
    // running week: open below 10, rated from 10 on (the sets still to come can only raise it)
    expect(volumeShade(0, { rated: true, running: true })).toBe('open');
    expect(volumeShade(7, { rated: true, running: true })).toBe('open');
    expect(volumeShade(10, { rated: true, running: true })).toBe('target');
    expect(volumeShade(20, { rated: true, running: true })).toBe('high');
  });
  it('rated muscles: your focus (or the defaults) plus the muscles of your goals', () => {
    expect(ratedMuscles(['chest'], [{ kind: 'vtaper', target: 1.6 }])).toEqual(['chest', 'shoulders', 'lats']);
    expect(ratedMuscles(null, [])).toEqual(DEFAULT_FOCUS);
    expect(ratedMuscles(['biceps'], [{ kind: 'volume', muscle: 'calves', sets: 10 }])).toEqual(['biceps', 'calves']);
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

describe('1.2: weeks, days, recovery, octagon, V-taper', () => {
  const lats = machine('vt', 5, 'kg', 'lats');
  const legs = machine('lp', 5, 'kg', 'quadriceps');
  const meta = new Map<string, ExerciseMeta>([['vt', lats], ['lp', legs], ['row', { ...machine('row', 5, 'kg', 'upper_back'), secondaryMuscles: ['lats', 'biceps'] }]]);
  const rec = (id: string, at: string, perfs: Performance[], end?: string): SessionRecord => ({ id, routineId: 'r', title: id, startedAt: at, endedAt: end ?? null, performances: perfs.map((p) => ({ ...p, sessionId: id, date: at })) });

  it('calendar weeks follow ISO 8601', () => {
    expect(isoWeek('2026-11-30T12:00:00')).toEqual({ year: 2026, week: 49 });
    expect(isoWeek('2026-01-01T12:00:00')).toEqual({ year: 2026, week: 1 });
    expect(isoWeek('2027-01-01T12:00:00')).toEqual({ year: 2026, week: 53 });
  });

  it('day colors: blue all done, green 95 % with two sets each, yellow half, red below a third', () => {
    const plan = new Map([['vt', 3], ['lp', 3]]);
    const day = (vt: number, lp: number) =>
      evaluateDay([{ id: 's', title: 'A', startedAt: '2026-11-30T18:00:00Z', planned: plan, performances: [perf('vt', sets('kg', ...Array.from({ length: vt }, () => [50, 10] as [number, number]))), perf('lp', sets('kg', ...Array.from({ length: lp }, () => [80, 10] as [number, number])))] }]).color;
    expect(day(3, 3)).toBe('blue');
    expect(day(3, 2)).toBe('yellow'); // 5 of 6 = 83 %
    expect(day(2, 1)).toBe('yellow'); // half: still yellow when you are not at your best
    expect(day(1, 0)).toBe('red');
    const big = new Map(Array.from({ length: 10 }, (_, i) => [`e${i}`, 2] as [string, number]));
    const perfs = Array.from({ length: 10 }, (_, i) => perf(`e${i}`, sets('kg', [10, 10], [10, 10])));
    perfs[9] = perf('e9', sets('kg', [10, 10]));
    expect(evaluateDay([{ id: 's', title: 'X', startedAt: '2026-11-30T18:00:00Z', planned: big, performances: perfs }]).color).toBe('yellow'); // 95 % but one exercise with one set
    expect(evaluateDay([{ id: 'f', title: 'Frei', startedAt: '2026-11-30T18:00:00Z', planned: null, performances: [perf('vt', sets('kg', [50, 10], [50, 10])), perf('lp', sets('kg', [80, 10], [80, 10]))] }]).color).toBe('green');
    expect(evaluateDay([{ id: 'f', title: 'Frei', startedAt: '2026-11-30T18:00:00Z', planned: null, performances: [perf('vt', sets('kg', [50, 10]))] }]).color).toBe('red');
  });

  it('star: heavier than ever within the rep range; heavy singles and returns do not count', () => {
    const before = [perf('vt', sets('kg', [55, 12], [55, 12], [55, 12])), perf('vt', sets('kg', [60, 3]))];
    expect(weightIncrease(perf('vt', sets('kg', [60, 8], [60, 8])), before, 8)?.load).toBe(60);
    expect(weightIncrease(perf('vt', sets('kg', [60, 6])), before, 8)).toBeNull();
    expect(weightIncrease(perf('vt', sets('kg', [55, 12])), before, 8)).toBeNull();
    expect(weightIncrease(perf('vt', sets('kg', [60, 8])), [], 8)).toBeNull();
    // lb machine compared in kg
    expect(weightIncrease(perf('vt', sets('lb', [130, 10])), [perf('vt', sets('kg', [55, 10]))], 8)?.unit).toBe('lb');
  });

  it('octagon: a row counts once for the back, biceps half', () => {
    const r = [rec('a', '2026-11-26T18:00:00.000Z', [perf('row', sets('kg', [45, 12], [45, 10]))])];
    const g = groupSets(r, meta, '2026-11-20T00:00:00.000Z', '2026-12-01T00:00:00.000Z');
    expect(g.back).toBe(2);
    expect(g.biceps).toBe(1);
    const snaps = groupSnapshots(r, meta);
    expect(snaps[0]!.values.back).toBe(1); // 2 sets in 14 days = 1 per week
  });

  it('next session: lats trained Monday wait until Wednesday, legs may go Tuesday', () => {
    const r = [rec('a', '2026-11-30T18:00:00.000Z', [perf('vt', sets('kg', [55, 12], [55, 12]))], '2026-11-30T19:00:00.000Z')];
    const lastHard = lastHardByMuscle(r, meta);
    const c = suggestNextSession('2026-11-30T19:00:00.000Z', '2026-11-30T19:30:00.000Z', { recovery: { lastHard, next: ['lats', 'shoulders'], nextTitle: 'C' } });
    expect(new Date(c.start).getDay()).toBe(3);
    expect(new Date(c.start).getHours()).toBe(19);
    expect(c.waitFor).toEqual(['lats']);
    expect(c.reason).toContain('Latissimus');
    const b = suggestNextSession('2026-11-30T19:00:00.000Z', '2026-11-30T19:30:00.000Z', { recovery: { lastHard, next: ['quadriceps'], nextTitle: 'B' } });
    expect(new Date(b.start).getDay()).toBe(2);
    expect(b.waitFor).toEqual([]);
    expect(b.reason).toContain('andere Muskeln');
  });

  it('levers: a muscle behind your V-taper goal comes first', () => {
    const shoulders = machine('sh', 2.5, 'kg', 'shoulders');
    const m2 = new Map<string, ExerciseMeta>([['vt', lats], ['sh', shoulders], ['lp', legs]]);
    const recs: SessionRecord[] = ['2026-11-03', '2026-11-10', '2026-11-17', '2026-11-24'].map((d, i) =>
      rec(`s${i}`, `${d}T18:00:00.000Z`, [perf('sh', sets('kg', [10, 12], [10, 12], [10, 12], [10, 12], [10, 12], [10, 12])), perf('lp', sets('kg', [80, 10]))]),
    );
    const plain = levers({ records: recs, meta: m2, performances: new Map(), focus: ['shoulders', 'quadriceps'], weeklyGoal: 1, nowIso: '2026-11-30T12:00:00Z' });
    expect(plain[0]?.goal).toBeNull();
    expect(plain[0]?.title).toContain('2');
    const withGoal = levers({ records: recs, meta: m2, performances: new Map(), focus: ['shoulders', 'quadriceps'], weeklyGoal: 1, nowIso: '2026-11-30T12:00:00Z', goals: [{ title: 'V-Taper 1,5', spec: { kind: 'vtaper', target: 1.5 } }] });
    expect(withGoal[0]?.goal).toBe('V-Taper 1,5');
    expect(withGoal[0]?.action).toContain('Latissimus');
  });

  it('V-taper: shoulders over the nearest waist trend', () => {
    const v = vtaperSeries([{ date: '2026-11-01', trend: 120 }, { date: '2026-12-01', trend: 124 }], [{ date: '2026-10-28', trend: 82 }, { date: '2026-11-29', trend: 80 }]);
    expect(v.map((x) => x.ratio)).toEqual([1.463, 1.55]);
    const g = evaluateGoal({ kind: 'vtaper', target: 1.55 }, { performances: new Map(), meta: new Map(), records: [], metricTrend: (k) => (k === 'shoulders' ? [{ date: '2026-11-01', trend: 120 }, { date: '2026-12-01', trend: 124 }] : [{ date: '2026-10-28', trend: 82 }, { date: '2026-11-29', trend: 80 }]), nowIso: '2026-12-02T12:00:00Z', since: '2026-10-01T00:00:00Z' });
    expect(g.achieved).toBe(true);
  });
});
