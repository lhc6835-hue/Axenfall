// The mail: gifts and trades. The server writes letters, this carries each of them out exactly once (net/goods.ts).
import { persist, save } from '../game/save';
import { api, cloud, flush, steady } from './cloud';
import { levelled, ownedAt, settle, type Goods, type Inbox, type Mail, type Thing, type Trade } from './goods';
import { social } from './social';

/** a letter that was just carried out; dup: the things in it that were owned already and came as gold */
export type Opened = Mail & { dup: string[]; paid: number };
export interface Member {
  name: string;
  created: number;
  updated: number;
}
export interface Sent {
  id: number;
  name: string;
  note: string;
  goods: Goods;
  at: number;
  got: number;
}

let free: () => boolean = () => true;
let trades: Trade[] = [];
let held: Mail[] = [];
let owner = '';
let line: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const mail = {
  get trades() {
    return cloud.user === owner ? trades : [];
  },
  /** offers waiting for this player's answer */
  get asks() {
    return this.trades.filter((t) => !t.mine).length;
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => void listeners.delete(f);
  },
  /** look into the mail */
  check: () => queue(() => api('inbox')),
  async goods(name: string) {
    return ((await api(`goods?name=${encodeURIComponent(name)}`)) as unknown as { items: Thing[] }).items;
  },
  offer: (to: string, give: Goods, want: Goods) => queue(async () => {
    await flush();
    const r = await api('trade', post({ to, give, want }));
    social.post([to]);
    return r;
  }),
  answer: (t: Trade, act: 'accept' | 'decline' | 'cancel') => queue(async () => {
    if (act === 'accept') await flush();
    const r = await api('answer', post({ id: t.id, act }));
    social.post([t.who]);
    return r;
  }),
  // ---- the developer's side
  async everyone() {
    return ((await api('users')) as unknown as { users: Member[] }).users;
  },
  async sent() {
    return ((await api('gifts')) as unknown as { gifts: Sent[] }).gifts;
  },
  async gift(to: string[], goods: Goods, note: string) {
    const n = ((await api('gift', post({ to, goods, note }))) as unknown as { sent: number }).sent;
    social.post(to);
    return n;
  },
  carry,
};

/** one request at a time, so an older answer never lands on top of a newer one */
function queue(ask: () => Promise<unknown>): Promise<void> {
  const run = async () => {
    const who = cloud.user;
    if (!who) return;
    const box = (await ask()) as Inbox;
    if (cloud.user !== who) return;
    owner = who;
    trades = box.trades;
    held = box.mail;
    carry();
    listeners.forEach((f) => f());
  };
  const p = line.then(run, run);
  line = p.catch(() => {});
  return p;
}

/** never in the middle of a run, or while it is open which copy of the save counts */
function carry() {
  if (!held.length || cloud.user !== owner || !steady() || !free()) return;
  const had = new Set(save.mail ?? []), last = Math.max(...held.map((m) => m.id)), listed = new Set(held.map((m) => m.id));
  const opened: Opened[] = [];
  for (const m of held) {
    if (had.has(m.id)) continue;
    const dup = (m.give.items ?? []).filter(([c, id, lv]) => ownedAt(save, c, id) >= (levelled(c) ? lv : 0)).map((t) => t[1]);
    opened.push({ ...m, dup, paid: settle(save, m) });
    had.add(m.id);
  }
  held = [];
  if (!opened.length) return;
  // (the server stops listing what was opened long ago; its number need not be kept any longer)
  save.mail = [...had].filter((id) => id > last || listed.has(id));
  persist();
  dispatchEvent(new CustomEvent<Opened[]>('parrycube:mail', { detail: opened }));
}

export function initMail(isFree: () => boolean) {
  free = isFree;
  let was = '';
  const look = () => void mail.check().catch(() => {});
  cloud.subscribe(() => {
    if (!steady()) return;
    if (cloud.user !== was) {
      was = cloud.user;
      look();
    } else carry();
  });
  social.onMail(look);
  // the line to the lobby may be down
  setInterval(() => steady() && document.visibilityState === 'visible' && look(), 5 * 60_000);
  if (steady()) {
    was = cloud.user;
    look();
  }
}
