/**
 * Brings the database up to date with Hevy: new exercises, new routines (with targets from
 * the engine) and new workouts. Matches on Hevy ids (external_id), so it can run repeatedly.
 *
 *   npx tsx scripts/hevy-sync.ts <dir> > sync.sql
 *
 * <dir> (outside the repo, contains personal data):
 *   db.json         state exported from Supabase with scripts/hevy-db.sql (result column `db`)
 *   workouts.json   array of Hevy workouts (get_user_workouts, all pages)
 *   routines.json   { routines: [...] } from get_user_routines
 *   templates.json  optional: Hevy template metadata for exercises the database does not know yet
 *
 * Routines in the most recently created Hevy folder become the active routines, all others are archived.
 * The latest performance of an exercise moves its targets on in every active routine that holds it, as
 * finishing a session in the app does (engine, nextTargets), unless the targets were set after it.
 */
import { readFileSync, existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import {
  bestE1rm,
  detectEnteredUnit,
  isWorkSet,
  nextTargets,
  toKg,
  tr,
  LB_TO_KG,
  type ExerciseMeta,
  type Performance,
  type SetRecord,
  type Target,
  type Unit,
} from '../packages/core/src';

const dir = process.argv[2];
if (!dir) throw new Error('usage: hevy-sync.ts <dir>');
const read = (f: string) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'));

interface DbExercise { id: string; hevy: string | null; name: string; unit: Unit; inc: number; track: ExerciseMeta['trackingType']; primary: string | null; secondary: string[] }
interface DbState {
  user_id: string;
  exercises: DbExercise[];
  routines: { id: string; name: string; ext: string | null; archived: boolean; pos: number }[];
  routine_exercises?: { id: string; routine_id: string; ex: string; targets: Target[] | null; rep_min: number | null; rep_max: number | null; target_rir: number | null; upd: string | null }[];
  sessions: string[] | null;
  /** rid, title, end: routine, title and end of the session (for targets across routines) */
  history: { ex: string; start: string; sid: string; fb: Performance['feedback']; sets: string | null; rid?: string | null; title?: string; end?: string | null }[];
}

const db: DbState = read('db.json');
const workouts: any[] = read('workouts.json');
const routines: any[] = read('routines.json').routines;
const templates: any[] = existsSync(`${dir}/templates.json`) ? read('templates.json') : [];

// German names for common Hevy templates that may only appear in routines (English titles there)
const GERMAN: Record<string, string> = {
  '11A123F3': 'Sitzendes Beinbeugen (Maschine)',
  FBF92739: 'Schrägbankdrücken (Maschine)',
  '9DCE2D64': 'Butterfly (Maschine)',
  D8281C62: 'Reverse Butterfly (Maschine)',
  '75A4F6C4': 'Beinstrecken (Maschine)',
  '9237BAD1': 'Schulterpresse sitzend (Maschine)',
};

const kindMap: Record<string, SetRecord['kind']> = { normal: 'normal', warmup: 'warmup', dropset: 'drop', failure: 'failure' };

// ---------------------------------------------------------------- exercises

const exByHevy = new Map(db.exercises.filter((e) => e.hevy).map((e) => [e.hevy!, e]));
const titleDe = new Map<string, string>();
for (const w of workouts) for (const e of w.exercises) if (!titleDe.has(e.exercise_template_id)) titleDe.set(e.exercise_template_id, e.title);

/** Unit the machine shows, guessed from what was typed in Hevy; null without any load. */
function enteredUnit(templateId: string): Unit | null {
  const loads = workouts.flatMap((w) => w.exercises.filter((e: any) => e.exercise_template_id === templateId).flatMap((e: any) => e.sets.map((s: any) => s.weight_kg))).filter((x: any) => x != null);
  if (!loads.length) return null;
  return loads.filter((kg: number) => detectEnteredUnit(kg).unit === 'lb').length / loads.length > 0.5 ? 'lb' : 'kg';
}

const newExercises: any[] = [];
function ensureExercise(templateId: string, englishTitle: string): DbExercise {
  const known = exByHevy.get(templateId);
  if (known) return known;
  const t = templates.find((x) => x.id === templateId);
  const ex: DbExercise = {
    id: randomUUID(),
    hevy: templateId,
    name: titleDe.get(templateId) ?? GERMAN[templateId] ?? englishTitle,
    unit: enteredUnit(templateId) ?? 'kg',
    inc: 5,
    track: (t?.type ?? 'weight_reps') as DbExercise['track'],
    primary: t?.primary_muscle_group ?? null,
    secondary: t?.secondary_muscle_groups ?? [],
  };
  exByHevy.set(templateId, ex);
  newExercises.push({ id: ex.id, name: ex.name, name_en: t?.title ?? englishTitle, hevy: templateId, primary_muscle: ex.primary, secondary: ex.secondary, equipment: t?.equipment ?? 'machine', tracking: ex.track, unit: ex.unit, inc: ex.inc });
  return ex;
}

const meta = (e: DbExercise): ExerciseMeta => ({ id: e.id, name: e.name, primaryMuscle: e.primary, secondaryMuscles: e.secondary, trackingType: e.track, unit: e.unit, increment: Number(e.inc) || 2.5 });
const inUnit = (kg: number, unit: Unit) => (unit === 'lb' ? Math.round((kg / LB_TO_KG) * 100) / 100 : Math.round(kg * 1000) / 1000);
const fmt = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
/** The engine compares loads within one unit: sets typed in the other unit are converted. */
const norm = (p: Performance, ex: DbExercise): Performance => ({
  ...p,
  sets: p.sets.map((s) => (s.load == null || s.unit === ex.unit ? s : { ...s, load: inUnit(toKg(s.load, s.unit), ex.unit), unit: ex.unit })),
});

// ---------------------------------------------------------------- history (database + new workouts)

const tokenRe = /^([nwdf])([0-9.]+|_)([kl])x([0-9]+|_)(?:r([0-9]+))?(?:d([0-9]+))?$/;
function parseTokens(s: string | null): SetRecord[] {
  if (!s) return [];
  return s.split(' ').map((tok) => {
    const m = tok.match(tokenRe);
    if (!m) throw new Error(`bad token ${tok}`);
    return { kind: ({ n: 'normal', w: 'warmup', d: 'drop', f: 'failure' } as const)[m[1] as 'n'], load: m[2] === '_' ? null : Number(m[2]), unit: m[3] === 'l' ? 'lb' : 'kg', reps: m[4] === '_' ? null : Number(m[4]), rir: m[5] ? Number(m[5]) : null, durationS: m[6] ? Number(m[6]) : null };
  });
}
const perfs = new Map<string, Performance[]>(); // exercise id -> newest first
function addPerf(exId: string, p: Performance) {
  if (!p.sets.length) return;
  perfs.set(exId, [...(perfs.get(exId) ?? []), p]);
}
for (const h of db.history) addPerf(h.ex, { sessionId: h.sid, date: new Date(h.start).toISOString(), exerciseId: h.ex, sets: parseTokens(h.sets), feedback: h.fb });

const known = new Set(db.sessions ?? []);
const newWorkouts = workouts.filter((w) => !known.has(w.id)).sort((a, b) => (a.start_time < b.start_time ? -1 : 1));
const hevySet = (s: any): SetRecord => {
  const entered = s.weight_kg == null ? null : detectEnteredUnit(s.weight_kg);
  return { kind: kindMap[s.type] ?? 'normal', load: entered?.value ?? null, unit: entered?.unit ?? 'kg', reps: s.reps ?? null, rir: s.rpe == null ? null : Math.max(0, Math.round(10 - s.rpe)), durationS: s.duration_seconds ?? null };
};
const sessionIds = new Map<string, string>();
for (const w of newWorkouts) {
  const sid = randomUUID();
  sessionIds.set(w.id, sid);
  for (const e of w.exercises) {
    const ex = ensureExercise(e.exercise_template_id, e.title);
    addPerf(ex.id, { sessionId: sid, date: new Date(w.start_time).toISOString(), exerciseId: ex.id, sets: e.sets.map(hevySet), feedback: null });
  }
}
for (const list of perfs.values()) list.sort((a, b) => (a.date < b.date ? 1 : -1));

// Exercises added from a routine before their first workout got 'kg' as a guess: the first workouts decide,
// as long as no routine target carries a load in the old unit.
const performedBefore = new Set(db.history.filter((h) => h.sets).map((h) => h.ex));
const unitUpdates: { id: string; unit: Unit; name: string }[] = [];
for (const ex of db.exercises) {
  if (!ex.hevy || ex.track !== 'weight_reps' || performedBefore.has(ex.id)) continue;
  const unit = enteredUnit(ex.hevy);
  const loadedTargets = (db.routine_exercises ?? []).some((r) => r.ex === ex.id && (r.targets ?? []).some((t) => t.load != null));
  if (!unit || unit === ex.unit || loadedTargets) continue;
  ex.unit = unit;
  unitUpdates.push({ id: ex.id, unit, name: ex.name });
}

// ---------------------------------------------------------------- routines

const folders = new Map<number, string>();
for (const r of routines) if (r.folder_id != null) folders.set(r.folder_id, [folders.get(r.folder_id) ?? '', r.created_at].sort().pop()!);
const activeFolder = [...folders.entries()].sort((a, b) => (a[1] < b[1] ? 1 : -1))[0]?.[0] ?? null;
const activeHevy = routines.filter((r) => (activeFolder == null ? true : r.folder_id === activeFolder)).sort((a, b) => a.title.localeCompare(b.title, 'de'));
const routineByExt = new Map(db.routines.filter((r) => r.ext).map((r) => [r.ext!, r]));

const newRoutines: any[] = [];
const routineFlags: any[] = [];
const newRoutineExercises: any[] = [];
const routineIdByExt = new Map<string, string>([...routineByExt.entries()].map(([k, v]) => [k, v.id]));

function plan(ex: DbExercise, hevyEx: any): { targets: Target[]; reason: string; repMin: number | null; repMax: number | null } {
  const normal = hevyEx.sets.filter((s: any) => s.type === 'normal' || s.type === 'failure');
  const rr = normal.find((s: any) => s.rep_range)?.rep_range;
  const repMin: number | null = rr?.start ?? (normal.length && normal[0].reps != null ? Math.min(...normal.map((s: any) => s.reps ?? 99)) : null);
  const repMax: number | null = rr?.end ?? (normal.length && normal[0].reps != null ? Math.max(...normal.map((s: any) => s.reps ?? 0)) : null);
  const loads: (number | null)[] = normal.map((s: any) => (s.weight_kg == null ? null : inUnit(s.weight_kg, ex.unit)));
  const m = meta(ex);
  const history = (perfs.get(ex.id) ?? []).map((p) => norm(p, ex));
  const last = history[0];
  const rx = { sets: Math.max(1, normal.length), repMin: repMin ?? 8, repMax: repMax ?? 12 };
  if (ex.track !== 'weight_reps') {
    if (last) return { ...nextTargets(m, rx, last, history.slice(1)), repMin, repMax };
    return { targets: normal.map((s: any) => ({ load: null, reps: s.reps ?? null })), reason: 'Übernommen aus deinem Hevy-Plan.', repMin, repMax };
  }
  const lastWork = last ? last.sets.filter((s) => isWorkSet(s) && s.load != null) : [];
  const lastLoads = lastWork.map((s) => (s.unit === ex.unit ? (s.load as number) : inUnit(toKg(s.load as number, s.unit), ex.unit)));
  const planned = loads.filter((l): l is number => l != null);
  const sameAsLast = planned.length > 0 && lastLoads.length > 0 && planned.every((l) => lastLoads.some((x) => Math.abs(x - l) < 0.05));
  if (last && (sameAsLast || planned.length === 0)) {
    const dec = nextTargets(m, rx, last, history.slice(1));
    if (dec.targets.length) return { targets: dec.targets, reason: dec.reason, repMin, repMax };
  }
  if (planned.length) {
    const e1 = last ? bestE1rm(last.sets) : null;
    const reps = (l: number) => {
      if (e1 == null) return rx.repMin;
      const r = Math.floor(30 * (e1 / toKg(l, ex.unit) - 1)) - 1;
      return Math.max(rx.repMin, Math.min(rx.repMax, r));
    };
    return {
      targets: loads.map((l) => ({ load: l, reps: l == null ? rx.repMin : reps(l) })),
      reason: `Startwert aus deinem Hevy-Plan (${fmt(planned[0]!)} ${ex.unit}), Wiederholungen aus deinem letzten Training geschätzt.`,
      repMin,
      repMax,
    };
  }
  return { targets: Array.from({ length: rx.sets }, () => ({ load: null, reps: rx.repMin })), reason: 'Neue Übung: Startgewicht im ersten Satz ermitteln.', repMin, repMax };
}

activeHevy.forEach((r, i) => {
  const existing = routineByExt.get(r.id);
  if (existing) {
    routineFlags.push({ id: existing.id, archived: false, position: i });
    return;
  }
  const id = randomUUID();
  routineIdByExt.set(r.id, id);
  newRoutines.push({ id, name: r.title, ext: r.id, position: i });
  r.exercises.forEach((e: any, idx: number) => {
    const ex = ensureExercise(e.exercise_template_id, e.title);
    const p = plan(ex, e);
    const warm = e.sets.filter((s: any) => s.type === 'warmup' && s.weight_kg != null).map((s: any) => `${fmt(inUnit(s.weight_kg, ex.unit))} ${ex.unit} × ${s.reps ?? '?'}`);
    const notes = [e.notes?.trim() || null, warm.length ? `Aufwärmen: ${warm.join(', ')}.` : null].filter(Boolean).join('\n') || null;
    const rir = /(\d)\s*Wdh\.?\s*Reserve/.exec(e.notes ?? '');
    const hasDrop = e.sets.some((s: any) => s.type === 'dropset');
    const pct = /(\d+)\s*%/.exec(e.notes ?? '');
    newRoutineExercises.push({
      id: randomUUID(),
      routine_id: id,
      exercise_id: ex.id,
      position: idx,
      superset_group: e.superset_id ?? null,
      rep_min: p.repMin,
      rep_max: p.repMax,
      target_rir: rir ? Number(rir[1]) : null,
      rest_seconds: e.rest_seconds ?? 90,
      notes,
      dropset: hasDrop ? { triggerReps: 1, dropPct: pct ? Number(pct[1]) : 20 } : null,
      targets: p.targets,
      targets_reason: p.reason,
      // targets reflect the Hevy plan as of its last edit: no second comeback reduction after a break
      targets_updated_at: r.updated_at ?? null,
    });
  });
});
const activeIds = new Set(activeHevy.map((r) => routineIdByExt.get(r.id)));
let archivedPos = 10;
for (const r of [...db.routines].sort((a, b) => a.pos - b.pos)) {
  if (!activeIds.has(r.id)) routineFlags.push({ id: r.id, archived: true, position: archivedPos++ });
}

// ---------------------------------------------------------------- sessions

const newSessions: any[] = [];
const newSessionExercises: any[] = [];
const newSets: any[] = [];
for (const w of newWorkouts) {
  const sid = sessionIds.get(w.id)!;
  newSessions.push({ id: sid, ext: w.id, routine_id: w.routine_id ? (routineIdByExt.get(w.routine_id) ?? null) : null, title: w.title, started_at: w.start_time, ended_at: w.end_time, notes: w.description?.trim() || null });
  w.exercises.forEach((e: any, idx: number) => {
    const ex = exByHevy.get(e.exercise_template_id)!;
    const seId = randomUUID();
    newSessionExercises.push({ id: seId, session_id: sid, exercise_id: ex.id, position: idx, superset_group: e.superset_id ?? null, notes: e.notes?.trim() || null, status: e.sets.length ? 'done' : 'skipped' });
    e.sets.forEach((s: any, si: number) => {
      const r = hevySet(s);
      newSets.push({ id: randomUUID(), se_id: seId, position: si, kind: r.kind, load_value: r.load, load_unit: r.unit, reps: r.reps, rir: r.rir, duration_s: r.durationS, distance_m: s.distance_meters ?? null });
    });
  });
}

// ---------------------------------------------------------------- targets of active routines

// Same rule as finishSession in the app: the latest performance of an exercise, in whatever routine,
// moves its targets on in every active routine that holds it, unless they were set after that session.
const targetUpdates: { id: string; targets: Target[]; targets_reason: string; targets_updated_at: string; name: string; before: Target[] | null; rule: string }[] = [];
const reRows = db.routine_exercises ?? [];
const routineName = new Map(db.routines.map((r) => [r.id, r.name]));
const exById = new Map(db.exercises.map((e) => [e.id, e]));
const sessionInfo = new Map<string, { rid: string | null; title: string; end: string }>();
for (const h of db.history) sessionInfo.set(h.sid, { rid: h.rid ?? null, title: h.title ?? '', end: h.end ?? h.start });
for (const w of newWorkouts) sessionInfo.set(sessionIds.get(w.id)!, { rid: w.routine_id ? (routineIdByExt.get(w.routine_id) ?? null) : null, title: w.title, end: w.end_time ?? w.start_time });
for (const re of reRows) {
  if (!activeIds.has(re.routine_id)) continue;
  const ex = exById.get(re.ex);
  if (!ex) continue;
  const list = (perfs.get(ex.id) ?? []).map((p) => norm(p, ex));
  const latest = list[0];
  if (!latest || (re.upd && Date.parse(latest.date) <= Date.parse(re.upd))) continue;
  const info = sessionInfo.get(latest.sessionId);
  const rx = { sets: re.targets?.length || latest.sets.filter(isWorkSet).length || 3, repMin: re.rep_min ?? 8, repMax: re.rep_max ?? 12, targetRir: re.target_rir };
  const dec = nextTargets(meta(ex), rx, latest, list.slice(1));
  if (!dec.targets.length) continue;
  const isOwn = info?.rid === re.routine_id;
  const reason = isOwn ? dec.reason : `${tr('prog.fromRoutine', { routine: info?.title ?? '' })} ${dec.reason}`;
  targetUpdates.push({ id: re.id, targets: dec.targets, targets_reason: reason, targets_updated_at: info?.end ?? latest.date, name: `${ex.name} (${routineName.get(re.routine_id) ?? '?'})`, before: re.targets, rule: dec.ruleId });
}

const payload = {
  uid: db.user_id,
  unit_updates: unitUpdates.map(({ id, unit }) => ({ id, unit })),
  exercises: newExercises,
  routines: newRoutines,
  routine_flags: routineFlags,
  routine_exercises: newRoutineExercises,
  sessions: newSessions,
  session_exercises: newSessionExercises,
  set_logs: newSets,
  target_updates: targetUpdates.map(({ id, targets, targets_reason, targets_updated_at }) => ({ id, targets, targets_reason, targets_updated_at })),
};
if (process.env.SUMMARY) {
  console.error(JSON.stringify({ exercises: newExercises.map((e) => e.name), routines: newRoutines.map((r) => r.name), sessions: newSessions.map((s) => `${s.started_at} ${s.title}`), sets: newSets.length }, null, 1));
  const t = (ts: Target[] | null) => (ts ?? []).map((x) => `${x.load ?? '?'}×${x.reps ?? '?'}`).join(' ');
  for (const u of unitUpdates) console.error(`Einheit ${u.name}: ${u.unit}`);
  for (const u of targetUpdates) console.error(`Ziele ${u.name}: ${t(u.before)} → ${t(u.targets)} | ${u.rule} | ${u.targets_reason}`);
  for (const re of newRoutineExercises) {
    const ex = [...exByHevy.values()].find((e) => e.id === re.exercise_id)!;
    console.error(`${newRoutines.find((r) => r.id === re.routine_id).name} | ${ex.name} | ${re.rep_min}-${re.rep_max} RIR ${re.target_rir ?? '-'} | ${re.targets.map((t: Target) => `${t.load ?? '?'}×${t.reps ?? '?'}`).join(' ')} ${ex.unit} | ${re.targets_reason}${re.dropset ? ' | Drop ' + re.dropset.dropPct + '%' : ''}`);
  }
}

const json = JSON.stringify(payload).replace(/\$J\$/g, '');
process.stdout.write(`do $$
declare
  p jsonb := $J$${json}$J$::jsonb;
  uid uuid := (p->>'uid')::uuid;
begin
  update public.exercises e set unit = x.unit
  from jsonb_to_recordset(p->'unit_updates') as x(id uuid, unit text)
  where e.id = x.id;

  insert into public.exercises (id, user_id, name, name_en, hevy_template_id, primary_muscle, secondary_muscles, equipment, tracking_type, unit, increment, settings)
  select x.id, uid, x.name, x.name_en, x.hevy, x.primary_muscle, coalesce(x.secondary, '{}'), x.equipment, x.tracking, x.unit, x.inc, '{}'::jsonb
  from jsonb_to_recordset(p->'exercises') as x(id uuid, name text, name_en text, hevy text, primary_muscle text, secondary text[], equipment text, tracking text, unit text, inc numeric);

  insert into public.routines (id, user_id, name, position, archived, external_id)
  select x.id, uid, x.name, x.position, false, x.ext from jsonb_to_recordset(p->'routines') as x(id uuid, name text, position int, ext text);

  update public.routines r set archived = x.archived, position = x.position
  from jsonb_to_recordset(p->'routine_flags') as x(id uuid, archived boolean, position int)
  where r.id = x.id and (r.archived is distinct from x.archived or r.position is distinct from x.position);

  insert into public.routine_exercises (id, user_id, routine_id, exercise_id, position, superset_group, rep_min, rep_max, target_rir, rest_seconds, is_core, notes, dropset, targets, targets_reason, targets_updated_at)
  select x.id, uid, x.routine_id, x.exercise_id, x.position, x.superset_group, x.rep_min, x.rep_max, x.target_rir, x.rest_seconds, true, x.notes, x.dropset, x.targets, x.targets_reason, x.targets_updated_at
  from jsonb_to_recordset(p->'routine_exercises') as x(id uuid, routine_id uuid, exercise_id uuid, position int, superset_group int, rep_min int, rep_max int, target_rir int, rest_seconds int, notes text, dropset jsonb, targets jsonb, targets_reason text, targets_updated_at timestamptz);

  insert into public.sessions (id, user_id, routine_id, title, started_at, ended_at, tz, status, variant, notes, source, external_id)
  select x.id, uid, x.routine_id, x.title, x.started_at, x.ended_at, 'Europe/Berlin', 'done', 'full', x.notes, 'hevy', x.ext
  from jsonb_to_recordset(p->'sessions') as x(id uuid, ext text, routine_id uuid, title text, started_at timestamptz, ended_at timestamptz, notes text);

  insert into public.session_exercises (id, user_id, session_id, exercise_id, position, superset_group, status, notes)
  select x.id, uid, x.session_id, x.exercise_id, x.position, x.superset_group, x.status, x.notes
  from jsonb_to_recordset(p->'session_exercises') as x(id uuid, session_id uuid, exercise_id uuid, position int, superset_group int, status text, notes text);

  insert into public.set_logs (id, user_id, session_exercise_id, position, kind, load_value, load_unit, reps, rir, duration_s, distance_m)
  select x.id, uid, x.se_id, x.position, x.kind, x.load_value, x.load_unit, x.reps, x.rir, x.duration_s, x.distance_m
  from jsonb_to_recordset(p->'set_logs') as x(id uuid, se_id uuid, position int, kind text, load_value numeric, load_unit text, reps int, rir int, duration_s int, distance_m numeric);

  update public.routine_exercises r set targets = x.targets, targets_reason = x.targets_reason, targets_updated_at = x.targets_updated_at
  from jsonb_to_recordset(p->'target_updates') as x(id uuid, targets jsonb, targets_reason text, targets_updated_at timestamptz)
  where r.id = x.id;
end $$;
`);
