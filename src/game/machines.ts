// The arcade's own dangers: moving floors, walls with a hole in them, a magnet, bombs that go off crosswise, shades that
// charge in the order they lit up, a board that turns, a stair that runs out and comes back, a hook to be torn off.
// Like the dangers in zones.ts they have no body, and every screen judges its own cube against them.
import { UNTIE, carolsFor, stepCarol } from './carols';
import { drawCarol } from './carolsArt';
import { DAISY, bloomsFor, stepBloom } from './blooms';
import { drawBloom } from './bloomsArt';
import { CHOP, brawlsFor, stepBrawl } from './brawls';
import { drawBrawl } from './brawlsArt';
import { WHIP, stepWild, wildsFor } from './wilds';
import { drawWild } from './wildsArt';
import { SMELT, forgesFor, stepForge } from './forges';
import { drawForge } from './forgesArt';
import { SLAM, stepStrain, strainsFor } from './strains';
import { drawStrain } from './strainsArt';
import { SNAP, floodsFor, stepFlood } from './floods';
import { drawFlood } from './floodsArt';
import { DRUM, stepSurgery, surgeryFor } from './surgery';
import { drawSurgery } from './surgeryArt';
import { STAFF, fissionFor, stepFission } from './fission';
import { drawFission } from './fissionArt';
import { ECHO, reignsFor, stepReign } from './reigns';
import { drawReign } from './reignsArt';
import { TRADE, bladesFor, stepBlade } from './blades';
import { drawBlade } from './bladesArt';
import { SHIELD, hymnsFor, stepHymn } from './hymns';
import { drawHymn } from './hymnsArt';
import { SCAR, gracesFor, stepGrace } from './graces';
import { drawGrace } from './gracesArt';
import { NOTES, countsFor, drawCount, stepCount } from './counts';
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { sfx } from '../engine/audio';
import { PK } from './fx';
import type { Run } from './run';
import { SIGNAL, drawRiddle, staysFor, stepRiddle } from './riddles';
import { RALLY, drawTrick, stepTrick, tricksFor } from './tricks';
import type { Zone } from './zones';

export const BELT = 3, GATE = 4, PULL = 5, BOMB = 6, LAMP = 7, GHOST = 8, BOARD = 9, STAIR = 10, HOOK = 11;

const RED = 0xff5464, GREEN = 0x6affa8;
const LANE = 28, BELT_L = 168, CRATE = 9, CRATE_GAP = 84;
export const GATE_R = 150, GATE_OUT = 255;
const GATE_H = 135, HOLE = 24, G = 18;
export const STAIR_STEP = 0.05, STAIR_SIDE = 3;
/** how many squares a stair runs through: out, across and back */
export const stairLen = (n: number) => n * 2 + STAIR_SIDE - 1;
export const TILE = 34;
const NEON = [0x3ad8f4, 0xffd23a, 0xc06aff, 0x56e678, 0xff5a72, 0x5a8cff, 0xff9a3a];
const SHAPE: [number, number][][] = [
  [[-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0]], [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]], [[-1, -0.5], [0, -0.5], [1, -0.5], [0, 0.5]],
  [[0, -0.5], [1, -0.5], [-1, 0.5], [0, 0.5]], [[-1, -0.5], [0, -0.5], [0, 0.5], [1, 0.5]], [[-1, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]], [[1, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]],
];

/** seconds it stays after its warning is over */
export const lasts = (z: Zone) => (z.k >= STAFF ? fissionFor(z) : z.k >= DRUM ? surgeryFor(z) : z.k >= SNAP ? floodsFor(z) : z.k >= ECHO ? reignsFor(z) : z.k >= SMELT ? forgesFor(z) : z.k >= WHIP ? wildsFor(z) : z.k >= CHOP ? brawlsFor(z) : z.k >= SLAM ? strainsFor(z) : z.k >= TRADE ? bladesFor(z) : z.k >= SHIELD ? hymnsFor(z) : z.k >= DAISY ? bloomsFor(z) : z.k >= SCAR ? gracesFor(z) : z.k >= UNTIE ? carolsFor(z) : z.k >= NOTES ? countsFor(z) : z.k >= RALLY ? tricksFor(z) : z.k >= SIGNAL ? staysFor(z) : z.k === BOMB ? 0.42 : z.k === LAMP ? 0 : z.k === BOARD ? 0.4 : z.d + (z.k === STAIR ? 0.35 : 0.25));

