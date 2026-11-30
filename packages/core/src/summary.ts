import type { Absence, ExerciseMeta, Performance, SessionRecord, SetRecord } from './types';
import { bestE1rm, computeBests, detectPr, type PrKind } from './records';
import { daysSinceMuscle, MUSCLE_DE, PRIORITY_MUSCLES } from './volume';
import { isWorkSet, toKg } from './units';
import { weekKey } from './streak';

export interface Recommendation {
  id: string;
  priority: number;
  kind: 'training' | 'recovery' | 'planning';
  title: string;
  why: string;
}

export interface PrHit {
  exerciseId: string;
  kinds: PrKind[];
  set: SetRecord;
}

export interface SessionSummary {
  durationMin: number | null;
  workSets: number;
  volumeKg: number;
  prs: PrHit[];
  previous: { date: string; volumeKg: number } | null;
  recommendations: Recommendation[];
}

export function sessionVolumeKg(perfs: Performance[]): number {
  let v = 0;
  for (const p of perfs) for (const s of p.sets) {
    if ((isWorkSet(s) || s.kind === 'drop') && s.load != null && s.reps != null) v += toKg(s.load, s.unit) * s.reps;
  }
  return Math.round(v);
}

function performancesOf(history: SessionRecord[], exerciseId: string): Performance[] {
  const out: Performance[] = [];
  const sorted = [...history].sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  for (const s of sorted) for (const p of s.performances) if (p.exerciseId === exerciseId && p.sets.length) out.push(p);
  return out; // newest first
}

export function summarizeSession(input: {
  session: SessionRecord;
  history: SessionRecord[];
  meta: Map<string, ExerciseMeta>;
  weeklyGoal: number;
  nowIso: string;
  absences?: Absence[];
}): SessionSummary {
  const { session, history, meta, weeklyGoal, nowIso } = input;
  const earlier = history.filter((h) => h.id !== session.id && h.startedAt < session.startedAt);
  const durationMin = session.endedAt ? Math.round((new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime()) / 60000) : null;
  const workSets = session.performances.reduce((n, p) => n + p.sets.filter(isWorkSet).length, 0);
  const volumeKg = sessionVolumeKg(session.performances);

  // records
  const prs: PrHit[] = [];
  for (const p of session.performances) {
    const bests = computeBests(performancesOf(earlier, p.exerciseId));
    let bestHit: PrHit | null = null;
    for (const s of p.sets) {
      const kinds = detectPr(s, bests);
      if (kinds.length && (!bestHit || kinds.length > bestHit.kinds.length)) bestHit = { exerciseId: p.exerciseId, kinds, set: s };
    }
    if (bestHit) prs.push(bestHit);
  }

  // previous session of the same routine
  const prevSame = [...earlier].filter((h) => session.routineId && h.routineId === session.routineId).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0];
  const previous = prevSame ? { date: prevSame.startedAt, volumeKg: sessionVolumeKg(prevSame.performances) } : null;

  const recs: Recommendation[] = [];
  const name = (id: string) => meta.get(id)?.name ?? 'Übung';

  // pain
  for (const p of session.performances) {
    if (p.feedback?.pain !== 'clear' && p.feedback?.pain !== 'mild') continue;
    const before = performancesOf(earlier, p.exerciseId)[0];
    const repeated = before?.feedback?.pain === 'clear' || before?.feedback?.pain === 'mild';
    if (repeated) {
      recs.push({ id: `pain-repeat-${p.exerciseId}`, priority: 100, kind: 'training', title: `Schmerz bei ${name(p.exerciseId)} zum zweiten Mal`, why: 'In zwei Einheiten hintereinander gemeldet. Übung pausieren oder mit Claude eine Alternative besprechen?' });
    } else if (p.feedback?.pain === 'clear') {
      recs.push({ id: `pain-${p.exerciseId}`, priority: 60, kind: 'training', title: `Schmerz bei ${name(p.exerciseId)} notiert`, why: 'Nächstes Mal ohne Steigerung. Tritt er wieder auf, schlage ich eine Pause vor.' });
    }
  }

  // volume gaps (priority muscles)
  const all = [...earlier, session];
  const gaps = daysSinceMuscle(all, meta, nowIso);
  // one muscle that was trained before and dropped, one that was never trained
  const dropped = PRIORITY_MUSCLES.filter((m) => (gaps.get(m) ?? -1) >= 21).sort((a, b) => gaps.get(b)! - gaps.get(a)!)[0];
  const never = PRIORITY_MUSCLES.find((m) => !gaps.has(m));
  for (const m of [dropped, never]) {
    if (!m) continue;
    const label = MUSCLE_DE[m] ?? m;
    const d = gaps.get(m);
    const title = d == null ? `${label}: bisher nie trainiert` : `${label}: seit ${Math.floor(d / 7)} Wochen ohne Satz`;
    recs.push({ id: `gap-${m}`, priority: d == null ? 70 : 80, kind: 'training', title, why: 'Einer deiner Schwerpunkte für einen athletischen Look. Übung ergänzen? Die Auswahl entscheidest du, gern mit Claude.' });
  }

  // stagnation
  for (const p of session.performances) {
    const m = meta.get(p.exerciseId);
    if (!m || m.trackingType !== 'weight_reps') continue;
    if (!p.sets.some(isWorkSet)) continue; // not done today: no verdict
    const series = [p, ...performancesOf(earlier, p.exerciseId)].map((x) => bestE1rm(x.sets)).filter((x): x is number => x != null);
    if (series.length < 4) continue;
    const recent = Math.max(...series.slice(0, 3));
    const before = Math.max(...series.slice(3));
    if (recent <= before + 1e-6) {
      recs.push({ id: `stall-${p.exerciseId}`, priority: 50, kind: 'training', title: `${m.name} stagniert seit 3 Einheiten`, why: 'Kein höheres geschätztes 1RM. Optionen: anderer Wiederholungsbereich, Entlastungswoche oder Technik prüfen.' });
    }
  }

  // weekly goal
  const wk = weekKey(session.startedAt);
  const thisWeek = all.filter((h) => weekKey(h.startedAt) === wk).length;
  if (thisWeek < weeklyGoal) {
    const left = weeklyGoal - thisWeek;
    recs.push({ id: 'week-goal', priority: 40, kind: 'planning', title: `Noch ${left} ${left === 1 ? 'Einheit' : 'Einheiten'} bis zum Wochenziel`, why: `Ziel: ${weeklyGoal} pro Woche, diese Woche ${thisWeek}.` });
  } else {
    recs.push({ id: 'week-goal-done', priority: 20, kind: 'planning', title: 'Wochenziel erreicht', why: `${thisWeek} von ${weeklyGoal} Einheiten diese Woche.` });
  }

  // long session
  if (durationMin != null && durationMin > 90) {
    recs.push({ id: 'long-session', priority: 30, kind: 'planning', title: `Einheit dauerte ${durationMin} min`, why: 'Kurzversion fürs nächste Mal? Sie enthält nur die Kernübungen.' });
  }

  recs.sort((a, b) => b.priority - a.priority);
  return { durationMin, workSets, volumeKg, prs, previous, recommendations: recs.slice(0, 3) };
}

