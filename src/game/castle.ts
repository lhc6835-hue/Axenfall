// The staging of World Legacy's last stage, played out on this screen: the doors that fall shut between two floors, the
// gates and where they are, the words of an offer, and the demon lord's three scenes: he sits in the dark while candle
// after candle lights itself, rises, and draws; he is brought to his knee and gets up; and the sun comes in at last.
// As in finale.ts all of it is read off the boss's own scene clock, so a room sees it together.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { FLOORS, GATES, HOLDING, MASTER, type Climb } from './climb';
import type { Enemy } from './enemies';
import { edge } from './figures';
import type { Mood, Title } from './finale';
import { floorOf, prewarm } from './floor/draw';
import { PK } from './fx';
import { PAD_AT, SWALLOW, TEMPT, askOf, feastOf, yesSide } from './rites';
import type { Run } from './run';
import { BIRTH, BURNS, CALLS, CANDLES, CRACKS, EMBERS, FALL, GATHER, GONE, HUES, KNEEL, OPENS, PLANT, RISES, ROSE, SHIFT, STANDS, SUN, SWINGS, TOPPLE } from './valzer';

const SHUT_T = 0.5, STAY = 0.4, OPEN_T = 0.65, FLY = 1.7, MASTERS = ['mortis', 'izak'];
const GOLD = 0xffc850, VIO = 0xc070ff, IRON = 0x6a6488, WOOD = 0x4a2e44, WOODL = 0x7a4c5c;
const ACTS = [['제2막 · 마왕의 분노', '갑옷이 갈라지고 불길이 솟습니다'], ['제3막 · 마지막 밤', '이것이 마왕의 본모습입니다']];
const EMBLEM = [0xb07aff, 0x5af0c8];
interface Flight { kind: number; x: number; y: number; t: number }

export class Castle {
  mood: Mood = { act: 0, dark: 0, dawn: 0, heat: 0 };
  bars = 0;
  title: Title | null = null;
  readonly tint = ['#ffe4c8', '#ff6a7a'];
  readonly pipSet = 9;
  private flights: Flight[] = [];
  private boss: Enemy | null = null;
  private foes: Enemy[] = [];
  private key = '';
  private last = -1;
  private ended = -1;
  /** where his seat stands, once he has been seen in it */
  private seat: [number, number] | null = null;
  private ex = 0;
  private ey = 0;
  private shown = -1;
  private to = 1;
  private wipe = -1;
  private broke = 0;
  private gates = new Map<number, [number, number]>();
  private lamps = 0;

  constructor(private run: Run) {}

  scene() { return this.boss && !this.boss.dead ? this.boss.scene() : 0; }
  holding() { return this.scene() === BIRTH && this.boss!.t < OPENS + 0.4; }
  look() {
    const b = this.boss, sc = this.scene(), p = this.run.player;
    if (this.ended >= 0) return this.ended < 2.6 ? { x: this.ex, y: this.ey } : null;
    if (!b || !sc) return null;
    return sc === SHIFT ? { x: (b.x * 2 + p.x) / 3, y: (b.y * 2 + p.y) / 3 } : { x: b.x, y: b.y - 6 };
  }
  silent() { const sc = this.scene(); return this.ended >= 0 || (sc === BIRTH && this.boss!.t < OPENS - 0.05) || sc === FALL; }
  pips() { return [0, 1, 2].map((i) => this.run.bossDone[i] && !this.flights.some((f) => f.kind === i && f.t < FLY)); }
  /** the floor underfoot: 34, 35, 36 */
  stage() { return 33 + clamp(this.shown, 1, 3); }

