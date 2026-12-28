// World Apocalypse: whoever walks its streets does not stay the same. Every few seconds the body turns into something
// else and one rule turns with it, for better, for worse, or both; then it is itself again for a breath. What comes next
// follows from the clock, a seed and the seat alone, so in co-op every screen knows what the others have become.
// mutateArt.ts draws the bodies. The strength of it all lies on top of the run's mods and is taken off again exactly.
import { TAU, angDiff, clamp, rand } from '../engine/math';
import { SHIFT, STANDS } from './kardia';
import { sfx } from '../engine/audio';
import type { Mods } from './data';
import { PK } from './fx';
import type { Player } from './player';
import type { Run } from './run';

export type GeneId = 'four' | 'lash' | 'acid' | 'regen' | 'spring' | 'reach' | 'giant' | 'tiny' | 'shell' | 'claw' | 'magnet' | 'reverse' | 'lump' | 'jelly' | 'twitch' | 'whole';
export interface Gene {
  id: GeneId;
  name: string;
  line: string;
  /** 1 a gift, 0 both, -1 a burden */
  mood: 1 | 0 | -1;
  c: number;
  apply?: (m: Mods) => void;
}
export const GENES: Gene[] = [
  { id: 'four', name: '네 팔', line: '총과 검이 두 벌이 됩니다', mood: 1, c: 0x7af0a0, apply: (m) => { m.gunDmg *= 0.8; } },
  { id: 'lash', name: '등 촉수', line: '촉수가 가까운 적을 후려칩니다', mood: 1, c: 0xff7ac8 },
  { id: 'acid', name: '산성 발자국', line: '지나간 자리가 적을 녹입니다', mood: 1, c: 0xb8f04a },
  { id: 'regen', name: '재생 세포', line: '체력이 빠르게 차오릅니다', mood: 1, c: 0x6af0c0, apply: (m) => { m.regen += 2.2; } },
  { id: 'spring', name: '용수철 다리', line: '대시로 뛰어올라 땅을 울립니다', mood: 1, c: 0x6ad8ff, apply: (m) => { m.dashCd *= 0.55; } },
  { id: 'reach', name: '긴 팔', line: '검이 멀리 닿지만 총이 약해집니다', mood: 0, c: 0xffb04a, apply: (m) => { m.reach *= 1.45; m.swordDmg *= 1.25; m.gunDmg *= 0.65; } },
  { id: 'giant', name: '거대화', line: '힘이 세지지만 느리고 커집니다', mood: 0, c: 0xff8a5a, apply: (m) => { m.gunDmg *= 1.35; m.swordDmg *= 1.5; m.speed *= 0.8; m.reach *= 1.12; } },
  { id: 'tiny', name: '소형화', line: '작고 빠르지만 힘이 약해집니다', mood: 0, c: 0x8ab8ff, apply: (m) => { m.gunDmg *= 0.75; m.swordDmg *= 0.75; m.speed *= 1.28; } },
  { id: 'shell', name: '단단한 껍데기', line: '덜 다치지만 대시가 느려집니다', mood: 0, c: 0xd8b888, apply: (m) => { m.armor += (1 - m.armor) * 0.45; m.dashCd *= 1.9; m.speed *= 0.92; } },
  { id: 'claw', name: '칼날 손', line: '총이 안 나가지만 검이 세고 빨라집니다', mood: 0, c: 0xff6a7a, apply: (m) => { m.swordDmg *= 1.6; m.swordCd *= 0.72; } },
  { id: 'magnet', name: '끌어당기는 살', line: '총알이 휘어 옵니다. 튕기면 두 배로 아픕니다', mood: 0, c: 0xc88aff },
  { id: 'reverse', name: '뒤집힌 신경', line: '방향이 반대로 움직입니다', mood: -1, c: 0xff5a9a },
  { id: 'lump', name: '무거운 혹', line: '걸음과 대시가 느려집니다', mood: -1, c: 0xb08a9a, apply: (m) => { m.speed *= 0.74; m.dashCd *= 1.6; } },
  { id: 'jelly', name: '말랑한 살', line: '맞으면 더 아픕니다', mood: -1, c: 0xffa0c0, apply: (m) => { m.armor -= 0.35; } },
  { id: 'twitch', name: '경련', line: '총구가 제멋대로 떨립니다', mood: -1, c: 0xffd84a },
];
/** what the heart's last act does to everybody at once (kardia.ts): never dealt, lasts as long as the act */
const WHOLE: Gene = { id: 'whole', name: '완전한 변이', line: '네 팔, 촉수, 재생이 한꺼번에 깨어납니다', mood: 1, c: 0x7ae8ff, apply: (m) => { m.gunDmg *= 0.85; m.regen += 2.2; } };
const PARTS: GeneId[] = ['four', 'lash', 'regen'], WHOLE_I = 996;
/** what a mutation is made of */
export const partsOf = (q: Gene): GeneId[] => (q.id === 'whole' ? PARTS : [q.id]);
const byId = (id: GeneId) => GENES.find((q) => q.id === id)!;
/** good, both, bad, and round again: never two bad ones in a row */
const ORDER: Gene['mood'][] = [1, 0, -1, 1, 0, -1];
/** when the first one comes, how long from one to the next, how long each lasts, how long the body gives notice */
export const FIRST = 9, EVERY = 17, LASTS = 12.5, NOTICE = 1.5;
/** too much on top of a boss's game: a milder one takes its place */
const HARSH: Partial<Record<GeneId, GeneId>> = { reverse: 'twitch', lump: 'jelly' };

