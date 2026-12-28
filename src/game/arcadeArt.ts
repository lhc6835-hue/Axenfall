// What the block factory's foes and bosses look like: squares set side by side, lit from nowhere, each piece in its one
// colour. Nothing here has a front or a back; it turns by quarters, like the pieces it is made of.
import { glide, near } from './supple';
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { NEON, PIECES, arcadeWind, formOf, stepOf } from './arcade';
import { crack, paint, pulse, shown, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { stance } from './kingsArt';
import { AWAKE } from './kings';

const DARK = 0x0a0a16;
type Cell = [number, number];

/** one tile of a piece, in the piece's own turned frame: a bright rim, a flat face, a small square in it */
function tile(g: Gfx, x: number, y: number, rot: number, u: number, v: number, s: number, c: number, look: Look) {
  const h = s / 2;
  g.quad(x, y, rot, u - h, v - h, s, s, shown(mix(c, 0xffffff, 0.5), look));
  g.quad(x, y, rot, u - h + 1, v - h + 1, s - 1, s - 1, shown(mix(c, 0x000000, 0.42), look));
  g.quad(x, y, rot, u - h + 1, v - h + 1, s - 2, s - 2, shown(c, look));
  if (s >= 7) g.quad(x, y, rot, u - 1, v - 1, 2, 2, shown(mix(c, 0xffffff, 0.6), look));
}
/** squares side by side under one outline; `s` the side of a square, `gap` how far they have come apart */
export function drawPiece(g: Gfx, x: number, y: number, cells: readonly Cell[], s: number, rot: number, c: number | ((i: number) => number), look: Look, gap = 0, rim = look.outline) {
  const q = s + gap;
  for (const [u, v] of cells) g.quad(x, y, rot, u * q - s / 2 - 1.5, v * q - s / 2 - 1.5, s + 3, s + 3, rim);
  cells.forEach(([u, v], i) => tile(g, x, y, rot, u * q, v * q, s, typeof c === 'number' ? c : c(i), look));
}
const NINE: Cell[] = [[0, 0], [-1, -1], [1, 1], [1, -1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]];

// ---------------- the lesser foes ----------------
export function drawArcade(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const a = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk, wink = k > 0 && Math.sin(time * 30) > 0.3, col = (c: number) => (wink ? mix(c, 0xffffff, 0.5) : c), f = r / e.spec.r;
  switch (e.type) {
    case 'mino': {
      // it turns a quarter with every square it walks
      const n = e.id % 7, q = (stepOf(e) * 2) / TAU, turn = (Math.floor(q) + ease.outCubic(clamp((q % 1) * 2.4, 0, 1))) * (TAU / 4);
      const lead = k * 3 + (e.state === 'strike' ? 3 : 0);
      drawPiece(g, x - Math.cos(a) * k * 3, y - Math.sin(a) * k * 3, PIECES[n], 6 * f, turn, col(NEON[n]), look, wink ? 0.6 : 0);
      if (lead > 0.5) for (const s of [-1, 1]) g.quad(x, y, a, r + 3 + lead, s * 3 - 1, 3, 2, shown(0xffffff, look));
      break;
    }
    case 'bar': {
      // four in a row, always square to the grid; it loads from the back square to the front one
      const lit = e.state === 'strike' ? 4 : Math.floor(k * 4.9), wob = k > 0 ? -k * 4 : 0;
      drawPiece(g, x + Math.cos(a) * wob, y + Math.sin(a) * wob, PIECES[0], 7 * f, a, (i) => (i < lit ? 0xffffff : NEON[0]), look, e.state === 'strike' ? 0.8 : 0);
      if (k > 0 || e.state === 'strike') g.glow(x, y, 20, NEON[0], 0.2 + k * 0.3);
      break;
    }
    case 'fall': {
      const up = e.state === 'air', gap = up ? 0 : k * 2;
      if (up) for (const s of [-1, 1]) g.rectBlend(x + s * 6 - 2, y + 8, 4, 5 + Math.sin(time * 40) * 2, 0xfff0a0, 0.8);
      drawPiece(g, x, y + k * 2, PIECES[1], 8 * f, 0, col(NEON[1]), look, gap);
      // an arrow pointing where it will go
      const d = up && e.t > 0.4 ? 1 : -1, c = shown(0x7a4a08, look);
      for (let i = 0; i < 3; i++) g.rect(Math.round(x) - i - 1, Math.round(y + k * 2) + d * (2 - i), i * 2 + 2, 1, c);
      break;
    }
    case 'wall': {
      // a frame of eight with the next piece waiting in its window
      const n = e.id % 7, open = e.state === 'strike' ? 1.4 : k * 1.2;
      drawPiece(g, x, y, NINE.slice(1), 5 * f, 0, col(0x9a72ff), look, open);
      g.rect(Math.round(x) - 4, Math.round(y) - 4, 8, 8, DARK);
      const s = k > 0 ? 1.6 + k : 1.6;
      for (const [u, v] of PIECES[n]) g.rect(Math.round(x + u * s - s / 2), Math.round(y + v * s - s / 2), Math.ceil(s), Math.ceil(s), shown(k > 0.7 && wink ? 0xffffff : NEON[n], look));
      if (k > 0) g.glow(x, y, 22, NEON[n], k * 0.4);
      break;
    }
    case 'crate': {
      // nine squares; the outer ones break off as it is worn down, and it gets lighter on its feet
      const left = Math.max(5, Math.ceil((e.hp / e.max) * 9)), slam = e.state === 'strike' && e.t < 0.14 ? 1 : 0, lean = k > 0 ? Math.sin(time * 34) * 0.07 * k : Math.sin(e.bob * 0.5) * 0.04;
      const o = slam ? 9 : -k * 4;
      drawPiece(g, x + Math.cos(a) * o, y + Math.sin(a) * o, [0, 5, 6, 7, 8, 1, 2, 3, 4].slice(0, left).map((i) => NINE[i]), 7 * f, lean, (i) => (i ? col(i % 2 ? NEON[6] : 0xe07a28) : wink ? 0xffffff : 0xffd08a), look, wink ? 0.8 : 0);
      break;
    }
    case 'crane': {
      // a bracket of five with a small piece hanging in it, let go when it calls
      const n = (e.id + (e.state === 'strike' ? 1 : 0)) % 7, drop = e.state === 'strike' ? 0 : 1;
      drawPiece(g, x, y - 1, [[-1, 1], [-1, 0], [0, -1], [1, 0], [1, 1]].map(([u, v]) => [u, v * 1 - 0.2] as Cell), 5 * f, 0, col(0x38c08a), look, k * 1.2);
      if (drop) for (const [u, v] of PIECES[n]) g.rect(Math.round(x + u * 2 - 1), Math.round(y + 3 + v * 2 - 1 - k * 3), 2, 2, shown(wink ? 0xffffff : NEON[n], look));
      if (k > 0) g.rectBlend(x - 1, y - 46, 2, 38, NEON[n], 0.18 + k * 0.4);
      break;
    }
  }
}

// ---------------- the bosses ----------------
const waking = (e: Enemy) => (e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0);

/** 1. the press: four steel plates round a furnace-bright core, edged with warning stripes; it pushes with the plate that leads */
export const press: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 7 : 4), hot = woke ? 0xff5a3a : 0xffb03a;
  const move = e.state === 'strike' && e.pattern === 0, busy = e.state === 'strike' && e.pattern > 0;
  const shake = (k + wake) * Math.sin(time * 44) * 1.2;
  x += shake;
  // how far each plate stands off: right, down, left, up
  const off = [0, 1, 2, 3].map((i) => {
    const lead = Math.cos(e.atk - (i * TAU) / 4);
    return (woke ? 3 + beat : 1) + k * 5 + wake * 9 + (move && lead > 0.7 ? 7 : 0) + (busy ? 2 + 3 * pulse(time * 9 + i * 1.6, 1) : 0);
  });
  g.glow(x, y, r * 2.5, hot, 0.16 + beat * 0.07 + k * 0.35 + wake * 0.5);
  // the pistons that carry the plates
  const X = Math.round(x), Y = Math.round(y), core = r * 0.6;
  for (let i = 0; i < 4; i++) {
    const c = Math.round(Math.cos((i * TAU) / 4)), s = Math.round(Math.sin((i * TAU) / 4)), L = core + off[i] + 3;
    for (const o of [-6, 6]) {
      const px = X + c * core * 0.8 + (s ? o - 2 : 0), py = Y + s * core * 0.8 + (c ? o - 2 : 0);
      g.rect(c < 0 ? px - L + core * 0.8 : px, s < 0 ? py - L + core * 0.8 : py, c ? L - core * 0.8 : 4, s ? L - core * 0.8 : 4, shown(0x6a7088, look));
    }
  }
  solid(g, X, Y, r * 1.5 + Math.max(...off) + 4, 0, look, (u, v) => {
    const au = Math.abs(u), av = Math.abs(v), m = Math.max(au, av);
    // the core: a grid of squares that fill with light as it winds up
    if (m < core) {
      if (m > core - 1.6) return paint(0xffe0a8, 0.1, hot);
      const cu = Math.floor((u + core) / (core / 2.5)), cv = Math.floor((v + core) / (core / 2.5)), n = cu + cv * 5, on = k > 0 ? (n * 7) % 25 < k * 26 : (n * 7 + Math.floor(time * 3)) % 25 < (woke ? 15 : 7);
      const du = ((u + core) % (core / 2.5)), dv = ((v + core) % (core / 2.5));
      if (du < 1 || dv < 1) return paint(0x1a0f18);
      return on ? paint(k > 0.8 ? 0xffffff : mix(hot, 0xffffff, 0.3), 0.28 + k * 0.4, hot) : paint(0x4a2224);
    }
    if (m < core + 1.8) return paint(look.outline);
    // the plates
    const side = au > av ? (u > 0 ? 0 : 2) : v > 0 ? 1 : 3, d = m - core - 1.8 - off[side], t = au > av ? v : u, th = r * 0.52, half = r * 0.96;
    if (d < 0 || d > th || Math.abs(t) > half) return d > -1.6 && d < th + 1.8 && Math.abs(t) < half + 1.8 ? paint(look.outline) : false;
    if (d > 1.5 && crack(u, v, hurt)) return paint(0xffc070, 0.14, hot);
    if (d > th - 4.5) {
      // the pushing edge is painted with stripes
      if (d > th - 1) return paint(0xfff2c8);
      return paint((((t + d + time * (move ? 26 : 0)) % 8) + 8) % 8 < 4 ? 0xffc42e : 0x221a28);
    }
    if (d < 1 || Math.abs(t) > half - 1) return paint(0xaab4d0);
    if (Math.abs(Math.abs(t) - half + 4) < 1.1 && Math.abs(d - 3.4) < 1.1) return paint(0xe8f0ff);
    return paint(woke ? 0x6a5068 : 0x56608a);
  });
  // rivets of light at the four corners, joined when it is awake
  for (let i = 0; i < 4; i++) {
    const R = r * 0.98 + off[i] * 0.6 + 2, cx = X + (i & 1 ? R : -R), cy = Y + (i & 2 ? R : -R);
    drawPiece(g, cx, cy, [[0, 0]], 7, 0, woke ? 0xff7a4a : 0x8a94b8, look);
  }
  stance(g, e, x, y, r * 1.5 + 24);
};

