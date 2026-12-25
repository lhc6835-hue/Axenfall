// Trades between friends and the developer's gifts, for the account API.
//
// A save belongs to the game, which writes it whole, so nothing here edits one. Whatever changes hands is put into
// the receiver's mail as a numbered letter; the game carries each letter out once and remembers its number inside the
// save. So whichever copy of a save survives, every letter counts in it exactly once. What an account owns, seen from
// here, is its save plus the letters it has not opened yet.
import { ADMINS, GIFT, TRADE_DAYS, TRADE_GOLD, TRADE_ITEMS, TRADE_OPEN, levelled, nothing, ownedAt, passable, settle, thingsOf, type Goods, type Inbox, type Mail, type MailKind, type Purse, type Thing } from '../src/net/goods';
import { AWAKEN_LV } from '../src/game/awaken';

interface Stmt {
  bind(...v: unknown[]): Stmt;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}
interface DB { prepare(sql: string): Stmt; batch(s: Stmt[]): Promise<unknown> }

export const MARKET_SCHEMA = [
  // done: opened long ago, never sent again
  `CREATE TABLE IF NOT EXISTS mail (
     id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, kind TEXT NOT NULL, sender TEXT NOT NULL, note TEXT NOT NULL,
     data TEXT NOT NULL, at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0, key TEXT)`,
  `CREATE INDEX IF NOT EXISTS mail_user ON mail(user, done, id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS mail_key ON mail(key)`,
  // st: 0 open, 1 done, 2 declined, 3 taken back, 4 run out
  `CREATE TABLE IF NOT EXISTS trades (
     id INTEGER PRIMARY KEY AUTOINCREMENT, a TEXT NOT NULL, b TEXT NOT NULL, give TEXT NOT NULL, want TEXT NOT NULL,
     st INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, key TEXT)`,
  `CREATE INDEX IF NOT EXISTS trades_a ON trades(a, st)`,
  `CREATE INDEX IF NOT EXISTS trades_b ON trades(b, st)`,
];
const KEEP_MS = 90 * 86400_000;
const key = () => crypto.randomUUID();
export class Refusal extends Error {
  constructor(public code: string, public status = 409) {
    super(code);
  }
}

interface MailRow { id: number; kind: MailKind; sender: string; note: string; data: string; at: number }
interface TradeRow { id: number; a: string; b: string; give: string; want: string; st: number; at: number }
const opened = (data: string | undefined): number[] => {
  const m = data ? (JSON.parse(data) as { mail?: unknown }).mail : null;
  return Array.isArray(m) ? m.filter((x): x is number => typeof x === 'number') : [];
};

/** what an account owns right now, and the number of its latest letter (a new one may only be written if that still holds) */
async function state(db: DB, user: string): Promise<{ s: Purse; last: number }> {
  const res = (await db.batch([
    db.prepare('SELECT data FROM saves WHERE user_id = ?').bind(user),
    db.prepare('SELECT id, data FROM mail WHERE user = ? AND done = 0 ORDER BY id').bind(user),
    db.prepare('SELECT COALESCE(MAX(id), 0) AS n FROM mail WHERE user = ?').bind(user),
  ])) as { results: Record<string, unknown>[] }[];
  const data = res[0].results[0]?.data as string | undefined;
  if (!data) throw new Refusal('trade_nosave');
  const d = JSON.parse(data) as Partial<Purse>;
  const s: Purse = { gold: Number(d.gold) || 0, guns: { ...d.guns }, swords: { ...d.swords }, skins: [...(d.skins ?? [])], jobs: [...(d.jobs ?? [])], xmas: { candy: Number(d.xmas?.candy) || 0 } };
  const had = new Set(opened(data));
  for (const m of res[1].results) if (!had.has(m.id as number)) settle(s, JSON.parse(m.data as string));
  return { s, last: res[2].results[0].n as number };
}

const WRITE = 'INSERT INTO mail (user, kind, sender, note, data, at, key) SELECT ?, ?, ?, ?, ?, ?, ?';
const letter = (db: DB, sql: string, user: string, kind: MailKind, sender: string, note: string, m: { give?: Goods; take?: Goods }, k: string | null, ...more: unknown[]) =>
  db.prepare(`${WRITE} ${sql}`).bind(user, kind, sender, note, JSON.stringify({ give: m.give ?? {}, take: m.take ?? {} }), Date.now(), k, ...more);
/** only while nothing else has been written to that account */
const UNTOUCHED = '(SELECT COALESCE(MAX(id), 0) FROM mail WHERE user = ?) = ?';

