import { describe, expect, it } from 'vitest';
import { Gym, Store, SyncEngine, TABLES, type KV, type RowMap, type TableName } from '../src';

// ------------------------------------------------------------------ helpers

class MemKV implements KV {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

/** Tiny in-memory stand-in for the PostgREST part of supabase-js. */
class FakeServer {
  tables = new Map<string, Map<string, Record<string, unknown>>>();
  private tick = 0;
  upserts = 0;
  constructor() {
    for (const t of TABLES) this.tables.set(t, new Map());
  }
  stamp(): string {
    this.tick++;
    const d = new Date(Date.UTC(2026, 10, 30, 12, 0, 0) + this.tick * 1000);
    return d.toISOString().replace('Z', '').replace(/\.\d+$/, '') + `.${String(this.tick).padStart(6, '0')}+00:00`;
  }
  client(): never {
    const server = this;
    const from = (table: string) => {
      const state = { gt: null as null | [string, string], orders: [] as string[], range: [0, 999] as [number, number] };
      const builder = {
        select() {
          return builder;
        },
        gt(col: string, val: string) {
          state.gt = [col, val];
          return builder;
        },
        order(col: string) {
          state.orders.push(col);
          return builder;
        },
        range(a: number, b: number) {
          state.range = [a, b];
          return builder;
        },
        then(resolve: (v: unknown) => void) {
          let rows = [...server.tables.get(table)!.values()];
          if (state.gt) rows = rows.filter((r) => Date.parse(String(r[state.gt![0]])) > Date.parse(state.gt![1]));
          rows.sort((a, b) => (String(a.updated_at) < String(b.updated_at) ? -1 : String(a.updated_at) > String(b.updated_at) ? 1 : String(a.id) < String(b.id) ? -1 : 1));
          resolve({ data: rows.slice(state.range[0], state.range[1] + 1).map((r) => structuredClone(r)), error: null });
        },
        upsert(rows: Record<string, unknown>[]) {
          return {
            then(resolve: (v: unknown) => void) {
              server.upserts++;
              const ts = server.stamp(); // one transaction, one now()
              for (const r of rows) server.tables.get(table)!.set(String(r.id), { ...structuredClone(r), updated_at: ts });
              resolve({ error: null });
            },
          };
        },
      };
      return builder;
    };
    const channel = { on: () => channel, subscribe: () => channel };
    return { from, channel: () => channel, removeChannel: async () => undefined } as never;
  }
}

const DAY = 86400000;
const UID = '00000000-0000-4000-8000-000000000001';

function seed(store: Store, lastSessionDaysAgo: number, now: Date) {
  const ts = new Date(now.getTime() - 400 * DAY).toISOString();
  const base = (id: string) => ({ id, user_id: UID, created_at: ts, updated_at: ts, deleted_at: null });
  const ex: RowMap['exercises'] = {
    ...base('ex-row'),
    name: 'Rudern (Maschine)',
    name_en: null,
    hevy_template_id: null,
    primary_muscle: 'upper_back',
    secondary_muscles: ['biceps'],
    equipment: 'machine',
    tracking_type: 'weight_reps',
    load_convention: 'total',
    unit: 'kg',
    increment: 5,
    settings: {},
    notes: null,
  };
  const routine: RowMap['routines'] = { ...base('rt'), name: 'Ganzkörper', position: 0, notes: null, archived: false, external_id: null };
  const re: RowMap['routine_exercises'] = {
    ...base('re'),
    routine_id: 'rt',
    exercise_id: 'ex-row',
    position: 0,
    superset_group: null,
    rep_min: 8,
    rep_max: 12,
    target_rir: null,
    rest_seconds: 90,
    is_core: true,
    notes: 'Brust raus',
    dropset: null,
    targets: [
      { load: 50, reps: 12 },
      { load: 50, reps: 12 },
      { load: 50, reps: 10 },
    ],
    targets_reason: null,
  };
  const start = new Date(now.getTime() - lastSessionDaysAgo * DAY);
  const s: RowMap['sessions'] = {
    ...base('s0'),
    routine_id: 'rt',
    title: 'Ganzkörper',
    started_at: start.toISOString(),
    ended_at: new Date(start.getTime() + 3600_000).toISOString(),
    tz: 'Europe/Berlin',
    status: 'done',
    variant: 'full',
    rating: null,
    notes: null,
    checkin: null,
    summary: null,
    source: 'hevy',
    external_id: null,
  };
  const se: RowMap['session_exercises'] = { ...base('se0'), session_id: 's0', exercise_id: 'ex-row', position: 0, superset_group: null, status: 'done', skip_reason: null, feedback: null, notes: 'Griff eng', plan: null };
  const sets: RowMap['set_logs'][] = [12, 11, 9].map((reps, i) => ({
    ...base(`set${i}`),
    session_exercise_id: 'se0',
    position: i,
    kind: 'normal',
    load_value: 50,
    load_unit: 'kg',
    reps,
    rir: null,
    duration_s: null,
    distance_m: null,
    completed_at: null,
    target: null,
    is_pr: false,
  }));
  store.applyRemote('exercises', [ex]);
  store.applyRemote('routines', [routine]);
  store.applyRemote('routine_exercises', [re]);
  store.applyRemote('sessions', [s]);
  store.applyRemote('session_exercises', [se]);
  store.applyRemote('set_logs', sets);
}

function setup(lastSessionDaysAgo = 3) {
  let now = new Date(2026, 10, 30, 18, 0, 0);
  const store = new Store(new MemKV(), () => now.toISOString());
  seed(store, lastSessionDaysAgo, now);
  const gym = new Gym(store, () => UID, () => now);
  return { store, gym, advance: (min: number) => (now = new Date(now.getTime() + min * 60000)) };
}

// ------------------------------------------------------------------ tests

describe('session flow', () => {
  it('plans from the routine targets, logs sets and progresses the routine', () => {
    const { gym, store, advance } = setup(3);
    const sid = gym.startSession('rt');
    const [se] = gym.d.sessionExercises.get(sid)!;
    expect(se!.plan!.targets).toEqual([
      { load: 50, reps: 12 },
      { load: 50, reps: 12 },
      { load: 50, reps: 10 },
    ]);
    expect(se!.plan!.comeback).toBeNull();
    expect(se!.plan!.notes).toBe('Brust raus');
    expect(gym.d.lastNote.get('ex-row')?.text).toBe('Griff eng');

    for (const reps of [12, 12, 13]) {
      advance(3);
      gym.logSet(se!.id, { load: 50, unit: 'kg', reps });
    }
    const logged = gym.d.setsBySe.get(se!.id)!;
    expect(logged.map((s) => s.position)).toEqual([0, 1, 2]);
    expect(logged[2]!.target).toEqual({ load: 50, reps: 10 });
    expect(logged[0]!.is_pr).toBe(false); // 50 x 12 was done before
    expect(logged[2]!.is_pr).toBe(true); // 50 x 13 is new
    advance(40);
    const summary = gym.finishSession(sid, { rating: 4 })!;
    expect(summary.workSets).toBe(3);
    expect(summary.durationMin).toBe(49);
    expect(summary.next[0]!.ruleId).toBe('increase');
    const re = store.get('routine_exercises', 're')!;
    expect(re.targets.every((t) => t.load === 55)).toBe(true);
    expect(gym.d.activeSession).toBeNull();
    expect(gym.d.doneSessions).toHaveLength(2);
    expect(store.get('sessions', sid)!.summary!.suggestion).not.toBeNull();
  });

  it('reduces after a long break and returns to the old targets when it went well', () => {
    const { gym, store } = setup(30);
    const sid = gym.startSession('rt', { checkin: { illness: 'none' } });
    const [se] = gym.d.sessionExercises.get(sid)!;
    expect(se!.plan!.comeback).toEqual({ factor: 0.8, setsRemoved: 1, rirBonus: 1 });
    expect(se!.plan!.targets).toEqual([
      { load: 40, reps: 12 },
      { load: 40, reps: 12 },
    ]);
    gym.logSet(se!.id, { load: 40, unit: 'kg', reps: 12 });
    gym.logSet(se!.id, { load: 40, unit: 'kg', reps: 12 });
    const summary = gym.finishSession(sid)!;
    expect(summary.next[0]!.ruleId).toBe('comeback-return');
    expect(store.get('routine_exercises', 're')!.targets).toEqual([
      { load: 50, reps: 12 },
      { load: 50, reps: 12 },
      { load: 50, reps: 10 },
    ]);
  });

  it('marks unlogged exercises as skipped and discards empty sessions', () => {
    const { gym } = setup(3);
    const sid = gym.startSession('rt');
    gym.discardSession(sid);
    expect(gym.d.activeSession).toBeNull();
    expect(gym.d.sessions.find((s) => s.id === sid)).toBeUndefined();

    const sid2 = gym.startSession('rt');
    gym.finishSession(sid2);
    expect(gym.d.sessionExercises.get(sid2)![0]!.status).toBe('skipped');
  });

  it('streak and next routine', () => {
    const { gym } = setup(3);
    expect(gym.d.nextRoutine?.id).toBe('rt');
    expect(gym.d.streak.goal).toBe(2);
  });
});

describe('store', () => {
  it('persists to storage and loads again', () => {
    const kv = new MemKV();
    const now = new Date(2026, 10, 30, 18);
    const a = new Store(kv, () => now.toISOString());
    seed(a, 3, now);
    const gym = new Gym(a, () => UID, () => now);
    gym.addMeasurement({ date: '2026-11-30', weightKg: 80.4 });
    gym.addMeasurement({ date: '2026-11-30', waistCm: 84 });
    a.flush();
    const b = new Store(kv);
    b.load();
    expect(b.all('body_measurements')).toHaveLength(1);
    expect(b.all('body_measurements')[0]).toMatchObject({ weight_kg: 80.4, waist_cm: 84 });
    expect(b.pendingCount()).toBe(1);
    expect(b.all('set_logs')).toHaveLength(3);
  });

  it('keeps unsent local changes when older server rows arrive', () => {
    const now = new Date(2026, 10, 30, 18);
    const s = new Store(null, () => now.toISOString());
    seed(s, 3, now);
    s.patch('routines', 'rt', { name: 'Lokal' });
    s.applyRemote('routines', [{ ...s.get('routines', 'rt')!, name: 'Server', updated_at: '2026-12-01T00:00:00+00:00' }]);
    expect(s.get('routines', 'rt')!.name).toBe('Lokal');
  });
});

describe('sync', () => {
  it('pushes local rows and a second device pulls the same state', async () => {
    const server = new FakeServer();
    const { store, gym } = setup(3);
    // server already has the seeded rows (as after the import)
    for (const t of TABLES) for (const r of store.all(t as TableName)) server.tables.get(t)!.set(r.id, { ...r });
    const sync = new SyncEngine(store, server.client(), { userId: () => UID, pageSize: 2 });
    const sid = gym.startSession('rt');
    const se = gym.d.sessionExercises.get(sid)![0]!;
    gym.logSet(se.id, { load: 50, unit: 'kg', reps: 12 });
    gym.finishSession(sid);
    expect(store.pendingCount()).toBeGreaterThan(0);
    await sync.syncNow();
    expect(sync.state.status).toBe('idle');
    expect(store.pendingCount()).toBe(0);
    expect(server.tables.get('set_logs')!.size).toBe(4);
    expect(server.tables.get('sessions')!.get(sid)!.status).toBe('done');

    const other = new Store(new MemKV());
    const sync2 = new SyncEngine(other, server.client(), { userId: () => UID, pageSize: 2 });
    await sync2.syncNow();
    const g2 = new Gym(other, () => UID);
    expect(g2.d.doneSessions).toHaveLength(2);
    expect(other.get('routine_exercises', 're')!.targets).toEqual(store.get('routine_exercises', 're')!.targets);
    expect(other.cursors.set_logs).toBeTruthy();

    // incremental: only the change comes back
    gym.updateSession(sid, { notes: 'gut' });
    await sync.syncNow();
    const before = server.upserts;
    await sync2.syncNow();
    expect(server.upserts).toBe(before);
    expect(other.get('sessions', sid)!.notes).toBe('gut');
  });
});
