// The staging of the last world, played out on this screen: the three kings' emblems gathering in the seal, the birth of
// the last boss, its two changes and its end. Everything is read off the boss's own scene clock, so in co-op both
// players see the same moment without a word sent about it.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy } from './enemies';
import { BIRTH, BREAK, drawEmblem, FALL, KING_C, KINGS, lockAt, MEET, OPEN, OUT, paletteOf, pieceAt, PIECES, POP, SHIFT, SOCKET } from './origin';
import { KingShow } from './kings';
import { PK } from './fx';
import type { Run } from './run';

/** how the ground and the sky of the last world feel right now */
export interface Mood {
  /** kings fallen, eased: the ring of light in the floor closes with each */
  act: number;
  dark: number;
  /** after the end: gold light over everything */
  dawn: number;
  heat: number;
}
interface Flight {
  kind: number;
  x: number;
  y: number;
  t: number;
}
export interface Title {
  text: string;
  sub: string;
  /** seconds since it appeared, and how long it stays */
  t: number;
  life: number;
  big: boolean;
}

const SEAL = 62, FLY = 1.7;
const SEAL_A = [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6];
const ACTS = [['제2막 · 분열', '맞물린 조각이 벌어집니다'], ['제3막 · 종언', '심장이 드러났습니다']];

export class Finale {
  mood: Mood = { act: 0, dark: 0, dawn: 0, heat: 0 };
  /** letterbox, 0..1 */
  bars = 0;
  title: Title | null = null;
  /** the colours of its titles, and which set of marks stands under the clock */
  readonly tint = ['#ffe2a0', '#e0a848'];
  readonly pipSet = 0;
  private flights: Flight[] = [];
  private boss: Enemy | null = null;
  private foes: Enemy[] = [];
  private key = '';
  private last = -1;
  private lastSub = 0;
  /** seconds since the last boss was gone, or -1 */
  private ended = -1;
  private ex = 0;
  private ey = 0;

  private kings: KingShow;

  constructor(private run: Run) {
    this.kings = new KingShow(run, (text, sub, life) => this.say(text, sub, life));
  }

  // ---------------- what the rest of the game asks ----------------
  scene() {
    return this.boss && !this.boss.dead ? this.boss.scene() : 0;
  }
  /** the birth is watched, not played */
  holding() {
    return this.scene() === BIRTH && this.boss!.t < OPEN + 0.5;
  }
  look() {
    const b = this.boss, sc = this.scene(), p = this.run.player;
    if (this.ended >= 0) return this.ended < 2.4 ? { x: this.ex, y: this.ey } : null;
    if (!b || !sc) return null;
    if (sc === SHIFT) return { x: (b.x * 2 + p.x) / 3, y: (b.y * 2 + p.y) / 3 };
    return { x: b.x, y: b.y - (sc === BIRTH ? 6 : 0) };
  }
  /** no music: from the hush before the birth until the cube opens, and from the last blow on */
  silent() {
    const sc = this.scene();
    return this.ended >= 0 || (sc === BIRTH && this.boss!.t < OPEN - 0.05) || sc === FALL;
  }
  /** emblems already set in the row under the clock */
  pips() {
    const n = this.run.bossDone.slice(0, 3).filter(Boolean).length;
    return [0, 1, 2].map((i) => i < n && !this.flights.some((f) => f.kind === i && f.t < FLY));
  }

  // ---------------- things that happen ----------------
  /** a boss has fallen */
  fell(e: Enemy) {
    const run = this.run, kind = KINGS.indexOf(e.type as (typeof KINGS)[number]);
    if (kind >= 0) {
      this.flights.push({ kind, x: e.x, y: e.y, t: 0 });
      return;
    }
    if (this.ended >= 0) return;
    this.ended = 0;
    this.ex = e.x;
    this.ey = e.y;
    this.mood.dark = 0;
    run.enemies.forEach((o) => o !== e && !o.dead && this.shatter(o));
    run.flash(1, 0xfff4d8);
    run.shake(12, true);
    const fx = run.fx;
    for (let i = 0; i < 4; i++) fx.ring(e.x, e.y, 4 + i * 6, 130 + i * 70, 0.9 + i * 0.35, i % 2 ? 0xfff0c8 : 0xffc85a, 4 - i * 0.7);
    fx.sparks(e.x, e.y, 0, Math.PI, 60, 340, 0xffd070, 0xffffff, 0.9);
    for (let i = 0; i < 8; i++) fx.shards(e.x, e.y, 5, 0xffd070, 0x8a5a1c, 2.6, (i / 8) * TAU, 0.4);
    fx.light(e.x, e.y, 240, 0xffd890, 1.2, 1);
    sfx.cue('fin_end');
  }