  fell(e: Enemy) {
    const run = this.run, fx = run.fx, kind = MASTERS.indexOf(e.type);
    if (kind >= 0) { this.flights.push({ kind, x: e.x, y: e.y, t: 0 }); this.sweep(); return; }
    if (this.ended >= 0) return;
    this.ended = 0;
    this.ex = e.x;
    this.ey = e.y - 6;
    run.enemies.forEach((o) => o !== e && !o.dead && this.shatter(o));
    run.flash(0.7, 0xfff0d0);
    for (let i = 0; i < 4; i++) fx.ring(e.x, e.y, 6 + i * 8, 150 + i * 60, 1 + i * 0.3, [0xffffff, 0xffe0a0, 0xffb880, 0xff9ab0][i], 4 - i * 0.7);
    fx.light(e.x, e.y, 260, 0xffd898, 1.3, 1.2);
    sfx.cue('dc_clear');
  }
  open(b: Enemy) {
    this.boss = b;
    this.key = '';
    this.seat = [Math.round(b.x), Math.round(b.y)];
    this.sweep();
    sfx.cue('fin_hush');
  }
  private sweep() {
    for (const e of new Set([...this.foes, ...this.run.enemies])) {
      if (e.boss || e.dead) continue;
      this.shatter(e);
      if (!this.run.coop) e.dead = true;
    }
    this.run.clearSky();
  }
  private shatter(e: Enemy) {
    this.run.fx.shards(e.x, e.y, 6, mix(e.spec.color, 0xffffff, 0.3), mix(e.spec.color, 0x2a1840, 0.5), 1.1);
    this.run.fx.sparks(e.x, e.y, 0, Math.PI, 4, 120, e.spec.color, 0xffffff, 0.3);
  }
  private say(text: string, sub: string, life: number, big = false) { this.title = { text, sub, t: 0, life, big }; }

  /** the offers, their two answers and the strength of souls, for the HUD to write */
  labels() {
    const out: { x: number; y: number; a: number; text: string; c: string; s?: number }[] = [];
    if (this.scene() || !Array.isArray(this.run.zones)) return out;
    for (const z of this.run.zones) {
      const t = z.t - z.w;
      if (t > z.d || !z.mem) continue;
      if (z.k === TEMPT && t > 0) {
        const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t - r * z.v, a = clamp(u / 0.2, 0, 1), s = yesSide(z, r);
        out.push({ x: z.x, y: z.y + 47.5, a, text: askOf(z, r)[0], c: '#fff0c8', s: 9 }, { x: z.x + s * PAD_AT, y: z.y + 17, a, text: '예', c: '#ffffff', s: 11 }, { x: z.x - s * PAD_AT, y: z.y + 17, a, text: '아니요', c: '#ffffff', s: 11 });
      }
      const F = z.k === SWALLOW ? feastOf(z) : undefined;
      if (F) {
        for (const s of F.souls) if (!s.gone) out.push({ x: s.x, y: s.y, a: clamp(z.t / 0.4, 0, 1), text: `${s.v}`, c: '#ffffff', s: s.big ? 11 : 8 });
        out.push({ x: this.run.player.x, y: this.run.player.y + 17, a: 1, text: `내 힘 ${F.power}`, c: '#b8ffe0', s: 8 });
      }
    }
    return out;
  }

