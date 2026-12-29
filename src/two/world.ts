// Parry Cube II, first try-out: the rules.
// Bat a blow away and its weapon is yours. It snaps on as a block, and the body is all the health there is:
// every hit knocks blocks off. Three of a kind become one large one. Every fifth floor a boss, whose own weapon can be torn off.
import { FX, PK } from '../game/fx';
import { TAU, angDiff, clamp, ease, lerp, mix, rand } from '../engine/math';
import { ARMS, COMMON, might, nameOf, sizeOf, type Kind } from './arms';
import { Fort, S, type Cell } from './fort';
import { Boss } from './boss';
import { Team } from './team';

/** seconds a press keeps batting, the part of it that counts as perfect, and how late one may be */
export const WIN = 0.24, PERFECT = 0.1, GRACE = 0.07;
/** the weapon flashes this long before it lands: press on the flash */
export const CUE = 0.27;
/** no more blocks than this: what is too much goes into the others */
export const CAP = 24;
/** what a blow costs: the share of the body it knocks off (and what every floor adds), how much of that breaks, seconds the rest lies about */
export const HARD = { a: 0.1, b: 0.04, gone: 0.3, lie: 6.5, grow: 1.5, crowd: 2 };
export const RED = 0xff3a5a, VIOLET = 0xb050ff, GOLD = 0xffc83c;

export interface Keep { kind: Kind; g: number; lv: number }
export interface Ctl { x: number; y: number; parry: boolean; dash: boolean; merge: boolean }
export interface Foe {
  kind: Kind; g: number; c: number; x: number; y: number; vx: number; vy: number; kx: number; ky: number; a: number; s: number; hp: number;
  st: 'walk' | 'wind' | 'hit' | 'rest' | 'stun'; t: number; wind: number; cued: boolean; left: number; white: number; hot: number; sw: number; kick: number;
  robbed: boolean; dead: boolean; rare: number; turn: number; lesson?: boolean;
  /** how many blows it has started */
  no: number;
}
export interface Shot { x: number; y: number; vx: number; vy: number; kind: Kind; c: number; z: number; dmg: number; life: number; pierce: number; r: number; foe: Foe | null; gun: Cell | null; hostile: boolean; seen: Set<object> }
export interface Loot { x: number; y: number; z: number; vx: number; vy: number; vz: number; kind: Kind; g: number; lv: number; t: number; a: number; c: number }
export interface Fly { kind: Kind; g: number; lv: number; x0: number; y0: number; a0: number; t: number; dur: number; dir: number; up: number; big: boolean; x: number; y: number; a: number }
export interface Fuse { kind: Kind; g: number; lv: number; from: [number, number][]; t: number; dur: number }
export interface Cut { x: number; y: number; r: number; a0: number; a1: number; w: number; c: number; t: number; d: number; head?: number; f?: Fort; q?: Cell }
export interface Star { x: number; y: number; s: number; t: number; d: number; a: number; c: number }
export interface Target { x: number; y: number; s: number; foe?: Foe; boss?: Boss }
export interface Blow { x: number; y: number; power: number; t: number; foe?: Foe | null; gun?: Cell | null; boss?: Boss; violet?: boolean; sweep?: boolean }
export interface Word { text: string; x: number; y: number; t: number; d: number; size: number; c: string }

const WANT: Record<string, number> = { axe: 5, blade: 34, spear: 20, gun: 76, twin: 82, cannon: 100, laser: 108 };
const WIND: Record<string, number> = { axe: 0.72, blade: 0.62, spear: 0.68, gun: 0.72, twin: 0.74, cannon: 0.86, laser: 0.95 };
const REACH: Record<string, number> = { axe: 21, blade: 12, spear: 26 };

export class World {
  fx = new FX();
  t = 0; clock = 0;
  me = new Fort(0, 0, GOLD);
  vx = 0; vy = 0; fx0 = 0;
  hearts = 3;
  foes: Foe[] = []; shots: Shot[] = []; loot: Loot[] = []; flies: Fly[] = []; fuses: Fuse[] = [];
  cuts: Cut[] = []; stars: Star[] = []; words: Word[] = []; late: Blow[] = [];
  boss: Boss | null = null;
  team = new Team(this);
  floor = 1; kills = 0; need = 8; banner = 0; bannerText = '';
  parryT = 99; parryCd = 0; pulse = 0;
  /** hammering the button does not pay: a press that comes before the last one is over, or after one that met nothing, makes the window shorter */
  rush = 0; private win = WIN; private met = true; private idle = 9;
  dashT = 0; dashCd = 0; dashX = 1; dashY = 0;
  safe = 0;
  /** hit-stop and slow motion */
  slow = 1; slowT = 0;
  shake = 0; flash = 0; gray = 0; hurtK = 0;
  spawnT = 1.2; count = 0; lastWind = 0;
  steals = 0; perfects = 0; best: Keep[] = [];
  dead = false; deadT = 0;
  view = { w: 360, h: 208 };
  /** the first two lessons: 0 the axe, 1 the bullet, 2 done */
  lesson = 2; ask: '' | 'melee' | 'shot' = ''; private asked = false;
  tips = new Set<string>();
  tip = ''; tipT = 0;
  sounds: [string, number][] = [];
  private lastSound: Record<string, number> = {};
  private aims: Target[] = [];

  constructor(start: Keep[] = [], learned = true, floor = 1) {
    for (const k of start) this.me.add(k.kind, k.g, k.lv, true).t = 9;
    for (const k of start) this.remember(k);
    if (!learned) { this.lesson = 0; this.spawnT = 0.7; }
    this.floor = floor; this.need = Math.min(26, 6 + floor * 2);
    if (floor > 2) this.team.join(true);
    if (floor > 5) this.team.join(true);
    if (learned) this.say2(`${floor}층`);
  }

