// What the choir of light asks of a player. The prism: a ray to be stopped with one's own body, flashes to turn away from,
// a ray that bends where one stands, candles that must none of them go out, a figure to be walked along its line. The organ:
// a tune to be stood at its height, a world that only moves on the beat, three keys that have to sound together, a censer
// swung on its chain, and a breath that runs out. The lesser foes' own (a burning trail, a wave of sound, two notes that
// weave, a book that claps shut, a burning glass, a gale) are here as well. Like the dangers in zones.ts they have no body,
// and every screen judges its own cube against them. hymnsArt.ts draws them.
import { TAU, angDiff, clamp, ease } from '../engine/math';
import { sfx } from '../engine/audio';
import { smite as blow } from './counts';
import { PK } from './fx';
import { GOLD, GREEN, NEAR, RED, SKY, at, pillar, reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const SHIELD = 90, GLARE = 91, BEND = 92, VIGIL = 93, TRACE = 94, STAFF = 95, HOP = 96, CHORD = 97, CENSER = 98, BREATH = 99, TRAIL = 100, WAVE = 101, BRAID = 102, CLAP = 103, FOCUS = 104, GALE = 105;
export const hymnsFor = (z: Zone) => z.d + (z.k >= TRAIL ? 0.25 : 0.35);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;
export type P2 = [number, number];
const ring = (z: Zone, a: number, R: number): P2 => [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)];
export const roundsOf = (z: Zone) => Math.round((z.d - 0.05) / z.v);

// ---------------- the prism ----------------
/** the ray and the four lamps it is sent to: when in each round it starts to burn, how long a lamp bears it */
export const RAY_ON = 0.95, BEARS = 0.42, LAMP = 98;
export const lampAt = (z: Zone, i: number) => ring(z, z.a + ((i + 0.5) * TAU) / 4, LAMP);
/** which lamp round r is about: at first one near the player, then always a neighbour of the last */
export const aimed = (z: Zone, r: number) => { let c = at(z, 2) < 0.5 ? 0 : 3; for (let j = 1; j <= r; j++) c = (c + (at(z, 3 + j) < 0.5 ? 1 : 3)) % 4; return c; };
/** where on the line from the middle to (x, y) a cube stands, 0..1, or -1 if it does not stand in it */
export const inRay = (z: Zone, x: number, y: number, px: number, py: number) => {
  const dx = x - z.x, dy = y - z.y, f = ((px - z.x) * dx + (py - z.y) * dy) / (dx * dx + dy * dy);
  return f > 0.2 && f < 0.95 && Math.hypot(z.x + dx * f - px, z.y + dy * f - py) < 12 ? f : -1;
};

/** the flashes: how long each is seen coming, and how far one may be turned from straight away */
export const GLARE_LEAD = 1, TURNED = 1.25;
export const flashAt = (z: Zone, i: number) => GLARE_LEAD + i * z.v;
export const away = (ang: number, x: number, y: number, px: number, py: number) => Math.abs(angDiff(ang, Math.atan2(py - y, px - x))) < TURNED;

/** the bent ray: where the seal of round r stands, and where the ray goes from a cube at (px, py) */
export const SEAL = 13, FAR = 190;
export const sealAt = (z: Zone, r: number) => ring(z, (at(z, 1) + r * (0.36 + at(z, 2 + r) * 0.28)) * TAU, 92);
export const bent = (z: Zone, r: number, px: number, py: number): [number, number, number] => {
  const a = Math.atan2(py - z.y, px - z.x) + 1.2 * (z.a < 0 ? -1 : 1) * (z.n > 3 && r & 1 ? -1 : 1);
  return [a, px + Math.cos(a) * FAR, py + Math.sin(a) * FAR];
};
export const bendHits = (z: Zone, r: number, px: number, py: number) => { const [, u, v] = bent(z, r, px, py), [x, y] = sealAt(z, r); return toLine(x, y, px, py, u, v) < SEAL; };

/** candles: how near one must come, and how much faster one of them burns down */
export const TEND = 15;
export const candleAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / z.n, 66);
export const hasty = (z: Zone, i: number) => z.n > 5 && i === Math.floor(at(z, 2) * z.n);

/** a figure drawn round the middle: the point at s (0..1, starting where the cube stood) */
export const ON_LINE = 13, STRAYED = 25;
export const traceAt = (z: Zone, s: number): P2 => {
  const k = z.n, w = s * TAU, R = 69 + (k > 3 ? 14 : 13) * Math.sin(w * k + at(z, 1) * TAU);
  return [z.x + Math.cos(w) * R, z.y + Math.sin(w) * R * 0.86];
};