  private floors(C: Climb) {
    const run = this.run;
    if (this.shown < 0) { this.shown = this.to = C.at; }
    if (C.at !== this.to) { this.to = C.at; this.wipe = 0; this.broke = 0; this.gates.clear(); for (const d of run.drops) d.pull = true; sfx.cue('dc_door'); }
    // which of the gates are gone
    if (C.part === HOLDING || (C.part === MASTER && this.broke < C.broken)) {
      const live = run.enemies.filter((e) => e.type === 'gate' && !e.dead), ids = new Set(live.map((e) => e.id));
      if (live.length && !this.gates.size) { sfx.cue('dc_gates'); run.hooks?.banner('소환문 셋이 열렸습니다', '화살표를 따라가 부수세요', '#e0b8ff'); for (const e of live) { run.fx.ring(e.x, e.y, 8, 70, 0.5, VIO, 3); run.fx.light(e.x, e.y, 120, VIO, 1, 0.5); } }
      for (const e of live) this.gates.set(e.id, [e.x, e.y]);
      if (C.broken > this.broke) {
        for (const [id, [x, y]] of [...this.gates]) if (!ids.has(id)) {
          this.gates.delete(id);
          const fx = run.fx;
          run.hitstop(0.1, true); run.shake(9, true); run.flash(0.25, 0xe8c0ff);
          fx.shards(x, y - 8, 26, 0x8478ba, 0x3a2c60, 2); for (let i = 0; i < 3; i++) fx.ring(x, y - 8, 10, 60 + i * 30, 0.35 + i * 0.12, [0xffffff, VIO, 0x7a30c8][i], 4 - i); fx.dust(x, y + 8, 14); fx.light(x, y, 150, VIO, 1.2, 0.5);
          sfx.cue('dc_gatefall');
          fx.pop(x, y - 34, C.broken >= GATES ? '모두 부쉈습니다!' : `남은 소환문 ${GATES - C.broken}개`, '#f0d8ff', 1.5, true);
        }
        this.broke = C.broken;
        if (C.broken >= GATES) run.hooks?.banner(C.at === 3 ? '옥좌로 가는 길이 열렸습니다' : '층의 주인이 옵니다', C.at === 3 ? '' : ['검은 기사단장이 검을 뽑습니다', '금서의 마도사가 책을 덮습니다'][C.at - 1], FLOORS[C.at - 1].c);
      }
    }
    if (this.wipe < 0) return;
    const was = this.wipe, at = (T: number) => was < T && this.wipe >= T;
    this.wipe += this.dt;
    if (at(SHUT_T)) { this.shown = this.to; run.shake(8, true); sfx.cue('dc_slam'); }
    if (at(SHUT_T + STAY)) { sfx.cue('dc_door', 0.8, 1.1); run.hooks?.banner(C.floor().name, C.floor().sub, C.floor().c); }
    if (this.wipe > SHUT_T + STAY + OPEN_T) this.wipe = -1;
  }
  private dt = 0;

  update(dt: number) {
    const run = this.run, m = this.mood;
    this.dt = dt;
    if (run.climb) this.floors(run.climb);
    this.foes = run.enemies;
    const b = (this.boss = run.boss?.type === 'valzer' ? run.boss : null), sc = this.scene();
    for (const f of this.flights) { const was = f.t; f.t += dt; if (was < FLY && f.t >= FLY) sfx.cue('ov_mark', 0.9, 0.9 + f.kind * 0.12); }
    this.flights = this.flights.filter((f) => f.t < FLY + 0.1);
    if (b) { if (!this.seat) this.seat = [Math.round(b.x), Math.round(b.y)]; this.show(b); }
    if (this.title) { this.title.t += dt; if (this.title.t > this.title.life) this.title = null; }
    if (this.ended >= 0) {
      const was = this.ended;
      this.ended += dt;
      if (was < 1.2 && this.ended >= 1.2) this.say('월드 레거시 클리어', '긴 밤이 끝나고 아침이 왔습니다', 9, true);
      if (Math.random() < dt * 34) run.fx.spawn(PK.Star, run.camX + rand(-220, 220), run.camY + rand(-100, 90), rand(-10, 4), rand(6, 20), rand(1.2, 2.2), [0xfff0c0, 0xffd088, 0xffb8a0][Math.floor(rand(0, 3))], { s: 2 });
    }
    const near = (k: 'act' | 'dark' | 'dawn' | 'heat', to: number, v: number) => (m[k] += (to - m[k]) * Math.min(1, dt * v)), t = b?.t ?? 0;
    near('act', b ? b.phase : 0, 1.4);
    near('dawn', this.ended >= 0 || (sc === FALL && t > SUN) ? 1 : 0, 1.3);
    near('heat', b && sc !== BIRTH ? (b.phase + 1) / 3 : 0, 1.5);
    near('dark', this.ended >= 0 ? 0 : sc === BIRTH ? (t < ROSE ? 0.86 : t < OPENS ? 0.52 : 0) : sc === SHIFT ? (t < RISES ? 0.6 : 0.1) : sc === FALL ? (t < SUN ? 0.55 : 0) : 0, sc === BIRTH && t > OPENS ? 9 : 3);
    this.lamps = sc === BIRTH ? CANDLES.reduce((n, T) => n + clamp((t - T) / 0.25, 0, 1), 0) : this.seat ? 4 : 0;
    const want = sc || this.ended >= 0 ? 1 : 0;
    this.bars += (want - this.bars) * Math.min(1, dt * 5);
    if (Math.abs(want - this.bars) < 0.004) this.bars = want;
  }