const into = (z: Zone, x: number, y: number, a = z.a): [number, number] => {
  const c = Math.cos(a), s = Math.sin(a), dx = x - z.x, dy = y - z.y;
  return [dx * c + dy * s, dy * c - dx * s];
};
const out = (z: Zone, u: number, v: number, a = z.a): [number, number] => {
  const c = Math.cos(a), s = Math.sin(a);
  return [z.x + u * c - v * s, z.y + u * s + v * c];
};
const way = (i: number) => (i & 1 ? 1 : -1);
/** where the crates stand on lane i */
const crates = (z: Zone, i: number, t: number) => [0, 1, 2, 3].map((j) => {
  const L = BELT_L * 2, u = i * 53 + j * CRATE_GAP + way(i) * z.v * t;
  return (((u % L) + L) % L) - BELT_L;
});
/** scrap number j on its way to the magnet: angle, distance (<0: not there) */
const scrap = (z: Zone, j: number, t: number): [number, number] => [z.a + j * 2.4, 205 - (t - (j * (z.d - 0.75)) / z.n) * 215];
/** square number i of a stair */
function stair(z: Zone, i: number): [number, number] {
  if (i < z.n) return [i * G, 0];
  if (i < z.n + STAIR_SIDE - 1) return [(z.n - 1) * G, (i - z.n + 1) * G * z.v];
  return [(stairLen(z.n) - 1 - i) * G, STAIR_SIDE * G * z.v];
}
const boardAngle = (z: Zone) => (z.v * TAU * ease.inOutSine(clamp((z.t / z.w - 0.34) / 0.36, 0, 1))) / 4;
export const boardKey = (cells: [number, number][]) => cells.reduce((s, [x, y], i) => s + (x + 2 + (y + 2) * 5) * 25 ** i, 0);
const safeCells = (z: Zone) => [0, 1, 2].map((i) => Math.floor(z.n / 25 ** i) % 25).map((q): [number, number] => [(q % 5) - 2, Math.floor(q / 5) - 2]);