  /** the last boss is here, though nothing can be seen of it yet */
  open(b: Enemy) {
    this.boss = b;
    this.key = '';
    const run = this.run;
    // the lesser foes are swept away by a ring that runs out from the seal
    this.sweep();
    run.fx.ring(b.x, b.y, 8, 300, 0.9, 0xffe0a0, 3);
    sfx.cue('fin_hush');
  }
  /** nobody but the two of them is left on the stage */
  private sweep() {
    for (const e of new Set([...this.foes, ...this.run.enemies])) {
      if (e.boss || e.dead) continue;
      this.shatter(e);
      if (!this.run.coop) e.dead = true;
    }
    this.run.clearSky();
  }
  private shatter(e: Enemy) {
    this.run.fx.shards(e.x, e.y, 6, mix(e.spec.color, 0xffffff, 0.3), mix(e.spec.color, 0x000000, 0.5), 1.1);
    this.run.fx.sparks(e.x, e.y, 0, Math.PI, 4, 120, e.spec.color, 0xffffff, 0.3);
  }
  private say(text: string, sub: string, life: number, big = false) {
    this.title = { text, sub, t: 0, life, big };
  }

  update(dt: number) {
    const run = this.run, m = this.mood;
    this.foes = run.enemies;
    const b = (this.boss = run.boss?.type === 'origin' ? run.boss : null), sc = this.scene();
    for (const f of this.flights) {
      const was = f.t;
      f.t += dt;
      if (was < FLY && f.t >= FLY) sfx.cue('fin_seal', 0.8, 1 + f.kind * 0.12);
    }
    this.flights = this.flights.filter((f) => f.t < FLY + 0.1);
    if (b) this.show(b);
    if (run.boss?.risen && !run.boss.dead) this.kings.update(run.boss);
    if (this.title) {
      this.title.t += dt;
      if (this.title.t > this.title.life) this.title = null;
    }
    if (this.ended >= 0) {
      const was = this.ended;
      this.ended += dt;
      if (was < 1.3 && this.ended >= 1.3) this.say('종언의 끝', '모든 조각이 제자리로 돌아갑니다', 9, true);
      if (Math.random() < dt * 40) run.fx.spawn(PK.Mote, run.camX + rand(-220, 220), run.camY + rand(-90, 110), rand(-6, 6), rand(-34, -14), rand(1.2, 2.4), Math.random() < 0.5 ? 0xffe0a0 : 0xffffff);
    }
    const near = (k: 'act' | 'dark' | 'dawn' | 'heat', to: number, v: number) => (m[k] += (to - m[k]) * Math.min(1, dt * v));
    near('act', run.bossDone.slice(0, 3).filter(Boolean).length, 1.4);
    near('dawn', this.ended >= 0 ? 1 : 0, 1.2);
    near('heat', b ? (b.phase + (sc === BIRTH ? 0 : 1)) / 3 : 0, 1.5);
    const t = b?.t ?? 0;
    near('dark', this.ended >= 0 ? 0 : sc === BIRTH ? (t < OPEN ? 0.72 : 0.15) : sc === SHIFT ? 0.5 : sc === FALL ? (t > OUT ? 1 : 0.55) : b?.phase === 2 ? 0.3 : 0, sc === BIRTH && t > OPEN ? 9 : 3);
    const want = sc || (this.ended >= 0 && this.ended < 99) ? 1 : 0;
    this.bars += (want - this.bars) * Math.min(1, dt * 5);
    if (Math.abs(want - this.bars) < 0.004) this.bars = want;
  }