/** Suggest the next session: after the recovery window, at your usual time for that kind of day. */
export function suggestNextSession(
  starts: string[],
  lastEndIso: string,
  nowIso: string,
  opts: { recoveryHours?: number } = {},
): { start: string; alternatives: string[]; reason: string } {
  const recovery = opts.recoveryHours ?? 48;
  const wk: number[] = [];
  const we: number[] = [];
  for (const s of starts) {
    const d = new Date(s);
    const h = d.getHours() + d.getMinutes() / 60;
    (d.getDay() === 0 || d.getDay() === 6 ? we : wk).push(h);
  }
  const median = (a: number[], dflt: number) => {
    if (!a.length) return dflt;
    const s = [...a].sort((x, y) => x - y);
    const m = s[Math.floor(s.length / 2)]!;
    return Math.round(m * 2) / 2;
  };
  const wkHour = median(wk, 19);
  const weHour = median(we, 14);
  const earliest = Math.max(new Date(lastEndIso).getTime() + recovery * 3600000, new Date(nowIso).getTime() + 2 * 3600000);
  const slotOn = (day: Date) => {
    const d = new Date(day);
    const h = d.getDay() === 0 || d.getDay() === 6 ? weHour : wkHour;
    d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
    return d;
  };
  let day = new Date(earliest);
  let first = slotOn(day);
  if (first.getTime() < earliest) { day = new Date(day.getTime() + 86400000); first = slotOn(day); }
  const alt1 = slotOn(new Date(first.getTime() + 86400000));
  const alt2 = slotOn(new Date(first.getTime() + 2 * 86400000));
  const fmt = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  return {
    start: first.toISOString(),
    alternatives: [alt1.toISOString(), alt2.toISOString()],
    reason: `${recovery} h Erholung, dazu deine übliche Zeit: wochentags ${fmt(wkHour)}, am Wochenende ${fmt(weHour)} Uhr.`,
  };
}