  // ---------------- cues ----------------
  private show(b: Enemy) {
    const run = this.run, fx = run.fx, p = run.player, sc = b.scene(), key = `${b.state}${b.pattern}${b.phase}`, x = b.x, y = b.y - 6, fresh = key !== this.key;
    if (fresh) { this.key = key; this.last = -1; if (sc) this.sweep(); }
    const now = b.t, at = (T: number) => this.last < T && now >= T;
    if (fresh && now > 0.6) this.last = now - 0.05;
    const c = HUES[b.phase];
    if (sc === BIRTH) {
      CANDLES.forEach((T, i) => { if (!at(T)) return; sfx.cue('dc_candle', 0.9, 0.9 + i * 0.07); for (const o of [-1, 1]) { const [u, v] = this.stand(i, o); fx.light(u, v - 26, 50, 0xffa860, 1, 0.3); fx.sparks(u, v - 26, -Math.PI / 2, 0.7, 6, 60, 0xffc070, 0xffffff, 0.35); } });
      if (at(ROSE)) { run.flash(0.3, 0xffa0b8); sfx.cue('dc_rose'); fx.ring(x, y, 20, 150, 0.8, 0xff9ab8, 2); }
      if (at(STANDS)) { sfx.cue('dc_stand'); this.say('어서 오세요, 용사님', '여기까지 오실 줄 알았습니다', 2.3); }
      if (at(STANDS + 0.75)) { run.shake(5, true); fx.dust(x, b.y + 22, 14); }
      if (at(CALLS)) { sfx.cue('dc_call'); run.flash(0.2, 0xff8098); fx.ring(x + 20, y, 40, 4, 0.35, 0xff90a8, 3); }
      if (at(BURNS)) { sfx.cue('dc_burn'); fx.light(x + 30, y, 100, HUES[0], 1.2, 0.7); }
      if (now > BURNS && now < SWINGS && Math.random() < 0.8) fx.spawn(PK.Star, x + rand(10, 60), y + rand(-60, 0), rand(-10, 10), rand(-60, -20), 0.5, Math.random() < 0.5 ? 0xffd0a0 : HUES[0], { s: 2 });
      if (at(SWINGS)) sfx.cue('dc_edge', 1, 0.65);
      if (at(OPENS)) {
        run.flash(0.8, 0xffd8d8); run.shake(14, true); run.hitstop(0.1, true);
        for (let i = 0; i < 4; i++) fx.ring(x, b.y + 16, 14 + i * 10, 170 + i * 55, 0.7 + i * 0.2, [0xffffff, HUES[0], GOLD, 0x8a30a0][i], 4 - i * 0.8);
        fx.sparks(x, b.y + 16, -Math.PI / 2, 1.5, 40, 300, HUES[0], 0xffe0c0, 0.7); fx.dust(x, b.y + 20, 26); fx.light(x, y, 240, HUES[0], 1.4, 0.8);
        sfx.bossAppear('valzer');
        this.say('마왕 발제르', '이 밤의 주인', 2.6, true);
      }
    } else if (sc === SHIFT) {
      if (at(0)) { run.flash(0.5); run.hitstop(0.18, true); run.shake(10, true); sfx.cue('fin_crack'); fx.shards(x, y, 20, 0xffd8c0, 0x6a4a7e, 1.8); }
      if (at(KNEEL)) { fx.dust(x, b.y + 20, 12); sfx.cue('dc_drop', 0.8, 0.7); }
      if (at(GATHER)) sfx.cue('dc_gather');
      if (now > GATHER && now < RISES) for (let i = 0; i < 2; i++) { const a = rand(0, TAU), R = rand(70, 130); fx.spawn(PK.Star, x + Math.cos(a) * R, y + Math.sin(a) * R * 0.8, -Math.cos(a) * R * 1.9, -Math.sin(a) * R * 1.5, 0.48, Math.random() < 0.4 ? 0xffffff : c, { s: 2 }); }
      if (at(RISES)) {
        run.flash(0.7, mix(c, 0xffffff, 0.6)); run.shake(14, true);
        for (let i = 0; i < 4; i++) fx.ring(x, y, 12 + i * 8, 170 + i * 45, 0.6 + i * 0.15, [0xffffff, c, GOLD, c][i], 4 - i * 0.7);
        fx.sparks(x, y, 0, Math.PI, 46, 320, c, 0xffffff, 0.7); fx.shards(x, y, 20, c, 0x2a1840, 2.2); fx.light(x, y, 240, c, 1.5, 0.8);
        sfx.cue('wake_valzer', 1, b.phase === 1 ? 1 : 0.84);
        this.say(ACTS[b.phase - 1][0], ACTS[b.phase - 1][1], 2.2);
        const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
        if (d < 120 && !p.dead) { p.vx += ((p.x - b.x) / d) * 420; p.vy += ((p.y - b.y) / d) * 420; }
      }
    } else if (sc === FALL) {
      if (at(0)) { run.flash(0.9); run.hitstop(0.3, true); run.slowmo(0.7, 0.35); run.shake(13, true); fx.ring(x, y, 10, 140, 0.6, 0xffffff, 3); sfx.cue('fin_crack', 1, 0.8); }
      if (at(PLANT)) { run.shake(9, true); fx.dust(x, b.y + 24, 18); fx.sparks(x, b.y + 24, -Math.PI / 2, 1, 14, 170, 0xffd0a0, 0xffffff, 0.4); sfx.cue('dc_plant'); this.say('훌륭하십니다, 용사님', '이제 아침을 맞이하세요', 2.6); }
      CRACKS.forEach((T, i) => { if (!at(T)) return; run.shake(4 + i * 1.5, true); fx.light(x, y, 120 + i * 20, 0xffe0a0, 1, 0.3); fx.shards(x, y, 7, 0xffd8a0, 0x4c3480, 1.6); sfx.cue('dc_crack', 1, 0.9 + i * 0.1); });
      if (at(EMBERS)) sfx.cue('dc_embers');
      if (now > EMBERS && now < GONE + 0.3) for (let i = 0; i < 3; i++) fx.spawn(PK.Spark, x + rand(-26, 26), b.y + rand(-34, 24), rand(-16, 16), rand(-80, -30), rand(0.7, 1.4), [0xffe0a0, 0xffa060, 0xc080ff, 0xffffff][Math.floor(rand(0, 4))], { s: 2 });
      if (at(SUN)) { run.flash(0.5, 0xffe8c0); sfx.cue('dc_dawn'); }
      if (at(TOPPLE + 0.45)) { run.shake(4, true); fx.dust(x + 20, b.y + 26, 10); sfx.cue('dc_clang'); }
    }
    this.last = now;
  }