  // ---------------- cues ----------------
  /** everything seen and heard of the last boss beyond its own body, by its clock */
  private show(b: Enemy) {
    const run = this.run, fx = run.fx, p = run.player, sc = b.scene(), key = `${b.state}${b.pattern}${b.phase}`;
    const fresh = key !== this.key, prev = this.key;
    if (fresh) {
      this.key = key;
      this.last = -1;
      this.lastSub = 0;
      if (sc) this.sweep();
    }
    const now = b.t, at = (T: number) => this.last < T && now >= T;
    // joining late: do not replay what has long passed
    if (fresh && now > 0.6) this.last = now - 0.05;

    if (sc === BIRTH) {
      SOCKET.forEach((T, i) => {
        if (!at(T)) return;
        const [x, y] = this.socket(b, i, 0);
        fx.ring(x, y, 3, 24, 0.35, KING_C[i], 2);
        fx.dust(x, y + 4, 6);
        fx.light(x, y, 60, KING_C[i], 1, 0.4);
        run.shake(4, true);
        sfx.cue('fin_seal', 1, 1 + i * 0.12);
      });
      if (at(MEET)) {
        fx.flare(b.x, b.y, 26, 0xffffff, 0.16);
        fx.ring(b.x, b.y, 70, 2, 0.3, 0xffe0a0, 3);
        fx.ring(b.x, b.y, 4, 90, 0.5, 0xffffff, 2);
        run.flash(0.4, 0xfff0d0);
        run.shake(6, true);
        sfx.cue('fin_join');
      }
      for (let i = 0; i < 8; i++) {
        if (!at(lockAt(i))) continue;
        const q = PIECES[i], c = paletteOf(1, i, 0)[1];
        fx.dust(b.x + q.mx, b.y + q.my + 8, 5);
        fx.sparks(b.x + q.mx, b.y + q.my, 0, Math.PI, 7, 130, c, 0xffffff, 0.25);
        fx.light(b.x + q.mx, b.y + q.my, 46, 0xffe0a0, 0.7, 0.2);
        run.shake(3 + i * 0.6, true);
        sfx.cue('fin_lock', 0.8 + i * 0.04, 0.9 + i * 0.05);
      }
      if (at(OPEN - 0.42)) sfx.cue('fin_rise');
      if (at(OPEN)) {
        run.flash(0.9, 0xfff0c8);
        run.shake(12, true);
        for (let i = 0; i < 3; i++) fx.ring(b.x, b.y, 10 + i * 10, 150 + i * 60, 0.7 + i * 0.2, i ? 0xffc85a : 0xffffff, 4 - i);
        fx.sparks(b.x, b.y, 0, Math.PI, 44, 300, 0xffd070, 0xffffff, 0.6);
        fx.light(b.x, b.y, 240, 0xffd890, 1.5, 0.8);
        sfx.bossAppear('origin');
        this.say('태초의 큐브', '모든 조각은 여기서 떨어져 나왔습니다', 2.6, true);
      }
    } else if (sc === SHIFT) {
      if (at(0)) {
        run.flash(0.5);
        run.hitstop(0.16, true);
        run.shake(8, true);
        sfx.cue('fin_crack');
      }
      if (at(POP)) {
        run.flash(0.6, 0xffe8b8);
        run.shake(11, true);
        fx.ring(b.x, b.y, 12, 170, 0.6, 0xffd078, 4);
        fx.ring(b.x, b.y, 6, 110, 0.45, 0xffffff, 2);
        for (let i = 0; i < 8; i++) fx.shards(b.x + PIECES[i].mx, b.y + PIECES[i].my, 3, 0xffd070, 0x5a3a14, 1.6, Math.atan2(PIECES[i].my, PIECES[i].mx), 0.5);
        fx.light(b.x, b.y, 170, 0xffd890, 1.3, 0.6);
        sfx.cue('fin_burst');
        this.say(ACTS[b.phase - 1][0], ACTS[b.phase - 1][1], 2.2);
        // everyone close is pushed back, unhurt
        const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
        if (d < 110 && !p.dead) {
          p.vx += ((p.x - b.x) / d) * 420;
          p.vy += ((p.y - b.y) / d) * 420;
        }
      }
    } else if (sc === FALL) {
      if (at(0)) {
        run.flash(0.9);
        run.hitstop(0.28, true);
        run.slowmo(0.7, 0.35);
        run.shake(12, true);
        fx.ring(b.x, b.y, 10, 130, 0.6, 0xffffff, 3);
        sfx.cue('fin_crack', 1, 0.8);
      }
      for (let i = 0; i < 8; i++) {
        if (!at(BREAK[i])) continue;
        // it is still there a moment before it breaks
        const t = b.t;
        b.t = BREAK[i] - 0.001;
        const q = pieceAt(b, i, 0, run.clock)!;
        b.t = t;
        const x = b.x + q[0], y = b.y + q[1];
        for (const [cx, cy] of PIECES[i].cells) fx.shards(x + (cx - 2.5) * 9 - PIECES[i].mx, y + (cy - 2.5) * 9 - PIECES[i].my, 3, 0xffe0a0, 0x8a5a1c, 1.5);
        fx.flare(x, y, 12, 0xffffff, 0.1);
        fx.ring(x, y, 4, 34, 0.35, 0xffd078, 2);
        fx.light(x, y, 70, 0xffd890, 1, 0.25);
        run.shake(5, true);
        sfx.cue('fin_break', 0.9, 0.85 + i * 0.07);
      }
      if (at(OUT)) sfx.cue('fin_void');
      if (now > OUT && Math.random() < 0.5) {
        const a = rand(0, TAU), R = rand(60, 130);
        fx.spawn(PK.Star, b.x + Math.cos(a) * R, b.y + Math.sin(a) * R, -Math.cos(a) * R * 2.2, -Math.sin(a) * R * 2.2, 0.42, 0xffe0a0, { s: 2 });
      }
    } else {
      if (b.state === 'windup' && at(0)) sfx.cue('warn_origin', b.pattern === 5 ? 1 : 0.75, b.pattern === 5 ? 1.15 : 1);
      if (b.state === 'air' && at(0)) {
        fx.dust(b.x, b.y, 18);
        sfx.cue('dash_origin', 1, 0.8);
      }
      if (b.state === 'strike') {
        const sub = Math.round(b.sub);
        if (b.pattern === 1 && sub > this.lastSub) {
          const who = b.marks[sub - 1] ?? 0;
          fx.ring(b.x, b.y, 20, 60, 0.35, KING_C[who], 3);
          fx.light(b.x, b.y, 110, KING_C[who], 0.9, 0.3);
          run.shake(4, true);
          sfx.cue('shot_origin', 1, [1, 1.25, 0.8][who]);
        }
        if (b.pattern === 3 && prev.startsWith('air') && at(0)) {
          fx.ring(b.x, b.y, 8, 70, 0.4, 0xffe0a0, 4);
          fx.dust(b.x, b.y, 30);
          fx.shards(b.x, b.y, 16, 0xffd070, 0x2a2438, 1.6);
          fx.light(b.x, b.y, 120, 0xffd890, 1, 0.3);
          run.shake(11, true);
          sfx.cue('slam_origin');
        }
        if (b.pattern === 5) {
          if (at(0) || sub > this.lastSub) sfx.cue('dash_origin');
          if (now % 1 < 0.4) fx.dust(b.x, b.y + 16, 1);
        }
        this.lastSub = sub;
      }
    }
    this.last = now;
  }

