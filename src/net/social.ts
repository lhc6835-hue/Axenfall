// The client's side of the lobby: who is online, the friend lists, and invitations to a room.
import { api, cloud, token } from './cloud';
import { mpBase } from './coop/link';
import { NO_TEXT, LOG_MAX, type Said } from './talk';
import { BEAT, BEAT_BACK, BEAT_MS, type Here, type Lists, type LobbyC, type LobbyS, type Seen, type Where } from './lobby';

export type Rel = 'self' | 'friend' | 'in' | 'out' | 'none';
export type FriendAct = 'add' | 'accept' | 'decline' | 'cancel' | 'remove';
export interface Profile {
  name: string;
  created: number;
  best: { board: string; score: number; time: number; kills: number; level: number; won: number }[];
  wears: { gun: string; gunLvl: number; sword: string; swordLvl: number; skin: string; job: string; path: number; cleared: number } | null;
  rel: Rel;
}
export interface Invite {
  from: string;
  room: string;
  world: number;
  until: number;
}
export interface SocialHooks {
  invited(v: Invite): void;
  notice(text: string): void;
}

/** an invitation is good for this long */
const INVITE_MS = 120_000;
let ws: WebSocket | null = null;
let hooks: SocialHooks | null = null;
let here: Where = { s: 0 };
let online = 0, playing = 0;
/** the open chat, and who is here while its window is open */
let log: Said[] = [];
let crowd: { l: Here[]; g: [number, number]; more: number } | null = null;
let open = false;
let refused: () => void = () => {};
/** people whose messages this player does not want to see (kept on this device) */
const BLOCK_KEY = 'parrycube_blocked';
const blocked = new Set<string>((() => {
  try {
    return JSON.parse(localStorage.getItem(BLOCK_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
})());
let lists: Lists | null = null;
let seen: Seen = {};
let tries = 0, asked = 0, retry = 0;
/** whose account the lobby was last told about */
let toldUser: string | null = null;
let mailed: () => void = () => {};
const waiting = new Map<number, (s: Seen | null) => void>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
const up = () => ws?.readyState === 1;
const low = (s: string) => s.toLowerCase();

export const social = {
  /** how many are online right now, or 0 when the lobby can't be reached */
  get online() {
    return up() ? online : 0;
  },
  /** how many of them are in a fight */
  get playing() {
    return up() ? playing : 0;
  },
  get up() {
    return up();
  },
  get log() {
    return blocked.size ? log.filter((m) => !blocked.has(low(m.n))) : log;
  },
  get here() {
    return up() ? crowd : null;
  },
  /** the chat window opens or closes */
  plaza(on: boolean) {
    open = on;
    if (!on) crowd = null;
    say({ k: on ? 'in' : 'out' });
  },
  talk(x: string) {
    if (up()) say({ k: 'chat', x });
    else {
      hooks?.notice('접속 서버에 연결할 수 없습니다');
      refused();
    }
  },
  /** called when a message was not taken */
  onRefused(f: () => void) {
    refused = f;
  },
  isBlocked: (name: string) => blocked.has(low(name)),
  block(name: string, on: boolean) {
    if (on) blocked.add(low(name));
    else blocked.delete(low(name));
    try {
      localStorage.setItem(BLOCK_KEY, JSON.stringify([...blocked]));
    } catch {
      /* for this visit only */
    }
    changed();
  },
  /** the developer's two */
  unsay(i: number) {
    say({ k: 'del', i });
  },
  hush(name: string, h: number) {
    say({ k: 'hush', to: name, h });
  },
  get lists() {
    return cloud.user ? lists : null;
  },
  /** where someone in the lists is; undefined: unknown */
  at(name: string): Seen[string] | undefined {
    return up() ? seen[low(name)] : undefined;
  },
  get friendsOnline() {
    return up() ? (this.lists?.friends ?? []).filter((n) => seen[low(n)]?.at).length : 0;
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** where this player is; said only when it changes */
  tell(at: Where) {
    if (at.s === here.s && at.w === here.w && at.r === here.r) return;
    here = at;
    say({ k: 'at', at });
  },
  /** ask after people who may not be friends; null: the lobby can't be reached */
  who(names: string[]): Promise<Seen | null> {
    if (!up()) return Promise.resolve(null);
    const q = ++asked;
    return new Promise((res) => {
      waiting.set(q, res);
      say({ k: 'who', q, names });
      setTimeout(() => waiting.delete(q) && res(null), 5000);
    });
  },
  async profile(name: string) {
    return (await api(`user?name=${encodeURIComponent(name)}`)) as unknown as Profile;
  },
  async act(name: string, act: FriendAct) {
    const before = lists;
    lists = (await api('friend', { method: 'POST', body: JSON.stringify({ name, act }) })) as unknown as Lists;
    // the other one hears of it, except of what would only hurt
    greet(act === 'decline' ? undefined : name);
    changed();
    return { before, now: lists };
  },
  /** the lists, straight from the account server (the lobby brings them too) */
  async refresh() {
    if (!cloud.user) return;
    lists = (await api('friends')) as unknown as Lists;
    changed();
  },
  invite(name: string, room: string, world: number) {
    if (!up()) return hooks?.notice('접속 서버에 연결할 수 없습니다');
    say({ k: 'inv', to: name, r: room, w: world });
  },
  /** these people have mail */
  post(names: string[]) {
    say({ k: 'mail', to: names.map(low) });
  },
  /** called when this player may have mail */
  onMail(f: () => void) {
    mailed = f;
  },
  refuse(name: string) {
    say({ k: 'no', to: name });
  },
};

function say(m: LobbyC) {
  if (up()) ws!.send(JSON.stringify(m));
}
function greet(poke?: string) {
  toldUser = cloud.user;
  const t = cloud.user ? token() : null;
  say({ k: 'hi', ...(t ? { token: t } : {}), at: here, c: 1, ...(poke ? { poke } : {}) });
  if (open) say({ k: 'in' });
}

function heard(m: LobbyS) {
  switch (m.k) {
    case 'hi': {
      online = m.n;
      const old = lists;
      if (m.me && low(m.me.id) === low(cloud.user)) {
        lists = m.me;
        // told once, when it happens; what was waiting at launch shows as a mark on the button
        if (old) {
          for (const n of lists.in) if (!old.in.includes(n) && !old.friends.includes(n)) hooks?.notice(`${n}님이 친구 신청을 보냈습니다`);
          for (const n of lists.friends) if (old.out.includes(n)) hooks?.notice(`${n}님과 친구가 되었습니다`);
        }
      } else if (!m.me) lists = null;
      seen = m.s;
      // something may have come while the line was down
      if (m.me) mailed();
      break;
    }
    case 'mail':
      return mailed();
    case 'n':
      online = m.n;
      playing = m.p ?? 0;
      break;
    case 'ppl':
      crowd = m;
      break;
    case 'log':
      log = m.l;
      break;
    case 'msg':
      log = [...log.filter((q) => q.i !== m.m.i), m.m].slice(-LOG_MAX);
      break;
    case 'del':
      log = log.filter((q) => q.i !== m.i);
      break;
    case 'chno':
      if (NO_TEXT[m.y]) hooks?.notice(NO_TEXT[m.y]);
      return refused();
    case 'hushed':
      return hooks?.notice(m.h ? `${m.to}님의 채팅을 ${m.h}시간 동안 막았습니다` : `${m.to}님이 다시 채팅할 수 있습니다`);
    case 'st':
      seen = { ...seen, ...m.s };
      break;
    case 'who': {
      const f = waiting.get(m.q);
      waiting.delete(m.q);
      f?.(m.s);
      return;
    }
    case 'fr':
      return greet();
    case 'inv':
      return hooks?.invited({ from: m.from, room: m.r, world: m.w, until: Date.now() + INVITE_MS });
    case 'sent': {
      const name = lists?.friends.find((n) => low(n) === m.to) ?? m.to;
      return hooks?.notice(m.ok ? `${name}님에게 초대를 보냈습니다` : `${name}님은 지금 접속해 있지 않습니다`);
    }
    case 'no':
      return hooks?.notice(`${m.from}님이 초대를 거절했습니다`);
  }
  changed();
}

function connect() {
  clearTimeout(retry);
  if (ws && ws.readyState < 2) return;
  const s = new WebSocket(`${mpBase()}/ws/lobby`);
  ws = s;
  s.onopen = () => {
    tries = 0;
    greet();
  };
  s.onmessage = (e) => {
    if (ws !== s || e.data === BEAT_BACK) return;
    try {
      heard(JSON.parse(String(e.data)) as LobbyS);
    } catch {
      /* not ours */
    }
  };
  s.onclose = () => {
    if (ws !== s) return;
    waiting.forEach((f) => f(null));
    waiting.clear();
    changed();
    // back off, so that a server that is down is not hammered by everyone at once
    retry = window.setTimeout(connect, Math.min(60_000, 2000 * 2 ** tries++) * (0.7 + Math.random() * 0.6));
  };
}

export function initSocial(h: SocialHooks) {
  hooks = h;
  cloud.subscribe(() => {
    if (cloud.status === 'checking' || cloud.user === toldUser) return;
    lists = null;
    seen = {};
    if (up()) greet();
    changed();
  });
  setInterval(() => up() && ws!.send(BEAT), BEAT_MS);
  // a phone that was put away comes back without its line
  addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || up()) return;
    tries = 0;
    connect();
  });
  connect();
}