  // ---------------- small helpers ----------------
  say(f: string, v = 1, gap = 0.03) { if (this.t - (this.lastSound[f] ?? -9) < gap) return; this.lastSound[f] = this.t; this.sounds.push([f, v]); }
  say2(text: string) { this.banner = 1.8; this.bannerText = text; }
  tell(id: string, text: string, once = true) { if (once && this.tips.has(id)) return; this.tips.add(id); this.tip = text; this.tipT = 4.2; }
  word(text: string, x: number, y: number, size = 10, c = '#ffffff', d = 0.9) { this.words.push({ text, x, y, t: 0, d, size, c }); }
  stop(k: number, s: number) { if (s >= this.slowT || k < this.slow) { this.slow = k; this.slowT = Math.max(this.slowT, s); } }
  quake(k: number) { this.shake = Math.max(this.shake, k); }
  remember(k: Keep) {
    // the best one of every kind
    const had = this.best.find((b) => b.kind === k.kind);
    if (!had) this.best.push({ ...k }); else if (k.lv > had.lv) { had.g = k.g; had.lv = k.lv; }
    this.best.sort((a, b) => b.lv - a.lv);
  }
  /** the block of mine that is closest, and how far its edge is */
  near(x: number, y: number, f = this.team.robot ?? this.me): [number, number, number, Cell] {
    let b = f.cells[0], d = 1e9, X = 0, Y = 0;
    for (const q of f.cells) { const [cx, cy] = f.pos(q), k = Math.max(Math.abs(cx - x), Math.abs(cy - y)) * 0.6 + Math.hypot(cx - x, cy - y) * 0.4; if (k < d) { d = k; b = q; X = cx; Y = cy; } }
    return [X, Y, d - S / 2, b];
  }
  inView(x: number, y: number, m = 0) { return Math.abs(x - this.me.x) < this.view.w / 2 - m && Math.abs(y - this.me.y) < this.view.h / 2 - m; }
  get size() { return 8 + Math.sqrt(this.me.cells.length) * 5; }

  // ---------------- the parry ----------------
  private press() {
    const more = this.parryCd > 0 || !this.met;
    if (more) this.rush = Math.min(3, this.rush + 1);
    this.idle = 0;
    if (this.parryCd > 0) return;
    if (this.rush > 2) this.tell('mash', '연타하면 쳐내는 시간이 짧아집니다. 번쩍일 때 한 번만 누르세요!');
    this.win = WIN * [1, 0.7, 0.45, 0.25][this.rush]; this.met = false;
    this.parryT = 0; this.parryCd = this.win + 0.3; this.pulse = 1;
    this.say('swish', 0.3);
    // a touch too late still counts, and counts as perfect
    const late = this.late.filter((b) => !b.violet);
    this.late = this.late.filter((b) => b.violet);
    if (this.rush < 2) for (const b of late) this.bat(b, !this.rush); else this.late.push(...late);
  }
  private get perfect() { return this.parryT < PERFECT && !this.rush; }
  /** a blow has arrived */
  land(b: Blow) {
    if (this.team.robot || this.dead) return;
    if (b.violet) { if (this.safe <= 0 && this.dashT <= 0) this.wound(b); return; }
    if (this.parryT < this.win) return this.bat(b, this.perfect);
    if (this.safe > 0 || this.dashT > 0) return;
    b.t = GRACE;
    this.late.push(b);
  }
  bat(b: Blow, perfect: boolean) {
    const m = this.me, a = Math.atan2(b.y - m.y, b.x - m.x), fx = this.fx, heavy = !!b.sweep, big = heavy ? 2 : perfect ? 1 : 0, x = b.x, y = b.y;
    // whatever lands in the same breath is batted too
    this.parryT = Math.min(this.parryT, 0.11); this.parryCd = 0; this.rush = Math.max(0, this.rush - 1); this.met = true;
    this.stars.push({ x, y, s: [9, 14, 28][big], t: 0, d: [0.16, 0.24, 0.42][big], a: a + 0.4, c: 0xffb040 });
    fx.ring(x, y, [6, 10, 24][big], [18, 34, 100][big], [0.2, 0.28, 0.55][big], 0xffd870, [1.4, 2, 3][big]);
    if (big === 2) fx.ring(x, y, 34, 160, 0.8, 0xffffff, 1.6);
    for (let i = 0, n = [9, 16, 34][big]; i < n; i++) { const A = a + rand(-1.3, 1.3), r = 4 + rand(0, big === 2 ? 26 : 9); fx.sparks(x + Math.cos(A) * r, y + Math.sin(A) * r, A, 0.15, 1, big === 2 ? 300 : 180, 0xffb03a, 0xfff0c0, big === 2 ? 0.55 : 0.34); }
    fx.light(x, y, [34, 50, 100][big], 0xffa840, [0.3, 0.3, 0.18][big], 0.2);
    this.cuts.push({ x: m.x, y: m.y, r: this.size + 4, a0: a - 1.3, a1: a + 1.1, w: big ? 8 : 5, c: 0xffd060, t: 0, d: 0.22 });
    m.px += Math.cos(a) * (3 + big * 3); m.py += Math.sin(a) * (3 + big * 3);
    this.quake([2.2, 4, 11][big]);
    this.stop([0.12, 0.05, 0.03][big], [0.06, 0.11, 0.26][big]);
    if (heavy) this.gray = 1;
    this.say(big ? 'parry_perfect' : 'parry', [0.7, 0.85, 1][big]);
    this.team.gain(perfect ? 2 : 1);
    if (perfect) { this.perfects++; this.word('완벽!', x, y - 14, 11, '#ffe08a', 0.7); }
    if (b.sweep && b.boss) b.boss.batted(perfect);
    else if (b.gun && this.boss) this.boss.rip(b.gun, perfect);
    else if (b.foe && !b.foe.robbed) this.rob(b.foe, perfect);
  }
  /** the weapon leaves its owner's hand and comes over */
  rob(e: Foe, perfect: boolean) {
    const up = perfect ? 1 : 0;
    this.take(e.kind, Math.min(5, e.g + up), e.g + up, e.x + Math.cos(e.a) * 8, e.y + Math.sin(e.a) * 8, e.a);
    e.robbed = true; e.st = 'stun'; e.t = 0; e.white = 1; e.hot = 0; e.hp = Math.min(e.hp, 1);
    const a = Math.atan2(e.y - this.me.y, e.x - this.me.x);
    e.kx = Math.cos(a) * 170; e.ky = Math.sin(a) * 170;
    this.shots = this.shots.filter((s) => s.foe !== e);
    this.fx.tracer(this.me.x + Math.cos(a) * this.size, this.me.y + Math.sin(a) * this.size, e.x, e.y, 0xffe08a, 2, 0.12);
  }
  take(kind: Kind, g: number, lv: number, x: number, y: number, a: number, big = false, dur = big ? 0.8 : 0.42) {
    this.steals++;
    this.flies.push({ kind, g, lv, x0: x, y0: y, a0: a, t: 0, dur, dir: Math.random() < 0.5 ? -1 : 1, up: big ? 62 : rand(16, 30), big, x, y, a });
  }
  private dock(v: Fly) {
    const m = this.me, q = m.add(v.kind, v.g, v.lv), [x, y] = m.pos(q), big = v.big || v.g > 2;
    q.a = v.a;
    this.remember({ kind: v.kind, g: v.g, lv: v.lv });
    this.fx.ring(x, y, 3, big ? 54 : 15, big ? 0.4 : 0.22, 0xffe9a8, big ? 4 : 2);
    this.fx.sparks(x, y, Math.atan2(q.gy, q.gx), 1.4, big ? 16 : 6, big ? 240 : 120, 0xffd060);
    this.fx.light(x, y, big ? 80 : 26, 0xffc070, 0.3, 0.2);
    this.quake(big ? 6 : 1.2);
    this.say(big ? 'fin_join' : 'clip', big ? 0.9 : 0.5);
    if (v.big) { this.word(`${ARMS[v.kind].name}${ARMS[v.kind].eul} 빼앗았습니다!`, m.x, m.y - this.size - 16, 13, '#ff9aa4', 1.8); this.flash = 0.25; }
    this.fuse();
  }
  /** a full body melts its smallest weapon into the best one of the same kind */
  private trim() {
    const m = this.me, up = (a: number, b: number) => 1 + Math.log(might(a) + might(b) * 1.5) / Math.log(might(2));
    while (m.arms > CAP) {
      const list = m.cells.filter((q) => q.kind).sort((a, b) => a.lv - b.lv), q = list[0], same = list.filter((o) => o !== q && o.kind === q.kind), to = same.length ? same[same.length - 1] : list[list.length - 1], [x0, y0] = m.pos(q), [x1, y1] = m.pos(to);
      to.lv = up(to.lv, q.lv); to.t = 0.02;
      this.fx.tracer(x0, y0, x1, y1, 0xffe08a, 3, 0.2); this.fx.sparks(x1, y1, 0, Math.PI, 5, 90, 0xffd060);
      m.drop(q); m.pack();
    }
  }
  /** three of a kind become one */
  private fuse() {
    const by = new Map<string, Cell[]>();
    for (const q of this.me.cells) if (q.kind && q.g < 5) { const id = q.kind + q.g; by.set(id, [...(by.get(id) ?? []), q]); }
    for (const list of by.values()) {
      if (list.length < 3) continue;
      const three = list.slice(0, 3), kind = three[0].kind!, g = three[0].g;
      this.fuses.push({ kind, g: g + 1, lv: Math.max(...three.map((q) => q.lv)) + 1, from: three.map((q) => this.me.pos(q)), t: 0, dur: 0.4 + g * 0.07 });
      for (const q of three) this.me.drop(q);
      this.me.pack();
      this.say('awaken_rise', 0.24 + g * 0.1);
      if (g > 1) this.stop(0.35, 0.3);
    }
    this.trim();
  }
  /** a blow that nobody stopped */
  private wound(b: Blow) {
    if (this.dead || this.team.robot) return;
    const m = this.me, a = Math.atan2(m.y - b.y, m.x - b.x), fx = this.fx;
    this.safe = 0.9; this.hurtK = 1; this.quake(5 + b.power); this.stop(0.08, 0.08);
    this.vx += Math.cos(a) * 130; this.vy += Math.sin(a) * 130;
    fx.sparks(b.x, b.y, a + Math.PI, 1.2, 12, 170, b.violet ? VIOLET : RED);
    this.say('hurt', 0.8);
    // the blocks are the armour of the core: a side with none lets the blow through
    if (!m.arms || this.near(b.x, b.y, m)[3].core) {
      // nobody falls on the first floor
      if (this.hearts > 1 || this.floor > 1) this.hearts--;
      m.white = 1; this.safe = 1.4;
      fx.ring(m.x, m.y, 4, 30, 0.3, RED, 3);
      if (this.hearts <= 0) return this.fall();
      this.tell('bare', '하얀 중심을 맞으면 하트가 줄어듭니다. 무기를 빼앗아 둘러싸세요!');
      return;
    }
    const lost = m.cells.filter((q) => !q.core).map((q) => { const [x, y] = m.pos(q); return { q, x, y, d: Math.hypot(x - b.x, y - b.y) }; }).sort((p, q) => p.d - q.d).slice(0, b.power);
    // the smallest of them breaks, the others can be picked up again
    const gone = new Set(lost.slice().sort((p, q) => p.q.lv - q.q.lv).slice(0, lost.length > 1 || this.floor > 5 ? Math.ceil(lost.length * Math.min(0.6, HARD.gone + this.floor * 0.03)) : 0));
    for (const l of lost) {
      const { q, x, y } = l;
      m.drop(q);
      if (gone.has(l)) { fx.shards(x, y, 9, GOLD, 0x6a4a10, 1.4); continue; }
      const A = Math.atan2(y - m.y, x - m.x) + rand(-0.7, 0.7), v = rand(80, 150);
      this.loot.push({ x, y, z: 6, vx: Math.cos(A) * v, vy: Math.sin(A) * v, vz: rand(70, 110), kind: q.kind!, g: q.g, lv: q.lv, t: 0, a: q.a, c: GOLD });
      fx.shards(x, y, 4, GOLD, 0x6a4a10, 1);
    }
    m.pack();
    this.say('break_open', 0.35);
    this.tell('lost', '맞으면 무기가 떨어집니다. 사라지기 전에 다시 주우세요!');
  }
  private fall() {
    this.dead = true; this.deadT = 0; this.ask = '';
    const { x, y } = this.me, fx = this.fx;
    fx.shards(x, y, 40, GOLD, 0x6a4a10, 1.8);
    for (const [r, d] of [[120, 0.8], [70, 0.5]]) fx.ring(x, y, 6, r, d, 0xffe08a, 4);
    fx.light(x, y, 120, 0xffb060, 0.7, 0.5);
    this.stop(0.12, 0.7); this.quake(14); this.flash = 0.5;
    this.say('boom_nova', 0.8);
  }