  // ---------------- drawing ----------------
  /** where emblem i stands on the seal; `f` 0..1 as they are drawn together */
  private socket(b: Enemy, i: number, f: number): [number, number] {
    const a = SEAL_A[i] + ease.inCubic(f) * 5, R = SEAL * 0.8 * (1 - ease.inCubic(f));
    return [b.x + Math.cos(a) * R, b.y + Math.sin(a) * R];
  }

  drawFloor(g: Gfx) {
    const m = this.mood, b = this.boss, sc = this.scene();
    if (m.dark > 0.01) {
      const k = 1 - m.dark * 0.86, q = (k * 256) | 0, { col, L } = g;
      for (let i = 0; i < col.length; i++) {
        const c = col[i];
        col[i] = ((((c & 0xff00ff) * q) >>> 8) & 0xff00ff) | ((((c & 0xff00) * q) >>> 8) & 0xff00);
      }
      for (let i = 0; i < L.length; i++) L[i] *= k;
    }
    if (!b || sc !== BIRTH) return;
    // the seal draws itself, holds the emblems, and burns out when the cube opens
    const t = b.t, a = clamp(1 - (t - OPEN) / 0.8, 0, 1), { x, y } = b;
    if (a <= 0) return;
    const hot = clamp((t - MEET) / 0.2, 0, 1) * clamp(1 - (t - MEET - 0.2) / 1.2, 0, 1), c = mix(0xe0a848, 0xffffff, hot);
    const arc = (R: number, w: number, T: number, dir: number) => {
      const f = ease.outCubic(clamp((t - T) / 0.8, 0, 1)) * TAU;
      if (f > 0.02) dir > 0 ? g.arc(x, y, R, w, -Math.PI / 2, -Math.PI / 2 + f, c, a) : g.arc(x, y, R, w, -Math.PI / 2 - f, -Math.PI / 2, c, a);
    };
    g.glow(x, y, SEAL * 1.7, 0xe0a040, (0.12 + hot * 0.4) * a * clamp(t / 0.8, 0, 1));
    arc(SEAL * 1.18, 2, 0.35, 1);
    arc(SEAL * 1.08, 1, 0.5, -1);
    arc(SEAL * 0.42, 1, 0.8, 1);
    const f = clamp((t - 0.7) / 0.7, 0, 1);
    for (let i = 0; i < 24; i++) {
      const q = (i / 24) * TAU + t * 0.1, r = i % 2 ? 4 : 8;
      if (i / 24 < f) g.line(x + Math.cos(q) * SEAL * 1.22, y + Math.sin(q) * SEAL * 1.22, x + Math.cos(q) * (SEAL * 1.22 + r), y + Math.sin(q) * (SEAL * 1.22 + r), c, a);
    }
    for (let i = 0; i < 3; i++) {
      const p0 = this.socket(b, i, 0), p1 = this.socket(b, (i + 1) % 3, 0);
      g.line(p0[0], p0[1], p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f, c, a * 0.8);
      g.ring(p0[0], p0[1], 12, 1, c, a * f);
      if (t > SOCKET[i]) g.glow(p0[0], p0[1], 20, KING_C[i], 0.35 * a);
    }
    if (t > SOCKET[0] - 0.4 && t < MEET) {
      for (let i = 0; i < 3; i++) {
        const drop = clamp((SOCKET[i] - t) / 0.35, 0, 1);
        if (drop >= 1) continue;
        const [sx, sy] = this.socket(b, i, clamp((t - 2.1) / (MEET - 2.1), 0, 1));
        drawEmblem(g, i, sx, sy - ease.outQuad(drop) * 150, 7, t * 2 + i, 0.5);
      }
    }
  }

  drawOver(g: Gfx) {
    // an emblem leaves its king and goes up to its place under the clock
    for (const f of this.flights) {
      const up = ease.outCubic(clamp(f.t / 0.7, 0, 1)), go = ease.inCubic(clamp((f.t - 0.8) / (FLY - 0.8), 0, 1));
      const tx = g.w / 2 - g.ox + (f.kind - 1) * 8, ty = 24 - g.oy, x = f.x + (tx - f.x) * go, y = f.y - up * 26 + (ty - f.y + 26) * go;
      drawEmblem(g, f.kind, x, y, 3 + up * 6 - go * 6, f.t * 5, 0.6);
      if (go > 0.02 && Math.random() < 0.7) this.run.fx.spawn(PK.Star, x, y, rand(-14, 14), rand(-14, 14), 0.35, KING_C[f.kind], { s: 2 });
    }
  }
}
