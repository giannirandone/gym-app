// Minimal stand-in for Supabase (GoTrue + PostgREST subset) to test the web build end to end.
// Usage: see e2e/README.md. SEED: compact seed file (default: ./seed.json).
// In the seed, a session start may be a number = days ago, its end a number = minutes duration.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.FAKE_PORT || 54321);
const STATIC_PORT = Number(process.env.STATIC_PORT || 8081);
const DIST = process.env.DIST ? path.resolve(process.env.DIST) : null;
const SEED = process.env.SEED || path.join(__dirname, 'seed.json');
const UID = '11111111-1111-4111-8111-111111111111';
const EMAIL = 'test@example.com';

let tick = 0;
function now() {
  tick++;
  const d = new Date();
  const base = d.toISOString().replace('Z', '').replace(/\.\d+$/, '');
  return `${base}.${String(d.getMilliseconds()).padStart(3, '0')}${String(tick % 1000).padStart(3, '0')}+00:00`;
}

const TABLES = ['exercises', 'routines', 'routine_exercises', 'sessions', 'session_exercises', 'set_logs', 'carry_notes', 'exercise_pauses', 'absences', 'metrics', 'goals', 'scheduled_sessions', 'user_settings'];
const db = Object.fromEntries(TABLES.map((t) => [t, new Map()]));
const log = [];