const h = (a: number, b: number) => { let q = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35); q ^= q >>> 15; q = Math.imul(q, 0x2c1b3c6d); q ^= q >>> 13; return (q >>> 0) / 4294967296; };
/** the i-th mutation of one seat: each kind is dealt like a deck, all of it before any comes again */
export function geneAt(seed: number, seat: number, i: number): Gene {
  // the first is the plainest gift of all
  if (i === 0) return GENES[0];
  const mood = ORDER[i % 6], deck = GENES.filter((q) => q.mood === mood), nth = Math.floor(i / 6) * 2 + (i % 6 > 2 ? 1 : 0), round = Math.floor(nth / deck.length), s = seed + seat * 977 + round * 131 + mood * 17;
  const dealt = deck.map((q, k) => ({ q, v: h(s, k) })).sort((a, b) => a.v - b.v).map((o) => o.q);
  if (mood === 1 && !round) { dealt.splice(dealt.indexOf(GENES[0]), 1); dealt.unshift(GENES[0]); }
  return dealt[nth % deck.length];
}

interface Pool { x: number; y: number; t: number; cd: number; r: number }
/** a tentacle's blow: from the back to a foe */
interface Lash { x: number; y: number; t: number; side: number }
export const POOL_T = 2.4, LASH_T = 0.34;
const LASH_R = 78;

export class Mutation {
  gene: Gene | null = null;
  /** 0..1: how far the body has turned */
  k = 0;
  /** seconds into this one, seconds left of it, seconds until the next */
  t = 0;
  left = 0;
  wait = FIRST;
  i = -1;
  pools: Pool[] = [];
  lashes: Lash[] = [];
  /** the one just gone, still shrinking away */
  last: Gene | null = null;
  private laid: Partial<Record<keyof Mods, number>> = {};
  private cd = 0;
  private stepX = 1e9;
  private stepY = 0;
  private leap = -1;
  /** how long it has been the last act: news from a room can come in halves */
  private sure = 0;
  private crush = new WeakMap<object, number>();

  /** `mine`: this screen's own cube, whose rules really change; a teammate's only looks the part */
  constructor(private run: Run, private p: Player, private seat: number, private seed: number, readonly mine: boolean) {}

  is(id: GeneId) { const q = this.gene?.id; return q === id || (q === 'whole' && PARTS.includes(id)); }
  /** the size of the body, 1 as it was born */
  get size() {
    const g = this.gene ?? this.last, k = this.k;
    return g?.id === 'giant' ? 1 + 0.72 * k : g?.id === 'tiny' ? 1 - 0.4 * k : 1;
  }
  /** how near a bullet must come to touch it */
  get girth() { return this.is('giant') ? 7.5 : this.is('tiny') ? 3 : 5; }

  /** lay the rule over the mods, or take exactly as much off again */
  private lay(on: boolean) {
    const m = this.run.mods;
    if (!on) {
      for (const k in this.laid) m[k as keyof Mods] -= this.laid[k as keyof Mods]!;
      this.laid = {};
    } else if (this.gene?.apply) {
      const was = { ...m };
      this.gene.apply(m);
      for (const k in m) { const d = m[k as keyof Mods] - was[k as keyof Mods]; if (d) this.laid[k as keyof Mods] = d; }
    }
  }
  /** something else is about to change the mods for good */
  aside(f: () => void) {
    this.lay(false);
    f();
    if (this.gene) this.lay(true);
  }

