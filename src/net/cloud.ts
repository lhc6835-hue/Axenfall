// Accounts and cloud saves, talking to the Cloudflare Pages Function in functions/api.
import { letIn } from '../game/xmas';
import { masterKey } from '../game/realms';
import { ADMINS } from './goods';
import { onPersist, persist, progressOf, replaceProgress, save, type Save } from '../game/save';
import { ENHANCE_MAX } from '../game/data';

/**
 * Where the API lives. Served from Cloudflare Pages, the game and the API share an origin and this stays ''.
 * For the GitHub Pages copy, put the Cloudflare Pages address here (e.g. 'https://parry-cube.pages.dev').
 */
export const CLOUD_API: string = 'https://parrycube-api.celesta.workers.dev';

const TOKEN_KEY = 'parrycube_token';
const SYNC_KEY = 'parrycube_sync';

export type CloudStatus = 'off' | 'checking' | 'nodb' | 'out' | 'idle' | 'syncing' | 'error';

interface SyncMeta {
  user: string;
  rev: number;
  at: number;
}

export interface Summary {
  gold: number;
  weapons: number;
  skins: number;
  runs: number;
  bestTime: number;
  updated?: number;
}

export interface ConflictChoice {
  local: Summary;
  cloud: Summary;
  /** resolve with which copy to keep */
  choose: (keep: 'local' | 'cloud') => Promise<void>;
}

const listeners = new Set<() => void>();
let status: CloudStatus = 'checking';
let user = '';
let meta: SyncMeta | null = null;
let dirty = false;
let timer = 0;
let applying = false;
/** puts the choice to the player; false when this is no moment for it (a run is on) */
let onConflict: ((c: ConflictChoice) => boolean) | null = null;
/** the two copies differ and nobody has chosen yet: nothing may be saved over the cloud until then */
let undecided = false;

const base = () => {
  // local development talks to `wrangler pages dev` through the Vite proxy
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return '';
  return CLOUD_API.replace(/\/$/, '');
};
const usable = () => !(location.hostname.endsWith('github.io') && !CLOUD_API);

function store<T>(k: string, v: T | null) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  } catch {
    /* ignore */
  }
}
function read(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
export const token = () => read(TOKEN_KEY);

/**
 * Guns given to one account by hand: hash of the lower-case id -> gun ids. The game hands them over itself as soon
 * as that account is signed in and settled, so neither copy of a save has to be touched, and none can lose them.
 */
const GIFTS: Record<number, string[]> = {
  0x5dbbc7af: ['g_hyeon'],
  0xd55997bc: ['g_hyeon'],
};
/** gold given the same way, once each: the save remembers the key of every purse it has had */
const PURSES: Record<number, [key: string, gold: number][]> = {
  0xc6bb45e9: [['xmas26', 6000]],
};
const nameHash = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
};
/** accounts for which an event is open before its hour, by the same hash */
const TESTERS = [0xd55997bc];
function deliver() {
  if (!user || !meta || undecided || applying) return;
  const who = nameHash(user.toLowerCase());
  const got = (GIFTS[who] ?? []).filter((id) => save.guns[id] === undefined);
  for (const id of got) save.guns[id] = ENHANCE_MAX;
  for (const [key, gold] of PURSES[who] ?? []) {
    if (save.purses?.includes(key)) continue;
    save.purses = [...(save.purses ?? []), key];
    save.gold += gold;
    got.push('gold:' + gold);
  }
  if (!got.length) return;
  persist();
  window.dispatchEvent(new CustomEvent('parrycube:gift', { detail: got }));
}

function set(s: CloudStatus) {
  status = s;
  letIn(!!user && TESTERS.includes(nameHash(user.toLowerCase())));
  masterKey(ADMINS.includes(user));
  if (s === 'idle') deliver();
  listeners.forEach((f) => f());
}

export const cloud = {
  get status() {
    return status;
  },
  get user() {
    return user;
  },
  get lastSync() {
    return meta?.at ?? 0;
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => listeners.delete(f);
  },
  setConflictHandler(f: (c: ConflictChoice) => boolean) {
    onConflict = f;
  },
};