export function stepMachine(run: Run, z: Zone, dt: number) {
  if (z.k >= STAFF) return stepFission(run, z, dt);
  if (z.k >= DRUM) return stepSurgery(run, z, dt);
  if (z.k >= SNAP) return stepFlood(run, z, dt);
  if (z.k >= ECHO) return stepReign(run, z, dt);
  if (z.k >= SMELT) return stepForge(run, z, dt);
  if (z.k >= WHIP) return stepWild(run, z, dt);
  if (z.k >= CHOP) return stepBrawl(run, z, dt);
  if (z.k >= SLAM) return stepStrain(run, z, dt);
  if (z.k >= TRADE) return stepBlade(run, z, dt);
  if (z.k >= SHIELD) return stepHymn(run, z, dt);
  if (z.k >= DAISY) return stepBloom(run, z, dt);
  if (z.k >= SCAR) return stepGrace(run, z, dt);
  if (z.k >= UNTIE) return stepCarol(run, z, dt);
  if (z.k >= NOTES) return stepCount(run, z, dt);
  if (z.k >= RALLY) return stepTrick(run, z, dt);
  if (z.k >= SIGNAL) return stepRiddle(run, z, dt);
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0;
  if (z.k === BELT) {
    if (on) sfx.cue('dash_press', 0.7, 0.8);
    if (t < 0 || t > z.d || !can) return;
    const H = (z.n * LANE) / 2, [u, v] = into(z, p.x, p.y), i = Math.floor((v + H) / LANE);
    if (i < 0 || i >= z.n || Math.abs(u) > BELT_L) return;
    if (p.dashT <= 0) {
      p.x += Math.cos(z.a) * way(i) * z.v * 0.45 * dt;
      p.y += Math.sin(z.a) * way(i) * z.v * 0.45 * dt;
    }
    if (z.cd > 0 || Math.abs(v - (i + 0.5) * LANE + H) > CRATE + 3) return;
    if (!crates(z, i, t).some((b) => Math.abs(b - u) < CRATE + 3)) return;
    z.cd = 0.6;
    run.hazard(z.dmg, z.a + (way(i) > 0 ? Math.PI : 0));
  } else if (z.k === GATE) {
    if (on) sfx.cue('shot_press', 1, 0.7);
    if (t < 0 || t > z.d || z.hit || !can) return;
    const [u, v] = into(z, p.x, p.y);
    if (Math.abs(u + GATE_R - z.v * t) > 10 || Math.abs(v) > GATE_H || Math.abs(v - z.n) < HOLE - 3) return;
    z.hit = true;
    run.hazard(z.dmg, z.a + Math.PI);
  } else if (z.k === PULL) {
    if (t < 0 || t > z.d || !can) return;
    const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d > 16 && d < 260 && p.dashT <= 0) {
      const v = z.v * Math.min(1, t / 0.4) * dt;
      p.x += (dx / d) * v;
      p.y += (dy / d) * v;
    }
    if (z.cd > 0) return;
    for (let j = 0; j < z.n; j++) {
      const [a, R] = scrap(z, j, t);
      if (R > 200 || R < 20 || Math.hypot(z.x + Math.cos(a) * R - p.x, z.y + Math.sin(a) * R - p.y) > 9) continue;
      z.cd = 0.5;
      run.hazard(z.dmg, a);
      break;
    }
  } else if (z.k === BOMB) {
    if (!on) return;
    for (let i = 0; i < 4; i++) fx.sparks(z.x, z.y, z.a + (i * TAU) / 4, 0.16, 4, 230, 0xffb03a, 0xffffff, 0.24);
    fx.light(z.x, z.y, 56, 0xffa040, 0.9, 0.18);
    run.shake(3, true);
    sfx.cue('foe_crate', 1, 1.15);
    const [u, v] = into(z, p.x, p.y);
    if (can && Math.min(Math.abs(u), Math.abs(v)) < 10 && Math.max(Math.abs(u), Math.abs(v)) < z.v + 4) run.hazard(z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
  } else if (z.k === LAMP) {
    if (z.t - dt < z.v && z.t >= z.v) {
      const c = NEON[z.n % 7];
      fx.ring(z.x, z.y, 6, 26, 0.3, c, 3);
      fx.light(z.x, z.y, 60, c, 1, 0.24);
      // every one a step higher than the last
      sfx.cue('shot_tetra', 1.2, 0.8 + z.d * 0.14);
    }
  } else if (z.k === GHOST) {
    if (on) sfx.cue('dash_tetra', 0.9, 1.1), run.shake(2.5, true);
    if (t < 0 || t > z.d) return;
    const s = (z.v * t) / z.d, [x, y] = out(z, s, 0);
    for (let i = 0; i < 2; i++) fx.spawn(PK.Spark, x + (i - 0.5) * 12, y, 0, 0, 0.3, NEON[z.n % 7], { s: 3 });
    const [u, v] = into(z, p.x, p.y);
    if (z.hit || !can || Math.abs(u - s) > 19 || Math.abs(v) > 14) return;
    z.hit = true;
    run.hazard(z.dmg, z.a + Math.PI);
  } else if (z.k === BOARD) {
    if (!on) return;
    sfx.cue('slam_tetra', 0.9, 1.1);
    run.shake(5, true);
    run.flash(0.16, 0xff6a80);
    const [u, v] = into(z, p.x, p.y, boardAngle(z));
    if (can && !safeCells(z).some(([x, y]) => Math.abs(u - x * TILE) < TILE / 2 + 2 && Math.abs(v - y * TILE) < TILE / 2 + 2)) run.hazard(z.dmg, p.swordAim);
  } else if (z.k === STAIR) {
    if (t < 0 || t > z.d) return;
    const n = stairLen(z.n), i1 = Math.min(n - 1, Math.floor(t / STAIR_STEP)), i0 = Math.floor(was / STAIR_STEP);
    if (i1 !== i0 && i1 % 3 === 0) sfx.cue('foe_mino', 0.8, 0.8 + i1 * 0.025);
    if (z.hit || !can) return;
    const [u, v] = into(z, p.x, p.y);
    for (let i = Math.max(0, i1 - 1); i <= i1; i++) {
      const [cu, cv] = stair(z, i);
      if (Math.abs(u - cu) > G / 2 + 2 || Math.abs(v - cv) > G / 2 + 2) continue;
      z.hit = true;
      run.hazard(z.dmg, z.a + (i < z.n ? Math.PI : 0));
      break;
    }
  } else if (z.k === HOOK) {
    if (z.hit || t < 0 || !can) return;
    const dx = z.x - p.x, dy = z.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (on) sfx.cue('cut_tetra', 1, 0.7);
    if (d > z.v) {
      // torn off
      z.hit = true;
      z.t = z.w + z.d;
      fx.sparks(p.x, p.y, Math.atan2(dy, dx), 0.8, 12, 170, GREEN, 0xffffff, 0.35);
      fx.ring(p.x, p.y, 4, 22, 0.25, GREEN, 2);
      sfx.cue('shot_tetra', 1.1, 1.5);
    } else if (t >= z.d) {
      z.hit = true;
      fx.flare(p.x, p.y, 14, 0xff8a9a, 0.12);
      run.shake(5, true);
      sfx.cue('slam_tetra', 0.8, 1.3);
      run.hazard(z.dmg, Math.atan2(dy, dx));
    } else if (p.dashT <= 0) {
      p.x += (dx / d) * 22 * dt;
      p.y += (dy / d) * 22 * dt;
    }
  }
}

