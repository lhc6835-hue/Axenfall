// One lobby for everyone (idFromName("main")). Every open game keeps a socket here; the object sleeps between
// messages (WebSocket hibernation), so all it knows about a socket is attached to that socket.
import { BEAT, BEAT_BACK, GONE_MS, ID_OK, type Lists, type LobbyC, type Here, type LobbyS, type Seen, type Where } from '../../src/net/lobby';
import { validCode } from '../../src/net/coop/room';
import { LOG_MAX, SAY_GAP, SAY_MANY, SAY_SPAN, hasLink, mask, tidy, type No, type Said } from '../../src/net/talk';

interface Tag {
  /** account id (lower case) and the name as written; '' for a guest */
  id: string;
  name: string;
  at: Where;
  /** friends' ids */
  f: string[];
  /** last heard from (beats are kept apart by the runtime) */
  t: number;
  admin?: boolean;
  /** knows the chat; has its window open */
  c?: 1;
  o?: 1;
}
/** names told in one list of who is here */
const HERE_MAX = 120;

const clean = (v: unknown): Where => {
  const a = (v ?? {}) as Partial<Where>;
  const s = a.s === 1 || a.s === 2 || a.s === 3 ? a.s : 0;
  const out: Where = { s };
  if (s && Number.isInteger(a.w)) out.w = Math.max(1, Math.min(99, a.w!));
  if (s === 3 && typeof a.r === 'string' && validCode(a.r)) out.r = a.r;
  return out;
};
/** a stranger learns that someone is here and what they do, not how to walk into their room */
const outside = (a: Where): Where => (a.s === 3 ? { s: 3, w: a.w } : a);

export class Lobby {
  /** messages in the current ten seconds, per socket (forgotten while asleep, which is fine) */
  private talk = new Map<WebSocket, { from: number; n: number }>();
  private told = '';
  private log: Said[] | null = null;
  /** per account: when it last spoke, and what */
  private spoke = new Map<string, { at: number[]; x: string }>();

