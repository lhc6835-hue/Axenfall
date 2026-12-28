// The staging of World Apocalypse's last stage, played out on this screen: the core heating up under everybody's feet, the
// alarm when it is full, the steam when it is quenched; and the heart's scenes: a lid that jumps with every beat until it is
// blown off, a body woven out of torn arteries, a meltdown, and the last four beats. As in finale.ts all of it is read off the
// boss's own scene clock and the core's own gauge, so a room sees it together.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { ALARM, Core, HEATING, QUENCH } from './core';
import type { Enemy } from './enemies';
import type { Mood, Title } from './finale';
import { PK } from './fx';
import { HOLE, RIM, clampAt, clampsOf, monitor, remains, roots, sealed, thrown } from './heartBirth';
import { BIRTH, BURST, COVERS, DAWN, FALL, FLAT, GONE, GRIPS, HAULS, HUES, HUSH, KNOCKS, LASTS, LIFTS, LIGHT, OPENS, PLANTS, REMAINS, RISES, SHIFT, SLAMS, STANDS, WEAVE } from './kardia';
import { limbTo as curve } from './flesh';
import { line } from './ruinsBoss';
import type { Run } from './run';
import { thump } from './thump';

const FLY = 1.7, OUTS = ['corium', 'manus'], EMBLEM = [0xffa040, 0xffb8a4];
/** how long the first beat in the open takes to cross the hall */
const WAVE = 0.62;
const ACTS = [['제2막 · 심장의 몸', '끊어진 혈관이 네 팔을 엮어 냅니다'], ['제3막 · 노심 용융', '당신의 몸도 끝까지 변합니다']];
interface Flight { kind: number; x: number; y: number; t: number }

export class Meltdown {
  mood: Mood = { act: 0, dark: 0, dawn: 0, heat: 0 };
  bars = 0;
  title: Title | null = null;
  readonly tint = ['#ffd8d8', '#ff5a6a'];
  readonly pipSet = 12;
  private flights: Flight[] = [];
  private boss: Enemy | null = null;
  private foes: Enemy[] = [];
  private key = '';
  private last = -1;
  private ended = -1;
  /** the channel it came out of */
  private seat: [number, number] | null = null;
  private ex = 0;
  private ey = 0;
  private part = -1;
  private at = 0;
  private alarm = 0;
  private bang = 0;

  constructor(private run: Run) {}

  scene() { return this.boss && !this.boss.dead ? this.boss.scene() : 0; }
  holding() { return this.scene() === BIRTH && this.boss!.t < OPENS + 0.4; }
  look() {
    const b = this.boss, sc = this.scene(), p = this.run.player;
    if (this.ended >= 0) return this.ended < 2.6 ? { x: this.ex, y: this.ey } : null;
    if (!b || !sc) return null;
    return sc === SHIFT ? { x: (b.x * 2 + p.x) / 3, y: (b.y * 2 + p.y) / 3 - 26 } : { x: b.x, y: b.y - (sc === FALL ? 30 : b.t < BURST ? 14 : 24) };
  }
  silent() { const sc = this.scene(); return this.ended >= 0 || (sc === BIRTH && this.boss!.t < OPENS - 0.05) || sc === FALL; }
  pips() { return [0, 1, 2].map((i) => this.run.bossDone[i] && !this.flights.some((f) => f.kind === i && f.t < FLY)); }