function seed() {
  if (!SEED) return;
  const doc = JSON.parse(fs.readFileSync(SEED, 'utf8'));
  const ts = now();
  const base = () => ({ id: crypto.randomUUID(), user_id: UID, created_at: ts, updated_at: ts, deleted_at: null });
  const ex = doc.ex.map((x) => {
    const r = { ...base(), name: x[1], name_en: x[2], hevy_template_id: x[0], primary_muscle: x[3], secondary_muscles: x[4], equipment: x[5], tracking_type: x[6], load_convention: 'total', unit: x[7], increment: x[8], settings: x[9], notes: null };
    db.exercises.set(r.id, r);
    return r.id;
  });
  const rt = doc.rt.map((x) => {
    const r = { ...base(), name: x[0], position: x[1], notes: null, archived: x[2] };
    db.routines.set(r.id, r);
    return r.id;
  });
  for (const x of doc.re) {
    const r = { ...base(), routine_id: rt[x[0]], exercise_id: ex[x[1]], position: x[2], superset_group: x[3], rep_min: x[4], rep_max: x[5], target_rir: null, rest_seconds: x[6], is_core: true, notes: x[7], dropset: x[8], targets: x[9].map((t) => ({ load: t[0], reps: t[1] })), targets_reason: x[10], targets_updated_at: null };
    db.routine_exercises.set(r.id, r);
  }
  const re = /^([nwdf])([0-9.]+|_)([kl])x([0-9]+|_)(?:r([0-9]+))?(?:d([0-9]+))?(?:m([0-9.]+))?$/;
  for (const s of doc.ss) {
    const start = typeof s[2] === 'number' ? new Date(Date.now() - s[2] * 86400000).toISOString() : s[2];
    const end = typeof s[3] === 'number' ? new Date(Date.parse(start) + s[3] * 60000).toISOString() : s[3];
    const sr = { ...base(), routine_id: s[0] == null ? null : rt[s[0]], title: s[1], started_at: start, ended_at: end, tz: 'Europe/Berlin', status: 'done', variant: 'full', rating: null, notes: s[4], checkin: null, summary: null, source: 'hevy' };
    db.sessions.set(sr.id, sr);
    for (const e of s[5]) {
      const se = { ...base(), session_id: sr.id, exercise_id: ex[e[0]], position: e[1], superset_group: e[2], status: 'done', skip_reason: null, feedback: null, notes: e[3], plan: null };
      db.session_exercises.set(se.id, se);
      (e[4] ? e[4].split(' ') : []).forEach((tok, i) => {
        const m = tok.match(re);
        if (!m) throw new Error('bad token ' + tok);
        const r = { ...base(), session_exercise_id: se.id, position: i, kind: { n: 'normal', w: 'warmup', d: 'drop', f: 'failure' }[m[1]], load_value: m[2] === '_' ? null : Number(m[2]), load_unit: m[3] === 'l' ? 'lb' : 'kg', reps: m[4] === '_' ? null : Number(m[4]), rir: m[5] ? Number(m[5]) : null, duration_s: m[6] ? Number(m[6]) : null, distance_m: m[7] ? Number(m[7]) : null, completed_at: null, target: null, is_pr: false };
        db.set_logs.set(r.id, r);
      });
    }
  }
  // synthetic history for the charts: 26 weeks of the whole-body routine every 4 days, slowly heavier,
  // a few short or skipped days, and an upper-body routine that shares two exercises (done yesterday)
  const upper = { ...base(), name: 'Oberkörper', position: 1, notes: null, archived: false };
  db.routines.set(upper.id, upper);
  for (const [exIdx, pos, targets] of [[0, 0, [[50, 10], [50, 10], [50, 10]]], [1, 1, [[40, 10], [40, 10]]]]) {
    const r = { ...base(), routine_id: upper.id, exercise_id: ex[exIdx], position: pos, superset_group: null, rep_min: 8, rep_max: 12, target_rir: null, rest_seconds: 90, is_core: true, notes: null, dropset: null, targets: targets.map((t) => ({ load: t[0], reps: t[1] })), targets_reason: 'Startwert', targets_updated_at: null };
    db.routine_exercises.set(r.id, r);
  }
  const addSession = (routineId, title, daysAgo, perfs) => {
    const start = new Date(Date.now() - daysAgo * 86400000);
    start.setHours(18, 30, 0, 0);
    const sr = { ...base(), routine_id: routineId, title, started_at: start.toISOString(), ended_at: new Date(start.getTime() + 62 * 60000).toISOString(), tz: 'Europe/Berlin', status: 'done', variant: 'full', rating: 3 + (daysAgo % 3), notes: null, checkin: null, summary: null, source: 'hevy' };
    db.sessions.set(sr.id, sr);
    perfs.forEach(([exIdx, sets], pos) => {
      const se = { ...base(), session_id: sr.id, exercise_id: ex[exIdx], position: pos, superset_group: null, status: 'done', skip_reason: null, feedback: null, notes: null, plan: null };
      db.session_exercises.set(se.id, se);
      sets.forEach(([load, reps, dur], i) => {
        const r = { ...base(), session_exercise_id: se.id, position: i, kind: 'normal', load_value: load, load_unit: 'kg', reps, rir: null, duration_s: dur ?? null, distance_m: null, completed_at: null, target: null, is_pr: false };
        db.set_logs.set(r.id, r);
      });
    });
  };
  for (let i = 0; i < 24; i += 1) {
    const daysAgo = 110 - i * 4;
    if (daysAgo <= 13) break;
    const step = Math.floor(i / 6);
    const lat = 35 + step * 5;
    const chest = 25 + step * 5;
    const leg = 70 + step * 10;
    const reps = 9 + (i % 4);
    const full = [[0, [[lat, reps], [lat, reps], [lat, reps - 1]]], [1, [[chest, reps], [chest, reps], [chest, reps]]], [2, [[leg, reps + 3], [leg, reps + 2], [leg, reps + 2]]], [3, [[null, null, 40], [null, null, 35]]]];
    if (i === 7) addSession(rt[0], 'Ganzkörper', daysAgo, [full[0]]); // barely trained
    else if (i % 5 === 3) addSession(rt[0], 'Ganzkörper', daysAgo, full.slice(0, 3).map(([e, sets]) => [e, sets.slice(0, 2)])); // half
    else addSession(rt[0], 'Ganzkörper', daysAgo, full);
    if (i % 3 === 0) addSession(upper.id, 'Oberkörper', daysAgo - 2, [[0, [[lat, reps], [lat, reps], [lat, reps]]], [1, [[chest, reps], [chest, reps]]]]);
  }
  addSession(upper.id, 'Oberkörper', 1, [[0, [[50, 10], [50, 10], [50, 9]]], [1, [[40, 11], [40, 10]]]]);
  // shoulders and waist for the V-taper
  for (let i = 0; i < 6; i += 1) {
    const day = new Date(Date.now() - (50 - i * 10) * 86400000);
    for (const [kind, value] of [['shoulders', 118 + i * 0.6], ['waist', 86 - i * 0.4]]) {
      const r = { ...base(), kind, local_date: day.toISOString().slice(0, 10), measured_at: day.toISOString(), value: Math.round(value * 10) / 10, unit: 'cm', source: 'app', meta: null };
      db.metrics.set(r.id, r);
    }
  }
  // synthetic body weight: 40 days, slowly falling with daily noise
  for (let i = 40; i >= 0; i -= 1) {
    if (i % 3 === 1) continue;
    const day = new Date(Date.now() - i * 86400000);
    const ymd = day.toISOString().slice(0, 10);
    const r = { ...base(), kind: 'weight', local_date: ymd, measured_at: day.toISOString(), value: Math.round((80 - (40 - i) * 0.03 + Math.sin(i) * 0.4) * 10) / 10, unit: 'kg', source: 'app', meta: null };
    db.metrics.set(r.id, r);
  }
  for (const [kind, value] of [['neck', 38]]) {
    const r = { ...base(), kind, local_date: new Date().toISOString().slice(0, 10), measured_at: new Date().toISOString(), value, unit: 'cm', source: 'app', meta: null };
    db.metrics.set(r.id, r);
  }
  if (doc.pause) {
    const p = doc.pause;
    const r = { ...base(), exercise_id: ex[p[0]], reason: p[1], region: null, from_date: p[2], until_date: p[3], ended_at: null };
    db.exercise_pauses.set(r.id, r);
  }
}
seed();

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function session() {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, email: EMAIL, role: 'authenticated', aud: 'authenticated', exp, iat: exp - 3600, session_id: 'abc' })}.sig`;
  return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'refresh-' + exp, user: user() };
}
function user() {
  return { id: UID, aud: 'authenticated', role: 'authenticated', email: EMAIL, email_confirmed_at: '2026-11-30T00:00:00Z', app_metadata: { provider: 'email' }, user_metadata: {}, identities: [], created_at: '2026-11-30T00:00:00Z', updated_at: '2026-11-30T00:00:00Z' };
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS,HEAD');
  res.setHeader('Access-Control-Expose-Headers', 'content-range, x-total-count');
}
function json(res, code, body) {
  cors(res);
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => (s += c));
    req.on('end', () => resolve(s ? JSON.parse(s) : null));
  });
}

const api = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === 'OPTIONS') return json(res, 204);
  const p = url.pathname;
  log.push(`${req.method} ${p}${url.search}`);
  if (p === '/auth/v1/token') return json(res, 200, session());
  if (p === '/auth/v1/signup') return json(res, 200, session());
  if (p === '/auth/v1/user') return json(res, 200, user());
  if (p === '/auth/v1/logout') return json(res, 204);
  if (p === '/functions/v1/signup') return json(res, 200, { ok: true });
  const m = p.match(/^\/rest\/v1\/(\w+)$/);
  if (m && db[m[1]]) {
    const table = db[m[1]];
    if (req.method === 'GET') {
      let rows = [...table.values()].filter((r) => r.user_id === UID);
      const gt = url.searchParams.get('updated_at');
      if (gt && gt.startsWith('gt.')) {
        const v = Date.parse(gt.slice(3));
        rows = rows.filter((r) => Date.parse(r.updated_at) > v);
      }
      rows.sort((a, b) => (a.updated_at < b.updated_at ? -1 : a.updated_at > b.updated_at ? 1 : a.id < b.id ? -1 : 1));
      const off = Number(url.searchParams.get('offset') || 0);
      const lim = Number(url.searchParams.get('limit') || 1000);
      return json(res, 200, rows.slice(off, off + lim));
    }
    if (req.method === 'POST') {
      const body = await readBody(req);
      const ts = now();
      for (const r of Array.isArray(body) ? body : [body]) {
        if (r.user_id !== UID) return json(res, 403, { message: 'new row violates row-level security policy', code: '42501' });
        table.set(r.id, { ...r, updated_at: ts });
      }
      log.push(`  upsert ${m[1]} x${Array.isArray(body) ? body.length : 1}`);
      return json(res, 201);
    }
  }
  if (p === '/__state') {
    return json(res, 200, { counts: Object.fromEntries(TABLES.map((t) => [t, db[t].size])), log: log.slice(-200), db: url.searchParams.get('full') ? Object.fromEntries(TABLES.map((t) => [t, [...db[t].values()]])) : undefined });
  }
  return json(res, 404, { message: 'not found ' + p });
});
api.listen(PORT, () => console.log('fake supabase on', PORT));

if (DIST) {
  const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.ttf': 'font/ttf' };
  http
    .createServer((req, res) => {
      let u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const pre = process.env.BASE_PREFIX || '';
      if (pre && u.startsWith(pre)) u = u.slice(pre.length) || '/';
      let f = path.join(DIST, u);
      if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html');
      res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    })
    .listen(STATIC_PORT, () => console.log('static on', STATIC_PORT));
}