  // ---------------- what I hit ----------------
  targets() { return this.aims; }
  hurt(e: Target, dmg: number, x: number, y: number, kx = 0, ky = 0) {
    if (e.boss) return e.boss.hurt(dmg, x, y);
    const f = e.foe!;
    if (f.dead) return;
    f.hp -= dmg; f.white = Math.max(f.white, 0.8); f.kx += kx; f.ky += ky;
    this.fx.sparks(x, y, rand(0, TAU), 0.7, 2, 110, f.c);
    if (f.hp <= 0) this.kill(f);
  }
  kill(e: Foe, quiet = false) {
    if (e.dead) return;
    e.dead = true;
    const fx = this.fx, k = e.rare ? 1.7 : 1;
    fx.shards(e.x, e.y, 9 * k, e.c, mix(e.c, 0x0a0818, 0.5), 1.1 * k);
    fx.ring(e.x, e.y, 2, 17 * k, 0.26, mix(e.c, 0xffffff, 0.4), 2);
    fx.light(e.x, e.y, 34 * k, e.c, 0.5, 0.22);
    this.quake(1.5 * k);
    if (quiet) return;
    this.say('die_cube' + (1 + (this.count++ % 3)), 0.4, 0.05);
    this.shots = this.shots.filter((s) => s.foe !== e);
    // now and then one falls to the floor, so nobody stays empty-handed for long
    if (!e.robbed && Math.random() < (e.rare ? 0.6 : this.me.arms < 4 ? 0.3 : 0.14)) this.spill(e.kind, e.g, e.g, e.x, e.y);
    this.counted();
  }
  spill(kind: Kind, g: number, lv: number, x: number, y: number, v = 40) {
    const a = rand(0, TAU);
    this.loot.push({ x, y, z: 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(70, 110), kind, g, lv, t: 0, a: rand(0, TAU), c: ARMS[kind].foe });
  }
  private counted() {
    if (this.boss || this.lesson < 2 || this.dead) return;
    if (++this.kills >= this.need) this.climb();
  }
  climb() {
    this.floor++; this.kills = 0;
    if (this.floor === 3 && !this.team.mates.length) this.team.join(); this.need = Math.min(26, 7 + this.floor * 2);
    this.say('door_open', 0.5); this.say2(`${this.floor}층`);
    this.flash = Math.max(this.flash, 0.16);
    if (this.floor % 5 === 0) {
      for (const e of this.foes) this.kill(e, true);
      this.shots = [];
      this.boss = new Boss(this, this.floor, this.me.x + 96, this.me.y - 10);
    }
  }
  bossDown() {
    const b = this.boss!;
    this.boss = null;
    this.team.join();
    for (let i = 0; i < 4; i++) this.spill(COMMON[Math.floor(Math.random() * 7)], this.baseG + 1, this.baseG + 1, b.f.x, b.f.y, rand(40, 90));
    this.climb();
  }
  get baseG() { return Math.min(4, 1 + Math.floor((this.floor - 1) / 10)); }
  get foeHp() { return 12 * Math.pow(HARD.grow, this.floor - 1); }
  /** blocks lost to one ordinary blow: the higher up and the larger the body, the more */
  get sting() { return Math.max(1, Math.round(this.me.arms * Math.min(0.6, HARD.a + this.floor * HARD.b))); }

