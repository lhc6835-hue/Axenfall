// Cloudflare Pages Function: accounts and cloud saves for PARRY CUBE.
// Bind a D1 database to the Pages project under the variable name `DB`.
// Tables are created on first use, so no manual migration is needed.
//
//   POST /api/signup  { id, pw }        -> { token, id }
//   POST /api/login   { id, pw }        -> { token, id }
//   POST /api/logout                     (Authorization: Bearer <token>)
//   GET  /api/me                         -> { id, rev, updated }
//   GET  /api/save                       -> { data, rev, updated } | { data: null, rev: 0 }
//   PUT  /api/save    { data, baseRev }  -> { rev, updated }  | 409 { rev, updated } when the server copy is newer
//   POST /api/score   { world, coop, time, kills, level, perfects, won, gun, sword, skin } -> { score, best, rank, improved }
//   GET  /api/rank?board=1s              -> { top: Row[], me: Row | null, total }   (board: world + s(olo) | c(o-op))
//   GET  /api/user?name=someone          -> their public profile, and how the reader stands to them
//   GET  /api/friends                    -> { id, friends, in, out }   (names; in: asked me, out: asked by me)
//   POST /api/friend { name, act }       -> the same lists             (act: add | accept | decline | cancel | remove)
//   GET  /api/inbox                      -> { mail, trades }           (letters to carry out once, open offers)
//   GET  /api/goods?name=friend          -> { items }                  (what could be asked of a friend)
//   POST /api/trade { to, give, want }   -> inbox                      (friends only)
//   POST /api/answer { id, act }         -> inbox                      (act: accept | decline | cancel)
//   GET  /api/users, /api/gifts · POST /api/gift { to, goods, note }   (the developer's account only)
import { MARKET_SCHEMA, Refusal, answer, everyone, gift, giftLog, goodsOf, inbox, isAdmin, offer } from '../../worker/market';

interface D1Result<T> { results: T[] }
interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}
interface D1Database { prepare(sql: string): D1Stmt; batch(s: D1Stmt[]): Promise<unknown>; exec(sql: string): Promise<unknown> }
interface Env { DB?: D1Database; ALLOWED_ORIGINS?: string }
interface Ctx { request: Request; env: Env; params: { route?: string[] } }