// ---------------- the organ ----------------
/** five lines, and the notes that come along them */
export const LINE = 24, ON_PITCH = 13, SLIDE = 1.9;
export const noteT = (z: Zone, i: number) => 1.4 + i * z.v;
export const pitch = (z: Zone, i: number) => {
  let l = 1 + Math.floor(at(z, 1) * 3);
  for (let j = 1; j <= i; j++) { const s = 1 + Math.floor(at(z, 1 + j) * (z.n > 9 ? 3 : 2)), up = at(z, 40 + j) < 0.5 ? 1 : -1; l = l + up * s > 4 || l + up * s < 0 ? l - up * s : l + up * s; l = clamp(l, 0, 4); }
  return l;
};
export const lineY = (z: Zone, l: number) => z.y + (2 - l) * LINE;

/** a floor in squares, moved over only on the beat */
export const CELL = 27, HOP_T = 0.15, LANDS = 0.2;
export const beatT = (z: Zone, i: number) => 0.55 + i * z.v;
export const burns = (z: Zone, i: number, c: number, r: number) => {
  const m3 = (v: number) => ((v % 3) + 3) % 3, kind = Math.floor(at(z, i * 2 + 1) * 3), k = Math.floor(at(z, i * 2 + 2) * 3);
  return kind === 0 ? m3(c) !== k : kind === 1 ? m3(r) !== k : ((c + r + k) & 1) === 0;
};

/** keys laid in a ring: how long each sounds is z.a */
export const KEYS = 8, KEY_R = 13;
export const keyAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / KEYS, 72);
export const triad = (z: Zone, r: number) => { const b = Math.floor(at(z, 5 + r) * KEYS); return (z.n > 2 ? [0, 3, 5] : [0, 2, 4]).map((o) => (b + o) % KEYS); };

/** the censer: how long its chain, and the thorned lamps it is to break */
export const CHAIN = 42, THORNS = 15, SMASH = 20;
export const thornAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / z.n + (at(z, 2 + i) - 0.5) * 0.3, 80);

/** a breath: how many seconds of walking it holds, and how fast it comes back */
export const LUNGS = 1.3, INHALE = 1.8, SIGH = 0.85, SIGH_R = 18;
export const voiceAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / z.n + (at(z, 2 + i) - 0.5) * 0.4, 68 + at(z, 12 + i) * 24);
export const sighs = (z: Zone) => (z.v ? Math.floor((z.d - SIGH - 0.4) / z.v) : 0);

// ---------------- the lesser foes' ----------------
/** the wave of sound: how wide, how thick */
export const FAN = 0.5, THICK = 7;
export const waveR = (z: Zone, i = 0, t = z.t - z.w) => 12 + (t - i * 0.38) * z.v;
export const braidAt = (z: Zone, s: number, t = z.t - z.w): P2 => {
  const f = 10 + Math.max(0, t) * z.v, o = Math.sin(Math.max(0, t) * 6.4) * 17 * s;
  return [z.x + Math.cos(z.a) * f - Math.sin(z.a) * o, z.y + Math.sin(z.a) * f + Math.cos(z.a) * o];
};
/** how many seconds of the notes' way are marked beforehand; they fly on out of sight */
export const BRAID_SEEN = 1.35;
export const CLAP_L = 30, CLAP_W = 21, SPOT = 15, BLOW = 13;
const toLine = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, f = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(ax + dx * f - x, ay + dy * f - y);
};

/** which way a blade should face for the sake of this, or null */
export function hymnFacing(z: Zone, x: number, y: number): number | null {
  if (z.t < z.w) return null;
  if (z.k === WAVE) { const d = Math.hypot(z.x - x, z.y - y); return waveR(z) < d + 8 && d - waveR(z) < 60 ? Math.atan2(z.y - y, z.x - x) : null; }
  if (z.k !== BRAID) return null;
  const f = 10 + (z.t - z.w) * z.v, u = z.x + Math.cos(z.a) * f, v = z.y + Math.sin(z.a) * f;
  return Math.hypot(u - x, v - y) < 72 ? Math.atan2(v - y, u - x) : null;
}