  // ---------------- drawing ----------------
  private stand(i: number, o: number): [number, number] { const [x, y] = this.seat ?? [0, 0]; return [x + o * (52 + i * 27), y + 20 - i * 15]; }

  drawFloor(g: Gfx) {
    const m = this.mood, sc = this.scene(), t = this.run.clock, C = this.run.climb;
    // the floor above is made ready while its door is still shut
    if (C && C.part >= MASTER && C.at < 3) prewarm(g, floorOf(34 + C.at));
    if (this.seat && (this.boss || this.ended >= 0)) this.hall(g, t);
    if (m.dark > 0.01) {
      const q = ((1 - m.dark * 0.84) * 256) | 0, { col, L } = g;
      for (let i = 0; i < col.length; i++) { const c = col[i]; col[i] = ((((c & 0xff00ff) * q) >>> 8) & 0xff00ff) | ((((c & 0xff00) * q) >>> 8) & 0xff00); }
      for (let i = 0; i < L.length; i++) L[i] *= 1 - m.dark * 0.84;
    }
    // candlelight is there however dark it is
    if (this.seat && (this.boss || this.ended >= 0)) for (let i = 0; i < 4; i++) { const f = clamp(this.lamps - i, 0, 1); if (f > 0) for (const o of [-1, 1]) this.flame(g, ...this.stand(i, o), f, t + i * 1.3 + o); }
    if (sc === BIRTH && this.boss!.t > ROSE) { const [x, y] = this.seat!, f = clamp((this.boss!.t - ROSE) / 0.6, 0, 1) * clamp((OPENS + 0.6 - this.boss!.t) / 0.6, 0, 1); for (const o of [-1, 0, 1]) g.tri(x + o * 16, y - 150, x + o * 60 - 24, y + 60, x + o * 60 + 24, y + 60, [0xff9ab8, 0xffd0a0, 0xc090ff][o + 1], 0.1 * f, true); g.glow(x, y - 10, 110, 0xff8aa8, 0.4 * f); }
  }
  /** the throne, the carpet before it and the candle stands */
  private hall(g: Gfx, t: number) {
    const [x, y] = this.seat!, q = (u: number, v: number, w: number, h: number, c: number) => g.rect(x + Math.round(u), y + Math.round(v), Math.round(w), Math.round(h), c), P = (p: number[], c: number) => g.poly(p.map((v, i) => v + (i & 1 ? y : x)), c), hue = HUES[this.boss?.phase ?? 0];
    q(-26, 26, 52, 58, edge(0x9a2444)); q(-24, 26, 48, 57, 0x8a2444); q(-24, 26, 48, 1, 0xd05070); for (const o of [-21, 19]) q(o, 26, 2, 57, GOLD); for (let i = 0; i < 4; i++) P([0, 32 + i * 13, 5, 38 + i * 13, 0, 44 + i * 13, -5, 38 + i * 13], 0xb03a58); for (let i = 0; i < 9; i++) q(-24 + i * 6, 83, 3, 5, GOLD);
    for (const [w, v, c] of [[88, 18, 0x3e3266], [72, 12, 0x54458a], [56, 6, 0x6a5aa6]] as const) { q(-w / 2 - 1, v - 1, w + 2, 11, edge(c)); q(-w / 2, v, w, 9, c); q(-w / 2, v, w, 1, mix(c, 0xffffff, 0.35)); }
    // its back: three points, red cloth, a stone that takes on his colour
    for (const o of [-1, 1]) { P([o * 12, 8, o * 27, 8, o * 31, -44, o * 27, -70, o * 20, -46], edge(0x5a4a8a)); P([o * 13, 8, o * 26, 8, o * 29.6, -44, o * 27, -64, o * 21, -45], 0x66569c); P([o * 26, 8, o * 27, 8, o * 31, -44, o * 27, -68, o * 29, -44], GOLD); }
    P([-20, 8, 20, 8, 21, -58, 0, -92, -21, -58], edge(0x5a4a8a)); P([-19, 8, 19, 8, 20, -57, 0, -89, -20, -57], 0x54468a); P([-14, 6, 14, 6, 15, -52, 0, -74, -15, -52], edge(0xa02848)); P([-13, 6, 13, 6, 14, -51, 0, -72, -14, -51], 0xa83050); for (let i = 0; i < 3; i++) P([0, -52 + i * 16, 3.4, -46 + i * 16, 0, -40 + i * 16, -3.4, -46 + i * 16], 0xd05a70);
    P([0, -84, 5, -76, 0, -68, -5, -76], edge(hue)); P([0, -82, 3.6, -76, 0, -70, -3.6, -76], mix(hue, 0xffffff, 0.4)); g.glow(x, y - 76, 26, hue, 0.4 + 0.2 * Math.sin(t * 3));
    for (const o of [-1, 1]) { q(o * 25 - 6, -14, 12, 26, edge(0x5a4a8a)); q(o * 25 - 5, -13, 10, 24, 0x6e5eaa); q(o * 25 - 7, -18, 14, 6, edge(GOLD)); q(o * 25 - 6, -17, 12, 4, GOLD); }
    for (let i = 0; i < 4; i++) for (const o of [-1, 1]) { const [u, v] = this.stand(i, o), X = new Xf(g, u, v, 0); g.ellipse(u, v + 4, 8, 3, 0x120c1c, 0.45, true); X.q(-7, 1, 14, 4, edge(IRON)); X.q(-6, 2, 12, 2, IRON); X.q(-1.6, -20, 3.2, 22, edge(IRON)); X.q(-0.8, -20, 1.6, 22, 0x9a94bc); X.q(-6, -21, 12, 3, edge(GOLD)); X.q(-5, -20.4, 10, 1.8, GOLD); X.q(-2.4, -27, 4.8, 7, 0xf4e8d8); X.q(-2.4, -27, 1.4, 7, 0xffffff); }
  }
  private flame(g: Gfx, x: number, y: number, f: number, t: number) {
    const w = Math.sin(t * 11) * 0.8, h = (9 + Math.sin(t * 17) * 1.2) * f, c = this.boss ? mix(0xffa040, HUES[this.boss.phase], this.boss.phase * 0.35) : 0xffa040;
    g.glow(x, y - 30, 44 * f, c, 0.55); g.poly([x - 3 * f, y - 28, x, y - 26, x + 3 * f, y - 28, x + w, y - 28 - h], c); g.poly([x - 1.6 * f, y - 28, x, y - 27, x + 1.6 * f, y - 28, x + w * 0.6, y - 28 - h * 0.6], 0xfff0b0);
  }
  private emblem(g: Gfx, i: number, x: number, y: number, s: number) {
    const c = EMBLEM[i];
    g.glow(x, y, s * 3.4, c, 0.7);
    if (i) { g.rect(Math.round(x - s), Math.round(y - s * 0.8), Math.round(s * 2), Math.round(s * 1.6), edge(c)); g.rect(Math.round(x - s + 1), Math.round(y - s * 0.8 + 1), Math.round(s * 2 - 2), Math.round(s * 1.6 - 2), c); g.rect(Math.round(x) - 1, Math.round(y - s * 0.8), 2, Math.round(s * 1.6), 0xffffff); }
    else { g.poly([x - s, y - s * 0.5, x, y - s * 1.2, x + s, y - s * 0.5, x + s * 0.8, y + s * 0.5, x, y + s * 1.2, x - s * 0.8, y + s * 0.5], edge(c)); g.poly([x - s * 0.76, y - s * 0.36, x, y - s * 0.9, x + s * 0.76, y - s * 0.36, x + s * 0.6, y + s * 0.4, x, y + s * 0.9, x - s * 0.6, y + s * 0.4], c); g.rect(Math.round(x) - 1, Math.round(y - s * 0.7), 2, Math.round(s * 1.4), 0xffffff); }
  }