  // ---------------- one step ----------------
  step(real: number, ctl: Ctl) {
    this.t += real;
    if (ctl.parry && !this.dead) {
      // the answer to a lesson always comes in time
      if (this.ask) { this.ask = ''; this.asked = true; this.slow = 1; this.slowT = 0; this.parryCd = 0; }
      if (this.team.robot) this.team.stroke(); else this.press();
    }
    if (ctl.merge) this.team.call();
    // while a lesson waits for the button, the world holds its breath
    if (this.ask) { this.slow = 0.012; this.slowT = 0.1; }
    if (this.slowT > 0) { this.slowT -= real; if (this.slowT <= 0) this.slow = 1; }
    const dt = real * this.slow, m = this.me, fx = this.fx;
    this.clock += dt;
    if (this.dead) this.deadT += real;
    this.parryT += dt; this.parryCd = Math.max(0, this.parryCd - dt); this.pulse = Math.max(0, this.pulse - dt / this.win);
    this.idle += dt; if (this.idle > 0.7) { this.rush = 0; this.met = true; }
    this.safe = Math.max(0, this.safe - dt); this.dashCd = Math.max(0, this.dashCd - dt);
    this.banner = Math.max(0, this.banner - real); this.tipT = Math.max(0, this.tipT - real);
    // moving
    if (!this.dead) {
      const speed = this.team.robot ? 84 : lerp(96, 74, clamp(m.arms / 24, 0, 1)), k = 1 - Math.exp(-14 * dt);
      this.vx += (ctl.x * speed - this.vx) * k; this.vy += (ctl.y * speed - this.vy) * k;
      if (ctl.dash && this.dashCd <= 0 && !this.team.robot && !this.ask) {
        const l = Math.hypot(ctl.x, ctl.y), a = l > 0.1 ? Math.atan2(ctl.y, ctl.x) : this.threat();
        this.dashX = Math.cos(a); this.dashY = Math.sin(a); this.dashT = 0.17; this.dashCd = 0.75; this.safe = Math.max(this.safe, 0.26);
        this.say('dl_dash', 0.4); fx.dust(m.x, m.y + 6, 6, a + Math.PI, 0.6);
      }
      if (this.dashT > 0) { this.dashT -= dt; m.x += this.dashX * 350 * dt; m.y += this.dashY * 350 * dt; if (Math.random() < 0.8) fx.spawn(PK.Mote, m.x + rand(-8, 8), m.y + rand(-8, 8), 0, 0, 0.25, 0xffd860, { c2: 0xffffff }); }
      m.x += this.vx * dt; m.y += this.vy * dt;
    }
    // everything that can be aimed at
    this.aims = this.foes.filter((e) => !e.dead).map((e) => ({ x: e.x, y: e.y, s: e.s, foe: e }));
    if (this.boss && this.boss.solid) for (const q of this.boss.f.cells) if (!q.core || this.boss.f.cells.length < 6) { const [x, y] = this.boss.f.pos(q); this.aims.push({ x, y, s: 6, boss: this.boss }); }
    // blows that hang in the balance
    for (const b of this.late) { b.t -= dt; if (b.t <= 0) this.wound(b); }
    this.late = this.late.filter((b) => b.t > 0);
    if (!this.team.robot && !this.dead) this.arms(m, dt, 1);
    this.stepShots(dt);
    this.spawner(dt);
    for (const e of this.foes) if (!e.dead) this.stepFoe(e, dt);
    if (this.lesson < 2 && this.foes.some((e) => e.dead && e.lesson)) { this.lesson++; if (this.lesson === 2) { this.say2('1층'); this.tell('go', '적을 물리치면 다음 층으로 올라갑니다!'); } }
    this.foes = this.foes.filter((e) => !e.dead);
    this.boss?.step(dt);
    this.team.step(dt, real);
    this.stepLoot(dt);
    for (const v of this.flies) this.stepFly(v, v.big ? real * Math.max(this.slow, 0.15) : dt);
    this.flies = this.flies.filter((v) => v.t < 1);
    for (const u of this.fuses) {
      u.t += dt / u.dur;
      if (u.t < 1 || this.dead) continue;
      const [x, y] = this.meet(), q = m.add(u.kind, u.g, u.lv);
      q.x = x - m.x; q.y = y - m.y;
      this.remember({ kind: u.kind, g: u.g, lv: u.lv });
      fx.ring(x, y, 4, 24 + u.g * 14, 0.4, ARMS[u.kind].tint, 2 + u.g * 0.6); fx.ring(x, y, 2, 16 + u.g * 8, 0.3, 0xffffff, 2);
      fx.light(x, y, 40 + u.g * 16, ARMS[u.kind].tint, 0.4, 0.3);
      fx.sparks(x, y, 0, Math.PI, 8 + u.g * 5, 150 + u.g * 30, ARMS[u.kind].tint, 0xffffff, 0.4);
      this.quake(2 + u.g * 1.6); m.sqv += 6;
      this.say(u.g > 2 ? 'awaken_done' : 'fin_join', u.g > 2 ? 0.9 : 0.6);
      this.word(nameOf(u.kind, u.g) + '!', x, y - 14, 9 + u.g * 2, '#fff0b0', 1.3);
      this.tell('fuse', '같은 무기 3개가 모이면 하나로 합쳐집니다!');
      this.fuse();
    }
    this.fuses = this.fuses.filter((u) => u.t < 1);
    m.step(dt);
    fx.update(dt);
    for (const s of this.stars) s.t += real / s.d;
    this.stars = this.stars.filter((s) => s.t < 1);
    for (const c of this.cuts) c.t += (real * Math.max(this.slow, 0.3)) / c.d;
    this.cuts = this.cuts.filter((c) => c.t < 1);
    for (const w of this.words) w.t += real / w.d;
    this.words = this.words.filter((w) => w.t < 1);
    this.shake *= Math.exp(-7 * real); this.flash = Math.max(0, this.flash - real * 2.6); this.gray = Math.max(0, this.gray - real * 3); this.hurtK = Math.max(0, this.hurtK - real * 2.4);
  }
  /** three blocks meet above the body */
  meet(): [number, number] { return [this.me.x, this.me.y - this.size - 14]; }
  /** away from whatever threatens most, for a dash without a direction */
  private threat() {
    let a = Math.atan2(this.vy, this.vx), d = 1e9;
    for (const e of this.foes) { const q = Math.hypot(e.x - this.me.x, e.y - this.me.y); if (q < d) { d = q; a = Math.atan2(this.me.y - e.y, this.me.x - e.x); } }
    if (this.boss) a = Math.atan2(this.me.y - this.boss.f.y, this.me.x - this.boss.f.x);
    return a;
  }