// ---------------- a step ----------------
export function stepHymn(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem;
  /** (each hit of one game weighs less than the last: see graces.ts) */
  const smite = (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.8; return hit; };
  const pass = (T: number) => was < T && t >= T;
  const say = (s: string, c = '#8affc0', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  const burst = (x: number, y: number, c: number, n = 8) => {
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n + Math.random(), v = 40 + Math.random() * 70; fx.spawn(PK.Star, x, y, Math.cos(a) * v, Math.sin(a) * v, 0.5, i & 1 ? 0xffffff : c, { s: 2 }); }
    fx.light(x, y, 44, c, 0.8, 0.2);
  };
  switch (z.k) {
    case SHIELD: {
      // rounds held, how long the lamp has borne it, the last round that was lost
      const m = (z.mem ??= [0, 0, -1]);
      if (first) sfx.cue('ch_prism');
      const r = Math.floor(t / z.v), u = t - r * z.v;
      if (t < 0 || r >= roundsOf(z)) return;
      const [x, y] = lampAt(z, aimed(z, r));
      if (pass(r * z.v)) { m[1] = 0; sfx.cue('ch_aim', 0.9, 1 + r * 0.05); }
      if (pass(r * z.v + RAY_ON)) sfx.cue('ch_ray');
      if (u >= RAY_ON && m[2] !== r) {
        const f = can ? inRay(z, x, y, p.x, p.y) : -1;
        if (f > 0) { if (Math.random() < 0.6) fx.sparks(p.x, p.y, Math.atan2(z.y - p.y, z.x - p.x), 1.2, 2, 110, 0xffffff, GOLD, 0.2); } else m[1] += dt;
        if (m[1] > BEARS) {
          m[2] = r;
          burst(x, y, RED, 12);
          pillar(run, x, y, RED, true);
          run.shake(7, true);
          sfx.cue('ch_shatter');
          if (can && near(z, p.x, p.y)) smite(z.dmg, Math.atan2(y - p.y, x - p.x));
        }
      }
      if (!pass((r + 1) * z.v - 0.03) || m[2] === r) return;
      m[0]++;
      burst(x, y, GREEN);
      if (can && near(z, p.x, p.y)) { sfx.cue('ch_good', 0.8, 1 + r * 0.06); if (m[0] === roundsOf(z)) say('등불을 모두 지켰습니다!'); reward(run, 2.4); }
      return;
    }
    case GLARE: {
      // flashes taken, then where each comes from (two of them, the second NaN if there is none)
      const m = (z.mem ??= [0, ...Array(z.n * 4).fill(NaN)]);
      if (first) sfx.cue('ch_prism', 0.9, 1.15);
      if (t < 0 || !can) return;
      for (let i = 0; i < z.n; i++) {
        const o = 1 + i * 4, T = flashAt(z, i);
        if (pass(T - GLARE_LEAD) || (on && T - GLARE_LEAD <= 0 && m[o] !== m[o])) {
          // it comes from somewhere ahead, so there is always a turn to make
          const a = p.moveAng + (Math.random() - 0.5) * 2.2, b = a + (Math.random() < 0.5 ? 1 : -1) * 1.45;
          m[o] = p.x + Math.cos(a) * 64; m[o + 1] = p.y + Math.sin(a) * 58;
          if (z.a > 0 && i & 1) { m[o + 2] = p.x + Math.cos(b) * 64; m[o + 3] = p.y + Math.sin(b) * 58; }
          sfx.cue('ch_glint', 0.8, 1 + (i % 4) * 0.06);
        }
        if (!pass(T) || !near(z, p.x, p.y)) continue;
        sfx.cue('ch_flash');
        run.flash(0.35, 0xfff8e0);
        for (const q of [0, 2]) {
          const x = m[o + q], y = m[o + 1 + q];
          if (x !== x) continue;
          fx.light(x, y, 150, 0xfff4d0, 1.4, 0.3);
          fx.ring(x, y, 6, 90, 0.3, GOLD, 4);
          if (away(p.moveAng, x, y, p.x, p.y)) continue;
          m[0]++;
          run.shake(5, true);
          smite(z.dmg * 0.85, Math.atan2(y - p.y, x - p.x));
        }
      }
      if (pass(z.d - 0.02) && !m[0] && near(z, p.x, p.y)) { say('섬광을 모두 등졌습니다!'); reward(run, 8); }
      return;
    }
    case BEND: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('ch_prism', 1, 0.9);
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= roundsOf(z)) return;
      if (pass(r * z.v + 0.01)) sfx.cue('ch_aim', 0.9, 0.9 + r * 0.05);
      if (!pass((r + 1) * z.v - 0.08) || !can || !near(z, p.x, p.y)) return;
      const [, u, v] = bent(z, r, p.x, p.y), [x, y] = sealAt(z, r), ok = bendHits(z, r, p.x, p.y);
      fx.tracer(z.x, z.y, p.x, p.y, GOLD, 7, 0.24);
      fx.tracer(z.x, z.y, p.x, p.y, 0xffffff, 3, 0.2);
      [0xff6a7a, 0xffd870, 0x7af0a8, 0x7ab8ff].forEach((c, i) => fx.tracer(p.x, p.y, ok ? x + (i - 1.5) * 2 : u + (i - 1.5) * 9, ok ? y : v, c, 3, 0.26));
      sfx.cue('ch_beam');
      if (ok) { m[0]++; burst(x, y, GREEN, 12); sfx.cue('ch_shatter', 0.7, 1.2); say(m[0] === 1 ? '빛이 꺾여 봉인을 맞혔습니다!' : '좋습니다!'); reward(run, 4.2); return; }
      burst(x, y, RED, 12);
      fx.tracer(x, y, p.x, p.y, RED, 4, 0.2);
      run.shake(6, true);
      smite(z.dmg, Math.atan2(y - p.y, x - p.x));
      return;
    }
    case VIGIL: {
      // how many went out, then how long each still has
      const m = (z.mem ??= [0, ...Array.from({ length: z.n }, (_, i) => z.v * (0.5 + 0.5 * at(z, 10 + i)))]);
      if (first) sfx.cue('ch_candles');
      if (t < 0 || t > z.d) return;
      for (let i = 0; i < z.n; i++) {
        const [x, y] = candleAt(z, i);
        m[1 + i] -= dt * (hasty(z, i) ? 1.3 : 1);
        if (can && m[1 + i] < z.v * 0.92 && Math.hypot(p.x - x, p.y - y) < TEND) {
          m[1 + i] = z.v;
          sfx.cue('ch_kindle', 0.9, 1 + (i % 5) * 0.05);
          fx.light(x, y - 8, 46, 0xffc870, 1, 0.3);
          for (let q = 0; q < 6; q++) fx.spawn(PK.Star, x, y - 10, (q - 2.5) * 9, -40 - Math.random() * 20, 0.5, q & 1 ? 0xffffff : GOLD, { s: 1 });
        }
        if (m[1 + i] > 0) continue;
        m[1 + i] = z.v * 0.85;
        m[0]++;
        for (let q = 0; q < 6; q++) fx.spawn(PK.Smoke, x, y - 10, (q - 2.5) * 5, -20, 0.7, 0x8890b0, { s: 3 });
        fx.tracer(x, y - 8, p.x, p.y, RED, 4, 0.2);
        run.shake(5, true);
        sfx.cue('ch_snuff');
        if (can && near(z, p.x, p.y)) smite(z.dmg * 0.85, Math.atan2(y - p.y, x - p.x));
      }
      if (pass(z.d - 0.02) && can && !m[0] && near(z, p.x, p.y)) { for (let i = 0; i < z.n; i++) { const [x, y] = candleAt(z, i); burst(x, y - 8, GOLD, 5); } say('촛불을 모두 지켰습니다!'); reward(run, 9); }
      return;
    }
    case TRACE: {
      // where along the figure it began, how much of it is walked, when it last strayed, times strayed
      const m = (z.mem ??= [0, 0, -9, 0]);
      if (first) {
        sfx.cue('ch_figure');
        let b = 1e9;
        for (let i = 0; i < 72; i++) { const [x, y] = traceAt(z, i / 72), d = Math.hypot(x - p.x, y - p.y); if (d < b) { b = d; m[0] = i / 72; } }
      }
      if (t < 0 || t > z.d || !can || !near(z, p.x, p.y)) return;
      const dir = z.a < 0 ? -1 : 1, pt = (s: number) => traceAt(z, m[0] + dir * s), old = m[1];
      while (m[1] < 1) { const [x, y] = pt(m[1] + 1 / 240); if (Math.hypot(x - p.x, y - p.y) > ON_LINE) break; m[1] += 1 / 240; }
      if (Math.floor(m[1] * 12) > Math.floor(old * 12)) sfx.cue('ch_step', 0.8, 0.8 + m[1] * 0.7);
      if (m[1] > old && Math.random() < 0.5) fx.spawn(PK.Star, p.x, p.y + 4, 0, -14, 0.4, GOLD, { s: 1 });
      if (m[1] >= 0.995) {
        for (let i = 0; i < 24; i++) { const [x, y] = traceAt(z, i / 24); fx.spawn(PK.Star, x, y, 0, -46, 0.6, i & 1 ? GOLD : 0xffffff, { s: 2 }); }
        sfx.cue('ch_whole');
        say(m[3] ? '문양을 이었습니다!' : '문양을 흠 없이 이었습니다!');
        reward(run, m[3] ? 6 : 9);
        return over(z);
      }
      const [x, y] = pt(m[1]);
      if (t > 0.35 && Math.hypot(x - p.x, y - p.y) > STRAYED && t - m[2] > 0.8) {
        m[2] = t;
        m[3]++;
        fx.tracer(x, y, p.x, p.y, RED, 4, 0.2);
        sfx.cue('ch_snuff', 0.9, 1.1);
        fx.pop(p.x, p.y - 20, '문양에서 벗어났습니다', '#ff9aa4', 1.1, true);
        smite(z.dmg * 0.6, Math.atan2(y - p.y, x - p.x));
      }
      if (!pass(z.d - 0.02)) return;
      for (let i = 0; i < 8; i++) { const [u, v] = traceAt(z, i / 8); pillar(run, u, v, RED); }
      sfx.cue('ch_shatter');
      run.shake(8, true);
      smite(z.dmg * (1 - m[1] * 0.4), Math.atan2(y - p.y, x - p.x));
      return;
    }
    case STAFF: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('ch_staff');
      if (t < 0 || !can) return;
      for (let i = 0; i < z.n; i++) {
        if (!pass(noteT(z, i)) || !near(z, p.x, p.y)) continue;
        const l = pitch(z, i), y = lineY(z, l), ok = Math.abs(p.y - y) < ON_PITCH;
        sfx.cue(ok ? 'ch_note' : 'ch_sour', 1, ok ? [0.75, 0.84, 1, 1.12, 1.26][l] : 1);
        fx.ring(p.x, y, 4, ok ? 26 : 40, 0.25, ok ? GREEN : RED, 3);
        if (ok) { burst(p.x, y, GOLD, 5); continue; }
        m[0]++;
        run.shake(5, true);
        for (const o of [-60, 60]) fx.tracer(p.x + o, y, p.x, p.y, RED, 3, 0.18);
        smite(z.dmg * 0.8, y > p.y ? TAU / 4 : -TAU / 4);
      }
      if (pass(z.d - 0.02) && !m[0] && near(z, p.x, p.y)) { say('노래를 틀리지 않았습니다!'); reward(run, 9); }
      return;
    }
    case HOP: {
      // in it or not, burns, its column and row, the ones it came from, when it last hopped, the way last asked for (x, y, when)
      const m = (z.mem ??= [0, 0, 0, 0, 0, 0, -9, 0, 0, -9]);
      if (first) sfx.cue('ch_grid');
      if (on) { m[0] = +near(z, p.x, p.y); m[2] = m[4] = Math.round((p.x - z.x) / CELL); m[3] = m[5] = Math.round((p.y - z.y) / CELL); }
      if (t < 0 || t > z.d || !can || !m[0]) return;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 34) { const a = Math.round(Math.atan2(p.vy, p.vx) / (TAU / 8)) * (TAU / 8); m[7] = Math.round(Math.cos(a)); m[8] = Math.round(Math.sin(a)); m[9] = t; }
      for (let i = 0; i < z.n; i++) {
        if (pass(beatT(z, i))) {
          m[4] = m[2]; m[5] = m[3];
          if (t - m[9] < 0.12) { m[2] += m[7]; m[3] += m[8]; m[6] = t; fx.dust(p.x, p.y + 5, 4); }
          sfx.cue('ch_beat', 0.9, i % 4 ? 1 : 1.25);
        }
        if (!pass(beatT(z, i) + LANDS)) continue;
        for (let c = -7; c <= 7; c++) for (let r = -5; r <= 5; r++) if (burns(z, i, m[2] + c, m[3] + r) && (c * 3 + r * 5 + i) % 4 === 0) fx.spawn(PK.Spark, z.x + (m[2] + c) * CELL, z.y + (m[3] + r) * CELL, 0, -60, 0.3, RED, { s: 2 });
        sfx.cue('ch_burst', 0.8);
        run.shake(3, true);
        if (burns(z, i, m[2], m[3])) { m[1]++; smite(z.dmg * 0.8, p.sword.aim); }
      }
      // nothing but the beat moves it
      const f = ease.outCubic(clamp((t - m[6]) / HOP_T, 0, 1));
      p.x = z.x + (m[4] + (m[2] - m[4]) * f) * CELL;
      p.y = z.y + (m[5] + (m[3] - m[5]) * f) * CELL;
      p.hopping = 2;
      if (pass(z.d - 0.02) && !m[1]) { say('박자를 놓치지 않았습니다!'); reward(run, 9); }
      return;
    }
    case CHORD: {
      // chords struck, the key it stands on, the last round that is over, then when each key was struck
      const m = (z.mem ??= [0, -1, -1, ...Array(KEYS).fill(-99)]);
      if (first) sfx.cue('ch_keys');
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= roundsOf(z) || !can || !near(z, p.x, p.y)) return;
      if (pass(r * z.v)) { m.fill(-99, 3); m[1] = -2; sfx.cue('ch_aim', 0.8, 0.8 + r * 0.1); }
      const want = triad(z, r);
      let i = -1;
      for (let q = 0; q < KEYS; q++) { const [x, y] = keyAt(z, q); if (Math.hypot(p.x - x, p.y - y) < KEY_R + 1) i = q; }
      // (one that it stood on as the round began rings if it is asked for, and is no mistake if it is not)
      if (m[1] === -2 && want.indexOf(i) < 0) m[1] = i;
      if (i !== m[1]) {
        m[1] = i;
        if (i >= 0 && m[2] !== r) {
          const [x, y] = keyAt(z, i), j = want.indexOf(i);
          if (j < 0) { m.fill(-99, 3); sfx.cue('ch_sour', 0.9); fx.ring(x, y, 4, 24, 0.25, RED, 3); fx.pop(x, y - 14, '틀린 건반입니다', '#ff9aa4', 1, true); }
          else { m[3 + i] = t; sfx.cue('ch_note', 1, [0.8, 1, 1.2][j]); burst(x, y, GOLD, 5); }
          if (j >= 0 && want.every((q) => t - m[3 + q] < z.a)) {
            m[2] = r;
            m[0]++;
            for (const q of want) { const [u, v] = keyAt(z, q), [a, b] = keyAt(z, want[(want.indexOf(q) + 1) % 3]); fx.tracer(u, v, a, b, GREEN, 3, 0.3); burst(u, v, GREEN, 6); }
            sfx.cue('ch_chord');
            say(m[0] === 1 ? '화음이 울렸습니다!' : '좋습니다!');
            reward(run, 4.6);
            // the rest of its time is not waited out
            z.t += Math.max(0, (r + 1) * z.v - t - 0.45);
            return;
          }
        }
      }
      if (!pass((r + 1) * z.v - 0.06) || m[2] === r) return;
      for (const q of want) { const [u, v] = keyAt(z, q); pillar(run, u, v, RED); }
      sfx.cue('ch_blare');
      run.shake(7, true);
      smite(z.dmg, p.sword.aim);
      return;
    }
    case CENSER: {
      // broken so far, the ball's place and speed, when a thorn last pricked, then for each lamp whether it is broken
      const m = (z.mem ??= [0, p.x, p.y + 20, 0, 0, -9, ...Array(z.n).fill(0)]);
      if (first) sfx.cue('ch_chain');
      if (t > z.d || !can || !near(z, p.x, p.y)) return;
      const drag = Math.exp(-dt * 0.55);
      m[3] *= drag; m[4] *= drag;
      m[1] += m[3] * dt; m[2] += m[4] * dt;
      const dx = m[1] - p.x, dy = m[2] - p.y, d = Math.hypot(dx, dy) || 1;
      if (d > 200) { m[1] = p.x; m[2] = p.y; } else if (d > CHAIN) {
        // the chain is taut: whatever would take it farther out is lost, and it is pulled along
        const nx = dx / d, ny = dy / d, out = (m[3] - p.vx) * nx + (m[4] - p.vy) * ny;
        m[1] = p.x + nx * CHAIN; m[2] = p.y + ny * CHAIN;
        if (out > 0) { m[3] -= nx * out; m[4] -= ny * out; }
      }
      if (Math.random() < 0.5) fx.spawn(PK.Smoke, m[1], m[2] - 4, 0, -12, 0.6, 0xa8b0d8, { s: 2 });
      if (t < 0) return;
      for (let i = 0; i < z.n; i++) {
        if (m[6 + i]) continue;
        const [x, y] = thornAt(z, i);
        if (Math.hypot(m[1] - x, m[2] - y) < SMASH && Math.hypot(m[3], m[4]) > 22) {
          m[6 + i] = 1;
          m[0]++;
          burst(x, y, SKY, 12);
          fx.shards(x, y, 10, 0x9ad0ff, 0xffffff, 1.4);
          run.hitstop(0.05, true);
          run.shake(5, true);
          sfx.cue('ch_smash', 1, 0.95 + m[0] * 0.05);
          fx.pop(x, y - 14, `${m[0]}/${z.n}`, '#c8e8ff', 1.2, true);
          if (m[0] === z.n) { say('향로로 모두 깨뜨렸습니다!'); reward(run, 9); return over(z); }
        } else if (Math.hypot(p.x - x, p.y - y) < THORNS + 3 && t - m[5] > 0.9) {
          m[5] = t;
          sfx.cue('ch_prick');
          smite(z.dmg * 0.6, Math.atan2(y - p.y, x - p.x));
        }
      }
      if (!pass(z.d - 0.02)) return;
      for (let i = 0; i < z.n; i++) if (!m[6 + i]) { const [x, y] = thornAt(z, i); pillar(run, x, y, RED, true); burst(x, y, RED, 10); }
      sfx.cue('ch_shatter');
      run.shake(8, true);
      smite(z.dmg * (0.6 + 0.4 * (1 - m[0] / z.n)), p.sword.aim);
      return;
    }
    case BREATH: {
      // gathered, breath left, until when it gasps, where it was, then each voice, then where each sigh comes down
      const N = sighs(z), m = (z.mem ??= [0, LUNGS, -9, p.x, p.y, ...Array(z.n).fill(0), ...Array(N * 2).fill(NaN)]);
      if (first) sfx.cue('ch_inhale');
      if (t < 0 || t > z.d || !can || !near(z, p.x, p.y)) { m[3] = p.x; m[4] = p.y; return; }
      if (t < m[2]) { p.x = m[3]; p.y = m[4]; m[1] = Math.min(LUNGS, m[1] + dt * 0.9); }
      const gone = Math.hypot(p.x - m[3], p.y - m[4]) / 92;
      m[3] = p.x; m[4] = p.y;
      // a dash takes what its way is worth
      m[1] = gone > dt * 0.25 ? m[1] - Math.min(gone, dt * 4) : Math.min(LUNGS, m[1] + dt * INHALE);
      if (m[1] <= 0 && t > m[2]) {
        m[1] = 0.12;
        m[2] = t + 0.65;
        sfx.cue('ch_gasp');
        fx.pop(p.x, p.y - 20, '숨이 찼습니다', '#ff9aa4', 1.2, true);
        smite(z.dmg * 0.7, p.sword.aim);
      }
      for (let i = 0; i < z.n; i++) {
        if (m[5 + i]) continue;
        const [x, y] = voiceAt(z, i);
        if (Math.hypot(p.x - x, p.y - y) > 14) continue;
        m[5 + i] = 1;
        m[0]++;
        burst(x, y, GOLD, 9);
        sfx.cue('ch_voice', 1, 0.8 + m[0] * 0.08);
        fx.pop(x, y - 14, `${m[0]}/${z.n}`, '#ffe8b0', 1.2, true);
        if (m[0] === z.n) { sfx.cue('ch_whole'); say('노래를 끝까지 이었습니다!'); reward(run, 9); return over(z); }
      }
      for (let i = 0; i < N; i++) {
        const T = 0.4 + i * z.v, o = 5 + z.n + i * 2;
        if (pass(T)) { m[o] = p.x; m[o + 1] = p.y; sfx.cue('ch_glint', 0.6, 0.8); }
        if (!pass(T + SIGH)) continue;
        pillar(run, m[o], m[o + 1], SKY);
        sfx.cue('ch_burst', 0.8, 1.1);
        if (Math.hypot(p.x - m[o], p.y - m[o + 1]) < SIGH_R + 2) smite(z.dmg * 0.7, p.sword.aim);
      }
      if (!pass(z.d - 0.02)) return;
      sfx.cue('ch_blare');
      run.shake(8, true);
      for (let i = 0; i < z.n; i++) if (!m[5 + i]) { const [x, y] = voiceAt(z, i); pillar(run, x, y, RED); }
      smite(z.dmg * (0.6 + 0.4 * (1 - m[0] / z.n)), p.sword.aim);
      return;
    }
    // ---- the lesser foes' ----
    case TRAIL: {
      const m = (z.mem ??= [0]);
      if (on) sfx.cue('ch_flame', 0.7);
      if (t < 0 || t > z.d) return;
      const f = Math.random() * z.n;
      if (Math.random() < 0.7) fx.spawn(PK.Spark, z.x + Math.cos(z.a) * f, z.y + Math.sin(z.a) * f, (Math.random() - 0.5) * 10, -26, 0.35, Math.random() < 0.5 ? 0xffd870 : z.c, { s: 2 });
      if (m[0] || !can || toLine(p.x, p.y, z.x, z.y, z.x + Math.cos(z.a) * z.n, z.y + Math.sin(z.a) * z.n) > 8) return;
      if (run.hazard(z.dmg * 0.8, Math.atan2(z.y - p.y, z.x - p.x)) !== 'dash') m[0] = 1;
      return;
    }
    case WAVE: {
      const m = (z.mem ??= Array(z.n).fill(0));
      if (on) sfx.cue('ch_toll', 0.8);
      if (t < 0 || t > z.d || !can) return;
      const d = Math.hypot(p.x - z.x, p.y - z.y), a = Math.atan2(p.y - z.y, p.x - z.x);
      for (let i = 0; i < z.n; i++) {
        const R = waveR(z, i);
        if (m[i] || R < 12 || Math.abs(d - R) > THICK + 2 || Math.abs(angDiff(z.a, a)) > FAN + 4 / d) continue;
        if (run.hazard(z.dmg, a + Math.PI) === 'dash') continue;
        m.fill(1);
      }
      return;
    }
    case BRAID: {
      const m = (z.mem ??= [0, 0]);
      if (on) sfx.cue('ch_sing', 0.8);
      if (t < 0 || t > z.d || !can) return;
      for (const i of [0, 1]) {
        const [x, y] = braidAt(z, i ? 1 : -1);
        if (Math.random() < 0.4) fx.spawn(PK.Spark, x, y, 0, 0, 0.25, z.c, { s: 1 });
        if (m[i] || Math.hypot(p.x - x, p.y - y) > 9.5) continue;
        if (run.hazard(z.dmg, Math.atan2(y - p.y, x - p.x)) === 'dash') continue;
        fx.sparks(x, y, 0, 3, 5, 110, z.c, 0xffffff, 0.25);
        m.fill(1);
        return over(z);
      }
      return;
    }
    case CLAP: {
      if (first) { z.mem = [0]; sfx.cue('ch_page', 0.7); }
      if (!on) return;
      sfx.cue('ch_clap', 0.9);
      const c = Math.cos(z.a), s = Math.sin(z.a), dx = p.x - z.x, dy = p.y - z.y;
      fx.dust(z.x - s * CLAP_L, z.y + c * CLAP_L, 4);
      fx.dust(z.x + s * CLAP_L, z.y - c * CLAP_L, 4);
      run.shake(2, false);
      if (can && Math.abs(dx * c + dy * s) < CLAP_W + 3 && Math.abs(dy * c - dx * s) < CLAP_L + 3) run.hazard(z.dmg, Math.atan2(-dy, -dx));
      return;
    }
    case FOCUS: {
      // it follows, a little too slowly, and stands still for the last moment
      const m = (z.mem ??= [z.x, z.y]);
      if (first) sfx.cue('ch_focus', 0.7);
      if (t < -0.42 && can) { const dx = p.x - m[0], dy = p.y - m[1], d = Math.hypot(dx, dy), v = Math.min(d, z.v * dt); if (d > 0.5) { m[0] += (dx / d) * v; m[1] += (dy / d) * v; } }
      if (!on) return;
      sfx.cue('ch_scorch', 0.8);
      pillar(run, m[0], m[1], 0xfff0b0);
      if (can && Math.hypot(p.x - m[0], p.y - m[1]) < SPOT + 3) run.hazard(z.dmg, Math.atan2(m[1] - p.y, m[0] - p.x) || p.sword.aim);
      return;
    }
    case GALE: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('ch_inhale', 0.5, 1.2);
      if (on) sfx.cue('ch_gale', 0.9);
      if (t < 0 || t > z.d) return;
      const c = Math.cos(z.a), s = Math.sin(z.a), o = (Math.random() - 0.5) * BLOW * 2, f = Math.random() * z.n * 0.6;
      fx.spawn(PK.Spark, z.x + c * f - s * o, z.y + s * f + c * o, c * 210, s * 210, 0.3, Math.random() < 0.5 ? 0xffffff : z.c, { s: 2 });
      const u = (p.x - z.x) * c + (p.y - z.y) * s, v = (p.y - z.y) * c - (p.x - z.x) * s;
      if (!can || u < 0 || u > z.n || Math.abs(v) > BLOW + 4) return;
      if (p.inv <= 0) { p.x += c * z.v * dt; p.y += s * z.v * dt; }
      if (m[0]) return;
      const got = run.hazard(z.dmg, z.a + Math.PI);
      if (got !== 'dash') m[0] = 1;
      if (got === 'parry') over(z);
    }
  }
}