  constructor(private state: DurableObjectState, private env: { API: Fetcher }) {
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair(BEAT, BEAT_BACK));
  }

  async fetch(): Promise<Response> {
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ id: '', name: '', at: { s: 0 }, f: [], t: Date.now() } satisfies Tag);
    if (!(await this.state.storage.getAlarm())) await this.state.storage.setAlarm(Date.now() + 60_000);
    return new Response(null, { status: 101, webSocket: client });
  }

  private tag(ws: WebSocket) {
    return ws.deserializeAttachment() as Tag;
  }
  private say(ws: WebSocket, m: LobbyS) {
    try {
      ws.send(JSON.stringify(m));
    } catch {
      /* gone */
    }
  }
  private live(but?: WebSocket): [WebSocket, Tag][] {
    const now = Date.now();
    return this.state
      .getWebSockets()
      .filter((ws) => ws !== but && ws.readyState === 1)
      .map((ws): [WebSocket, Tag] => [ws, this.tag(ws)])
      .filter(([ws, t]) => now - Math.max(t.t, this.state.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0) < GONE_MS);
  }
  private of(id: string, but?: WebSocket) {
    return this.live(but).filter(([, t]) => t.id === id);
  }
  /** where an account is: of several open games, the one that is busiest */
  private at(id: string, but?: WebSocket): Where | null {
    const rank = [0, 1, 3, 2];
    return this.of(id, but).reduce<Where | null>((best, [, t]) => (!best || rank[t.at.s] > rank[best.s] ? t.at : best), null);
  }
  private async seen(ids: string[], friends: string[]): Promise<Seen> {
    const out: Seen = {};
    for (const id of ids) {
      const at = this.at(id), close = friends.includes(id);
      out[id] = { at: at && !close ? outside(at) : at };
      if (!at && close) out[id].seen = await this.state.storage.get<number>('seen:' + id);
    }
    return out;
  }

  /** accounts and guests, each once */
  private count(but?: WebSocket) {
    const all = this.live(but), n = new Set(all.map(([, t], i) => t.id || i)).size;
    const p = new Set(all.flatMap(([, t], i) => (t.at.s === 1 || t.at.s === 2 ? [t.id || i] : []))).size;
    if (`${n}/${p}` !== this.told) for (const [ws] of all) this.say(ws, { k: 'n', n, p });
    this.told = `${n}/${p}`;
    this.people(all);
    return n;
  }
  /** who is here, for those who have the window open */
  private people(all: [WebSocket, Tag][], only?: WebSocket) {
    const to = only ? [only] : all.filter(([, t]) => t.o).map(([ws]) => ws);
    if (!to.length) return;
    const rank = [0, 2, 3, 1], by = new Map<string, Here>(), g: [number, number] = [0, 0];
    for (const [, t] of all) {
      if (!t.id) g[t.at.s === 1 || t.at.s === 2 ? 1 : 0]++;
      else if (!(rank[by.get(t.id)?.[1] ?? 0] > rank[t.at.s])) by.set(t.id, t.at.w ? [t.name, t.at.s, t.at.w] : [t.name, t.at.s]);
    }
    const l = [...by.values()].sort((a, b) => rank[b[1]] - rank[a[1]] || a[0].localeCompare(b[0]));
    const m: LobbyS = { k: 'ppl', l: l.slice(0, HERE_MAX), g, more: Math.max(0, l.length - HERE_MAX) };
    for (const ws of to) this.say(ws, m);
  }
  private async said() {
    return (this.log ??= (await this.state.storage.get<Said[]>('chat')) ?? []);
  }
  /** a message for everyone; answers why not, when it is not taken */
  private async chat(me: Tag, raw: unknown): Promise<No | null> {
    if (!me.id) return 'login';
    const x = tidy(raw), now = Date.now();
    if (!x) return 'empty';
    if (!me.admin && hasLink(x)) return 'link';
    if (((await this.state.storage.get<number>('hush:' + me.id)) ?? 0) > now) return 'hush';
    const log = await this.said(), was = this.spoke.get(me.id) ?? { at: [], x: '' };
    was.at = was.at.filter((t) => now - t < SAY_SPAN);
    if (now - (was.at.at(-1) ?? 0) < SAY_GAP || was.at.length >= SAY_MANY) return 'fast';
    if (x === was.x && was.at.length) return 'same';
    was.at.push(now);
    was.x = x;
    if (this.spoke.size > 500) this.spoke.clear();
    this.spoke.set(me.id, was);
    const m: Said = { i: Math.max(now, (log.at(-1)?.i ?? 0) + 1), n: me.name, x: mask(x), t: now, ...(me.admin ? { a: 1 as const } : {}) };
    log.push(m);
    log.splice(0, log.length - LOG_MAX);
    await this.state.storage.put('chat', log);
    for (const [ws, t] of this.live()) if (t.c) this.say(ws, { k: 'msg', m });
    return null;
  }
  /** tell an account's friends where it is now */
  private async spread(id: string, but?: WebSocket) {
    if (!id) return;
    const at = this.at(id, but);
    if (!at) await this.state.storage.put('seen:' + id, Date.now());
    const s: Seen = { [id]: at ? { at } : { at, seen: Date.now() } };
    for (const [ws, t] of this.live(but)) if (t.f.includes(id)) this.say(ws, { k: 'st', s });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const now = Date.now();
    let t = this.talk.get(ws);
    if (!t || now - t.from > 10_000) this.talk.set(ws, (t = { from: now, n: 0 }));
    if (++t.n > 40) return ws.close(4008, 'too many');
    if (typeof raw !== 'string' || raw.length > 4096) return;
    let m: LobbyC;
    try {
      m = JSON.parse(raw) as LobbyC;
    } catch {
      return;
    }
    const me = this.tag(ws);
    me.t = now;
    switch (m?.k) {
      case 'hi': {
        const was = me.id;
        let lists: Lists | null = null;
        if (typeof m.token === 'string' && /^[A-Za-z0-9_-]{20,200}$/.test(m.token)) {
          const r = await this.env.API.fetch('https://api/api/friends', { headers: { Authorization: `Bearer ${m.token}` } }).catch(() => null);
          if (r?.ok) lists = (await r.json()) as Lists;
          // the account server is out of reach: whoever this was, they still are
          else if (was && r?.status !== 401) return;
        }
        me.id = lists ? lists.id.toLowerCase() : '';
        me.name = lists ? lists.id : '';
        me.f = lists ? lists.friends.map((x) => x.toLowerCase()) : [];
        me.admin = !!lists?.admin;
        me.at = clean(m.at);
        if (m.c) me.c = 1;
        ws.serializeAttachment(me);
        if (was && was !== me.id) await this.spread(was);
        const n = this.count();
        const about = lists ? [...me.f, ...lists.in.map((x) => x.toLowerCase())] : [];
        this.say(ws, { k: 'hi', n, me: lists, s: await this.seen(about, me.f) });
        if (me.c) {
          this.say(ws, { k: 'n', n, p: Number(this.told.split('/')[1]) });
          this.say(ws, { k: 'log', l: await this.said() });
        }
        await this.spread(me.id);
        if (me.id && typeof m.poke === 'string') for (const [o] of this.of(m.poke.toLowerCase())) this.say(o, { k: 'fr' });
        return;
      }
      case 'at':
        me.at = clean(m.at);
        ws.serializeAttachment(me);
        this.count();
        return this.spread(me.id);
      case 'who': {
        if (!Array.isArray(m.names)) return;
        const ids = m.names.slice(0, 50).map((x) => String(x).toLowerCase()).filter((x) => ID_OK.test(x));
        return this.say(ws, { k: 'who', q: Number(m.q) || 0, s: await this.seen(ids, me.id ? [...me.f, me.id] : []) });
      }
      case 'in':
      case 'out':
        if (m.k === 'in') me.o = 1;
        else delete me.o;
        ws.serializeAttachment(me);
        if (me.o) this.people(this.live(), ws);
        return;
      case 'chat': {
        const y = await this.chat(me, m.x);
        if (y) this.say(ws, { k: 'chno', y });
        return;
      }
      case 'del': {
        const log = await this.said(), at = log.findIndex((q) => q.i === m.i);
        if (!me.admin || at < 0) return;
        log.splice(at, 1);
        await this.state.storage.put('chat', log);
        for (const [o, t] of this.live()) if (t.c) this.say(o, { k: 'del', i: m.i });
        return;
      }
      case 'hush': {
        const to = String(m.to).toLowerCase(), h = Math.max(0, Math.min(24 * 30, Number(m.h) || 0));
        if (!me.admin || !ID_OK.test(to) || to === me.id) return;
        if (h) await this.state.storage.put('hush:' + to, now + h * 3_600_000);
        else await this.state.storage.delete('hush:' + to);
        return this.say(ws, { k: 'hushed', to, h });
      }
      case 'mail': {
        if (!me.id || !Array.isArray(m.to)) return;
        const to = new Set(m.to.slice(0, 200).map((x) => String(x).toLowerCase()).filter((x) => me.admin || me.f.includes(x)));
        for (const [o, t] of this.live()) if (to.has(t.id)) this.say(o, { k: 'mail' });
        return;
      }
      case 'inv':
      case 'no': {
        // only between friends
        const to = String(m.to).toLowerCase();
        if (!me.id || !me.f.includes(to)) return;
        const them = this.of(to);
        if (m.k === 'no') {
          for (const [o] of them) this.say(o, { k: 'no', from: me.name });
          return;
        }
        if (!validCode(String(m.r)) || !Number.isInteger(m.w)) return;
        for (const [o] of them) this.say(o, { k: 'inv', from: me.name, r: m.r, w: m.w });
        return this.say(ws, { k: 'sent', to, ok: them.length > 0 });
      }
    }
  }

  private async bye(ws: WebSocket) {
    this.talk.delete(ws);
    const { id } = this.tag(ws);
    this.count(ws);
    if (id) await this.spread(id, ws);
  }
  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      /* closed already */
    }
    await this.bye(ws);
  }
  async webSocketError(ws: WebSocket) {
    await this.bye(ws);
  }

  /** once a minute while anyone is here: let go of sockets that went quiet without saying goodbye */
  async alarm() {
    const live = new Set(this.live().map(([ws]) => ws));
    for (const ws of this.state.getWebSockets()) {
      if (live.has(ws)) continue;
      try {
        ws.close(4001, 'quiet');
      } catch {
        /* gone */
      }
      await this.bye(ws);
    }
    if (live.size) await this.state.storage.setAlarm(Date.now() + 60_000);
  }
}