  drawOver(g: Gfx) {
    const run = this.run, t = run.clock;
    // which way the gates are
    if (!this.scene() && this.wipe < 0) for (const e of run.enemies) {
      if (e.type !== 'gate' || e.dead) continue;
      const h = run.edgeSpot(e.x, e.y, 2, 20, 34, 40, Math.sin(t * 6 + e.id) * 1.6);
      if (!h) continue;
      const { x, y, ca, sa } = h, P = (k: number) => [x + ca * (12 + k), y + sa * (12 + k), x + ca * 6 - sa * (6 + k), y + sa * 6 + ca * (6 + k), x + ca * 6 + sa * (6 + k), y + sa * 6 - ca * (6 + k)], X = new Xf(g, x, y, 0);
      g.glow(x, y, 18, VIO, 0.5); g.poly(P(1.2), 0x1c1034); g.poly(P(0), 0xe0a8ff);
      X.poly2([-5.4, 6, -5.4, -2, 0, -7.4, 5.4, -2, 5.4, 6], 0x1c1034); X.poly2([-4.4, 5, -4.4, -1.6, 0, -6, 4.4, -1.6, 4.4, 5], 0xc88aff); X.poly2([-2, 5, -2, -0.6, 0, -2.8, 2, -0.6, 2, 5], 0x2a1250);
    }
    for (const f of this.flights) {
      const up = ease.outCubic(clamp(f.t / 0.7, 0, 1)), go = ease.inCubic(clamp((f.t - 0.8) / (FLY - 0.8), 0, 1)), tx = g.w / 2 - g.ox + (f.kind - 1) * 8, ty = 24 - g.oy, x = f.x + (tx - f.x) * go, y = f.y - up * 26 + (ty - f.y + 26) * go;
      this.emblem(g, f.kind, x, y, 3 + up * 7 - go * 7);
      if (go > 0.02 && Math.random() < 0.7) run.fx.spawn(PK.Star, x, y, rand(-14, 14), rand(-14, 14), 0.35, EMBLEM[f.kind], { s: 2 });
    }
    if (this.wipe >= 0) this.doors(g, this.wipe < SHUT_T ? ease.inCubic(this.wipe / SHUT_T) : this.wipe < SHUT_T + STAY ? 1 : 1 - ease.inOutCubic((this.wipe - SHUT_T - STAY) / OPEN_T));
  }
  /** the castle's doors, a leaf from either side */
  private doors(g: Gfx, f: number) {
    const L = -Math.round(g.ox), T = -Math.round(g.oy), W = Math.ceil(g.w / 2), H = g.h, w = Math.round(W * f);
    if (w < 1) return;
    for (const o of [-1, 1]) {
      // u: how far from the edge where the leaves meet, outward
      const M = L + W + o * (W - w), q = (u: number, v: number, a: number, h: number, c: number) => g.rect(Math.round(o < 0 ? M - u - a : M + u), T + Math.round(v), Math.round(a), Math.round(h), c);
      q(0, 0, W, H, WOOD); for (let i = 0; i < W / 26; i++) { q(4 + i * 26, 0, 24, H, i & 1 ? 0x543450 : 0x5e3a56); q(4 + i * 26, 0, 1, H, WOODL); }
      for (const v of [0.16, 0.5, 0.84]) { const y = H * v - 7; q(0, y - 1, W, 16, edge(IRON)); q(0, y, W, 14, IRON); q(0, y, W, 2, 0x9a94bc); for (let i = 0; i < W / 26; i++) { q(12 + i * 26, y + 4, 6, 6, edge(0x9a94bc)); q(13 + i * 26, y + 5, 4, 4, 0xc4bee0); } }
      q(0, 0, 5, H, edge(GOLD)); q(1, 0, 3, H, GOLD); q(1, 0, 1, H, 0xfff0b8);
      const cx = M, cy = T + H / 2, S = (r: number, c: number) => g.poly(o < 0 ? [cx, cy - r, cx, cy + r, cx - r * 0.7, cy + r * 0.7, cx - r, cy, cx - r * 0.7, cy - r * 0.7] : [cx, cy - r, cx + r * 0.7, cy - r * 0.7, cx + r, cy, cx + r * 0.7, cy + r * 0.7, cx, cy + r], c);
      S(35, edge(GOLD)); S(33, GOLD); S(28, edge(0x7a2444)); S(27, 0x9a2c4c); g.poly([cx, cy - 20, cx, cy + 20, cx + o * 13, cy], 0xffd890); g.poly([cx, cy - 13, cx, cy + 13, cx + o * 8, cy], 0xff5a7a);
      { const X = Math.round(M + o * 58), Y = Math.round(cy); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.quad(X + Math.cos(a) * 9, Y + 6 + Math.sin(a) * 9, a, -2.4, -2.4, 4.8, 4.8, i & 1 ? 0xe0a840 : GOLD); } g.rect(X - 4, Y - 7, 8, 7, 0xffe49a); }
    }
    g.glow(L + W, T + H / 2, 70, 0xff7a9a, 0.4 * f);
  }
}
void GONE;