/** a square block, flat: rim, face and a darker window */
function block(g: Gfx, x: number, y: number, a: number, s: number, c: number, fade = 1) {
  const h = s / 2;
  if (fade < 1) return g.quad(x, y, a, -h, -h, s, s, c, fade, 1, true);
  g.quad(x, y, a, -h - 1, -h - 1, s + 2, s + 2, 0x0c0a14);
  g.quad(x, y, a, -h, -h, s, s, mix(c, 0xffffff, 0.5));
  g.quad(x, y, a, -h + 1, -h + 1, s - 1, s - 1, mix(c, 0x000000, 0.4));
  g.quad(x, y, a, -h + 1, -h + 1, s - 2, s - 2, c);
  if (s > 9) g.quad(x, y, a, -h + 4, -h + 4, s - 8, s - 8, mix(c, 0x000000, 0.25));
}

export function drawMachine(g: Gfx, z: Zone, clock: number, over: boolean, px: number, py: number) {
  if (z.k >= STAFF) return drawFission(g, z, clock, over, px, py);
  if (z.k >= DRUM) return drawSurgery(g, z, clock, over, px, py);
  if (z.k >= SNAP) return drawFlood(g, z, clock, over, px, py);
  if (z.k >= ECHO) return drawReign(g, z, clock, over, px, py);
  if (z.k >= SMELT) return drawForge(g, z, clock, over, px, py);
  if (z.k >= WHIP) return drawWild(g, z, clock, over, px, py);
  if (z.k >= CHOP) return drawBrawl(g, z, clock, over, px, py);
  if (z.k >= SLAM) return drawStrain(g, z, clock, over, px, py);
  if (z.k >= TRADE) return drawBlade(g, z, clock, over, px, py);
  if (z.k >= SHIELD) return drawHymn(g, z, clock, over, px, py);
  if (z.k >= DAISY) return drawBloom(g, z, clock, over, px, py);
  if (z.k >= SCAR) return drawGrace(g, z, clock, over, px, py);
  if (z.k >= UNTIE) return drawCarol(g, z, clock, over, px, py);
  if (z.k >= NOTES) return drawCount(g, z, clock, over, px, py);
  if (z.k >= RALLY) return drawTrick(g, z, clock, over, px, py);
  if (z.k >= SIGNAL) return drawRiddle(g, z, clock, over, px, py);
  const k = clamp(z.t / z.w, 0, 1), t = z.t - z.w, blink = Math.sin(clock * 34) > 0, edge = k > 0.65 && blink ? 0xffffff : RED;
  if (z.k === BELT) {
    const H = (z.n * LANE) / 2, gone = clamp((t - z.d) / 0.25, 0, 1), L = BELT_L * ease.outCubic(k) * (1 - gone);
    for (let i = 0; i < z.n; i++) {
      const v = i * LANE - H, d = way(i), c = d > 0 ? 0x3ad8f4 : 0xffb03a;
      if (!over) {
        g.quad(z.x, z.y, z.a, -L, v + 1, L * 2, LANE - 2, 0x0a0c18, 0.62, 1, true);
        for (const o of [1, LANE - 2]) g.quad(z.x, z.y, z.a, -L, v + o, L * 2, 1, c, 0.5, 1, true);
        // arrows that run the way it carries
        const run = (((Math.max(0, t) * z.v * d + clock * 6 * d) % 28) + 28) % 28;
        for (let u = -L + run; u < L - 6; u += 28)
          for (const q of [0, 1, 2]) g.quad(z.x, z.y, z.a, u + d * q * 2, v + LANE / 2 - 5 + q * 2, 2, 10 - q * 4, c, 0.42, 1, true);
        if (t < 0) for (const u of crates(z, i, 0)) if (Math.abs(u) < L) g.quad(z.x, z.y, z.a, u - CRATE, v + LANE / 2 - CRATE, CRATE * 2, CRATE * 2, 0xff3040, 0.2 + k * 0.3, 1, true);
      }
      if (!over && t >= 0 && !gone) {
        for (const u of crates(z, i, t)) {
          const far = clamp((BELT_L - Math.abs(u)) / 14, 0, 1), [x, y] = out(z, u, v + LANE / 2);
          if (far > 0) block(g, x, y, z.a, Math.round(CRATE * 2 * far), c);
        }
      }
    }
  } else if (z.k === GATE) {
    if (t > z.d) return;
    const s = -GATE_R + z.v * Math.max(0, t);
    if (!over) {
      // the way through, lit on the floor before the wall gets there
      const [x, y] = out(z, 0, z.n);
      g.quad(x, y, z.a, Math.max(s, -GATE_R), -HOLE + 3, Math.max(0, GATE_R - Math.max(s, -GATE_R)), HOLE * 2 - 6, GREEN, 0.1 + k * 0.07, 1, true);
      for (let u = s + 16 + ((clock * 50) % 22); u < GATE_R - 6; u += 22) for (const q of [0, 1, 2]) g.quad(x, y, z.a, u + q * 2, -5 + q * 2, 2, 10 - q * 4, GREEN, 0.5, 1, true);
      return;
    }
    for (let v = -GATE_H + 8; v < GATE_H; v += 16) {
      if (Math.abs(v - z.n) < HOLE + 5) continue;
      const [x, y] = out(z, s, v);
      if (t < 0) g.quad(x, y, z.a, -7, -7, 14, 14, edge, 0.2 + k * 0.4, 1, true);
      else {
        block(g, x, y, z.a, 15, 0x6a7498);
        g.quad(x, y, z.a, 4, -7, 3, 7, 0xffc42e);
        g.quad(x, y, z.a, 4, 0, 3, 7, 0x221a28);
      }
    }
    for (const e of [-1, 1]) {
      const [x, y] = out(z, s, z.n + e * HOLE);
      g.quad(x, y, z.a, -9, -1, 18, 3, GREEN, t < 0 ? k : 1);
      g.glow(x, y, 12, GREEN, 0.35);
    }
  } else if (z.k === PULL) {
    if (t > z.d) return;
    const f0 = clamp((z.d - t) / 0.3, 0, 1); // it lets go: all of it dwindles
    if (!over) {
      // squares closing in on it
      for (let i = 0; i < 5; i++) {
        const f = 1 - (((clock * 0.9 + i / 5) % 1) + 1) % 1, R = 26 + f * 150, a = Math.min(1, (1 - f) * 1.6) * 0.62 * k * f0;
        for (let q = 0; q < 4; q++) g.quad(z.x, z.y, (q * TAU) / 4, R, -R * 0.7, 3, R * 1.4, i & 1 ? 0xff6a4a : 0x6aa0ff, a, 1, true);
      }
      return;
    }
    if (t < 0) return;
    for (let j = 0; j < z.n; j++) {
      const [a, R] = scrap(z, j, t);
      if (R > 200 || R < 22) continue;
      // (swallowed as it comes near)
      const x = z.x + Math.cos(a) * R, y = z.y + Math.sin(a) * R, f = f0 * clamp((R - 18) / 22, 0, 1);
      g.glowLine(x, y, x + Math.cos(a) * 16 * f, y + Math.sin(a) * 16 * f, 4, 0xff9a5a, 0.4 * f);
      block(g, x, y, a + clock * 5, 8 * f, j % 3 ? 0xa8b4d8 : 0xffb03a);
    }
  } else if (z.k === BOMB) {
    if (!over) {
      if (t > 0) return;
      for (const q of [0, 1]) {
        g.quad(z.x, z.y, z.a + (q * TAU) / 4, -z.v, -7, z.v * 2, 14, 0x000000, 0.22, 1, true);
        g.quad(z.x, z.y, z.a + (q * TAU) / 4, -z.v * k, -7, z.v * 2 * k, 14, 0xff3040, 0.14 + k * 0.2, 1, true);
        for (const o of [-7, 6]) for (const s of [-1, 1]) g.quad(z.x, z.y, z.a + (q * TAU) / 4, s > 0 ? 7 : -z.v, o, z.v - 7, 1, edge, 0.55, 1, true);
      }
      return;
    }
    if (t < 0) {
      // three lamps go out one by one
      const s = 13 + (k > 0.7 && blink ? 2 : 0);
      block(g, z.x, z.y, z.a, s, k > 0.7 && blink ? 0xffffff : 0xff6a3a);
      for (let i = 0; i < 3; i++) g.quad(z.x, z.y, z.a, -5 + i * 4, -1, 2, 3, k < 0.34 * (3 - i) ? 0xfff2a0 : 0x3a1210);
    } else {
      const f = clamp(t / 0.42, 0, 1), w = 9 * (1 - f);
      for (let i = 0; i < 4; i++)
        for (let u = 8; u < z.v; u += 13) {
          const [x, y] = out(z, u, 0, z.a + (i * TAU) / 4), q = clamp(1.4 - f * 1.6 - (u / z.v) * 0.3, 0, 1);
          if (q > 0) block(g, x, y, z.a, Math.max(3, Math.round(13 * q)), f < 0.25 ? 0xffffff : mix(0xffe08a, 0xff5a2a, f));
        }
      g.glow(z.x, z.y, z.v, 0xffa040, 0.4 * (1 - f));
      if (w > 1) g.quad(z.x, z.y, z.a, -w, -w, w * 2, w * 2, 0xffffff);
    }
  } else if (z.k === LAMP) {
    if (!over || t >= 0) return;
    const c = NEON[z.n % 7], lit = clamp(1 - Math.abs(z.t - z.v - 0.1) / 0.2, 0, 1), s = 9 + lit * 3, up = clamp(z.t / 0.2, 0, 1);
    g.glow(z.x, z.y, 24 + lit * 20, c, 0.14 + lit * 0.6);
    for (const [u, v] of SHAPE[z.n % 7]) {
      const x = z.x + u * s, y = z.y + v * s;
      if (lit > 0.05) block(g, x, y, 0, Math.round(s), mix(c, 0xffffff, lit * 0.75));
      else {
        block(g, x, y, 0, s, c, 0.2 * up);
        for (let q = 0; q < 4; q++) g.quad(x, y, (q * TAU) / 4, s / 2 - 1, -s / 2, 1, s, c, 0.6 * up, 1, true);
      }
    }
  } else if (z.k === GHOST) {
    const c = NEON[z.n % 7];
    if (!over) {
      if (t < 0) {
        g.quad(z.x, z.y, z.a, 0, -13, z.v, 26, 0x000000, 0.25, 1, true);
        g.quad(z.x, z.y, z.a, 0, -13, z.v * k, 26, 0xff3040, 0.18 + k * 0.2, 1, true);
        for (const o of [-13, 12]) g.quad(z.x, z.y, z.a, 0, o, z.v, 1, edge, 0.8, 1, true);
      }
      return;
    }
    if (t > z.d + 0.2) return;
    const s = (z.v * Math.max(0, t)) / z.d, fade = 1 - clamp((t - z.d) / 0.2, 0, 1), [x, y] = out(z, s, 0);
    g.glow(x, y, 34, c, 0.5 * fade);
    for (const [u, v] of SHAPE[z.n % 7]) block(g, x + u * 12, y + v * 12, 0, Math.round(12 * fade), t < 0 ? mix(c, 0xffffff, k * 0.6) : c);
  } else if (z.k === BOARD) {
    if (over) return;
    const a = boardAngle(z), f = clamp(t / 0.4, 0, 1), R = TILE * 2.5;
    // everything but the green squares
    g.quad(z.x, z.y, a, -340, -340, 680, 680, t < 0 ? 0x200410 : 0xff3a50, t < 0 ? 0.22 + k * 0.14 : 0.45 * (1 - f), 1, true);
    if (t < 0) g.quad(z.x, z.y, a, -R, -R, R * 2, R * 2, 0xff3040, 0.08 + k * 0.14, 1, true);
    for (let i = 0; i <= 5; i++) for (const q of [0, 1]) g.quad(z.x, z.y, a + (q * TAU) / 4, -R, i * TILE - R, R * 2, 1, edge, (i % 5 ? 0.35 : 0.85) * (1 - f), 1, true);
    for (const [x, y] of safeCells(z)) {
      const u = x * TILE - TILE / 2, v = y * TILE - TILE / 2;
      if (f < 0.5) {
        g.quad(z.x, z.y, a, u + 1, v + 1, TILE - 1, TILE - 1, 0x0c3a26);
        g.quad(z.x, z.y, a, u + 5, v + 5, TILE - 9, TILE - 9, blink ? 0x2f9a66 : 0x268456);
        g.quad(z.x, z.y, a, u + TILE / 2 - 4, v + TILE / 2 - 4, 8, 8, GREEN);
      }
      for (let q = 0; q < 4; q++) {
        const [cx, cy] = out(z, x * TILE, y * TILE, a);
        g.quad(cx, cy, a + (q * TAU) / 4, TILE / 2 - 2, -TILE / 2 + 1, 2, TILE - 1, 0xd8ffe8, 1 - f, 1, true);
      }
    }
    // which way it will turn, and how far: a row of arrowheads along each side
    if (z.t < z.w * 0.4) {
      const s = Math.sign(z.v), n = Math.abs(z.v);
      for (let q = 0; q < 4; q++)
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 7; j++) g.quad(z.x, z.y, a + (q * TAU) / 4, R + 5 + j * 1.3, s * (j * 1.6 + i * 15 - 10 + ((clock * 30) % 8)), Math.max(1, 17 - j * 2.6), 2, 0xffe46a, 0.95, 1, true);
    }
  } else if (z.k === STAIR) {
    const n = stairLen(z.n), at = t / STAIR_STEP;
    for (let i = 0; i < n; i++) {
      const [u, v] = stair(z, i), age = at - i, c = i < z.n ? 0x56e678 : i < z.n + STAIR_SIDE - 1 ? 0xffd23a : 0xff5a72;
      const [x, y] = out(z, u, v);
      if (!over) {
        if (age > 0) continue;
        const f = clamp(k * 1.5 - (i / n) * 0.5, 0, 1);
        g.quad(x, y, z.a, -G / 2 + 1, -G / 2 + 1, G - 2, G - 2, i < z.n ? 0xff3040 : 0xb02858, f * 0.3, 1, true);
        // small arrows: the way it runs
        if (i % 2 === 0) for (const q of [0, 1, 2]) g.quad(x, y, z.a + (i < z.n ? 0 : i < z.n + STAIR_SIDE - 1 ? (z.v * TAU) / 4 : Math.PI), q * 2 - 2, -4 + q * 2, 2, 8 - q * 4 || 1, edge, f * 0.8, 1, true);
      } else if (age > 0 && age < 9) {
        const s = age < 1.6 ? G + 3 : G * clamp(1 - (age - 1.6) / 7, 0, 1);
        if (s > 2) block(g, x, y, z.a, Math.round(s), age < 1.6 ? 0xffffff : c);
      }
    }
  } else if (z.k === HOOK) {
    const end = clamp((t - z.d) / 0.25, 0, 1);
    if (!over) {
      if (z.hit) return;
      // get out of this square ring and it lets go
      const a = 0.35 + k * 0.4;
      g.ring(z.x, z.y, z.v, 2, GREEN, a);
      for (let i = 0; i < 8; i++) for (const q of [0, 1, 2]) g.quad(z.x, z.y, (i * TAU) / 8 + 0.2, z.v - 12 + q * 2 + ((clock * 14) % 5), -4 + q * 2, 2, 8 - q * 4 || 1, GREEN, a, 1, true);
      return;
    }
    if (z.hit && end >= 1) return;
    const dx = px - z.x, dy = py - z.y, d = Math.hypot(dx, dy) || 1, reach = Math.min(1, ease.outCubic(k)) * (z.hit ? 1 - end : 1), n = Math.max(2, Math.floor((Math.min(d, z.v) * reach) / 9)), q = clamp(t / z.d, 0, 1);
    const c = q > 0.7 && blink ? 0xffffff : mix(0xffe46a, 0xff3a50, q), a = Math.atan2(dy, dx);
    for (let i = 1; i <= n; i++) {
      const s = (i / n) * Math.min(d, z.v) * reach, sway = Math.sin(clock * 16 + i) * (1 - q) * 2;
      block(g, z.x + Math.cos(a) * s - Math.sin(a) * sway, z.y + Math.sin(a) * s + Math.cos(a) * sway, a, i === n ? 10 : 7, i === n ? c : i & 1 ? 0xc8d0f0 : c);
    }
  }
}