const PBKDF2_ITER = 100_000; // the Workers runtime caps PBKDF2 at 100k iterations
const SESSION_DAYS = 30;
const MAX_SAVE_BYTES = 64 * 1024;
const MAX_FAILS = 5;
const LOCK_MS = 60_000;
const DEFAULT_ORIGINS = ['https://lhc6835-hue.github.io', 'http://localhost:5173', 'http://localhost:4173'];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, pw_hash TEXT NOT NULL, salt TEXT NOT NULL, iter INTEGER NOT NULL,
     fails INTEGER NOT NULL DEFAULT 0, lock_until INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS saves (
     user_id TEXT PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL, updated INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS scores (
     user_id TEXT NOT NULL, board TEXT NOT NULL, score INTEGER NOT NULL, time INTEGER NOT NULL, kills INTEGER NOT NULL,
     level INTEGER NOT NULL, perfects INTEGER NOT NULL, won INTEGER NOT NULL, gun TEXT NOT NULL, sword TEXT NOT NULL,
     skin TEXT NOT NULL, updated INTEGER NOT NULL, last_submit INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, board))`,
  `CREATE INDEX IF NOT EXISTS scores_board ON scores(board, score DESC, updated ASC)`,
  // one row per direction: a asked b (0), they are friends (1, both directions there), b turned a down (2)
  `CREATE TABLE IF NOT EXISTS friends (
     a TEXT NOT NULL, b TEXT NOT NULL, st INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (a, b))`,
  `CREATE INDEX IF NOT EXISTS friends_b ON friends(b, st)`,
  ...MARKET_SCHEMA,
];

// ---------------- ranking ----------------
const BOARDS = new Set([1, 2, 3, 4, 11, 12, 13, 14].flatMap((n) => [`${n}s`, `${n}c`]));
const TOP_N = 50;
const SUBMIT_GAP_MS = 15_000;
/** one number to sort by: surviving long matters most, then kills and clean parries, and clearing the world */
export function scoreOf(r: { time: number; kills: number; level: number; perfects: number; won: boolean }) {
  return Math.floor(r.time) * 10 + r.kills * 3 + r.perfects * 20 + r.level * 15 + (r.won ? 5000 : 0);
}
const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
const tag = (v: unknown) => (typeof v === 'string' && /^[a-z0-9_]{1,24}$/.test(v) ? v : '');
interface RankRow { name: string; score: number; time: number; kills: number; level: number; perfects: number; won: number; gun: string; sword: string; skin: string; updated: number }
const ROW_COLS = 'u.name AS name, s.score, s.time, s.kills, s.level, s.perfects, s.won, s.gun, s.sword, s.skin, s.updated';
/** rank = 1 + how many are strictly ahead (ties go to whoever got there first) */
async function rankOf(db: D1Database, board: string, score: number, updated: number) {
  const r = await db
    .prepare('SELECT COUNT(*) AS n FROM scores WHERE board = ? AND (score > ? OR (score = ? AND updated < ?))')
    .bind(board, score, score, updated)
    .first<{ n: number }>();
  return (r?.n ?? 0) + 1;
}

// ---------------- friends ----------------
const MAX_FRIENDS = 50;
const MAX_ASKED = 30;
/** someone who was turned down can't ask the same person again before this has passed */
const ASK_AGAIN_MS = 24 * 3600_000;
type Rel = 'self' | 'friend' | 'in' | 'out' | 'none';
async function friendLists(db: D1Database, user: string) {
  const all = async (sql: string) => (await db.prepare(sql).bind(user).all<{ name: string }>()).results.map((r) => r.name);
  const [me, friends, asking, asked] = await Promise.all([
    db.prepare('SELECT name FROM users WHERE id = ?').bind(user).first<{ name: string }>(),
    all('SELECT u.name AS name FROM friends f JOIN users u ON u.id = f.b WHERE f.a = ? AND f.st = 1 ORDER BY u.id'),
    all('SELECT u.name AS name FROM friends f JOIN users u ON u.id = f.a WHERE f.b = ? AND f.st = 0 ORDER BY f.at DESC LIMIT 50'),
    all('SELECT u.name AS name FROM friends f JOIN users u ON u.id = f.b WHERE f.a = ? AND f.st = 0 ORDER BY f.at DESC'),
  ]);
  return { id: me?.name ?? user, friends, in: asking, out: asked, ...(isAdmin(user) ? { admin: true } : {}) };
}
async function relation(db: D1Database, me: string | null, other: string): Promise<Rel> {
  if (!me) return 'none';
  if (me === other) return 'self';
  const rows = (await db.prepare('SELECT a, st FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').bind(me, other, other, me).all<{ a: string; st: number }>()).results;
  if (rows.some((r) => r.st === 1)) return 'friend';
  if (rows.some((r) => r.a === other && r.st === 0)) return 'in';
  return rows.some((r) => r.a === me && r.st === 0) ? 'out' : 'none';
}
const countOf = async (db: D1Database, user: string, st: number) =>
  (await db.prepare('SELECT COUNT(*) AS n FROM friends WHERE a = ? AND st = ?').bind(user, st).first<{ n: number }>())?.n ?? 0;
/** does one thing to the tie between two accounts; returns an error code or '' */
async function tie(db: D1Database, me: string, other: string, act: string): Promise<string> {
  const now = Date.now();
  const rel = await relation(db, me, other);
  if (rel === 'self') return 'friend_self';
  if (act === 'accept' || (act === 'add' && rel === 'in')) {
    if (rel !== 'in') return rel === 'friend' ? '' : 'friend_gone';
    if ((await countOf(db, me, 1)) >= MAX_FRIENDS) return 'friend_full';
    if ((await countOf(db, other, 1)) >= MAX_FRIENDS) return 'friend_full_other';
    const put = 'INSERT INTO friends (a, b, st, at) VALUES (?, ?, 1, ?) ON CONFLICT(a, b) DO UPDATE SET st = 1, at = excluded.at';
    await db.batch([db.prepare(put).bind(me, other, now), db.prepare(put).bind(other, me, now)]);
    return '';
  }
  if (act === 'add') {
    if (rel !== 'none') return '';
    if ((await countOf(db, me, 1)) >= MAX_FRIENDS) return 'friend_full';
    if ((await countOf(db, me, 0)) >= MAX_ASKED) return 'friend_asked_many';
    const old = await db.prepare('SELECT at FROM friends WHERE a = ? AND b = ? AND st = 2').bind(me, other).first<{ at: number }>();
    if (old && now - old.at < ASK_AGAIN_MS) return 'friend_later';
    await db.prepare('INSERT INTO friends (a, b, st, at) VALUES (?, ?, 0, ?) ON CONFLICT(a, b) DO UPDATE SET st = 0, at = excluded.at').bind(me, other, now).run();
    return '';
  }
  if (act === 'decline') await db.prepare('UPDATE friends SET st = 2, at = ? WHERE a = ? AND b = ? AND st = 0').bind(now, other, me).run();
  else if (act === 'cancel') await db.prepare('DELETE FROM friends WHERE a = ? AND b = ? AND st = 0').bind(me, other).run();
  else if (act === 'remove') await db.prepare('DELETE FROM friends WHERE st = 1 AND ((a = ? AND b = ?) OR (a = ? AND b = ?))').bind(me, other, other, me).run();
  else return 'bad_input';
  return '';
}
/** the few things of a save that others may see */
function shown(data: string | undefined) {
  try {
    const s = JSON.parse(data ?? '') as { eq?: Record<string, unknown>; adv?: Record<string, { on?: unknown }>; cleared?: unknown; guns?: Record<string, unknown>; swords?: Record<string, unknown> };
    const eq = s.eq ?? {}, gun = tag(eq.gun), sword = tag(eq.sword), job = tag(eq.job);
    return { gun, gunLvl: int(s.guns?.[gun], 0, 99), sword, swordLvl: int(s.swords?.[sword], 0, 99), skin: tag(eq.skin), job, path: int(s.adv?.[job]?.on, 0, 2), cleared: int(s.cleared, 0, 99) };
  } catch {
    return null;
  }
}
let schemaReady = false;

// ---------------- helpers ----------------
const enc = new TextEncoder();
const b64u = (buf: ArrayBuffer | Uint8Array) => {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64u = (s: string) => {
  const t = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(t.length);
  for (let i = 0; i < t.length; i++) out[i] = t.charCodeAt(i);
  return out;
};
const randomB64u = (n: number) => b64u(crypto.getRandomValues(new Uint8Array(n)));

async function hashPw(pw: string, salt: Uint8Array, iter: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
  return b64u(bits);
}
async function sha256(s: string) {
  return b64u(await crypto.subtle.digest('SHA-256', enc.encode(s)));
}
function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function corsHeaders(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()) : DEFAULT_ORIGINS);
  const self = new URL(req.url).origin;
  if (!origin || (origin !== self && !allowed.includes(origin))) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}
function json(req: Request, env: Env, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(req, env) },
  });
}
const fail = (req: Request, env: Env, status: number, code: string) => json(req, env, { error: code }, status);

async function body<T>(req: Request): Promise<T | null> {
  try {
    const t = await req.text();
    if (t.length > MAX_SAVE_BYTES + 1024) return null;
    return JSON.parse(t) as T;
  } catch {
    return null;
  }
}

const ID_RE = /^[a-z0-9_]{3,16}$/;
function checkCreds(id: unknown, pw: unknown): { id: string; name: string; pw: string } | string {
  if (typeof id !== 'string' || typeof pw !== 'string') return 'bad_input';
  const name = id.trim();
  const key = name.toLowerCase();
  if (!ID_RE.test(key)) return 'bad_id';
  if (pw.length < 6 || pw.length > 64) return 'bad_pw';
  return { id: key, name, pw };
}

async function ensureSchema(db: D1Database) {
  if (schemaReady) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  schemaReady = true;
}

async function newSession(db: D1Database, userId: string) {
  const token = randomB64u(32);
  const now = Date.now();
  await db
    .prepare('INSERT INTO sessions (token_hash, user_id, created, expires) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), userId, now, now + SESSION_DAYS * 86400_000)
    .run();
  // keep the table tidy
  await db.prepare('DELETE FROM sessions WHERE expires < ?').bind(now).run();
  return token;
}

async function authed(req: Request, db: D1Database): Promise<string | null> {
  const h = req.headers.get('Authorization') || '';
  const m = /^Bearer ([A-Za-z0-9_-]{20,})$/.exec(h);
  if (!m) return null;
  const row = await db
    .prepare('SELECT user_id, expires FROM sessions WHERE token_hash = ?')
    .bind(await sha256(m[1]))
    .first<{ user_id: string; expires: number }>();
  if (!row || row.expires < Date.now()) return null;
  return row.user_id;
}

// ---------------- routes ----------------
export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request: req, env } = ctx;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req, env) });
  const db = env.DB;
  if (!db) return fail(req, env, 503, 'no_database');
  await ensureSchema(db);
  const route = (ctx.params.route || []).join('/');

  try {
    if (route === 'signup' && req.method === 'POST') {
      const b = await body<{ id: unknown; pw: unknown }>(req);
      const c = checkCreds(b?.id, b?.pw);
      if (typeof c === 'string') return fail(req, env, 400, c);
      const exists = await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(c.id).first();
      if (exists) return fail(req, env, 409, 'id_taken');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const h = await hashPw(c.pw, salt, PBKDF2_ITER);
      await db
        .prepare('INSERT INTO users (id, name, pw_hash, salt, iter, created) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(c.id, c.name, h, b64u(salt), PBKDF2_ITER, Date.now())
        .run();
      return json(req, env, { token: await newSession(db, c.id), id: c.name });
    }

    if (route === 'login' && req.method === 'POST') {
      const b = await body<{ id: unknown; pw: unknown }>(req);
      const c = checkCreds(b?.id, b?.pw);
      if (typeof c === 'string') return fail(req, env, 401, 'bad_login');
      const u = await db
        .prepare('SELECT id, name, pw_hash, salt, iter, fails, lock_until FROM users WHERE id = ?')
        .bind(c.id)
        .first<{ id: string; name: string; pw_hash: string; salt: string; iter: number; fails: number; lock_until: number }>();
      if (!u) {
        // spend about the same time as a real check so ids can't be probed by timing
        await hashPw(c.pw, crypto.getRandomValues(new Uint8Array(16)), PBKDF2_ITER);
        return fail(req, env, 401, 'bad_login');
      }
      if (u.lock_until > Date.now()) return fail(req, env, 429, 'locked');
      const h = await hashPw(c.pw, fromB64u(u.salt), u.iter);
      if (!sameString(h, u.pw_hash)) {
        const fails = u.fails + 1;
        const lock = fails >= MAX_FAILS ? Date.now() + LOCK_MS : 0;
        await db.prepare('UPDATE users SET fails = ?, lock_until = ? WHERE id = ?').bind(lock ? 0 : fails, lock, u.id).run();
        return fail(req, env, lock ? 429 : 401, lock ? 'locked' : 'bad_login');
      }
      await db.prepare('UPDATE users SET fails = 0, lock_until = 0 WHERE id = ?').bind(u.id).run();
      return json(req, env, { token: await newSession(db, u.id), id: u.name });
    }

    if (route === 'logout' && req.method === 'POST') {
      const h = req.headers.get('Authorization') || '';
      const m = /^Bearer ([A-Za-z0-9_-]{20,})$/.exec(h);
      if (m) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(m[1])).run();
      return json(req, env, { ok: true });
    }

    // the ranking can be read without an account; a logged-in reader also gets their own row
    if (route === 'rank' && req.method === 'GET') {
      const board = new URL(req.url).searchParams.get('board') ?? '';
      if (!BOARDS.has(board)) return fail(req, env, 400, 'bad_board');
      const top = await db
        .prepare(`SELECT ${ROW_COLS} FROM scores s JOIN users u ON u.id = s.user_id WHERE s.board = ? ORDER BY s.score DESC, s.updated ASC LIMIT ?`)
        .bind(board, TOP_N)
        .all<RankRow>();
      const total = (await db.prepare('SELECT COUNT(*) AS n FROM scores WHERE board = ?').bind(board).first<{ n: number }>())?.n ?? 0;
      let me: (RankRow & { rank: number }) | null = null;
      const who = await authed(req, db);
      if (who) {
        const row = await db
          .prepare(`SELECT ${ROW_COLS} FROM scores s JOIN users u ON u.id = s.user_id WHERE s.board = ? AND s.user_id = ?`)
          .bind(board, who)
          .first<RankRow>();
        if (row) me = { ...row, rank: await rankOf(db, board, row.score, row.updated) };
      }
      return json(req, env, { top: top.results.map((r, i) => ({ ...r, rank: i + 1 })), me, total });
    }

    if (route === 'user' && req.method === 'GET') {
      const id = (new URL(req.url).searchParams.get('name') ?? '').trim().toLowerCase();
      const u = ID_RE.test(id) ? await db.prepare('SELECT id, name, created FROM users WHERE id = ?').bind(id).first<{ id: string; name: string; created: number }>() : null;
      if (!u) return fail(req, env, 404, 'no_user');
      const [best, sv, who] = await Promise.all([
        db.prepare('SELECT board, score, time, kills, level, won FROM scores WHERE user_id = ? ORDER BY board').bind(u.id).all(),
        db.prepare('SELECT data FROM saves WHERE user_id = ?').bind(u.id).first<{ data: string }>(),
        authed(req, db),
      ]);
      return json(req, env, { name: u.name, created: u.created, best: best.results, wears: shown(sv?.data), rel: await relation(db, who, u.id) });
    }

    const user = await authed(req, db);
    if (!user) return fail(req, env, 401, 'not_logged_in');

    if (route === 'friends' && req.method === 'GET') return json(req, env, await friendLists(db, user));

    if (route === 'friend' && req.method === 'POST') {
      const b = await body<{ name: unknown; act: unknown }>(req);
      const id = typeof b?.name === 'string' ? b.name.trim().toLowerCase() : '';
      if (!ID_RE.test(id) || !(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(id).first())) return fail(req, env, 404, 'no_user');
      const err = await tie(db, user, id, String(b?.act));
      if (err) return fail(req, env, 409, err);
      return json(req, env, await friendLists(db, user));
    }

    if (route === 'inbox' && req.method === 'GET') return json(req, env, await inbox(db, user));
    if (route === 'goods' && req.method === 'GET') {
      const id = (new URL(req.url).searchParams.get('name') ?? '').toLowerCase();
      if ((await relation(db, user, id)) !== 'friend') return fail(req, env, 403, 'trade_friends');
      return json(req, env, await goodsOf(db, id));
    }
    if (route === 'trade' && req.method === 'POST') {
      const b = await body<{ to: unknown; give: unknown; want: unknown }>(req);
      const id = String(b?.to ?? '').toLowerCase();
      if (!b || (await relation(db, user, id)) !== 'friend') return fail(req, env, 403, 'trade_friends');
      await offer(db, user, id, b);
      return json(req, env, await inbox(db, user));
    }
    if (route === 'answer' && req.method === 'POST') {
      const b = await body<{ id: unknown; act: unknown }>(req);
      await answer(db, user, b?.id, b?.act);
      return json(req, env, await inbox(db, user));
    }
    if (route === 'users' || route === 'gifts' || route === 'gift') {
      if (!isAdmin(user)) return fail(req, env, 403, 'not_allowed');
      if (route === 'users') return json(req, env, await everyone(db));
      if (route === 'gifts') return json(req, env, await giftLog(db));
      if (req.method === 'POST') return json(req, env, await gift(db, (await friendLists(db, user)).id, (await body<Record<string, unknown>>(req)) ?? {}));
    }

    if (route === 'score' && req.method === 'POST') {
      const b = await body<Record<string, unknown>>(req);
      if (!b) return fail(req, env, 400, 'bad_input');
      const world = int(b.world, 0, 99);
      const board = `${world}${b.coop ? 'c' : 's'}`;
      if (!BOARDS.has(board)) return fail(req, env, 400, 'bad_board');
      // sanity limits: a run is at most ~10 minutes, so nothing can be outlandish
      const r = {
        time: int(b.time, 0, 900),
        kills: int(b.kills, 0, 20000),
        level: int(b.level, 1, 200),
        perfects: int(b.perfects, 0, 3000),
        won: b.won === true,
      };
      const score = scoreOf(r);
      const now = Date.now();
      const cur = await db
        .prepare('SELECT score, updated, last_submit FROM scores WHERE user_id = ? AND board = ?')
        .bind(user, board)
        .first<{ score: number; updated: number; last_submit: number }>();
      if (cur && now - cur.last_submit < SUBMIT_GAP_MS) return fail(req, env, 429, 'too_fast');
      const improved = !cur || score > cur.score;
      if (improved) {
        await db
          .prepare(
            `INSERT INTO scores (user_id, board, score, time, kills, level, perfects, won, gun, sword, skin, updated, last_submit)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(user_id, board) DO UPDATE SET score = excluded.score, time = excluded.time, kills = excluded.kills,
               level = excluded.level, perfects = excluded.perfects, won = excluded.won, gun = excluded.gun, sword = excluded.sword,
               skin = excluded.skin, updated = excluded.updated, last_submit = excluded.last_submit`,
          )
          .bind(user, board, score, r.time, r.kills, r.level, r.perfects, r.won ? 1 : 0, tag(b.gun), tag(b.sword), tag(b.skin), now, now)
          .run();
      } else {
        await db.prepare('UPDATE scores SET last_submit = ? WHERE user_id = ? AND board = ?').bind(now, user, board).run();
      }
      const best = improved ? score : cur!.score;
      const rank = await rankOf(db, board, best, improved ? now : cur!.updated);
      return json(req, env, { score, best, rank, improved, board });
    }

    if (route === 'me' && req.method === 'GET') {
      const u = await db.prepare('SELECT name FROM users WHERE id = ?').bind(user).first<{ name: string }>();
      const s = await db.prepare('SELECT rev, updated FROM saves WHERE user_id = ?').bind(user).first<{ rev: number; updated: number }>();
      return json(req, env, { id: u?.name ?? user, rev: s?.rev ?? 0, updated: s?.updated ?? 0 });
    }

    if (route === 'save' && req.method === 'GET') {
      const s = await db.prepare('SELECT data, rev, updated FROM saves WHERE user_id = ?').bind(user).first<{ data: string; rev: number; updated: number }>();
      if (!s) return json(req, env, { data: null, rev: 0, updated: 0 });
      return json(req, env, { data: JSON.parse(s.data), rev: s.rev, updated: s.updated });
    }

    if (route === 'save' && req.method === 'PUT') {
      const b = await body<{ data: unknown; baseRev: unknown }>(req);
      if (!b || typeof b.data !== 'object' || b.data === null || typeof b.baseRev !== 'number') return fail(req, env, 400, 'bad_input');
      const text = JSON.stringify(b.data);
      if (text.length > MAX_SAVE_BYTES) return fail(req, env, 413, 'too_big');
      const cur = await db.prepare('SELECT rev, updated FROM saves WHERE user_id = ?').bind(user).first<{ rev: number; updated: number }>();
      const curRev = cur?.rev ?? 0;
      // someone else (another device) saved since this client last synced
      if (b.baseRev !== curRev) return json(req, env, { error: 'conflict', rev: curRev, updated: cur?.updated ?? 0 }, 409);
      const now = Date.now();
      const rev = curRev + 1;
      await db
        .prepare('INSERT INTO saves (user_id, data, rev, updated) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, rev = excluded.rev, updated = excluded.updated WHERE saves.rev = ?')
        .bind(user, text, rev, now, curRev)
        .run();
      return json(req, env, { rev, updated: now });
    }

    return fail(req, env, 404, 'not_found');
  } catch (e) {
    if (e instanceof Refusal) return fail(req, env, e.status, e.code);
    console.error(e);
    return fail(req, env, 500, 'server_error');
  }
}