  private stepFly(v: Fly, dt: number) {
    v.t += dt / v.dur;
    const m = this.me, [tx, ty] = m.next(), t = Math.min(1, v.t), away = Math.atan2(v.y0 - m.y, v.x0 - m.x), u = t < 0.4 ? 0.22 * ease.outCubic(t / 0.4) : 0.22 + 0.468 * ease.inCubic((t - 0.4) / 0.6) + 0.312 * ((t - 0.4) / 0.6), w = 1 - u;
    const qx = v.x0 + Math.cos(away) * 14, qy = v.y0 + Math.sin(away) * 8 - v.up * 1.6, ox = v.x + Math.cos(v.a) * ARMS[v.kind].len * 0.55, oy = v.y + Math.sin(v.a) * ARMS[v.kind].len * 0.55;
    v.x = w * w * v.x0 + 2 * u * w * qx + u * u * tx; v.y = w * w * v.y0 + 2 * u * w * qy + u * u * ty;
    const end = Math.atan2(ty - m.y, tx - m.x);
    v.a = v.a0 + (angDiff(v.a0, end) + v.dir * TAU) * (0.25 * t + 0.75 * ease.inOutCubic(t));
    if (t > 0.45) this.fx.tracer(ox, oy, v.x + Math.cos(v.a) * ARMS[v.kind].len * 0.55, v.y + Math.sin(v.a) * ARMS[v.kind].len * 0.55, ARMS[v.kind].tint, v.big ? 4 : 1.4, v.big ? 0.18 : 0.12);
    if (v.t >= 1 && !this.dead) this.dock(v);
  }
  private stepLoot(dt: number) {
    for (const l of this.loot) {
      l.t += dt; l.vz -= 420 * dt; l.z += l.vz * dt;
      if (l.z < 0) { l.z = 0; l.vz = l.vz < -60 ? -l.vz * 0.4 : 0; l.vx *= 0.55; l.vy *= 0.55; }
      l.x += l.vx * dt; l.y += l.vy * dt;
      if (l.z === 0) { l.vx *= Math.exp(-6 * dt); l.vy *= Math.exp(-6 * dt); }
      if (l.t < 0.55 || this.dead || this.team.robot) continue;
      const [cx, cy, gap] = this.near(l.x, l.y, this.me);
      if (gap < 18) { const a = Math.atan2(cy - l.y, cx - l.x), v = 60 + (18 - gap) * 9; l.x += Math.cos(a) * v * dt; l.y += Math.sin(a) * v * dt; }
      if (gap < 8) { l.t = 99; this.steals--; this.take(l.kind, l.g, l.lv, l.x, l.y, l.a, false, 0.2); this.say('pick', 0.3); }
    }
    this.loot = this.loot.filter((l) => l.t < HARD.lie);
  }