  update(dt: number) {
    const run = this.run, p = this.p, fx = run.fx, T = run.time - FIRST, b = run.boss, last = b?.type === 'kardia' && b.phase === 2 && !(b.scene() === SHIFT && b.t < STANDS), whole = (this.sure = last ? this.sure + dt : 0) > 0.25, i = whole ? WHOLE_I : T < 0 ? -1 : Math.floor(T / EVERY), u = whole ? 0 : T - i * EVERY, on = i >= 0 && u < LASTS && !run.over;
    this.wait = i < 0 ? -T : EVERY - u;
    if (on && (!this.gene || this.i !== i)) {
      if (this.gene) this.end();
      let g = whole ? WHOLE : geneAt(this.seed, this.seat, i);
      if (run.boss && HARSH[g.id]) g = byId(HARSH[g.id]!);
      this.i = i;
      this.gene = this.last = g;
      this.t = 0;
      this.k = 0;
      if (this.mine) this.lay(true);
      this.turn(g);
    } else if (!on && this.gene) this.end();
    this.left = on ? LASTS - u : 0;
    this.t += dt;
    this.k = clamp(this.k + (this.gene ? dt / 0.4 : -dt / 0.3), 0, 1);
    if (!this.gene && this.k <= 0) this.last = null;
    // it is felt coming
    if (!this.gene && this.wait < NOTICE && !p.dead && Math.random() < dt * 9) {
      p.kSqA = Math.random() * TAU;
      p.kSqV += 5;
      const c = geneAt(this.seed, this.seat, this.i + 1).c, a = Math.random() * TAU;
      fx.spawn(PK.Mote, p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14, -Math.cos(a) * 34, -Math.sin(a) * 34, 0.35, c, { s: 2 });
    }
    this.stepPools(dt);
    for (const l of this.lashes) l.t += dt;
    this.lashes = this.lashes.filter((l) => l.t < LASH_T);
    if (!this.gene || p.dead) return;
    this.live(dt);
  }