class ApiError extends Error {
  constructor(public code: string, public status: number, public body: Record<string, unknown> = {}) {
    super(code);
  }
}

export async function api(path: string, init: RequestInit = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const t = token();
  if (t) headers.Authorization = `Bearer ${t}`;
  let r: Response;
  try {
    r = await fetch(`${base()}/api/${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } });
  } catch {
    throw new ApiError('network', 0);
  }
  let b: Record<string, unknown> = {};
  try {
    b = await r.json();
  } catch {
    // a static host (no functions) answers with an HTML page
    throw new ApiError('no_server', r.status);
  }
  if (!r.ok) throw new ApiError(String(b.error ?? 'error'), r.status, b);
  return b;
}

export function summarize(s: Partial<Save>, updated?: number): Summary {
  return {
    gold: s.gold ?? 0,
    weapons: Object.keys(s.guns ?? {}).length + Object.keys(s.swords ?? {}).length,
    skins: (s.skins ?? []).length,
    runs: s.runs ?? 0,
    bestTime: s.best?.time ?? 0,
    updated,
  };
}

/** a fresh install with nothing worth keeping */
export function isFresh(s: Save) {
  return s.runs === 0 && Object.keys(s.guns).length <= 1 && Object.keys(s.swords).length <= 1 && s.skins.length <= 1 && (s.jobs ?? []).length <= 1;
}

async function push(force = false) {
  if (!token() || !meta || (undecided && !force)) return;
  window.clearTimeout(timer);
  dirty = false;
  set('syncing');
  try {
    const r = await api('save', { method: 'PUT', body: JSON.stringify({ data: progressOf(save), baseRev: meta.rev }) });
    meta = { user, rev: Number(r.rev), at: Date.now() };
    store(SYNC_KEY, meta);
    set('idle');
  } catch (e) {
    const err = e as ApiError;
    if (err.code === 'conflict' && !force) {
      await reconcile().catch(() => set('error'));
      return;
    }
    if (err.status === 401) return logoutLocal();
    dirty = true;
    set('error');
  }
}

/** signed in, and it is settled which copy of the save counts */
export const steady = () => !!user && !!meta && !undecided && !applying;
/** make sure the server has the save as it is now */
export async function flush() {
  for (let i = 0; i < 50 && status === 'syncing'; i++) await new Promise((r) => setTimeout(r, 100));
  if (dirty) await push();
  if (!steady() || status !== 'idle') throw new ApiError('network', 0);
}

function markDirty() {
  if (applying || !token() || !meta) return;
  dirty = true;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => push(), 1500);
}

/** what a player would miss: the shelves restock by themselves, and what is worn can be put on again */
function substance(s: Partial<Save>) {
  // a copy saved before job mastery existed lacks its fields, which is the same as having learned nothing
  const { shop: _shop, eq: _eq, world: _world, auto: _auto, xmas, ...rest } = progressOf({ mastery: {}, adv: {}, beaten: [], ...s } as Save);
  const sorted = (v: unknown): unknown =>
    Array.isArray(v) ? [...v].sort() : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v;
  // (which difficulty was chosen last is a choice, not progress)
  return JSON.stringify(sorted({ ...rest, xmas: [xmas?.candy ?? 0, !!xmas?.open, xmas?.wins ?? 0].join() }));
}

/** compare the cloud copy with this device and settle on one */
async function reconcile() {
  set('syncing');
  const r = await api('save');
  const cloudData = r.data as Partial<Save> | null;
  // the cloud's revision counts as known only once it is settled which copy stays: until then this
  // device must not be able to save over a copy the player hasn't seen, not even after a reload
  const settled = () => {
    undecided = false;
    meta = { user, rev: Number(r.rev) || 0, at: Date.now() };
    store(SYNC_KEY, meta);
  };
  if (!cloudData) {
    settled();
    return push();
  }
  if (isFresh(save) || !onConflict) {
    settled();
    return adopt(cloudData);
  }
  // the same progress on both sides: nothing to ask
  if (substance(save) === substance({ ...save, ...cloudData })) {
    settled();
    return push();
  }
  undecided = true;
  set('idle');
  onConflict({
    local: summarize(save),
    cloud: summarize(cloudData, Number(r.updated) || 0),
    choose: async (keep) => {
      settled();
      if (keep === 'cloud') adopt(cloudData);
      else await push(true);
    },
  });
}

/** back in the lobby: ask what could not be asked during a run */
export function askAgain() {
  if (undecided) reconcile().catch(() => set('error'));
}

function adopt(data: Partial<Save>) {
  applying = true;
  replaceProgress(data);
  applying = false;
  meta = { user, rev: meta?.rev ?? 0, at: Date.now() };
  store(SYNC_KEY, meta);
  set('idle');
  window.dispatchEvent(new Event('parrycube:progress'));
}

function logoutLocal() {
  store(TOKEN_KEY, null);
  store(SYNC_KEY, null);
  undecided = false;
  user = '';
  meta = null;
  set('out');
}

export async function initCloud() {
  onPersist.push(markDirty);
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && dirty) push();
  });
  if (!usable()) return set('off');
  try {
    if (!token()) {
      // a cheap probe tells us whether the API (and its database) is there at all
      await api('me').catch((e: ApiError) => {
        if (e.status === 401) return;
        throw e;
      });
      return set('out');
    }
    const me = await api('me');
    user = String(me.id);
    const saved = read(SYNC_KEY);
    meta = saved ? (JSON.parse(saved) as SyncMeta) : { user, rev: 0, at: 0 };
    if (meta.user !== user || Number(me.rev) !== meta.rev) await reconcile();
    else set('idle');
  } catch (e) {
    const err = e as ApiError;
    if (err.status === 401) return logoutLocal();
    set(err.code === 'no_database' ? 'nodb' : err.code === 'no_server' ? 'off' : 'error');
  }
}

export interface SwitchInfo {
  mode: 'login' | 'signup';
  /** what this device has now */
  local: Summary;
  /** what the account holds (login only; null when the account has nothing saved yet) */
  account: Summary | null;
}

/**
 * Sign in or sign up, then make this device follow the account: a new account starts from scratch,
 * an existing one replaces whatever this device had with its saved progress. When the device has
 * progress of its own, `confirm` is asked first; declining signs straight back out.
 */
export async function signIn(mode: 'login' | 'signup', id: string, pw: string, confirm: (info: SwitchInfo) => Promise<boolean>) {
  const r = await api(mode, { method: 'POST', body: JSON.stringify({ id, pw }) });
  store(TOKEN_KEY, String(r.token));
  let cloudData: Partial<Save> | null = null;
  let rev = 0;
  let updated = 0;
  try {
    if (mode === 'login') {
      const sv = await api('save');
      cloudData = (sv.data as Partial<Save> | null) ?? null;
      rev = Number(sv.rev) || 0;
      updated = Number(sv.updated) || 0;
    }
    if (!isFresh(save)) {
      const ok = await confirm({ mode, local: summarize(save), account: cloudData ? summarize(cloudData, updated) : null });
      if (!ok) throw new ApiError('cancelled', 0);
    }
  } catch (e) {
    // back out cleanly: this device keeps what it had
    try {
      await api('logout', { method: 'POST' });
    } catch {
      /* the token is dropped locally either way */
    }
    store(TOKEN_KEY, null);
    throw e;
  }
  user = String(r.id);
  undecided = false;
  meta = { user, rev, at: Date.now() };
  store(SYNC_KEY, meta);
  if (cloudData) {
    adopt(cloudData);
    return 'loaded' as const;
  }
  // a brand-new account (or one with nothing saved): a clean start, saved to the account at once
  applying = true;
  replaceProgress({});
  applying = false;
  window.dispatchEvent(new Event('parrycube:progress'));
  await push(true);
  return 'fresh' as const;
}

export async function signOut() {
  if (dirty) await push();
  try {
    await api('logout', { method: 'POST' });
  } catch {
    /* the token is dropped locally either way */
  }
  logoutLocal();
}

export async function syncNow() {
  if (!token()) return;
  if (dirty) return push();
  return reconcile();
}

export function errorText(e: unknown) {
  const code = (e as ApiError)?.code ?? 'error';
  return (
    {
      bad_id: '아이디는 영문·숫자·밑줄 3~16자입니다',
      bad_pw: '비밀번호는 6~64자입니다',
      bad_input: '입력한 내용을 다시 확인하세요',
      id_taken: '이미 사용 중인 아이디입니다',
      bad_login: '아이디나 비밀번호가 맞지 않습니다',
      locked: '로그인을 너무 많이 시도했습니다. 1분 뒤에 다시 해 보세요',
      network: '서버에 연결할 수 없습니다',
      cancelled: '취소했습니다. 이 기기의 진행은 그대로입니다',
      no_server: '아직 서버에 연결되지 않았습니다',
      no_user: '그런 아이디가 없습니다',
      friend_self: '자신에게는 신청할 수 없습니다',
      friend_full: '친구는 50명까지 추가할 수 있습니다',
      friend_full_other: '상대의 친구 목록이 가득 찼습니다',
      friend_asked_many: '보낸 신청이 너무 많습니다. 기다리거나 취소하세요',
      friend_later: '지금은 신청할 수 없습니다. 하루 뒤에 다시 시도하세요',
      friend_gone: '이미 사라진 신청입니다',
      trade_friends: '친구끼리만 거래할 수 있습니다',
      trade_nosave: '상대에게 저장된 진행이 없습니다',
      trade_empty: '주거나 받을 것을 고르세요',
      trade_gone: '내게 없는 아이템이 있습니다',
      trade_short: '골드가 모자랍니다',
      trade_they_gone: '상대에게 이제 없는 아이템이 있습니다',
      trade_they_short: '상대의 골드가 모자랍니다',
      trade_have: '받을 아이템 중에 이미 가진 것이 있습니다',
      trade_they_have: '줄 아이템 중에 상대가 이미 가진 것이 있습니다',
      trade_many: '제안은 10개까지 열어 둘 수 있습니다',
      trade_again: '방금 다른 거래가 있었습니다. 다시 시도하세요',
      trade_over: '이미 끝난 제안입니다',
      gift_empty: '보낼 것을 고르세요',
      gift_nobody: '받을 사람을 고르세요',
      not_allowed: '개발자 계정만 할 수 있습니다',
      no_database: '서버를 점검하고 있습니다. 잠시 뒤에 다시 해 보세요',
    } as Record<string, string>
  )[code] ?? '문제가 생겼습니다. 잠시 뒤에 다시 해 보세요';
}

// ---------------- ranking ----------------
/** the stage's number, then alone (s) or together (c) */
export type Board = `${number}${'s' | 'c'}`;
export interface RankRow {
  rank: number;
  name: string;
  score: number;
  time: number;
  kills: number;
  level: number;
  perfects: number;
  won: number;
  gun: string;
  sword: string;
  skin: string;
  updated: number;
}
export interface RankList {
  top: RankRow[];
  me: RankRow | null;
  total: number;
}
export interface ScoreReport {
  world: number;
  coop: boolean;
  time: number;
  kills: number;
  level: number;
  perfects: number;
  won: boolean;
  gun: string;
  sword: string;
  skin: string;
}
export interface ScoreResult {
  score: number;
  best: number;
  rank: number;
  improved: boolean;
}

/** the same formula the server ranks by (functions/api scoreOf) */
export const scoreOf = (r: { time: number; kills: number; level: number; perfects: number; won: boolean }) =>
  Math.floor(r.time) * 10 + r.kills * 3 + r.perfects * 20 + r.level * 15 + (r.won ? 5000 : 0);

export const rankingUsable = () => usable() && status !== 'off' && status !== 'nodb';

export async function fetchRanking(board: Board): Promise<RankList> {
  const b = await api(`rank?board=${board}`);
  return b as unknown as RankList;
}

/** record a finished run; resolves null for guests or when the server can't be reached */
export async function submitScore(r: ScoreReport): Promise<ScoreResult | null> {
  if (!user || !rankingUsable()) return null;
  try {
    return (await api('score', { method: 'POST', body: JSON.stringify(r) })) as unknown as ScoreResult;
  } catch {
    return null;
  }
}