/** where every square of tetra stands: four big ones make the piece whose turn it is */
const FORM = 0.26;
/** 2. tetra: one piece that is all seven, each attack in another shape; the rest of the seven wait round it */
export const tetra: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 7 : 4), S = Math.round(r * 0.78);
  const act = e.state === 'windup' || e.state === 'strike', idle = Math.floor(time / 1.6 + e.id) % 7, prev = (idle + 6) % 7;
  // at rest it runs through the shapes; for a blow it takes the one it needs
  const to = act ? formOf(e) : idle, from = act ? 1 : prev, f = ease.outCubic(clamp((e.state === 'windup' ? e.t : e.state === 'strike' ? 9 : (time / 1.6 + e.id) % 1 * 1.6) / FORM, 0, 1));
  let rot = 0;
  if (e.state === 'strike' && e.pattern === 0) rot = e.atk;
  else if (e.state === 'windup' && e.pattern === 0) rot = e.atk;
  else if (e.state === 'strike' && e.pattern === 2) rot = time * 1.4;
  else if (e.state === 'strike' && e.pattern === 3) rot = ((Math.floor(e.sub) % 4) * TAU) / 4;
  else rot = k > 0 || wake > 0 ? Math.sin(time * 38) * 0.05 * (k + wake) : 0;
  if (act || !(k > 0)) rot = glide(e, 'rot', `${e.state}${e.pattern}${Math.floor(e.sub)}`, time, [near(e, 'rot', rot) * 40])[0] / 40;
  const c = mix(NEON[from], NEON[to], f), cells = PIECES[to].map(([u, v], i) => [PIECES[from][i][0] + (u - PIECES[from][i][0]) * f, PIECES[from][i][1] + (v - PIECES[from][i][1]) * f] as Cell);
  const gap = (woke ? 1 + beat : 0) + k * 3 + wake * 9, q = S + gap;
  g.glow(x, y, r * 2.8, c, 0.18 + beat * 0.07 + k * 0.35 + wake * 0.5);
  // the other six, small and dim, in a ring that lies in the same plane
  for (let i = 0, n = 0; i < 7; i++) {
    if (i === to) continue;
    const o = -time * (woke ? 0.55 : 0.32) + (n++ * TAU) / 6, R = r * 2.35 + (woke ? 6 + beat * 3 : 0) + k * 6 + wake * 16;
    drawPiece(g, x + Math.cos(o) * R, y + Math.sin(o) * R * 1, PIECES[i], woke ? 5 : 4, (Math.floor(time * 0.8 + i) * TAU) / 4, woke ? NEON[i] : mix(NEON[i], 0x1a1a30, 0.35), look);
  }
  const white = wake > 0 ? wake : k > 0.75 && Math.sin(time * 40) > 0 ? 0.5 : 0, face = mix(c, 0xffffff, white), lite = mix(face, 0xffffff, 0.55), deep = mix(face, 0x000000, 0.45), inner = mix(face, 0x000000, 0.2);
  for (const [u, v] of cells) g.quad(x, y, rot, u * q - S / 2 - 2, v * q - S / 2 - 2, S + 4, S + 4, look.outline);
  const h = S / 2, cs = Math.cos(rot), sn = Math.sin(rot);
  cells.forEach(([u, v], i) => {
    const cx = x + (u * cs - v * sn) * q, cy = y + (u * sn + v * cs) * q;
    solid(g, cx, cy, h * 1.45 + 1, rot, look, (a, b) => {
      const d = h - Math.max(Math.abs(a), Math.abs(b));
      if (d < 0) return false;
      if (d < 2) return paint(a + b < 0 ? lite : deep);
      if (crack(a + i * 17, b + i * 9, hurt)) return paint(0xffffff, 0.2, c);
      // a window in each square, where the colours of all seven run once it is awake
      const w = Math.max(Math.abs(a), Math.abs(b)) - h * 0.42;
      if (Math.abs(w) < 0.8) return paint(lite, 0.1 + k * 0.3, c);
      if (w < 0) return paint(woke ? NEON[(Math.floor(time * 6 + (a + b) * 0.3) + i * 2 + 700) % 7] : k > 0 && w < -h * 0.42 * (1 - k) ? 0xffffff : inner, 0.14 + k * 0.4, c);
      return paint(face);
    });
  });
  stance(g, e, x, y, r * 2.35 + 16);
};