  private turn(g: Gene) {
    const run = this.run, p = this.p, fx = run.fx;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + rand(-0.2, 0.2), v = rand(50, 130); fx.spawn(PK.Chunk, p.x, p.y, Math.cos(a) * v, Math.sin(a) * v - 20, rand(0.3, 0.55), i % 3 ? g.c : 0xffffff, { s: rand(1, 3) }); }
    fx.ring(p.x, p.y, 4, 34, 0.35, g.c, 3);
    fx.light(p.x, p.y, 70, g.c, 1, 0.3);
    p.kSqV += 9;
    if (!this.mine) return;
    fx.pop(p.x, p.y - 24, g.name, g.mood > 0 ? '#9affb8' : g.mood < 0 ? '#ff9ab0' : '#ffe08a', 1.7, true);
    run.shake(3, true);
    sfx.cue(g.mood > 0 ? 'mut_good' : g.mood < 0 ? 'mut_bad' : 'mut_both');
  }
  private end() {
    if (this.mine) this.lay(false);
    const p = this.p;
    if (this.is('spring')) p.lift = 0;
    p.gun.numb = false;
    this.run.fx.ring(p.x, p.y, 16, 4, 0.25, this.gene!.c, 2);
    if (this.mine) sfx.cue('mut_off', 0.7);
    this.gene = null;
    this.leap = -1;
  }

  /** where a tentacle or a footprint counts, it counts on the screen of whoever grew it */
  private hurt(e: Run['enemies'][number], dmg: number, kx: number, ky: number) { if (this.mine) this.run.damageEnemy(e, dmg, kx, ky, false, 'skill'); }

  private live(dt: number) {
    const run = this.run, p = this.p, fx = run.fx, id = this.gene!.id;
    p.gun.numb = id === 'claw';
    if (this.is('lash')) {
      this.cd -= dt;
      const e = this.cd <= 0 ? run.nearestEnemy(p.x, p.y, LASH_R) : null;
      if (e) {
        this.cd = 0.62;
        const a = Math.atan2(e.y - p.y, e.x - p.x);
        this.lashes.push({ x: e.x, y: e.y, t: 0, side: this.i + this.lashes.length & 1 ? 1 : -1 });
        this.hurt(e, p.sword.dmg() * 0.55, Math.cos(a) * 130, Math.sin(a) * 130);
        fx.sparks(e.x, e.y, a, 0.9, 6, 130, this.gene!.c, 0xffffff, 0.22);
        fx.flare(e.x, e.y, 5, this.gene!.c, 0.06);
        sfx.cue('mut_lash', this.mine ? 0.7 : 0.35, rand(0.92, 1.1));
      }
    }
    if (id === 'acid') {
      if (Math.hypot(p.x - this.stepX, p.y - this.stepY) > 13) {
        this.stepX = p.x; this.stepY = p.y;
        this.pools.push({ x: p.x + rand(-3, 3), y: p.y + 6, t: 0, cd: 0, r: rand(9, 13) });
        if (this.pools.length > 26) this.pools.shift();
      }
    } else if (this.is('regen')) { if (Math.random() < dt * 7) fx.spawn(PK.Mote, p.x + rand(-8, 8), p.y + rand(-4, 8), rand(-4, 4), rand(-30, -14), rand(0.5, 0.8), Math.random() < 0.4 ? 0xffffff : this.gene!.c, { s: 2 }); }
    else if (id === 'giant') {
      // it treads on whatever stands in its way
      for (const e of run.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (e.dead || e.boss || d > 10 + e.r || run.clock < (this.crush.get(e) ?? 0)) continue;
        this.crush.set(e, run.clock + 0.55);
        const a = Math.atan2(e.y - p.y, e.x - p.x);
        this.hurt(e, p.sword.dmg() * 0.35, Math.cos(a) * 200, Math.sin(a) * 200);
        fx.dust(e.x, e.y + 4, 4);
      }
    } else if (id === 'spring') {
      if (p.dashT > 0 && this.leap < 0) this.leap = 0;
      if (this.leap >= 0) {
        this.leap += dt / 0.36;
        if (this.leap >= 1) {
          this.leap = -1;
          p.lift = 0;
          const R = 44;
          fx.ring(p.x, p.y + 5, 5, R, 0.28, this.gene!.c, 3, 0.7);
          fx.dust(p.x, p.y + 6, 10);
          p.kSqA = TAU / 4; p.kSqV += 7;
          for (const e of run.enemies) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; if (!e.dead && d < R + e.r) this.hurt(e, p.sword.dmg() * 0.9, (dx / d) * 220, (dy / d) * 220); }
          if (this.mine) run.shake(3.5);
          sfx.cue('mut_land', this.mine ? 0.8 : 0.4);
        } else p.lift = Math.sin(this.leap * Math.PI) * 17;
      }
    } else if (id === 'magnet') {
      if (!this.mine) return;
      for (const s of run.shots) {
        if (s.friendly || s.lob || s.boom) continue;
        const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
        if (d > 120 || d < 9) continue;
        const v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), b = a + clamp(angDiff(a, Math.atan2(dy, dx)), -1.5 * dt, 1.5 * dt);
        s.vx = Math.cos(b) * v; s.vy = Math.sin(b) * v;
      }
    }
  }

  private stepPools(dt: number) {
    for (const q of this.pools) {
      q.t += dt;
      q.cd -= dt;
      if (q.cd > 0 || q.t < 0.15 || !this.mine) continue;
      for (const e of this.run.enemies) {
        if (e.dead || e.z > 4 || Math.hypot(e.x - q.x, (e.y - q.y) * 1.25) > q.r + e.r * 0.6) continue;
        q.cd = 0.4;
        this.hurt(e, this.p.sword.dmg() * 0.16, 0, 0);
        this.run.fx.spawn(PK.Mote, e.x + rand(-4, 4), e.y, rand(-8, 8), -26, 0.4, 0xd8ff7a, { s: 2 });
      }
    }
    this.pools = this.pools.filter((q) => q.t < POOL_T);
  }

  /** what is asked of the legs, and what they do */
  steer(mx: number, my: number): [number, number] { return this.is('reverse') ? [-mx, -my] : [mx, my]; }
  /** how far the barrel is off, for a hand that will not hold still */
  sway(t: number) { return this.is('twitch') ? (Math.sin(t * 13) * 0.22 + Math.sin(t * 29 + 1) * 0.16) * this.k : 0; }
  /** a bullet turned back by a body that draws them in bites twice as deep */
  get bite() { return this.is('magnet') ? 2 : 1; }
}

/** the same number from the same room code on every screen */
export const seedOf = (s: string) => { let v = 0x811c9dc5; for (const c of s) v = Math.imul(v ^ c.charCodeAt(0), 0x01000193); return v >>> 0; };