/** an open offer ends without an exchange: what was put into it goes back */
async function close(db: DB, t: TradeRow, st: 2 | 3 | 4, sender: string) {
  const k = key();
  await db.batch([
    db.prepare('UPDATE trades SET st = ?, key = ? WHERE id = ? AND st = 0').bind(st, k, t.id),
    letter(db, 'WHERE EXISTS (SELECT 1 FROM trades WHERE id = ? AND key = ?)', t.a, 'back', sender, String(st), { give: JSON.parse(t.give) }, null, t.id, k),
  ]);
}

const nameOf = async (db: DB, id: string) => (await db.prepare('SELECT name FROM users WHERE id = ?').bind(id).first<{ name: string }>())?.name ?? id;

export async function inbox(db: DB, user: string): Promise<Inbox> {
  const now = Date.now();
  const old = (await db.prepare('SELECT * FROM trades WHERE st = 0 AND at < ? AND (a = ? OR b = ?)').bind(now - TRADE_DAYS * 86400_000, user, user).all<TradeRow>()).results;
  for (const t of old) await close(db, t, 4, await nameOf(db, t.b));
  // letters opened long ago need not be sent (or remembered) any more
  await db.prepare(`UPDATE mail SET done = 1 WHERE user = ? AND done = 0 AND at < ? AND id IN (SELECT j.value FROM saves s, json_each(s.data, '$.mail') j WHERE s.user_id = ?)`).bind(user, now - KEEP_MS, user).run();
  const [ml, tr] = await Promise.all([
    db.prepare('SELECT id, kind, sender, note, data, at FROM mail WHERE user = ? AND done = 0 ORDER BY id').bind(user).all<MailRow>(),
    db.prepare('SELECT t.*, ua.name AS an, ub.name AS bn FROM trades t JOIN users ua ON ua.id = t.a JOIN users ub ON ub.id = t.b WHERE t.st = 0 AND (t.a = ? OR t.b = ?) ORDER BY t.id DESC').bind(user, user).all<TradeRow & { an: string; bn: string }>(),
  ]);
  return {
    mail: ml.results.map((m): Mail => ({ id: m.id, kind: m.kind, from: m.sender, note: m.note, at: m.at, ...(JSON.parse(m.data) as { give: Goods; take: Goods }) })),
    trades: tr.results.map((t) => ({ id: t.id, mine: t.a === user, who: t.a === user ? t.bn : t.an, give: JSON.parse(t.give), want: JSON.parse(t.want), at: t.at })),
  };
}

const whole = (v: unknown, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(hi, Math.floor(v))) : 0);
/** goods as sent by a game: known things only, each once */
function read(v: unknown, items: number, gold: number, candy = 0): Goods {
  const g = (v ?? {}) as { gold?: unknown; candy?: unknown; items?: unknown }, out: Thing[] = [];
  for (const t of Array.isArray(g.items) ? g.items : []) {
    if (!Array.isArray(t) || !passable(t[0], t[1]) || out.some((o) => o[1] === t[1])) throw new Refusal('bad_input', 400);
    out.push([t[0], t[1], levelled(t[0]) ? whole(t[2], AWAKEN_LV) : 0]);
  }
  if (out.length > items) throw new Refusal('bad_input', 400);
  return { gold: whole(g.gold, gold), ...(candy ? { candy: whole(g.candy, candy) } : {}), items: out };
}
/** the same things at the level they are really owned at */
function held(s: Purse, g: Goods, missing: string, short: string): Goods {
  if ((g.gold ?? 0) > s.gold) throw new Refusal(short);
  return { gold: g.gold, items: g.items!.map(([c, id]): Thing => {
    const lv = ownedAt(s, c, id);
    if (lv < 0) throw new Refusal(missing);
    return [c, id, lv];
  }) };
}
const hasAny = (s: Purse, g: Goods) => g.items!.some(([c, id]) => ownedAt(s, c, id) >= 0);

/** what a friend has that could be asked for */
export const goodsOf = async (db: DB, user: string) => ({ items: thingsOf((await state(db, user)).s) });

export async function offer(db: DB, a: string, b: string, body: { give?: unknown; want?: unknown }) {
  const ask = read(body.want, TRADE_ITEMS, TRADE_GOLD), put = read(body.give, TRADE_ITEMS, TRADE_GOLD);
  if (nothing(ask) && nothing(put)) throw new Refusal('trade_empty');
  const [A, B] = await Promise.all([state(db, a), state(db, b)]);
  const give = held(A.s, put, 'trade_gone', 'trade_short'), want = held(B.s, ask, 'trade_they_gone', 'trade_they_short');
  if (hasAny(A.s, want)) throw new Refusal('trade_have');
  if (hasAny(B.s, give)) throw new Refusal('trade_they_have');
  const n = (await db.prepare('SELECT COUNT(*) AS n FROM trades WHERE a = ? AND st = 0').bind(a).first<{ n: number }>())?.n ?? 0;
  if (n >= TRADE_OPEN) throw new Refusal('trade_many');
  const k = key();
  await db.batch([
    letter(db, `WHERE ${UNTOUCHED}`, a, 'out', await nameOf(db, b), '', { take: give }, k, a, A.last),
    db.prepare('INSERT INTO trades (a, b, give, want, at) SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM mail WHERE key = ?)').bind(a, b, JSON.stringify(give), JSON.stringify(want), Date.now(), k),
  ]);
  if (!(await db.prepare('SELECT 1 FROM mail WHERE key = ?').bind(k).first())) throw new Refusal('trade_again');
}