  // ---------------- my weapons ----------------
  arms(f: Fort, dt: number, k: number) {
    for (const q of f.cells) {
      if (!q.kind || q.t < 0.16) continue;
      const A = ARMS[q.kind], z = q.s ?? sizeOf(q.kind, q.g), [x, y] = f.pos(q), dmg = A.dmg * might(q.lv) * k, range = A.melee ? A.range * (0.55 + 0.45 * z) + 6 : A.range;
      q.cd -= dt;
      if (q.st < 1) {
        q.st = Math.min(1, q.st + dt / (A.boss ? 0.3 : q.kind === 'spear' ? 0.2 : 0.16));
        const u = ease.outCubic(q.st);
        if (q.kind === 'spear') q.kick = -3.4 * Math.sin(Math.PI * Math.min(1, u)); else q.a = q.sa + q.side * (q.kind === 'scythe' ? lerp(-1.2, TAU - 1.2, u) : lerp(-1.5, 1.2, u));
        if (q.st >= 1 && q.kind === 'spear') q.kick = 0;
        continue;
      }
      const out = q.gx || q.gy ? Math.atan2(q.gy, q.gx) : -Math.PI / 2;
      let best: Target | null = null, bs = 1e9;
      for (const e of this.aims) {
        const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) - e.s;
        if (d > range || (e.foe && !this.inView(e.x, e.y, -8))) continue;
        const s = d - 34 * Math.cos(Math.atan2(dy, dx) - out) + (e.foe?.robbed ? 14 : 0);
        if (s < bs) { bs = s; best = e; }
      }
      const want = best && !A.melee ? Math.atan2(best.y - y, best.x - x) : (q.rest ?? out) + 0.07 * Math.sin(this.clock * 3 + q.gx * 2 + q.gy);
      q.a += angDiff(q.a, want) * (1 - Math.exp(-13 * dt));
      if (!best || q.cd > 0) continue;
      if (A.melee) { q.cd = A.rate * rand(0.9, 1.1); this.swing(f, q, best, dmg, range, z); }
      else if (Math.abs(angDiff(q.a, want)) < 0.3) { q.cd = A.rate * rand(0.88, 1.12); this.shoot(f, q, x, y, dmg, z); }
    }
  }
  private swing(f: Fort, q: Cell, e: Target, dmg: number, range: number, z: number) {
    const [x, y] = f.pos(q), a = Math.atan2(e.y - y, e.x - x), A = ARMS[q.kind!], fx = this.fx, L = A.len * z;
    q.sa = a; q.st = 0; q.side = -q.side;
    if (q.kind === 'spear') {
      q.a = a;
      fx.tracer(x + Math.cos(a) * L * 0.5, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * range, y + Math.sin(a) * range, A.tint, 2 + z * 1.4, 0.13);
      for (const o of this.aims) { const dx = o.x - x, dy = o.y - y, u = dx * Math.cos(a) + dy * Math.sin(a); if (u > 0 && u < range + o.s && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < o.s + 2 + z * 2) this.hurt(o, dmg, o.x, o.y, Math.cos(a) * 60, Math.sin(a) * 60); }
      this.say('swish', 0.22, 0.07);
      return;
    }
    const spin = q.kind === 'scythe', half = spin ? Math.PI : A.boss ? 1.5 : 1.25;
    this.cuts.push({ x, y, r: L * 1.02, a0: a - q.side * (spin ? 1.2 : 1.5), a1: a + q.side * (spin ? TAU - 1.2 : 1.2), w: A.boss ? 26 * z : 7 * z, c: A.tint, t: 0, d: A.boss ? 0.46 : 0.22, f, q });
    for (const o of this.aims) { const dx = o.x - x, dy = o.y - y; if (Math.hypot(dx, dy) - o.s < range && Math.abs(angDiff(a, Math.atan2(dy, dx))) < half) this.hurt(o, dmg, o.x, o.y, Math.cos(a) * 90, Math.sin(a) * 90); }
    if (q.kind === 'hammer') { const X = x + Math.cos(a) * L * 0.8, Y = y + Math.sin(a) * L * 0.8; fx.ring(X, Y, 6, 46, 0.35, 0xffd68a, 4); fx.dust(X, Y, 12, 0, Math.PI); this.quake(3); }
    this.say(A.boss ? 'cut_heavy1' : q.kind === 'axe' ? 'cut_chop1' : 'cut_light1', A.boss ? 0.55 : 0.24, 0.08);
  }
  private shoot(f: Fort, q: Cell, x: number, y: number, dmg: number, z: number) {
    const kind = q.kind!, A = ARMS[kind], cs = Math.cos(q.a), sn = Math.sin(q.a), L = A.len * z, mx = x + cs * L, my = y + sn * L, fx = this.fx;
    q.kick = 1; f.px -= cs * 0.45; f.py -= sn * 0.45;
    if (kind === 'laser') {
      const R = this.view.w, wide = 2 + z * 1.8;
      for (const e of this.aims) { const dx = e.x - mx, dy = e.y - my, u = dx * cs + dy * sn; if (u > -4 && u < R && Math.abs(-dx * sn + dy * cs) < e.s + wide) this.hurt(e, dmg * (e.boss ? 0.34 : 1), e.x, e.y); }
      fx.tracer(mx, my, mx + cs * R, my + sn * R, A.tint, wide, 0.12 + z * 0.03); fx.light(mx, my, 20 + z * 6, A.tint, 0.4, 0.12);
      this.say('gun_laser1', 0.26, 0.12);
      return;
    }
    const n = kind === 'cannon' ? 1 : q.g > 2 ? 3 : q.g > 1 && kind === 'gun' ? 2 : 1, v = { gun: 330, twin: 350, cannon: 215 }[kind as 'gun'], sp = kind === 'twin' ? 0.08 : 0.025;
    for (let i = 0; i < n; i++) {
      const a = q.a + rand(-sp, sp) + (i - (n - 1) / 2) * 0.13;
      this.shots.push({ x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind, c: A.tint, z: 1 + (z - 1) * 0.7, dmg: dmg / n, life: 1.6, pierce: kind === 'gun' && q.g > 2 ? 2 : 0, r: kind === 'cannon' ? 18 + 8 * z : 0, foe: null, gun: null, hostile: false, seen: new Set() });
    }
    fx.flare(mx, my, (kind === 'cannon' ? 7 : 3.5) * z, A.tint, 0.06); fx.light(mx, my, (kind === 'cannon' ? 26 : 15) * z, A.tint, 0.3, 0.08);
    this.say({ gun: 'gun_pistol', twin: 'gun_smg1', cannon: 'gun_cannon' }[kind as 'gun'], { gun: 0.16, twin: 0.12, cannon: 0.3 }[kind as 'gun'], 0.08);
  }
  private burst(s: Shot) {
    const fx = this.fx;
    fx.ring(s.x, s.y, 3, s.r + 4, 0.26, 0xffb060, 3); fx.light(s.x, s.y, s.r * 2, 0xff9a4a, 0.55, 0.2); fx.sparks(s.x, s.y, 0, Math.PI, 8, 150, 0xff9a4a);
    if (s.r > 28) fx.fireball(s.x, s.y, s.r * 0.35, undefined, 0.5);
    let boss = false;
    for (const o of this.aims) if (Math.hypot(o.x - s.x, o.y - s.y) < s.r + o.s) { if (o.boss) { if (boss) continue; boss = true; } this.hurt(o, s.dmg, o.x, o.y, (o.x - s.x) * 4, (o.y - s.y) * 4); }
    this.say('boom_shell2', 0.24, 0.1);
  }

  // ---------------- things in the air ----------------
  private stepShots(dt: number) {
    const batting = this.parryT < this.win && !this.dead;
    for (const s of this.shots) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.kind === 'cannon' && Math.random() < 0.4) this.fx.spawn(PK.Ember, s.x, s.y, 0, 0, 0.3, s.c, { c2: 0xffe0a0 });
      if (!s.hostile) {
        for (const e of this.aims) {
          if (e.foe?.dead || s.seen.has(e.foe ?? e.boss!) || Math.abs(e.x - s.x) > e.s + 2 + s.z || Math.abs(e.y - s.y) > e.s + 2 + s.z) continue;
          if (s.r) { this.burst(s); s.life = 0; break; }
          s.seen.add(e.foe ?? e.boss!);
          this.hurt(e, s.dmg, s.x, s.y, s.vx * 0.12, s.vy * 0.12);
          if (s.pierce-- <= 0) { s.life = 0; break; }
        }
        continue;
      }
      if (this.dead) continue;
      const robot = this.team.robot, [cx, cy, gap] = this.near(s.x, s.y);
      // the bullet of the lesson finds whoever walks about
      if (s.foe?.lesson) { const a = Math.atan2(cy - s.y, cx - s.x), v = Math.hypot(s.vx, s.vy); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; }
      if (robot) { if (gap < 4) { s.life = 0; this.fx.sparks(s.x, s.y, rand(0, TAU), 1, 4, 120, 0xffe08a); } continue; }
      if (batting && gap < 11) { s.life = 0; this.bat({ x: s.x, y: s.y, power: 1, t: 0, foe: s.foe, gun: s.gun }, this.perfect); continue; }
      if (!this.asked && this.lesson === 1 && s.foe?.lesson && gap < 11) { this.ask = 'shot'; continue; }
      if (gap < 1.5) { s.life = 0; if (this.safe <= 0 && this.dashT <= 0) this.land({ x: lerp(s.x, cx, 0.2), y: lerp(s.y, cy, 0.2), power: this.sting, t: 0, foe: s.foe, gun: s.gun }); }
      else if (!this.inView(s.x, s.y, -40)) s.life = Math.min(s.life, 0.2);
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }
  fire(e: { x: number; y: number }, a: number, kind: Kind, v: number, foe: Foe | null, gun: Cell | null, z = 1) {
    this.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, kind, c: RED, z, dmg: 0, life: 5, pierce: 0, r: 0, foe, gun, hostile: true, seen: new Set() });
    this.fx.flare(e.x, e.y, 5, 0xff6a7a, 0.08);
    this.say(kind === 'cannon' ? 'gun_cannon' : 'gun_pistol', 0.3, 0.05);
  }

  // ---------------- the others ----------------
  spawn(kind: Kind, x: number, y: number, rare = 0): Foe {
    const g = Math.min(5, this.baseG + rare), A = ARMS[kind];
    const e: Foe = { kind, g, c: A.foe, x, y, vx: 0, vy: 0, kx: 0, ky: 0, a: Math.atan2(this.me.y - y, this.me.x - x), s: rare ? 8 : 5, hp: this.foeHp * [1, 4, 9][rare], st: 'walk', t: 0, wind: 0, cued: false, left: 0, white: 0, hot: 0, sw: 0, kick: 0, robbed: false, dead: false, rare, no: 0, turn: Math.random() < 0.5 ? -1 : 1 };
    this.foes.push(e);
    return e;
  }
  private spawner(dt: number) {
    if (this.dead) return;
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    if (this.lesson < 2) {
      if (this.foes.length || this.flies.length || this.fuses.length) return;
      const side = this.lesson ? -1 : 1, e = this.spawn(this.lesson ? 'gun' : 'axe', this.me.x + side * (this.view.w / 2 + 10), this.me.y + (this.lesson ? -26 : 4));
      e.lesson = true; this.asked = false;
      this.tell('lesson' + this.lesson, this.lesson ? '총알도 쳐낼 수 있습니다!' : '적의 무기가 번쩍일 때 쳐내면 그 무기를 빼앗습니다!');
      return;
    }
    const f = this.floor, open: Kind[] = f < 2 ? ['axe', 'gun'] : f < 3 ? ['axe', 'gun', 'cannon'] : f < 4 ? ['axe', 'gun', 'cannon', 'spear', 'blade'] : COMMON;
    const cap = this.boss ? 2 : this.team.robot ? 16 : Math.min(13, 3 + Math.round(f * 0.7));
    if (this.foes.filter((e) => !e.robbed).length >= cap || (this.boss && this.boss.t < 1)) return;
    this.spawnT = this.boss ? 3.2 : this.team.robot ? 0.16 : Math.max(0.32, 1 - f * 0.05);
    const a = rand(0, TAU), R = Math.hypot(this.view.w, this.view.h) / 2, x = this.me.x + clamp(Math.cos(a) * R, -this.view.w / 2 - 10, this.view.w / 2 + 10), y = this.me.y + clamp(Math.sin(a) * R, -this.view.h / 2 - 10, this.view.h / 2 + 10), roll = Math.random();
    this.count++;
    this.spawn(open[Math.floor(Math.random() * open.length)], x, y, f > 6 && roll < 0.035 ? 2 : f > 2 && roll < 0.15 ? 1 : 0);
  }
  private stepFoe(e: Foe, dt: number) {
    const m = this.me, body = this.team.robot ?? m, [cx, cy, gap0] = this.near(e.x, e.y), gap = gap0 - e.s, dx = cx - e.x, dy = cy - e.y, d = Math.hypot(dx, dy) || 1, ahead = ARMS[e.kind].melee || e.kind === 'laser' || this.team.robot ? 0 : Math.min(0.6, d / 128) * 0.8, aim = Math.atan2(dy + this.vy * ahead, dx + this.vx * ahead), haste = Math.max(0.7, 1 - (this.floor - 1) * 0.015), calm = this.lesson < 2 ? 1.15 : 1;
    e.t += dt; e.white = Math.max(0, e.white - dt * 6); e.kick = Math.max(0, e.kick - dt * 8);
    e.kx *= Math.exp(-6 * dt); e.ky *= Math.exp(-6 * dt); e.x += e.kx * dt; e.y += e.ky * dt;
    let gx = 0, gy = 0;
    // whoever is left behind runs: nobody gets away by walking about
    const pace = (e.kind === 'blade' ? 62 : e.kind === 'axe' ? 56 : 50) + Math.min(18, this.floor * 1.1) + clamp((gap - WANT[e.kind] - 12) * 0.9, 0, 52);
    if (e.robbed) {
      // empty hands: a moment of shock, then off
      if (e.t > 0.7) { gx = -Math.cos(aim) * 78; gy = -Math.sin(aim) * 78; }
      if (e.t > 3.2 || (e.t > 0.7 && !this.inView(e.x, e.y, -14))) { e.dead = true; this.counted(); return; }
    } else if (e.st === 'walk') {
      e.a += angDiff(e.a, aim) * (1 - Math.exp(-8 * dt)); e.hot = Math.max(0, e.hot - dt * 4); e.sw *= Math.exp(-8 * dt);
      const want = WANT[e.kind], go = gap > want ? 1 : gap < want - 16 ? -0.7 : 0;
      gx = Math.cos(aim) * pace * go - Math.sin(aim) * 16 * e.turn * +(go === 0); gy = Math.sin(aim) * pace * go + Math.cos(aim) * 16 * e.turn * +(go === 0);
      const crowd = this.foes.filter((o) => o.st === 'wind' || o.st === 'hit').length, most = 1 + Math.floor(this.floor / HARD.crowd), pause = Math.max(0.16, 0.62 - this.floor * 0.035);
      if (gap < want + 14 && e.t > 0.35 && this.inView(e.x, e.y, 6) && crowd < Math.min(7, most) && this.clock - this.lastWind > pause && !this.dead) { e.st = 'wind'; e.no++; e.t = 0; e.cued = false; e.wind = WIND[e.kind] * haste * calm; e.left = e.kind === 'twin' ? 3 : 1; this.lastWind = this.clock; }
    } else if (e.st === 'wind') {
      const k = clamp(e.t / e.wind, 0, 1), left = e.wind - e.t;
      e.hot = 0.55 * ease.outCubic(k);
      if (left > 0.16) e.a += angDiff(e.a, aim) * (1 - Math.exp(-9 * dt));
      if (e.kind === 'axe' || e.kind === 'blade') e.sw = -1.7 * ease.outCubic(Math.min(1, k * 1.5)); else if (e.kind === 'spear') e.kick = 2.2 * ease.outCubic(k); else e.kick = 0.6 * k;
      // a raised blade follows: walking off is no answer, a dash or a parry is
      if (REACH[e.kind] && gap > WANT[e.kind] + 3) { const v = Math.min(118, pace * 0.7 + (gap - WANT[e.kind]) * 3); gx = Math.cos(aim) * v; gy = Math.sin(aim) * v; }
      if (!e.cued && left < CUE) { e.cued = true; e.white = 1; const L = ARMS[e.kind].len * sizeOf(e.kind, e.g); this.stars.push({ x: e.x + Math.cos(e.a + e.sw) * L, y: e.y + Math.sin(e.a + e.sw) * L, s: 7, t: 0, d: 0.2, a: 0.78, c: 0xff5a7a }); this.say('ch_glint', 0.16, 0.05); }
      if (e.lesson && this.lesson === 0 && left < 0.03 && !this.asked && gap < REACH[e.kind] - 2) this.ask = 'melee';
      if (e.t >= e.wind) { e.st = 'hit'; e.t = 0; this.strike(e, gap, aim); }
    } else if (e.st === 'hit') {
      e.hot *= Math.exp(-7 * dt);
      if (e.kind === 'axe' || e.kind === 'blade') e.sw = lerp(-1.7, 1.1, ease.outCubic(Math.min(1, e.t / 0.12)));
      if (e.left > 0 && e.kind === 'twin' && e.t > 0.13) { e.t = 0; e.left--; this.muzzle(e, 126); }
      if (e.t > 0.42) { e.st = 'rest'; e.t = 0; }
    } else if (e.t > (REACH[e.kind] ? 0.7 : 1.1)) { e.st = 'walk'; e.t = 0; }
    const q = 1 - Math.exp(-7 * dt);
    e.vx += (gx - e.vx) * q; e.vy += (gy - e.vy) * q; e.x += e.vx * dt; e.y += e.vy * dt;
    // not into each other, not into me
    for (const o of this.foes) if (o !== e) { const X = e.x - o.x, Y = e.y - o.y, r = Math.hypot(X, Y) || 1, min = e.s + o.s + 4; if (r < min) { e.x += (X / r) * (min - r) * 0.2; e.y += (Y / r) * (min - r) * 0.2; } }
    if (gap < 2) { const p = Math.atan2(e.y - body.y, e.x - body.x); e.x += Math.cos(p) * (2 - gap) * 0.5; e.y += Math.sin(p) * (2 - gap) * 0.5; }
    // whoever has fallen far behind comes round again
    if (!e.robbed && d > this.view.w * 0.85) { const p = rand(0, TAU); e.x = m.x + Math.cos(p) * this.view.w * 0.56; e.y = m.y + Math.sin(p) * this.view.h * 0.6; e.st = 'walk'; e.t = 0; }
  }
  private muzzle(e: Foe, v: number, z = 1) { const L = ARMS[e.kind].len * 0.85; e.kick = 1; this.fire({ x: e.x + Math.cos(e.a) * L, y: e.y + Math.sin(e.a) * L }, e.a, e.kind, v, e, null, z); }
  private strike(e: Foe, gap: number, aim: number) {
    const fast = 1 + Math.min(0.35, this.floor * 0.015), pow = this.sting + (e.rare ? 1 : 0), fx = this.fx;
    if (e.kind === 'gun') { e.left = 0; return this.muzzle(e, 128 * fast, e.rare ? 1.5 : 1); }
    if (e.kind === 'twin') { e.left = 2; return this.muzzle(e, 126 * fast); }
    if (e.kind === 'cannon') { e.left = 0; return this.muzzle(e, 96 * fast, e.rare ? 2 : 1.5); }
    if (e.kind === 'laser') {
      const L = 12, x = e.x + Math.cos(e.a) * L, y = e.y + Math.sin(e.a) * L, far = 230;
      e.kick = 1;
      // the first block of mine the beam meets
      let hit = far, hx = 0, hy = 0;
      for (const q of (this.team.robot ?? this.me).cells) { const [X, Y] = (this.team.robot ?? this.me).pos(q), u = (X - x) * Math.cos(e.a) + (Y - y) * Math.sin(e.a); if (u > 0 && u < hit && Math.abs(-(X - x) * Math.sin(e.a) + (Y - y) * Math.cos(e.a)) < S / 2 + 2) { hit = u; hx = x + Math.cos(e.a) * (u - 6); hy = y + Math.sin(e.a) * (u - 6); } }
      fx.tracer(x, y, x + Math.cos(e.a) * hit, y + Math.sin(e.a) * hit, RED, 4, 0.18); this.say('gun_laser1', 0.4);
      if (hit < far) this.land({ x: hx, y: hy, power: pow, t: 0, foe: e });
      return;
    }
    if (e.kind === 'blade') { e.kx += Math.cos(aim) * 330; e.ky += Math.sin(aim) * 330; }
    if (e.kind === 'spear') { e.kick = -3; e.kx += Math.cos(aim) * 90; e.ky += Math.sin(aim) * 90; }
    else this.cuts.push({ x: e.x, y: e.y, r: ARMS[e.kind].len * sizeOf(e.kind, e.g) * 0.95, a0: e.a - 1.6, a1: e.a + 1, w: 6, c: 0xff6a80, t: 0, d: 0.18 });
    this.say('swish', 0.3, 0.05);
    const reach = REACH[e.kind] + (sizeOf(e.kind, e.g) - 1) * 12 + (e.kind === 'blade' ? 42 : 0);
    if (gap < reach) { const [cx, cy] = this.near(e.x, e.y); this.land({ x: cx - Math.cos(aim) * 6, y: cy - Math.sin(aim) * 6, power: pow, t: 0, foe: e }); }
  }
}
