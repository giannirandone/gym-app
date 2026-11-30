/**
 * Builds SQL that imports a Hevy export (workouts.json, routines.json, exercise_templates.json)
 * into the Supabase schema. Rows are written with user_id = NULL and claimed by the first
 * account via public.claim_import(). Usage:
 *   npx tsx scripts/hevy-import.ts <export-dir> > import.sql
 * The export contains personal data: keep it out of the repository.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { detectEnteredUnit, nextTargets, type ExerciseMeta, type Performance, type SetRecord, type Unit } from '../packages/core/src';

const dir = process.argv[2];
if (!dir) throw new Error('usage: hevy-import.ts <export-dir>');
const read = (f: string) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));
const workouts: any[] = read('workouts.json').workouts;
const routines: any[] = read('routines.json').routines;
const templates: any[] = read('exercise_templates.json').exercise_templates;

const GERMAN: Record<string, string> = {
  'Stair Machine (Floors)': 'Treppensteigen', 'Cable Core Pallof Press': 'Pallof Press (Kabelzug)', 'Side Plank': 'Seitlicher Plank',
  'Hip Abduction (Machine)': 'Hüftabduktion (Maschine)', 'Hip Adduction (Machine)': 'Hüftadduktion (Maschine)', 'Elliptical Trainer': 'Crosstrainer',
  'Shrug (Machine)': 'Schulterzucken (Maschine)', 'Leg Raise Parallel Bars': 'Beinheben am Barren', 'Standing Leg Curls': 'Beinbeugen stehend', Plank: 'Plank',
};
const REP_RANGES: Record<string, [number, number]> = {
  '0EB695C9': [12, 15], // Beinpresse
  D5D0354D: [10, 15], // Seitheben (Dropsatz-Auslöser bei 15)
  EB43ADD4: [10, 15], // Crunch
};

const q = (v: unknown): string => {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  return `'${String(v).replace(/'/g, "''")}'`;
};
const qj = (v: unknown) => (v === null || v === undefined ? 'null' : `${q(JSON.stringify(v))}::jsonb`);
const qa = (arr: string[]) => `array[${arr.map(q).join(',')}]::text[]`;

const kindMap: Record<string, SetRecord['kind']> = { normal: 'normal', warmup: 'warmup', dropset: 'drop', failure: 'failure' };
const toSet = (s: any): SetRecord => {
  const entered = s.weight_kg == null ? null : detectEnteredUnit(s.weight_kg);
  return { kind: kindMap[s.type] ?? 'normal', load: entered?.value ?? null, unit: entered?.unit ?? 'kg', reps: s.reps ?? null, rir: s.rpe == null ? null : Math.max(0, Math.round(10 - s.rpe)), durationS: s.duration_seconds ?? null };
};

// ---------- exercises ----------
const titleDe = new Map<string, string>();
for (const w of workouts) for (const e of w.exercises) if (!titleDe.has(e.exercise_template_id)) titleDe.set(e.exercise_template_id, e.title);
const setsByTemplate = new Map<string, SetRecord[]>();
const sortedWorkouts = [...workouts].sort((a, b) => (a.start_time < b.start_time ? -1 : 1));
for (const w of sortedWorkouts) for (const e of w.exercises) {
  const arr = setsByTemplate.get(e.exercise_template_id) ?? [];
  arr.push(...e.sets.map(toSet));
  setsByTemplate.set(e.exercise_template_id, arr);
}
for (const r of routines) for (const e of r.exercises) {
  if (setsByTemplate.has(e.exercise_template_id)) continue;
  setsByTemplate.set(e.exercise_template_id, e.sets.map(toSet));
}

const exId = new Map<string, string>();
const meta = new Map<string, ExerciseMeta>();
const exRows: string[] = [];
const doc: any = { ex: [], rt: [], re: [], ss: [], pause: null };
const exIdx = new Map<string, number>();
for (const t of templates) {
  const id = randomUUID();
  exId.set(t.id, id);
  const sets = (setsByTemplate.get(t.id) ?? []).filter((s) => s.load != null);
  const recent = sets.slice(-10);
  const lbShare = recent.length ? recent.filter((s) => s.unit === 'lb').length / recent.length : 0;
  const unit: Unit = lbShare > 0.5 ? 'lb' : 'kg';
  let increment = unit === 'lb' ? 5 : 2.5;
  if (unit === 'kg') {
    const loads = [...new Set(sets.filter((s) => s.unit === 'kg').map((s) => s.load as number))].sort((a, b) => a - b);
    const diffs = new Map<number, number>();
    for (let i = 1; i < loads.length; i++) {
      const d = Math.round((loads[i]! - loads[i - 1]!) * 2) / 2;
      if (d > 0 && d <= 10) diffs.set(d, (diffs.get(d) ?? 0) + 1);
    }
    const best = [...diffs.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    if (best) increment = best[0];
  }
  const name = titleDe.get(t.id) && titleDe.get(t.id) !== t.title ? titleDe.get(t.id)! : GERMAN[t.title] ?? t.title_de ?? t.title;
  const settings = t.id === '0EB695C9' ? { Sitz: '3', Lehne: '3' } : {};
  const tracking = ['weight_reps', 'reps_only', 'duration', 'distance_duration', 'floors_duration'].includes(t.type) ? t.type : 'weight_reps';
  meta.set(id, { id, name, primaryMuscle: t.primary_muscle_group, secondaryMuscles: t.secondary_muscle_groups ?? [], trackingType: tracking, unit, increment });
  exIdx.set(id, doc.ex.length);
  doc.ex.push([t.id, name, t.title, t.primary_muscle_group, t.secondary_muscle_groups ?? [], t.equipment, tracking, unit, increment, settings]);
  exRows.push(`(${q(id)}, null, ${q(name)}, ${q(t.title)}, ${q(t.id)}, ${q(t.primary_muscle_group)}, ${qa(t.secondary_muscle_groups ?? [])}, ${q(t.equipment)}, ${q(tracking)}, ${q(unit)}, ${increment}, ${qj(settings)})`);
}

// ---------- sessions ----------
const routineIdMap = new Map<string, string>();
for (const r of routines) routineIdMap.set(r.id, randomUUID());
const sesRows: string[] = [];
const seRows: string[] = [];
const setRows: string[] = [];
const perfByExercise = new Map<string, Performance[]>(); // newest first later
for (const w of sortedWorkouts) {
  const sid = randomUUID();
  const docSes: any = [w.routine_id ?? null, w.title, w.start_time, w.end_time, w.description || null, []];
  doc.ss.push(docSes);
  sesRows.push(`(${q(sid)}, null, ${q(routineIdMap.get(w.routine_id) ?? null)}, ${q(w.title)}, ${q(w.start_time)}, ${q(w.end_time)}, 'Europe/Berlin', 'done', ${q(w.description || null)}, 'hevy')`);
  for (const e of w.exercises) {
    const seid = randomUUID();
    const eid = exId.get(e.exercise_template_id);
    if (!eid) throw new Error(`unknown template ${e.exercise_template_id}`);
    seRows.push(`(${q(seid)}, null, ${q(sid)}, ${q(eid)}, ${e.index}, ${q(e.superset_id)}, 'done', ${q(e.notes)})`);
    const sets = e.sets.map(toSet);
    docSes[5].push([exIdx.get(eid), e.index, e.superset_id ?? null, e.notes ?? null, sets.map((r: SetRecord, i: number) => [r.kind[0], r.load, r.unit === 'lb' ? 'l' : 'k', r.reps, r.rir ?? null, e.sets[i].duration_seconds ?? null, e.sets[i].distance_meters ?? null])]);
    e.sets.forEach((s: any, i: number) => {
      const r = sets[i]!;
      setRows.push(`(${q(randomUUID())}, null, ${q(seid)}, ${s.index}, ${q(r.kind)}, ${q(r.load)}, ${q(r.unit)}, ${q(r.reps)}, ${q(r.rir)}, ${q(s.duration_seconds)}, ${q(s.distance_meters)})`);
    });
    const list = perfByExercise.get(eid) ?? [];
    list.unshift({ sessionId: sid, date: w.start_time, exerciseId: eid, sets, feedback: null });
    perfByExercise.set(eid, list);
  }
}

// ---------- routines ----------
const ORDER = ['Full Body', 'Upper', 'Lower', 'Ganzkörper (alt)'];
const rRows: string[] = [];
const reRows: string[] = [];
const targetLog: string[] = [];
for (const r of routines) {
  const rid = routineIdMap.get(r.id)!;
  const pos = Math.max(0, ORDER.indexOf(r.title));
  const active = r.title === 'Full Body';
  doc.rt.push([r.id, r.title, pos, !active]);
  rRows.push(`(${q(rid)}, null, ${q(r.title)}, ${pos}, ${active ? 'false' : 'true'})`);
  for (const e of r.exercises) {
    const eid = exId.get(e.exercise_template_id)!;
    const m = meta.get(eid)!;
    const ranges = e.sets.map((s: any) => s.rep_range).filter(Boolean);
    let repMin: number | null = null;
    let repMax: number | null = null;
    if (ranges.length) { repMin = Math.min(...ranges.map((x: any) => x.start)); repMax = Math.max(...ranges.map((x: any) => x.end)); }
    else if (m.trackingType === 'weight_reps') [repMin, repMax] = REP_RANGES[e.exercise_template_id] ?? [8, 12];
    const routineSets = e.sets.map(toSet);
    let targets = routineSets.map((s: SetRecord) => ({ load: s.load, reps: s.reps ?? repMin }));
    let reason: string | null = 'Übernommen aus Hevy.';
    const history = perfByExercise.get(eid) ?? [];
    if (active && history.length && repMin != null && repMax != null) {
      const d = nextTargets(m, { sets: e.sets.length, repMin, repMax }, history[0]!, history.slice(1));
      if (d.targets.length) { targets = d.targets; reason = d.reason; }
      targetLog.push(`-- ${m.name}: ${JSON.stringify(history[0]!.sets.map((s) => [s.load, s.reps]))} -> ${JSON.stringify(targets.map((t) => [t.load, t.reps]))} (${d.ruleId})`);
    }
    const dropset = e.exercise_template_id === 'D5D0354D' && active ? { triggerReps: 15, triggerLoad: 22.5, dropPct: 20 } : null;
    doc.re.push([r.id, exIdx.get(eid), e.index, e.superset_id ?? null, repMin, repMax, e.rest_seconds ?? 90, e.notes ?? null, dropset, targets, reason]);
    reRows.push(`(${q(randomUUID())}, null, ${q(rid)}, ${q(eid)}, ${e.index}, ${q(e.superset_id)}, ${q(repMin)}, ${q(repMax)}, ${q(e.rest_seconds ?? 90)}, true, ${q(e.notes)}, ${qj(dropset)}, ${qj(targets)}, ${q(reason)})`);
  }
}

// ---------- pause from note "BIS Ende November AUSLASSEN" ----------
const crunch = exId.get('EB43ADD4');

if (crunch) doc.pause = [exIdx.get(crunch), 'Laut Hevy-Notiz bis Ende November auslassen', '2026-11-11', '2026-11-30'];
if (process.env.OUT_JSON) writeFileSync(process.env.OUT_JSON, JSON.stringify(doc));
const out: string[] = [];
out.push('begin;');
out.push(...targetLog);
out.push(`insert into public.exercises (id, user_id, name, name_en, hevy_template_id, primary_muscle, secondary_muscles, equipment, tracking_type, unit, increment, settings) values\n${exRows.join(',\n')};`);
out.push(`insert into public.routines (id, user_id, name, position, archived) values\n${rRows.join(',\n')};`);
out.push(`insert into public.routine_exercises (id, user_id, routine_id, exercise_id, position, superset_group, rep_min, rep_max, rest_seconds, is_core, notes, dropset, targets, targets_reason) values\n${reRows.join(',\n')};`);
out.push(`insert into public.sessions (id, user_id, routine_id, title, started_at, ended_at, tz, status, notes, source) values\n${sesRows.join(',\n')};`);
out.push(`insert into public.session_exercises (id, user_id, session_id, exercise_id, position, superset_group, status, notes) values\n${seRows.join(',\n')};`);
for (let i = 0; i < setRows.length; i += 300) {
  out.push(`insert into public.set_logs (id, user_id, session_exercise_id, position, kind, load_value, load_unit, reps, rir, duration_s, distance_m) values\n${setRows.slice(i, i + 300).join(',\n')};`);
}
if (crunch) out.push(`insert into public.exercise_pauses (id, user_id, exercise_id, reason, region, from_date, until_date) values (${q(randomUUID())}, null, ${q(crunch)}, 'Laut Hevy-Notiz bis Ende November auslassen', null, '2026-11-11', '2026-11-30');`);
out.push('commit;');
process.stdout.write(out.join('\n') + '\n');
process.stderr.write(`exercises ${exRows.length}, routines ${rRows.length}, routine_exercises ${reRows.length}, sessions ${sesRows.length}, session_exercises ${seRows.length}, sets ${setRows.length}\n`);
