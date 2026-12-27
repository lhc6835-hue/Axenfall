// How the games of quests.ts look: holes, traps, flags and trees, an old adventure's command window, potions, pots and
// chicks, all in flat shapes. Red is where it hurts, green where to be.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { digit } from './digits';
import { edge, peeping } from './folkArt';
import { GOLD, GREEN, RED } from './graces';
import { bar } from './gracesArt';
import {
  BACKFIRE, BANNER, BEAM, BEAM_W, BURNS, CHICKS, CIRCLE, COMMAND, DROP, DROP_R, ESCORT, FALLS, FC, FLY, FR, FS, HELD, MOLE, OPENS, PATH, PEEP, POTION, POTS, QUEST, SNARE, SPEAR, SPEAR_GAP, SPEAR_R, STONE_GAP, STOPS, TILE_R, TIMBER,
  chickAt, dollsIn, flagAt, foul, gateAt, goalOf, holeAt, landsAt, moleIn, needs, plotAt, potAt, potionAt, roundsIn, taskOf, thingAt, tileAt, trapAt, treeAt,
} from './quests';
import { at } from './graces';
import type { Zone } from './zones';

const R = Math.round, WOOD = 0x8a5a34, WOODL = 0xc08a50, STEEL = 0xd4dcec, IRON = 0x8a94a8;
/** the ground under an object */
const shade = (g: Gfx, x: number, y: number, w: number) => g.ellipse(x, y, w, w * 0.36, 0x0c2018, 0.38, true);