export async function answer(db: DB, user: string, id: unknown, act: unknown): Promise<string> {
  const t = typeof id === 'number' ? await db.prepare('SELECT * FROM trades WHERE id = ? AND st = 0 AND (a = ? OR b = ?)').bind(id, user, user).first<TradeRow>() : null;
  if (!t) throw new Refusal('trade_over');
  const mine = t.a === user, other = mine ? t.b : t.a;
  if (act === 'cancel' && mine) await close(db, t, 3, await nameOf(db, t.b));
  else if (act === 'decline' && !mine) await close(db, t, 2, await nameOf(db, t.b));
  else if (act === 'accept' && !mine) {
    const [A, B] = await Promise.all([state(db, t.a), state(db, t.b)]);
    const give = JSON.parse(t.give) as Goods, want = held(B.s, JSON.parse(t.want) as Goods, 'trade_gone', 'trade_short');
    if (hasAny(B.s, give)) throw new Refusal('trade_have');
    if (hasAny(A.s, want)) throw new Refusal('trade_they_have');
    const k = key();
    // the receiver's letter goes first: it is only written if the offer still stands and nothing else of theirs has moved
    await db.batch([
      letter(db, `WHERE ${UNTOUCHED} AND EXISTS (SELECT 1 FROM trades WHERE id = ? AND st = 0)`, t.b, 'trade', await nameOf(db, t.a), '', { give, take: want }, k, t.b, B.last, t.id),
      db.prepare('UPDATE trades SET st = 1 WHERE id = ? AND st = 0 AND EXISTS (SELECT 1 FROM mail WHERE key = ?)').bind(t.id, k),
      letter(db, 'WHERE EXISTS (SELECT 1 FROM mail WHERE key = ?)', t.a, 'trade', await nameOf(db, t.b), t.give, { give: want }, null, k),
    ]);
    if (!(await db.prepare('SELECT 1 FROM mail WHERE key = ?').bind(k).first())) throw new Refusal('trade_again');
  } else throw new Refusal('bad_input', 400);
  return other;
}

// ---------------- the developer's gifts ----------------
export const isAdmin = (user: string) => ADMINS.includes(user);
export async function everyone(db: DB) {
  return { users: (await db.prepare('SELECT u.name, u.created, COALESCE(s.updated, 0) AS updated FROM users u LEFT JOIN saves s ON s.user_id = u.id ORDER BY updated DESC LIMIT 1000').all()).results };
}
export async function gift(db: DB, from: string, body: { to?: unknown; goods?: unknown; note?: unknown }) {
  const goods = read(body.goods, GIFT.items, GIFT.gold, GIFT.candy), note = String(body.note ?? '').trim().slice(0, GIFT.note);
  const to = [...new Set((Array.isArray(body.to) ? body.to : []).map((x) => String(x).toLowerCase()))];
  if (nothing(goods)) throw new Refusal('gift_empty');
  if (!to.length || to.length > GIFT.people) throw new Refusal('gift_nobody');
  const known: string[] = [];
  for (let i = 0; i < to.length; i += 50) {
    const part = to.slice(i, i + 50);
    known.push(...(await db.prepare(`SELECT id FROM users WHERE id IN (${part.map(() => '?').join()})`).bind(...part).all<{ id: string }>()).results.map((r) => r.id));
  }
  if (!known.length) throw new Refusal('gift_nobody');
  await db.batch(known.map((u) => letter(db, '', u, 'gift', from, note, { give: goods }, null)));
  return { sent: known.length };
}
export async function giftLog(db: DB) {
  const rows = (await db.prepare(`SELECT m.id, u.name, m.note, m.data, m.at,
      (m.done = 1 OR EXISTS (SELECT 1 FROM saves s, json_each(s.data, '$.mail') j WHERE s.user_id = m.user AND j.value = m.id)) AS got
    FROM mail m JOIN users u ON u.id = m.user WHERE m.kind = 'gift' ORDER BY m.id DESC LIMIT 60`).all<{ id: number; name: string; note: string; data: string; at: number; got: number }>()).results;
  return { gifts: rows.map(({ data, ...r }) => ({ ...r, goods: (JSON.parse(data) as { give: Goods }).give })) };
}