  fell(e: Enemy) {
    const run = this.run, fx = run.fx, kind = OUTS.indexOf(e.type);
    if (kind >= 0) { this.flights.push({ kind, x: e.x, y: e.y, t: 0 }); this.sweep(); return; }
    if (this.ended >= 0) return;
    this.ended = 0;
    this.ex = e.x;
    this.ey = e.y - 6;
    run.enemies.forEach((o) => o !== e && !o.dead && this.shatter(o));
    run.flash(0.7, 0xd8f4ff);
    for (let i = 0; i < 4; i++) fx.ring(e.x, e.y, 6 + i * 8, 150 + i * 60, 1 + i * 0.3, [0xffffff, 0xbfeaff, 0x8ad8ff, 0xc8ffe8][i], 4 - i * 0.7);
    fx.light(e.x, e.y, 260, 0xc8f0ff, 0.8, 0.9);
    sfx.cue('nu_clear');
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

  /** the gauge, the alarm, the water */
  private gauge(C: Core, dt: number) {
    const run = this.run, fx = run.fx;
    if (C.at !== this.at) { this.at = C.at; if (C.at > 1 || run.time > 1) run.hooks?.banner(C.floor().name, C.floor().sub, C.floor().c); }
    if (C.part !== this.part) {
      this.part = C.part;
      if (C.part === ALARM) {
        sfx.cue('nu_alarm');
        run.shake(6, true);
        run.hooks?.banner('임계도 100%', ['녹아내린 노심이 일어섭니다', '무언가의 손이 기어 나옵니다', '심장이 깨어납니다'][C.at - 1], '#ff8a8a');
      }
      if (C.part === QUENCH) { sfx.cue('nu_quench'); for (const d of run.drops) d.pull = true; }
    }
    this.alarm += ((C.part === ALARM ? 1 : 0) - this.alarm) * Math.min(1, dt * 5);
    if (C.part === ALARM && Math.random() < dt * 14) fx.spawn(PK.Spark, run.camX + rand(-200, 200), run.camY + rand(-90, 90), rand(-10, 10), rand(-70, -30), 0.7, 0xff9a6a, { s: 2 });
    if (C.part === QUENCH) for (let i = 0; i < 3; i++) fx.spawn(PK.Smoke, run.camX + rand(-220, 220), run.camY + rand(-90, 100), rand(-16, 16), rand(-60, -24), rand(0.5, 0.9), i ? 0xe8f8ff : 0x9ad8ff, { s: 3 });
  }

  update(dt: number) {
    const run = this.run, m = this.mood, C = run.climb as Core | null;
    if (C) this.gauge(C, dt);
    this.foes = run.enemies;
    const b = (this.boss = run.boss?.type === 'kardia' ? run.boss : null), sc = this.scene();
    for (const f of this.flights) { const was = f.t; f.t += dt; if (was < FLY && f.t >= FLY) sfx.cue('ov_mark', 0.9, 0.9 + f.kind * 0.12); }
    this.flights = this.flights.filter((f) => f.t < FLY + 0.1);
    this.bang *= Math.exp(-dt * 7);
    if (b) { if (!this.seat) this.seat = [Math.round(b.x), Math.round(b.y)]; this.show(b); }
    if (this.title) { this.title.t += dt; if (this.title.t > this.title.life) this.title = null; }
    if (this.ended >= 0) {
      const was = this.ended;
      this.ended += dt;
      if (was < 1.2 && this.ended >= 1.2) this.say('월드 아포칼립스 클리어', '심장이 멎고, 비가 그쳤습니다', 9, true);
      if (Math.random() < dt * 34) run.fx.spawn(PK.Star, run.camX + rand(-220, 220), run.camY + rand(-90, 100), rand(-6, 6), rand(-26, -8), rand(1.2, 2.2), [0xc8f4ff, 0x8ad8ff, 0xffffff][Math.floor(rand(0, 3))], { s: 2 });
    }
    const near = (k: 'act' | 'dark' | 'dawn' | 'heat', to: number, v: number) => (m[k] += (to - m[k]) * Math.min(1, dt * v)), t = b?.t ?? 0;
    near('act', b ? b.phase : 0, 1.4);
    near('dawn', this.ended >= 0 || (sc === FALL && t > DAWN) ? 1 : C?.part === QUENCH ? 0.25 : 0, 1.3);
    near('heat', b ? (sc === BIRTH ? 0.3 : 0.6 + b.phase * 0.2) : !C ? 0 : C.part === HEATING ? (C.heat / 100) * 0.62 : C.part === QUENCH ? 0 : 0.75, 1.8);
    near('dark', this.ended >= 0 ? 0 : sc === BIRTH ? (t < BURST ? 0.86 : t < OPENS + WAVE ? 0.8 : 0) : sc === SHIFT ? (t < STANDS ? 0.62 : 0.05) : sc === FALL ? (t < LIGHT ? 0.62 : 0) : 0, sc === BIRTH && t > OPENS + WAVE ? 40 : 3);
    const want = sc || this.ended >= 0 ? 1 : 0;
    this.bars += (want - this.bars) * Math.min(1, dt * 5);
    if (Math.abs(want - this.bars) < 0.004) this.bars = want;
  }

  // ---------------- cues ----------------
  private show(b: Enemy) {
    const run = this.run, fx = run.fx, p = run.player, sc = b.scene(), key = `${b.state}${b.pattern}${b.phase}`, x = b.x, y = b.y - 14, fresh = key !== this.key;
    if (fresh) { this.key = key; this.last = -1; if (sc) this.sweep(); }
    const now = b.t, at = (T: number) => this.last < T && now >= T, c = HUES[b.phase];
    if (fresh && now > 0.6) this.last = now - 0.05;
    const beat = (k: number, v = 1, soft = 0) => { this.bang = k; run.shake(2 + k * 5, true); sfx.cue('nu_lub', 0.5 + k * 0.5, v); for (let i = 0; i < (soft ? 1 : 2); i++) fx.ring(x, b.y + 6, soft ? HOLE + 4 : 20 + i * 8, 90 + k * 130, 0.5 + i * 0.12, i ? 0xff8a90 : soft ? 0x9a2a50 : 0xff4a62, 3 - i, soft ? 0.62 : 0.8); fx.light(x, y, 90 + k * 120, 0xff4a62, soft || 0.7 + k * 0.6, 0.35); };
    if (sc === BIRTH) {
      KNOCKS.forEach((T, i) => {
        if (!at(T)) return;
        beat((i + 1) / KNOCKS.length, 0.85 + i * 0.03, 0.25); if (i > 1) fx.dust(x, b.y + 16, 5 + i * 2);
        // the clamps it takes with it
        for (const j of clampsOf(i)) { const [cx, cy] = clampAt(j, x, b.y), a = Math.atan2(cy - b.y - 8, cx - x); fx.chunk(cx, cy, Math.cos(a) * 150, Math.sin(a) * 90 - 130, 0x8e9ac4, 9, 5, 1.4); fx.chunk(cx, cy, Math.cos(a + 0.5) * 110, Math.sin(a) * 80 - 90, 0xffc040, 3, 3, 1.2); fx.sparks(cx, cy, a, 0.8, 9, 190, 0xffc870, 0xffffff, 0.35); sfx.cue('nu_skip', 0.7, 0.9 + i * 0.05); }
      });
      if (at(0.15)) sfx.cue('nu_flat', 0.35, 1.3);
      if (at(REMAINS)) sfx.cue('nu_remains');
      for (let i = 0; i < 5; i++) if (at(REMAINS + i * 0.36)) sfx.cue('nu_lash', 0.55, 0.8 + i * 0.05);
      GRIPS.forEach((T, i) => { if (at(T + 0.11)) { sfx.cue('nu_dig', 0.8, 0.9 + i * 0.06); run.shake(4, true); fx.dust(x + Math.cos(RIM[i]) * HOLE, b.y + 8 + Math.sin(RIM[i]) * HOLE * 0.62, 5); } });
      if (at(LIFTS)) { sfx.cue('nu_lift', 1, 0.8); run.shake(6, true); fx.smoke(x, b.y + 12, 12, 0x8a4058, 4, 0.8); }
      if (now > LIFTS && now < BURST) for (let i = 0; i < 2; i++) { const a = rand(0, TAU); fx.spawn(PK.Smoke, x + Math.cos(a) * HOLE, b.y + 8 + Math.sin(a) * 30, Math.cos(a) * 80, Math.sin(a) * 40 - 16, 0.5, i ? 0xffb0a0 : 0xc05a70, { s: 3 }); }
      if (at(BURST)) { sfx.cue('nu_lidoff'); run.shake(8, true); }
      if (at(BURST + COVERS)) { run.shake(14, true); fx.dust(x, b.y + 10, 22); fx.light(x, y, 180, 0xff6a5a, 0.4, 0.6); for (let i = 0; i < 2; i++) fx.ring(x, b.y + 8, 40 + i * 12, 150 + i * 40, 0.5 + i * 0.12, i ? 0xff6a70 : 0xffd0c0, 3 - i, 0.66); }
      // it comes down again somewhere behind whoever is watching
      if (at(BURST + 1.05)) { sfx.cue('nu_slab', 0.8, 0.8); run.shake(9, true); }
      if (now > BURST + COVERS && now < RISES + 0.4) for (let i = 0; i < 3; i++) fx.spawn(PK.Chunk, x + rand(-26, 26), b.y, rand(-80, 80), rand(-190, -90), rand(0.5, 0.8), [0xe8405a, 0xff8a7a, 0x8a94b8][i], { s: 3 });
      if (at(RISES)) sfx.cue('nu_rise');
      PLANTS.forEach((T, i) => { if (at(T + 0.14)) { sfx.cue('nu_chop', 0.8, 0.8 + i * 0.05); run.shake(5, true); const [dx, dy] = [[-40, 33], [40, 33], [-58, 4], [58, 4]][i]; fx.dust(x + dx, b.y + dy, 8); fx.shards(x + dx, b.y + dy, 5, 0x8e9ac4, 0x3a3a5a, 1); } });
      HAULS.forEach((T, i) => { if (at(T)) { sfx.cue('nu_wring', 0.8, 0.8 + i * 0.06); run.shake(4 + i, true); } });
      // what runs off it falls back
      if (now > HAULS[0] && now < HUSH + 0.3 && Math.random() < 0.6) fx.spawn(PK.Chunk, x + rand(-34, 34), b.y + rand(-46, 0), rand(-6, 6), rand(0, 30), 0.5, 0xa82a4e, { s: 2 });
      if (at(HUSH)) sfx.cue('nu_flat', 0.6, 1.15);
      if (at(SLAMS)) {
        sfx.cue('nu_fists'); run.shake(13, true); run.hitstop(0.06, true);
        for (const [dx, dy] of [[-48, 55], [48, 55], [-78, 29], [78, 29]]) { fx.ring(x + dx, b.y + dy, 4, 44, 0.4, 0xffc0b0, 3, 0.66); fx.dust(x + dx, b.y + dy, 9); fx.shards(x + dx, b.y + dy, 6, 0x6a7098, 0x2a2a48, 1.4); }
        const d = Math.hypot(p.x - b.x, p.y - b.y) || 1; if (d < 130 && !p.dead) { p.vx += ((p.x - b.x) / d) * 300; p.vy += ((p.y - b.y) / d) * 300; }
      }
      if (at(OPENS)) {
        run.flash(0.22, 0xffd0d0); run.hitstop(0.1, true); beat(1, 0.8, 0.3); run.shake(14, true);
        fx.sparks(x, y, 0, Math.PI, 40, 300, HUES[0], 0xffe0c0, 0.7);
        sfx.bossAppear('kardia');
        this.say('심장 카르디아', '원자로 밑에서 뛰던 것', 2.6, true);
      }
    } else if (sc === SHIFT) {
      if (at(0)) { run.flash(0.5); run.hitstop(0.18, true); run.shake(10, true); sfx.cue('fin_crack'); fx.shards(x, y, 24, b.phase === 1 ? 0x9aa6d0 : 0xffe0d0, 0x5a2a50, 2); }
      if (at(WEAVE)) sfx.cue(b.phase === 1 ? 'nu_weave' : 'nu_collapse');
      if (now > WEAVE && now < STANDS) for (let i = 0; i < 2; i++) { const a = rand(0, TAU), R = rand(70, 130); fx.spawn(b.phase === 1 ? PK.Chunk : PK.Star, x + Math.cos(a) * R, y + Math.sin(a) * R * 0.8, -Math.cos(a) * R * 1.9, -Math.sin(a) * R * 1.5, 0.48, Math.random() < 0.4 ? 0xffffff : c, { s: 2 }); }
      if (at(STANDS)) {
        run.flash(b.phase === 2 ? 1 : 0.7, mix(c, 0xffffff, 0.6)); run.shake(14, true);
        for (let i = 0; i < 4; i++) fx.ring(x, y, 12 + i * 8, 170 + i * 45, 0.6 + i * 0.15, [0xffffff, c, 0xffb070, c][i], 4 - i * 0.7);
        fx.sparks(x, y, 0, Math.PI, 46, 320, c, 0xffffff, 0.7); fx.shards(x, y, 20, c, 0x2a1840, 2.2); fx.light(x, y, 240, c, 1.5, 0.8);
        sfx.cue('wake_kardia', 1, b.phase === 1 ? 1 : 0.84);
        this.say(ACTS[b.phase - 1][0], ACTS[b.phase - 1][1], 2.4);
        const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
        if (d < 120 && !p.dead) { p.vx += ((p.x - b.x) / d) * 420; p.vy += ((p.y - b.y) / d) * 420; }
      }
    } else if (sc === FALL) {
      if (at(0)) { run.flash(0.9); run.hitstop(0.3, true); run.slowmo(0.7, 0.35); run.shake(13, true); fx.ring(x, y, 10, 140, 0.6, 0xffffff, 3); sfx.cue('fin_crack', 1, 0.8); }
      LASTS.forEach((T, i) => { if (at(T)) beat(0.8 - i * 0.2, 0.9 - i * 0.08); });
      if (at(FLAT)) sfx.cue('nu_flat');
      if (at(LIGHT)) { sfx.cue('nu_dawn'); run.flash(0.6, 0xd8f4ff); run.shake(8, true); for (let i = 0; i < 3; i++) fx.ring(x, y, 10, 150 + i * 60, 0.9 + i * 0.2, [0xffffff, 0x8ad8ff, 0xc8ffe8][i], 4 - i); }
      if (now > LIGHT && now < GONE + 0.8) for (let i = 0; i < 3; i++) fx.spawn(PK.Star, x + rand(-34, 34), b.y + rand(-60, 20), rand(-16, 16), rand(-80, -30), rand(0.7, 1.4), [0xffffff, 0x8ad8ff, 0xc8f4ff, 0xffd8a0][Math.floor(rand(0, 4))], { s: 2 });
    }
    this.last = now;
  }

  // ---------------- drawing ----------------
  drawFloor(g: Gfx) {
    const m = this.mood, sc = this.scene(), t = this.run.clock, b = this.boss;
    if (m.dark > 0.01) {
      const { col, L } = g, dim = (from: number, to: number, k: number) => {
        const q = ((1 - k) * 256) | 0; for (let i = from; i < to; i++) { const c = col[i]; col[i] = ((((c & 0xff00ff) * q) >>> 8) & 0xff00ff) | ((((c & 0xff00) * q) >>> 8) & 0xff00); }
        for (let i = from * 3; i < to * 3; i++) L[i] *= 1 - k;
      };
      const past = sc === BIRTH && b && this.seat ? b.t - OPENS : -1;
      if (past < 0) dim(0, col.length, m.dark * 0.84);
      else {
        // the first beat in the open puts the hall's light back on as it passes: in steps, from the middle out
        const [sx, sy] = this.seat!, cx = sx + g.ox, cy = sy + 8 + g.oy, R = past * (380 / WAVE);
        for (let j = 0; j < g.h; j++) {
          const v = (j + 0.5 - cy) / 0.8, row = j * g.w; let a = Math.round(clamp(cx, 0, g.w)), z = a;
          [0, 0.3, 0.6, 1].forEach((k, n) => { const r = n > 2 ? 9999 : R - (2 - n) * 13, h = r > Math.abs(v) ? Math.sqrt(r * r - v * v) : 0, l = Math.min(a, Math.max(0, Math.round(cx - h))), e = Math.max(z, Math.min(g.w, Math.round(cx + h))); if (k) { dim(row + l, row + a, m.dark * 0.84 * k); dim(row + z, row + e, m.dark * 0.84 * k); } a = l; z = e; });
        }
      }
    }
    if (!this.seat || (!b && this.ended < 0)) return;
    const [x, y] = this.seat, shut = sc === BIRTH && b!.t < BURST, pulse = shut ? this.bang : 0.4 + 0.6 * thump(t), cold = m.dawn, lit = mix(0xff5a5a, 0x8ae0ff, cold), deep = mix(0x6a1840, 0x1a5aa8, cold);
    if (sc === BIRTH) { roots(g, x, y, b!.t); monitor(g, b!.t, x, y); }
    if (shut) {
      remains(g, x, y, b!.t, t); sealed(g, x, y, b!.t, this.bang, t, () => this.shaft(g, x, y + 10, deep, lit, 1, t));
      return;
    }
    // an open channel, and what is down there
    g.ellipse(x, y + 8, HOLE + 6, (HOLE + 6) * 0.62, line(0x8e9ac4)); g.ellipse(x, y + 8, HOLE + 4, (HOLE + 4) * 0.62, 0x8e9ac4); g.ellipse(x, y + 7, HOLE + 3, (HOLE + 3) * 0.62, 0xc0cae8); g.ellipse(x, y + 9, HOLE, HOLE * 0.62, 0x140a24); this.shaft(g, x, y + 10, deep, lit, pulse, t);
    g.glow(x, y + 10, 110, lit, sc === BIRTH && b!.t < SLAMS ? 0.16 : 0.24 + 0.2 * pulse);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, X = new Xf(g, x + Math.cos(a) * (HOLE + 4), y + 8 + Math.sin(a) * (HOLE + 4) * 0.62, 0); X.q(-3, -2.4, 6, 5, line(0xffc040)); X.q(-2, -1.6, 4, 3.4, i & 1 ? 0xffc040 : 0x4a4468); }
    // the first of it over the rim, all the way round
    if (sc === BIRTH && b!.t < OPENS + 0.3) for (let i = 0; i < 9; i++) {
      const u = ease.outBack(clamp((b!.t - BURST - COVERS) * 3 - i * 0.12, 0, 1)) * clamp((OPENS + 0.3 - b!.t) / 0.5, 0, 1), a = i * (TAU / 9) + 0.3; if (u <= 0.05) continue;
      const c = Math.cos(a), n = Math.sin(a), r0 = HOLE - 8, r1 = r0 + 34 * u;
      curve(g, [x + c * r0, y + 9 + n * r0 * 0.62], [x + c * r1, y + 9 + n * r1 * 0.62], (i & 1 ? 1 : -1) * 10 * u, 9, 3.4, i % 2 ? 0xa83050 : 0x7c2148, 8, 1.4, t);
    }
    if (sc === BIRTH && b!.t < OPENS + 0.6) { const f = 1.3 * clamp((b!.t - BURST) / 0.3, 0, 1) * clamp((OPENS + 0.6 - b!.t) / 0.6, 0, 1); for (const o of [0, 1, 2]) { const w = 18 + o * 15, W = 42 + o * 34 + Math.sin(t * 1.3 + o * 2) * 5; g.poly([x - w, y + 8, x + w, y + 8, x + W, y - 190, x - W, y - 190], [0xffc090, 0xff7a80, 0xff5a70][o], 0.1 * f); } }
  }
  /** down the shaft: rows of fuel channels, each lit in its own time, never one bright middle */
  private shaft(g: Gfx, x: number, y: number, deep: number, lit: number, pulse: number, t: number) {
    const R = HOLE - 3, S = 9;
    for (let j = -4; j <= 4; j++) for (let i = -6; i <= 6; i++) {
      const u = i * S, v = j * S * 0.66;
      if ((Math.abs(u) + S * 0.5) ** 2 / (R * R) + (Math.abs(v) + S * 0.33) ** 2 / (R * 0.6) ** 2 > 1) continue;
      const n = hash2(i + 20, j + 20), f = clamp(n * 0.7 + 0.3 * Math.sin(t * (1.4 + n * 2) + n * 40) + pulse * 0.35, 0, 1), X = Math.round(x + u - S / 2), Y = Math.round(y + v - S / 3), c = mix(deep, lit, f);
      g.rect(X, Y, S - 1, 5, mix(deep, 0x0a0616, 0.4)); g.rect(X + 1, Y + 1, S - 3, 3, c); if (f > 0.78) g.rect(X + 2, Y + 1, S - 5, 2, mix(lit, 0xffffff, 0.45));
    }
  }
  private emblem(g: Gfx, i: number, x: number, y: number, s: number) {
    const c = EMBLEM[i]; g.glow(x, y, s * 3.4, c, 0.7); const q = (u: number, v: number, w: number, h: number, C: number) => g.rect(Math.round(x + u * s), Math.round(y + v * s), Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)), C);
    if (i) { q(-0.9, -0.2, 1.8, 1.3, line(c)); for (let j = 0; j < 4; j++) q(-0.9 + j * 0.46, -1.1 + (j % 3 ? 0 : 0.24), 0.36, 1, c); q(-0.8, -0.1, 1.6, 1.1, c); } else { q(-0.42, -1.2, 0.84, 2.4, line(c)); q(-0.3, -1.1, 0.6, 2.2, c); q(-0.6, -0.3, 1.2, 0.5, 0xfff0c0); }
  }

  drawOver(g: Gfx) {
    const run = this.run, t = run.clock, sc = this.scene(), C = run.climb as Core | null;
    if (sc === BIRTH && this.seat) {
      thrown(g, ...this.seat, this.boss!.t);
      // the air goes with it
      const u = (this.boss!.t - OPENS) / WAVE; if (u > 0 && u < 1) { const [x, y] = this.seat, R = 30 + u * 230, k = 9 * (1 - u) * clamp(u * 5 - 0.6, 0, 1); g.warp(x, y - 14, R + 14, (d, o) => { const z = (d - R) / 7; o[0] = d - k * Math.exp(-z * z); }); }
    }
    for (const f of this.flights) {
      const up = ease.outCubic(clamp(f.t / 0.7, 0, 1)), go = ease.inCubic(clamp((f.t - 0.8) / (FLY - 0.8), 0, 1)), tx = g.w / 2 - g.ox + (f.kind - 1) * 8, ty = 24 - g.oy, x = f.x + (tx - f.x) * go, y = f.y - up * 26 + (ty - f.y + 26) * go;
      this.emblem(g, f.kind, x, y, 3 + up * 7 - go * 7);
      if (go > 0.02 && Math.random() < 0.7) run.fx.spawn(PK.Star, x, y, rand(-14, 14), rand(-14, 14), 0.35, EMBLEM[f.kind], { s: 2 });
    }
    if (this.alarm > 0.02 && C) {
      // two lamps going round, and a striped tape along either edge that runs
      const k = this.alarm, L = -Math.round(g.ox), T = -Math.round(g.oy), on = 0.5 + 0.5 * Math.sin(t * 9);
      for (const o of [0, 1]) { const x = L + (o ? g.w - 30 : 30), a = t * 5 * (o ? -1 : 1) + o * 2, y = T - 6; for (const d of [0, Math.PI]) { const b = a + d, r = 330; g.tri(x, y, x + Math.cos(b - 0.2) * r, y + Math.sin(b - 0.2) * r, x + Math.cos(b + 0.2) * r, y + Math.sin(b + 0.2) * r, 0xff4a4a, 0.13 * k, true); } }
      const h = Math.round(6 * k); for (const Y of [T, T + g.h - h]) { g.rect(L, Y, g.w, h, mix(0x6a1a30, 0xc02a3a, on)); const n = Math.ceil(g.w / 14) + 2, s = ((t * 30) % 14) * (Y === T ? 1 : -1); for (let i = -1; i < n; i++) { const X = L + i * 14 + s; g.poly([X, Y + h, X + 6, Y + h, X + 6 + h, Y, X + h, Y], 0xffc040, 0.9); } }
    }
  }
}