/** a spot something is about to come down on */
function mark(g: Gfx, x: number, y: number, r: number, f: number, blink: boolean, c = RED) {
  g.ellipse(x, y, r, r * 0.86, c, 0.16 + f * 0.22, true);
  g.ring(x, y, r, 1.6, f > 0.7 && blink ? 0xffffff : c, 0.95, 0.86);
  g.ring(x, y, r * (1 - f) + 2, 1, 0xffffff, 0.7, 0.86);
}
function spear(g: Gfx, x: number, y: number, up: number, k = 1) {
  const X = R(x + up * 0.22), Y = R(y - up);
  g.quad(X, Y, -1.35, 0, -2, 36, 4, edge(WOODL), k); g.quad(X, Y, -1.35, 0, -1, 35, 2, WOODL, k); g.quad(X, Y, -1.35, 30, -3, 5, 6, 0xd83a4a, k);
  g.poly([X - 4, Y - 8, X + 5, Y - 7, X - 1, Y + 3], edge(STEEL), k); g.poly([X - 2.4, Y - 7, X + 3.4, Y - 6.4, X - 0.6, Y + 0.6], STEEL, k);
}
function stone(g: Gfx, x: number, y: number, r: number) {
  g.poly([x - r, y - r * 0.3, x - r * 0.4, y - r, x + r * 0.6, y - r * 0.8, x + r, y + r * 0.2, x + r * 0.4, y + r, x - r * 0.7, y + r * 0.8], edge(0x9a9aa8));
  const q = r - 1.4; g.poly([x - q, y - q * 0.3, x - q * 0.4, y - q, x + q * 0.6, y - q * 0.8, x + q, y + q * 0.2, x + q * 0.4, y + q, x - q * 0.7, y + q * 0.8], 0x9a9aa8); g.poly([x - q * 0.7, y - q * 0.3, x - q * 0.3, y - q * 0.8, x + q * 0.4, y - q * 0.6, x, y], 0xc8c8d8);
}
/** the blue window of an old adventure */
function pane(g: Gfx, x: number, y: number, w: number, h: number, c = 0x1c2c80) {
  const X = R(x - w / 2), Y = R(y - h / 2);
  g.rect(X - 1, Y - 1, w + 2, h + 2, edge(0xffffff)); g.rect(X, Y, w, h, 0xffffff); g.rect(X + 1, Y + 1, w - 2, h - 2, edge(c)); g.rect(X + 2, Y + 2, w - 4, h - 4, c); g.rect(X + 2, Y + 2, w - 4, 2, mix(c, 0xffffff, 0.22));
}
const P = (g: Gfx, x: number, y: number, a = 0) => new Xf(g, x, y, a);
function swordIcon(g: Gfx, x: number, y: number, c = STEEL) { const X = P(g, x, y, -0.79); X.q(-4, -2, 14, 4, edge(c)); X.q(-4, -1, 13, 2, c); X.q(-6, -5, 3, 10, edge(GOLD)); X.q(-5.4, -4, 1.8, 8, GOLD); X.q(-11, -2, 6, 4, edge(WOODL)); X.q(-10, -1, 5, 2, WOODL); }
function shieldIcon(g: Gfx, x: number, y: number) { const X = P(g, x, y); X.poly2([-8, -8, 8, -8, 8, 2, 0, 10, -8, 2], edge(GOLD)); X.poly2([-7, -7, 7, -7, 7, 1.6, 0, 8.6, -7, 1.6], GOLD); X.poly2([-5, -5, 5, -5, 5, 1, 0, 6, -5, 1], 0x3a7ae8); X.q(-1, -4, 2, 8, 0xffffff); X.q(-3.6, -2, 7.2, 2, 0xffffff); }
function bootIcon(g: Gfx, x: number, y: number) { const X = P(g, x, y); X.q(-6, -9, 9, 14, edge(0x5ac870)); X.q(-6, 2, 16, 8, edge(0x5ac870)); X.q(-5, -8, 7, 12, 0x5ac870); X.q(-5, 3, 14, 4, 0x5ac870); X.q(-5, 7, 14, 2, 0x8a5a34); X.q(-5, -8, 7, 2, 0xffffff); X.tri(-6, -5, -12, -9, -6, -1, 0xffffff); X.tri(-6, -1, -11, -3, -6, 3, 0xffffff); }
const ICON = [swordIcon, shieldIcon, bootIcon];
function boltIcon(g: Gfx, x: number, y: number) { g.poly([x + 3, y - 10, x - 6, y + 1, x, y + 1, x - 3, y + 10, x + 7, y - 2, x + 1, y - 2], edge(0xffe860)); g.tri(x + 2, y - 8, x - 4, y, x + 2, y, 0xffe860); g.tri(x - 1, y - 1, x + 5, y - 1, x - 2, y + 8, 0xffe860); }
function flask(g: Gfx, x: number, y: number, c: number, s = 1) {
  const X = P(g, x, y);
  X.q(-4 * s, -14 * s, 8 * s, 5 * s, edge(0xc89058)); X.q(-3 * s, -13 * s, 6 * s, 4 * s, 0xc89058); X.q(-3.4 * s, -10 * s, 6.8 * s, 7 * s, edge(0xe8f4ff)); X.q(-2.4 * s, -9 * s, 4.8 * s, 6 * s, 0xe8f4ff);
  X.poly2([-3.4 * s, -5 * s, 3.4 * s, -5 * s, 9 * s, 1 * s, 9 * s, 8 * s, 6 * s, 11 * s, -6 * s, 11 * s, -9 * s, 8 * s, -9 * s, 1 * s], edge(0xe8f4ff));
  X.poly2([-2.4 * s, -4 * s, 2.4 * s, -4 * s, 7.8 * s, 1.6 * s, 7.8 * s, 7.4 * s, 5.4 * s, 9.8 * s, -5.4 * s, 9.8 * s, -7.8 * s, 7.4 * s, -7.8 * s, 1.6 * s], 0xe8f4ff);
  X.poly2([-7 * s, 1.6 * s, 7 * s, 1.6 * s, 6.8 * s, 7 * s, 5 * s, 8.8 * s, -5 * s, 8.8 * s, -6.8 * s, 7 * s], c); X.q(-6.4 * s, 1.6 * s, 12.8 * s, 1.6 * s, mix(c, 0xffffff, 0.5)); X.q(-5 * s, 3.8 * s, 2 * s, 3.4 * s, 0xffffff);
}
function pot(g: Gfx, x: number, y: number) {
  const X = P(g, x, y);
  X.q(-6, -11, 12, 4, edge(0xf0a868)); X.q(-5, -10, 10, 2, 0xf0a868); X.poly2([-5, -8, 5, -8, 10, -2, 10, 4, 6, 9, -6, 9, -10, 4, -10, -2], edge(0xd07a44)); X.poly2([-4.4, -7, 4.4, -7, 8.8, -1.6, 8.8, 3.4, 5.4, 8, -5.4, 8, -8.8, 3.4, -8.8, -1.6], 0xd07a44);
  X.q(-8.6, -1, 17.2, 3, 0xffe0a8); for (let i = 0; i < 5; i++) X.q(-7.6 + i * 3.4, -1 + (i & 1), 1.8, 2, 0xb04a34); X.q(-5.6, -5.6, 2.4, 3.4, 0xf4b080);
}
function chick(g: Gfx, x: number, y: number, time: number, i: number, run: boolean) {
  const hop = run ? Math.abs(Math.sin(time * 13 + i)) * 3 : 0, X = P(g, x, y - hop);
  shade(g, x, y + 5, 5);
  X.q(-5, -5, 10, 10, edge(0xffe050)); X.q(-4, -4, 8, 8, 0xffe050); X.q(-4, -4, 8, 2, 0xfff4a0); X.q(-1, -7, 2, 2, 0xffe050); X.q(3, -1, 4, 3, edge(0xff9a3a)); X.q(4, -1, 3, 2, 0xff9a3a); X.q(-6, -1 - (run ? hop : 0), 3, 3, 0xf0b830); X.q(-3, 5, 2, 2, 0xff9a3a); X.q(1, 5, 2, 2, 0xff9a3a);
}
function pennant(g: Gfx, x: number, y: number, c: number, time: number, h = 40) {
  const X = R(x), Y = R(y), w = 22;
  g.rect(X - 2, Y - h, 4, h + 2, edge(WOODL)); g.rect(X - 1, Y - h + 1, 2, h, WOODL); g.disc(X, Y - h - 1, 3, edge(GOLD)); g.disc(X, Y - h - 1, 2, GOLD);
  for (let i = 0; i < w; i++) { const o = R(Math.sin(time * 6 - i * 0.35) * i * 0.13), H = i > w - 6 ? 14 - (i - w + 6) * 2 : 14, t = Y - h + 3 + o + (14 - H) / 2; g.rect(X + 2 + i, R(t) - 1, 1, H + 2, edge(i % 9 < 1 ? mix(c, 0x000000, 0.2) : c)); g.rect(X + 2 + i, R(t), 1, H, i % 9 < 1 ? mix(c, 0x000000, 0.2) : c); if (i > 4 && i < 13) g.rect(X + 2 + i, R(t) + 5, 1, 3, 0xffffff); }
}
/** a tree seen from the front: trunk and a crown in three flat steps; lean turns it round its foot */
function tree(g: Gfx, x: number, y: number, lean: number, cuts: number, side: number) {
  const X = P(g, x, y, lean);
  X.q(-5.5, -46, 11, 49, edge(0x9a6438)); X.q(-4.5, -46, 9, 48, 0x9a6438); X.q(-4.5, -46, 3, 48, 0xc48a52); X.q(2, -40, 2.5, 42, 0x744628);
  if (cuts) { X.poly2([side * 6, -12, side * 6, -3, -side * (cuts > 1 ? 4 : 0), -7.5], edge(0xf4d8a0)); X.poly2([side * 5, -10.6, side * 5, -4.4, side * (cuts > 1 ? -2.4 : 1.4), -7.5], 0xf4d8a0); }
  for (const [u, v, r] of [[0, -58, 24], [-15, -46, 15], [15, -46, 15], [0, -76, 15]] as const) X.disc(u, v, r + 1.4, edge(0x2c8a48));
  for (const [u, v, r] of [[0, -58, 24], [-15, -46, 15], [15, -46, 15], [0, -76, 15]] as const) X.disc(u, v, r, 0x2c8a48);
  for (const [u, v, r] of [[-2, -62, 19], [-15, -49, 10], [12, -50, 9], [-1, -79, 11]] as const) X.disc(u, v, r, 0x4cb454);
  for (const [u, v, r] of [[-6, -68, 9], [-17, -52, 5], [-3, -82, 5]] as const) X.disc(u, v, r, 0x90dc6a);
  for (const [u, v] of [[9, -56], [-10, -50], [3, -72], [16, -45]] as const) { X.disc(u, v, 3, edge(0xff5a5a)); X.disc(u, v, 2, 0xff5a5a); }
}

export function drawQuest(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  if (t > z.d || !m) return;
  /** javelins and the like: rings on the ground, the thing itself above */
  const rain = (o: number, gap: number, lead: number, rad: number, till: number, thing: (x: number, y: number, up: number, k: number) => void) => {
    for (let j = 0; landsAt(j, gap) < till; j++) {
      const T = landsAt(j, gap), u = t - T, x = m[o + j * 2], y = m[o + j * 2 + 1];
      if (x === undefined || x !== x || u < -lead || u > 0.5) continue;
      if (!top) { if (u < 0) mark(g, x, y, rad, 1 + u / lead, blink); } else if (u > -0.22) thing(x, y, Math.max(0, -u) * 900, u < 0.3 ? 1 : 1 - (u - 0.3) / 0.2);
    }
  };
  switch (z.k) {
    case MOLE: {
      const r = clamp(Math.floor(t / z.v), 0, roundsIn(z) - 1), u = t - r * z.v, h = moleIn(z, r), dolls = dollsIn(z, r), done = m[2] === r;
      for (let i = 0; i < 6; i++) {
        const [x, y] = holeAt(z, i), s = clamp(k * 1.6 - i * 0.1, 0, 1), live = t >= 0 && (i === h || dolls.includes(i)), shake = live && u < PEEP ? Math.sin(clock * 50) * 1.2 : 0;
        if (!top) {
          g.ellipse(x, y + 1, 24 * s, 12 * s, 0x9a6638); g.ellipse(x, y - 1, 21 * s, 9.4 * s, 0xc48c50); g.ellipse(x, y, 17 * s, 7.4 * s, 0x20131c);
          for (let j = 0; j < 7; j++) { const a = j * 0.9 + i; g.rect(R(x + Math.cos(a) * 22 * s), R(y + Math.sin(a) * 11 * s), 2, 2, j & 1 ? 0xe0b070 : 0x744a2c); }
          continue;
        }
        if (s < 1 || !live) continue;
        const f = u < PEEP ? 0.16 : done ? Math.max(0, 0.5 - (u - PEEP) * 0.4) : ease.outBack(clamp((u - PEEP) / 0.14, 0, 1)) * (1 - clamp((u - z.v + 0.12) / 0.12, 0, 1));
        peeping(g, x + shake, y, f, clock + i, done && blink && i === h, i !== h);
        // the near lip of the hole goes over them
        for (let q = -20; q <= 20; q++) { const d = Math.sqrt(1 - (q / 21) ** 2) * 9; g.rect(R(x + q), R(y + d - 1), 1, 5, q % 5 ? 0xb47c44 : 0xe0b070); }
        if (i === h && !done && u >= PEEP) g.ring(x, y - 8, 24 + Math.sin(clock * 14) * 1.5, 1.6, GREEN, 0.9);
      }
      return;
    }
    case SNARE:
      if (top) return;
      for (let i = 0; i < z.n; i++) {
        const [x, y] = trapAt(z, i, z.n), shut = m[0] & (1 << i), s = clamp(k * 1.5 - i * 0.12, 0, 1), w = 15 * s, o = shut ? 0.3 : 1;
        if (s <= 0) continue;
        if (!shut) { g.ellipse(x, y, 19, 13, GREEN, 0.14 + 0.08 * Math.sin(clock * 6 + i), true); g.ring(x, y, 19 + Math.sin(clock * 6 + i), 1.4, GREEN, 0.8, 0.7); }
        g.ring(x, y, w, 5, edge(shut ? 0x6a7288 : IRON), 1, 0.64 * o); g.ring(x, y, w, 2.6, shut ? 0x6a7288 : IRON, 1, 0.64 * o);
        for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU, X = x + Math.cos(a) * w, Y = y + Math.sin(a) * w * 0.64 * o, up = shut ? 9 : 6; g.tri(X - 3, Y + 1, X + 3, Y + 1, X - Math.cos(a) * 3, Y - up, edge(shut ? 0x9aa2b4 : 0xffffff)); g.tri(X - 1.8, Y, X + 1.8, Y, X - Math.cos(a) * 2.4, Y - up + 1.8, shut ? 0x9aa2b4 : 0xffffff); }
        g.disc(x, y, 4, edge(shut ? 0x6a7288 : GOLD)); g.disc(x, y, 3, shut ? 0x6a7288 : GOLD);
      }
      return;
    case BANNER: {
      const [x, y] = flagAt(z, Math.max(0, t)), f = clamp(m[0] / (z.d * HELD), 0, 1), won = !!m[1], s = ease.outCubic(k), c = won ? GREEN : Math.hypot(x - px, (y - py) / 0.86) < CIRCLE ? GREEN : GOLD;
      if (!top) {
        g.ellipse(x, y, CIRCLE * s, CIRCLE * 0.86 * s, c, 0.18, true); g.ring(x, y, CIRCLE * s, 1.6, c, 1, 0.86);
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + clock * 0.3; g.rect(R(x + Math.cos(a) * (CIRCLE + 5) * s) - 1, R(y + Math.sin(a) * (CIRCLE + 5) * 0.86 * s) - 1, 3, 3, i / 16 < f ? GREEN : 0xffffff); }
      } else { pennant(g, x, y, won ? 0x3ac870 : mix(0xe04848, 0x3ac870, f), clock, 42 * s); if (!won) bar(g, x, y + 8, 40, f, GREEN); }
      if (!won) rain(2, SPEAR_GAP, SPEAR, SPEAR_R, z.d - 0.1, (X, Y, up, a) => spear(g, X, Y, up, a));
      return;
    }
    case TIMBER: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), o = 2 + z.n * 3;
      for (let i = 0; i <= r; i++) {
        const [x, y] = treeAt(z, i), q = 2 + i * 3, u = t - i * z.v, grow = i ? clamp(u / 0.3, 0, 1) : k, fell = m[q] === 2 ? clamp((t - m[q + 1]) / FALLS, 0, 1) : 0, gone = clamp((u - z.v + 0.1) / 0.3, 0, 1), way = m[q + 2];
        if (gone >= 1 || grow <= 0) continue;
        if (!top) {
          shade(g, x, y + 2, 16);
          // where to stand, and which way it would go
          if (m[q] < 2 && i === r) { const b = Math.atan2(z.y - y, z.x - x), X = x - Math.cos(b) * 21, Y = y - Math.sin(b) * 21; g.disc(X, Y, 11, GREEN, 0.2 + 0.1 * Math.sin(clock * 9), true); g.ring(X, Y, 11, 1.6, GREEN); for (let j = 0; j < 4; j++) { const f = 14 + ((j * 10 + clock * 26) % 40), u1 = x + Math.cos(b) * f, v1 = y + Math.sin(b) * f; g.quad(u1, v1, b, -3, -1.5, 6, 3, GREEN, 0.75); } }
          g.ellipse(x, y + 1, 9, 5, edge(0xf0cc90)); g.ellipse(x, y, 8, 4.2, 0xf0cc90); g.ellipse(x, y, 5, 2.6, 0xc89858);
          continue;
        }
        if (fell < 1) { const L = fell * fell * 1.5; let a = 0; if (m[q] === 2) a = Math.cos(way) >= 0 ? L : -L; const dy = m[q] === 2 ? Math.sin(way) * fell * fell * 20 : 0; if (grow > 0.95 || i) tree(g, x + (m[q] === 1 ? Math.sin(clock * 30) * 0.4 : 0), y + dy + (1 - grow) * 12, a, m[q], px < x ? -1 : 1); }
        else {
          // lying where it fell
          const X = P(g, x, y, way + Math.PI / 2); X.q(-6, -50, 12, 50, edge(0x9a6438)); X.q(-5, -50, 10, 49, 0x9a6438); X.q(-5, -50, 3, 49, 0xc48a52);
          for (const [u1, v1, rr] of [[0, -58, 20], [-13, -48, 12], [13, -48, 12], [0, -74, 12]] as const) { X.disc(u1, v1, rr + 1.4, edge(0x3c9c4c)); } for (const [u1, v1, rr] of [[0, -58, 20], [-13, -48, 12], [13, -48, 12], [0, -74, 12]] as const) X.disc(u1, v1, rr, 0x3c9c4c); for (const [u1, v1, rr] of [[-3, -62, 12], [-11, -50, 6], [2, -76, 7]] as const) X.disc(u1, v1, rr, 0x80d060);
        }
      }
      rain(o, STONE_GAP, SPEAR, SPEAR_R + 1, z.d - 0.3, (X, Y, up, a) => { if (a > 0.5) stone(g, X, Y - 4 - up * 0.6, 8); });
      return;
    }
    case BACKFIRE: {
      const W = FC * FS, H = FR * FS;
      if (!top) g.rect(R(z.x - W / 2) - 2, R(z.y - H / 2) - 2, W + 4, H + 4, 0x7a5a24, k);
      for (let i = 0; i < FC * FR; i++) {
        const [cx, cy] = plotAt(z, i), T = m[3 + i], x = R(cx - FS / 2), y = R(cy - FS / 2), s = clamp(k * 2 - (Math.abs(cx - z.x) + Math.abs(cy - z.y)) / 170, 0, 1), age = T > 0 ? t - T : -1;
        if (s <= 0) continue;
        if (!top) {
          const bare = T < 0, ash = age > BURNS;
          g.rect(x, y, FS, FS, bare ? 0xc89a5c : ash ? 0x3a3034 : 0xa07830);
          for (let j = 0; j < 5; j++) { const u = x + 2 + Math.floor(at(z, 500 + i * 7 + j) * 16), v = y + 2 + Math.floor(at(z, 1300 + i * 7 + j) * 16); g.rect(u, v, bare ? 3 : 2, 1, bare ? (j & 1 ? 0xe8c078 : 0xa87840) : ash ? 0x5a4c50 : 0x7a5820); }
          if (bare) g.rect(x, y, FS, 1, 0xe0b474);
          continue;
        }
        if (T < 0 || age > BURNS) continue;
        if (age > 0) {
          const f = clamp(age / 0.3, 0, 1) * (1 - clamp((age - BURNS + 0.4) / 0.4, 0, 1)), hot = age > 0.3;
          g.glow(cx, cy, 26, 0xff7a2a, 0.5 * f);
          for (let j = 0; j < 4; j++) { const u = x + 3 + j * 5 + Math.sin(clock * 9 + i + j) * 1.4, L = (13 + Math.sin(clock * 13 + j * 2 + i * 1.7) * 5 + (j & 1) * 4) * f, v = cy + 9 - (j & 1) * 5; for (const [w, h1, c] of [[4.6, 1, 0xf0482a], [3.2, 0.72, 0xff9a2c], [1.7, 0.42, 0xffe890]] as const) g.poly([u - w, v, u - w * 0.7, v - L * h1 * 0.5, u + Math.sin(clock * 11 + j + i) * 2.4, v - L * h1, u + w * 0.8, v - L * h1 * 0.45, u + w, v], hot ? c : mix(c, 0xffe060, 0.4)); }
          continue;
        }
        // standing wheat: ears in two rows, swaying together
        const sway = Math.sin(clock * 2.2 + cx * 0.05 + cy * 0.03) * 1.6, near = Math.hypot(cx - px, cy - 8 - py) < 15 ? 0.45 : 1;
        for (let j = 0; j < 6; j++) { const u = x + 2 + (j % 3) * 6.6 + (j > 2 ? 3 : 0), v = cy + (j > 2 ? 9 : 1), H1 = 13 * s + at(z, 700 + i * 6 + j) * 4; g.line(u, v, u + sway * 0.6, v - H1 + 4, 0xc08c30, near); g.rect(R(u + sway) - 1, R(v - H1) - 1, 3, 7, 0xa8701c, near); g.rect(R(u + sway) - 1, R(v - H1) - 1, 2, 6, j & 1 ? 0xffd860 : 0xf8c840, near); g.px(u + sway, v - H1 - 2, 0xfff0a0, near); }
      }
      return;
    }
    case COMMAND: {
      const r = clamp(Math.floor(t / z.v), 0, roundsIn(z) - 1), u = t < 0 ? 0 : (t - r * z.v) / z.v, need = needs(z, r);
      if (!top) {
        for (let i = 0; i < 3; i++) {
          const [x, y] = tileAt(z, i), s = ease.outBack(clamp(k * 1.5 - i * 0.2, 0, 1)), S = R(TILE_R * s), on = Math.max(Math.abs(x - px), Math.abs(y - py)) < TILE_R, c = [0xd84a5a, 0x3a6ae0, 0x34a45c][i];
          if (S < 3) continue;
          g.rect(x - S - 2, y - S - 2, S * 2 + 4, S * 2 + 4, edge(on ? 0xffffff : 0xe8dcb8)); g.rect(x - S - 1, y - S - 1, S * 2 + 2, S * 2 + 2, on ? 0xffffff : 0xe8dcb8); g.rect(x - S + 1, y - S + 1, S * 2 - 2, S * 2 - 2, on ? c : mix(c, 0x201830, 0.35)); g.rect(x - S + 1, y - S + 1, S * 2 - 2, 2, mix(c, 0xffffff, 0.4));
          ICON[i](g, x, y);
          if (on) { const f = Math.sin(clock * 10) * 1.5; g.tri(x - S - 11 + f, y - 5, x - S - 11 + f, y + 5, x - S - 4 + f, y, 0xffffff); }
        }
        return;
      }
      if (t < 0) return;
      // what he is about to do, in a window over his head, and how long is left
      const X = R(z.x), Y = R(z.y - 48);
      pane(g, X, Y, 34, 30, need === 0 ? 0x2c7a4c : 0x1c2c80);
      if (need === 1) swordIcon(g, X, Y - 1, 0xff7a7a); else if (need === 2) boltIcon(g, X, Y - 1); else { for (const [a, b] of [[-6, -3], [6, -5], [0, 3]] as const) { const f = (clock * 1.6 + a) % 1; g.tri(X + a - 3, Y + b + f * 4, X + a + 3, Y + b + f * 4, X + a, Y + b - 6 + f * 4, 0x9ae0ff); g.disc(X + a, Y + b + 1 + f * 4, 3, 0x9ae0ff); } }
      bar(g, X, Y + 18, 34, 1 - u, u > 0.7 && blink ? 0xffffff : GOLD);
      return;
    }
    case POTION: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t < 0 ? 0 : t - r * z.v;
      for (let i = r; i < Math.min(z.n, r + 2); i++) {
        if (m[2 + i] || (i > r && u < z.v * 0.5)) continue;
        const [x, y] = potionAt(z, i), bad = foul(z, i), now = i === r, c = bad ? 0xa85af0 : 0xff4a68, up = now ? Math.sin(clock * 6) * 1.5 : 0;
        if (now && u > z.v - STOPS * 0.4) continue;
        if (!top) { shade(g, x, y + 9, 10); if (now) { const q = bad ? RED : GREEN; g.ring(x, y, 24 + Math.sin(clock * 8) * 1.5, 1.6, q, 0.9, 0.86); g.ellipse(x, y, 24, 20, q, 0.13, true); } continue; }
        g.glow(x, y, 26, c, now ? 0.6 : 0.2);
        flask(g, x, y - 3 + up, c, now ? 1.15 : 0.85);
        if (bad) { const X = R(x), Y = R(y + 2 + up); for (let j = -2; j <= 2; j++) { g.rect(X + j - 1, Y + j, 2, 1, 0xffffff); g.rect(X - j - 1, Y + j, 2, 1, 0xffffff); } }
        if (now) bar(g, x, y + 15, 24, 1 - u / (z.v - STOPS * 0.4), bad ? 0xc07aff : GOLD);
      }
      return;
    }
    case POTS: {
      const left = z.n - m[0], won = left <= 0, u = t - m[4];
      if (!top) {
        for (let i = 0; i < z.n + 2; i++) { if (m[3] & (1 << i)) continue; const [x, y] = potAt(z, i), s = clamp(k * 1.8 - i * 0.1, 0, 1); if (s <= 0) continue; shade(g, x, y + 8, 11); if (!m[2] && !won) g.ring(x, y + 2, 16 + Math.sin(clock * 7 + i), 1.4, GREEN, 0.8, 0.8); pot(g, x, y - (1 - ease.outCubic(s)) * 40); }
        if (!won) for (let j = 0; landsAt(j, z.v) < z.d - 0.1; j++) {
          const T = landsAt(j, z.v), a = m[10 + j], f = 1 + (t - T) / BEAM;
          if (a === undefined || t > T || f < 0) continue;
          const c = Math.cos(a), s = Math.sin(a), w = BEAM_W, hot = f > 0.7 && blink ? 0xffffff : 0xff5464;
          g.quad(z.x, z.y, a, 18, -w, 200, w * 2, RED, 0.12 + f * 0.24, 1, true);
          for (const o of [-w, w]) g.line(z.x + c * 18 - s * o, z.y + s * 18 + c * o, z.x + c * 218 - s * o, z.y + s * 218 + c * o, hot, 0.9);
        }
        return;
      }
      // his shield of light: square panes, one gone for every pot
      if (!won) for (let i = 0; i < z.n; i++) { if (i < m[0]) continue; const a0 = (i / z.n) * TAU + clock * 0.5, w = TAU / z.n - 0.16; g.arc(z.x, z.y, 29, 7, a0, a0 + w, edge(0x7ad4ff), 0.75 * k); g.arc(z.x, z.y, 29, 4, a0, a0 + w, 0x7ad4ff, 0.95 * k); g.arc(z.x, z.y, 30.5, 1, a0, a0 + w, 0xffffff, k); }
      if (m[2]) { pot(g, px, py - 21 + Math.sin(clock * 12) * 0.8); const a = Math.atan2(z.y - py, z.x - px), d = Math.hypot(z.x - px, z.y - py), ok = d < 135; for (let i = 1; i < 6; i++) { const f = (i + (clock * 3) % 1) / 6.5; g.rect(R(px + Math.cos(a) * d * f) - 1, R(py + Math.sin(a) * d * f - Math.sin(f * Math.PI) * 16) - 1, 3, 3, ok ? GREEN : 0x9a9aa8); } }
      if (u >= 0 && u < FLY) { const f = u / FLY; pot(g, m[5] + (m[8] - m[5]) * f, m[6] + (m[9] - m[6]) * f - Math.sin(f * Math.PI) * 18 - 8 * (1 - f)); }
      return;
    }
    case QUEST: {
      if (t < 0) return;
      const r = clamp(Math.floor(t / z.v), 0, roundsIn(z) - 1), u = (t - r * z.v) / z.v, kind = taskOf(z, r), goal = goalOf(kind), done = m[4] === r && m[2] >= goal, had = m[4] === r ? m[3] : 0;
      if (!done && kind !== 3) for (let i = 0; i < goal; i++) {
        if (had & (1 << i)) continue;
        const [x, y] = thingAt(z, r, i), s = ease.outBack(clamp(u * 9 - i * 0.4, 0, 1));
        if (s <= 0) continue;
        if (!top) { shade(g, x, y + 7, 9 * s); g.ring(x, y + 3, (kind === 2 ? 17 : 13) + Math.sin(clock * 8 + i), 1.5, GREEN, 0.9, 0.8); continue; }
        if (kind === 0) { const h = Math.abs(Math.sin(clock * 5 + i)) * 4, q = P(g, x, y - h); q.q(-8, -7 + h * 0.3, 16, 14 - h * 0.3, edge(0x7ae070)); q.q(-7, -6 + h * 0.3, 14, 12 - h * 0.3, 0x7ae070); q.q(-7, -6 + h * 0.3, 14, 2, 0xd0ffb8); q.q(-3, -2, 6, 6, 0x38a850); }
        else if (kind === 1) { const c = [0xff8ac8, 0xffe060, 0xffffff, 0x9ab8ff][i]; g.rect(R(x), R(y - 2), 2, 9, 0x2c8a48); for (let j = 0; j < 5; j++) { const a = j * 1.257 + Math.sin(clock * 2) * 0.1; g.disc(x + Math.cos(a) * 5 * s, y - 5 + Math.sin(a) * 5 * s, 4, edge(c)); } for (let j = 0; j < 5; j++) { const a = j * 1.257 + Math.sin(clock * 2) * 0.1; g.disc(x + Math.cos(a) * 5 * s, y - 5 + Math.sin(a) * 5 * s, 3, c); } g.disc(x, y - 5, 2.6, 0xffb030); }
        else pennant(g, x, y + 4, 0xffb830, clock, 34);
      }
      if (!top) return;
      // the order itself, pinned over the player: what is asked, how much of it, how long
      const X = R(px), Y = R(py - 32);
      pane(g, X, Y, 46, 19, done ? 0x1c7a4c : 0x6a4420);
      if (kind === 0) { g.rect(X - 18, Y - 5, 10, 9, edge(0x7ae070)); g.rect(X - 17, Y - 4, 8, 7, 0x7ae070); g.rect(X - 15, Y - 2, 4, 4, 0x38a850); } else if (kind === 1) { for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3]] as const) g.disc(X - 13 + a, Y + b, 2.4, 0xff8ac8); g.disc(X - 13, Y, 2, 0xffe060); } else if (kind === 2) { g.rect(X - 17, Y - 6, 2, 12, 0xffffff); g.tri(X - 15, Y - 6, X - 7, Y - 3, X - 15, Y, 0xffb830); } else { g.rect(X - 17, Y - 5, 4, 10, 0xffffff); g.rect(X - 11, Y - 5, 4, 10, 0xffffff); }
      if (kind === 3 || kind === 2) bar(g, X + 8, Y - 1, 22, kind === 3 ? (done ? 1 : m[2]) : done ? 1 : 0, GREEN);
      else { digit(g, X + 1, Y, Math.min(goal, m[2]), 5, 1.1, 0xffffff); g.line(X + 7, Y + 4, X + 10, Y - 5, 0xffffff); digit(g, X + 16, Y, goal, 5, 1.1, 0xffffff); }
      if (!done) bar(g, X, Y + 12, 46, 1 - u, u > 0.7 && blink ? 0xffffff : GOLD);
      return;
    }
    case ESCORT: {
      const [gx, gy] = gateAt(z), open = t > z.d * OPENS, f = clamp((t - z.d * OPENS) / 0.4, 0, 1), gone = m[0] | m[1], n = m.length;
      if (top) {
        // a little gate with a tiled roof; its door lifts when it is time
        const X = R(gx), Y = R(gy) - 6, s = ease.outCubic(k);
        if (s > 0.2) {
          g.rect(X - 19, Y - 24, 38, 36, edge(0xc8b898)); g.rect(X - 18, Y - 23, 36, 34, 0xc8b898); for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) g.rect(X - 18 + i * 8 - (j & 1) * 4 + 4, Y - 21 + j * 7, 1, 5, 0x9a8868);
          g.rect(X - 11, Y - 14, 22, 25, edge(open ? 0xffe9a0 : 0x3a2a30)); g.rect(X - 10, Y - 13, 20, 24, open ? 0xffe9a0 : 0x3a2a30); if (open) g.glow(X, Y, 34, 0xffe080, 0.8 * f);
          const H = R(24 * (1 - f)); for (let i = 0; i < 4; i++) g.rect(X - 10 + i * 5, Y - 13, 4, H, i & 1 ? WOOD : 0xa87040);
          g.poly([X - 25, Y - 22, X - 15, Y - 37, X + 15, Y - 37, X + 25, Y - 22], edge(0xd84a4a)); g.poly([X - 22.6, Y - 23.4, X - 14.4, Y - 35.6, X + 14.4, Y - 35.6, X + 22.6, Y - 23.4], 0xd84a4a); for (let i = 0; i < 6; i++) g.rect(X - 18 + i * 7, Y - 28, 4, 2, 0xff8a7a);
          if (open) g.tri(X - 6, Y - 48 + Math.sin(clock * 9) * 2, X + 6, Y - 48 + Math.sin(clock * 9) * 2, X, Y - 41 + Math.sin(clock * 9) * 2, GREEN);
        }
        const moving = n > PATH + 4 && Math.hypot(m[n - 2] - px, m[n - 1] - py) < 4;
        for (let i = CHICKS - 1; i >= 0; i--) if (!(gone & (1 << i))) { const [x, y] = chickAt(m, i); chick(g, x, y, clock, i, moving); }
      } else if (open) { g.ellipse(gx, gy + 6, 22, 13, GREEN, 0.2, true); g.ring(gx, gy + 6, 22, 1.6, GREEN, 0.9, 0.6); }
      for (let j = 0; j < 12; j++) {
        const T = landsAt(j, z.v), x = m[2 + j * 2], y = m[3 + j * 2], u = t - T;
        if (x !== x || u < -DROP || u > 0.45) continue;
        if (!top) { if (u < 0) mark(g, x, y, DROP_R, 1 + u / DROP, blink); continue; }
        if (u < -0.24) continue;
        const up = Math.max(0, -u) * 800, X = P(g, x, y - up, Math.PI / 2), a = u < 0.25 ? 1 : 1 - (u - 0.25) / 0.2;
        X.q(-30, -4, 26, 8, edge(0xffffff), a); X.tri(-5, -4, 3, 0, -5, 4, edge(0xffffff), a); X.q(-29, -3, 25, 3, 0xffffff, a); X.q(-29, 0, 25, 3, 0xa8bce4, a); X.q(-33, -9, 5, 18, edge(GOLD), a); X.q(-32, -8, 3, 16, GOLD, a); X.q(-42, -2.4, 10, 4.8, edge(0x3a58c8), a); X.q(-41, -1.4, 9, 2.8, 0x3a58c8, a);
      }
      return;
    }
  }
}
