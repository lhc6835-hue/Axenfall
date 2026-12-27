// What the demon lord's castle asks of a player. The black knight: a board where chessmen strike by their own rules,
// bones that get up again unless all of them lie down at once, and a skull to be bowled at pins. The keeper of forbidden
// books: a shelf to be put in order by swapping neighbours, ink that takes on the colour it is cut in, and ice one slides
// on until something is in the way. The demon lord himself: offers to be answered yes or no, a march to be crossed, a
// tower of falling slabs, turrets along a road, souls to be swallowed from the smallest up, and a flight as a bat whose
// weight turns over with every cut. Like the dangers in zones.ts they have no body, and every screen judges its own cube
// against them. ritesArt.ts draws them.
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, smite as blow } from './counts';
import { PK } from './fx';
import { GOLD, GREEN, NEAR, RED, at, reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const CHESS = 147, UNDEAD = 148, BOWL = 149, SORT = 150, INK = 151, SLIDE = 152, TEMPT = 153, TROOPS = 154, TOWER = 155, DEFEND = 156, SWALLOW = 157, BAT = 158;
/** the lesser foes' own: a witch's brew where it was thrown */
export const BREW = 159;
export const ritesFor = (z: Zone) => z.d + (z.k === BREW ? 0 : 0.35);
type P2 = [number, number];
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;
const close = (z: Zone, t: number, s = 0.7) => { z.d = Math.min(z.d, t + s); };
const mod = (a: number, n: number) => ((a % n) + n) % n;
const memo = <T>(make: (z: Zone) => T) => { const M = new WeakMap<Zone, T>(); return (z: Zone) => { let v = M.get(z); if (!v) M.set(z, (v = make(z))); return v; }; };

// ---------------- the knight ----------------
/** the board, and in every round who stands where and what they strike. 0 rook, 1 bishop, 2 knight, 3 queen */
export const SQ = 24, BC = 6, BR = 5, MOVES = { line: [[1, 0], [0, 1], [-1, 0], [0, -1]], slant: [[1, 1], [-1, 1], [-1, -1], [1, -1]], leap: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] };
export const squareAt = (z: Zone, i: number): P2 => [z.x + ((i % BC) - (BC - 1) / 2) * SQ, z.y + (Math.floor(i / BC) - (BR - 1) / 2) * SQ];
const squareOf = (z: Zone, x: number, y: number) => { const c = Math.floor((x - z.x) / SQ + BC / 2), r = Math.floor((y - z.y) / SQ + BR / 2); return c < 0 || r < 0 || c >= BC || r >= BR ? -1 : r * BC + c; };
export interface Board { men: P2[]; hit: boolean[] }
const strikes = (men: P2[]) => {
  const hit = Array<boolean>(BC * BR).fill(false);
  for (const [i] of men) hit[i] = true;
  for (const [i, kind] of men) {
    const c = i % BC, r = Math.floor(i / BC);
    for (const [u, v] of kind === 0 ? MOVES.line : kind === 1 ? MOVES.slant : kind === 2 ? MOVES.leap : [...MOVES.line, ...MOVES.slant])
      for (let n = 1; n < (kind === 2 ? 2 : 9); n++) {
        const x = c + u * n, y = r + v * n;
        if (x < 0 || y < 0 || x >= BC || y >= BR) break;
        const j = y * BC + x;
        hit[j] = true;
        // nobody strikes through another
        if (men.some(([o]) => o === j)) break;
      }
  }
  return hit;
};
export const boardsOf = memo((z): Board[] => Array.from({ length: z.n }, (_, r) => {
  const many = z.a ? 3 + (r > 1 ? 1 : 0) : 2 + (r > 1 ? 1 : 0), lo = z.a ? 3 : 4, hi = z.a ? 6 : 10;
  let last: Board | null = null;
  for (let q = 0; q < 60; q++) {
    const men: P2[] = [];
    for (let j = 0; j < many; j++) { const i = Math.floor(at(z, 500 + r * 400 + q * 6 + j) * BC * BR); if (!men.some(([o]) => o === i)) men.push([i, Math.floor(at(z, 3500 + r * 400 + q * 6 + j) * (z.a ? 4 : 3))]); }
    const hit = strikes(men), free = hit.filter((h) => !h).length;
    if (men.length < many || !free) continue;
    last = { men, hit };
    if (free >= lo && free <= hi) return last;
  }
  return last ?? { men: [[14, 0]], hit: strikes([[14, 0]]) };
}));
/** in the round: when the men have come down, when they strike */
export const DOWN = 0.35, STRIKE = 0.4;

/** bones: 0 gets up, 1 walks, 2 draws back, 3 cuts, 4 lies there */
export const RISE = 0.7, DRAW = 0.6, CUTS = 0.3, REACH = 27, GRAB = 47;
export const LIES = [4.6, 4];
export interface Bones { x: number; y: number; s: number; t: number; a: number; walk: number; i: number }
const graves = new WeakMap<Zone, Bones[]>();
export const bonesOf = (z: Zone) => graves.get(z);

/** the lane: pins in a triangle, the skull below them */
export const PIN = 7, SKULL = 9, ROLL_V = 255;
export interface Pin { x: number; y: number; vx: number; vy: number; down: number }
export interface Lane { pins: Pin[]; x: number; y: number; vx: number; vy: number; go: number; left: number; wait: number }
const lanes = new WeakMap<Zone, Lane>();
export const laneOf = (z: Zone) => lanes.get(z);
export const teeOf = (z: Zone): P2 => [z.x, z.y + 20];

// ---------------- the keeper of books ----------------
/** the shelf: how high each book stands, left to right. It should climb */
export const BOOK = 26, booksIn = (z: Zone) => 5 + z.a;
export const bookX = (z: Zone, i: number) => z.x + (i - (booksIn(z) - 1) / 2) * BOOK;
const wrongs = (o: number[]) => o.reduce((s, v, i) => s + o.slice(i + 1).filter((w) => w < v).length, 0);
const shelf = memo((z) => {
  const N = booksIn(z), [lo, hi] = z.a ? [7, 9] : [4, 6];
  for (let q = 0; q < 200; q++) { const o = [...Array(N).keys()].sort((a, b) => at(z, 20 + q * 9 + a) - at(z, 20 + q * 9 + b)), w = wrongs(o); if (w >= lo && w <= hi) return o; }
  return [...Array(N).keys()].reverse();
});
/** the gap a cube would cut into from where it stands */
export const gapAt = (z: Zone, x: number, y: number) => { const N = booksIn(z), g = Math.round((x - z.x) / BOOK + N / 2) - 1; return Math.abs(y - z.y - 26) > 40 || g < 0 || g > N - 2 ? -1 : g; };
/** m: how it ended, the last cut, the last gap swapped and when, then the books */
export const SF = 4;

/** ink: a blot that starts in the middle, and what each square is stained with */
export const INKS = [0xff5a78, 0x4ab0ff, 0xffd04a, 0x5adf90];
export const inkGrid = (z: Zone): [number, number, number, number] => (z.a ? [7, 5, 22, 4] : [5, 5, 24, 3]);
export const inkAt = (z: Zone, i: number): P2 => { const [C, R, S] = inkGrid(z); return [z.x + ((i % C) - (C - 1) / 2) * S, z.y + (Math.floor(i / C) - (R - 1) / 2) * S]; };
export const inkCell = (z: Zone, x: number, y: number) => { const [C, R, S] = inkGrid(z), c = Math.floor((x - z.x) / S + C / 2), r = Math.floor((y - z.y) / S + R / 2); return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c; };
/** m: how it ended, the last cut, when it last spread, then every square */
export const IF = 3;
/** what belongs to the blot */
export function blot(z: Zone, m: number[]) {
  const [C, R] = inkGrid(z), s = (C * R - 1) / 2, k = m[IF + s], seen = new Set([s]), q = [s];
  for (let i = q.pop(); i !== undefined; i = q.pop()) {
    const c = i % C, r = Math.floor(i / C);
    for (const j of [c ? i - 1 : -1, c < C - 1 ? i + 1 : -1, r ? i - C : -1, r < R - 1 ? i + C : -1]) if (j >= 0 && !seen.has(j) && m[IF + j] === k) { seen.add(j); q.push(j); }
  }
  return seen;
}

/** the ice: columns, rows, size; what stands on it, where one starts and where the way out is */
export const IC = 9, IR = 6, IS = 22, GLIDE = 215;
export const iceAt = (z: Zone, c: number, r: number): P2 => [z.x + (c - (IC - 1) / 2) * IS, z.y + (r - (IR - 1) / 2) * IS];
export interface Rink { block: boolean[]; from: number; out: number; way: number[] }
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
/** where a slide in direction d ends, with everything it passes */
export function slide(block: boolean[], i: number, d: number) {
  let c = i % IC, r = Math.floor(i / IC);
  const past: number[] = [];
  for (;;) {
    const u = c + DIRS[d][0], v = r + DIRS[d][1];
    if (u < 0 || v < 0 || u >= IC || v >= IR || block[v * IC + u]) return { end: r * IC + c, past };
    c = u; r = v;
    past.push(r * IC + c);
  }
}
export const rinkOf = memo((z): Rink => {
  const want = [3, 5][z.a];
  let best: Rink | null = null;
  for (let q = 0; q < 160; q++) {
    const block = Array.from({ length: IC * IR }, (_, i) => at(z, 700 + q * 60 + i) < 0.17), from = Math.floor(at(z, 30 + q) * IC * IR);
    if (block[from]) continue;
    // the shortest way to every square one passes over
    const how = new Map<number, number[]>([[from, []]]), first = new Map<number, number[]>(), queue = [from];
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
      const w = how.get(i)!;
      for (let d = 0; d < 4; d++) {
        const { end, past } = slide(block, i, d);
        for (const j of past) if (!first.has(j)) first.set(j, [...w, d]);
        if (past.length && !how.has(end)) { how.set(end, [...w, d]); queue.push(end); }
      }
    }
    // no square one can come to rest on may be without a way out
    const ends = [...how.keys()], safe = (out: number) => {
      const ok = new Set<number>();
      for (let more = true; more; ) { more = false; for (const i of ends) if (!ok.has(i) && [0, 1, 2, 3].some((d) => { const { end, past } = slide(block, i, d); return past.includes(out) || (past.length > 0 && ok.has(end)); })) { ok.add(i); more = true; } }
      return ends.every((i) => ok.has(i));
    };
    for (const [j, way] of first) if (j !== from && (!best || Math.abs(way.length - want) < Math.abs(best.way.length - want)) && safe(j)) best = { block, from, out: j, way };
    if (best && best.way.length === want) break;
  }
  return best!;
});

// ---------------- the demon lord ----------------
/** what he asks; true where one ought to say yes */
const ASKS: [string, boolean][] = [
  ['세계의 절반을 드리겠습니다. 받으시겠습니까?', false], ['끝까지 싸우시겠습니까?', true], ['검을 버리시겠습니까?', false], ['이곳은 마왕성입니까?', true],
  ['제 부하가 되시겠습니까?', false], ['저를 쓰러뜨리러 오셨습니까?', true], ['용사님, 이제 포기하시겠습니까?', false], ['세계를 구하시겠습니까?', true],
  ['영혼을 파시겠습니까?', false], ['7 더하기 5는 12입니까?', true], ['3 곱하기 4는 14입니까?', false], ['15 빼기 6은 9입니까?', true],
  ['눈을 감고 싸우시겠습니까?', false], ['제가 마왕입니까?', true], ['지금 돌아가시겠습니까?', false], ['8 더하기 7은 16입니까?', false], ['마왕성에 빛을 되찾으시겠습니까?', true],
];
export const askOf = (z: Zone, r: number) => ASKS[(Math.floor(at(z, 20) * ASKS.length) + r * 7) % ASKS.length];
export const PAD = 34, PAD_AT = 54;
/** the side yes lies on */
export const yesSide = (z: Zone, r: number) => (at(z, 40 + r) < 0.5 ? -1 : 1);

/** the march: five ranks across the way, each its own pace, and a strip of quiet ground at either end */
export const RANKS = 5, RANK = 22, FILE = 46, EVERY = [130, 120], MARCH_X = 200;
export const rankY = (z: Zone, i: number) => z.y + (i - (RANKS - 1) / 2) * RANK;
export const rankV = (z: Zone, i: number) => (i & 1 ? -1 : 1) * (52 + at(z, 20 + i) * 32 + z.a * 7);
/** the middles of the blocks of soldiers in a rank */
export function filesAt(z: Zone, i: number, t: number) {
  const P = EVERY[z.a], s = mod(at(z, 30 + i) * P + rankV(z, i) * t, P), out: number[] = [];
  for (let x = -MARCH_X - P + s; x < MARCH_X; x += P) if (x > -MARCH_X) out.push(z.x + x);
  return out;
}

/** the tower: slabs go to and fro above it; m: how it ended, the last cut, how many lie, when the next set out, missed, then x and breadth of each that lies */
export const TF = 5, WIDE = 54, SLAB = 11, SWING = 62;
export const slabV = (z: Zone, n: number) => 82 + n * [9, 13][z.a];
export const slabX = (z: Zone, m: number[], t: number) => { const u = mod(((t - m[3]) * slabV(z, m[2])) / SWING + (m[2] & 1 ? 2 : 0), 4); return (u < 2 ? u - 1 : 3 - u) * SWING; };
export const groundY = (z: Zone) => z.y + 58;

/** the road the souls take to the crystal, and where a turret can stand */
const ROAD: P2[] = [[-128, -36], [84, -36], [84, 34], [-74, 34]];
export const roadOf = (z: Zone): P2[] => ROAD.map(([x, y]) => [z.x + x, z.y + y]);
const LEG = ROAD.slice(1).map(([x, y], i) => Math.hypot(x - ROAD[i][0], y - ROAD[i][1])), ALL = LEG.reduce((a, b) => a + b, 0);
export function onRoad(z: Zone, s: number): P2 {
  let i = 0;
  while (i < LEG.length - 1 && s > LEG[i]) s -= LEG[i++];
  const f = clamp(s / LEG[i], 0, 1), [a, b] = ROAD[i], [c, d] = ROAD[i + 1];
  return [z.x + a + (c - a) * f, z.y + b + (d - b) * f];
}
const SLOTS: P2[] = [[-62, -1], [-14, -1], [34, -1], [112, -2], [-40, -66], [44, -66], [30, 64]];
export const slotAt = (z: Zone, i: number): P2 => [z.x + SLOTS[i][0], z.y + SLOTS[i][1]];
export const SLOT_N = SLOTS.length, SHOOT = 58, SOUL_V = [56, 60], CHARGE = 2.1;
export interface Wisp { s: number; hp: number; max: number; hit: number }
export interface Guard { wisps: Wisp[]; built: { t: number; cd: number; a: number }[]; bolts: { x: number; y: number; w: Wisp; t: number }[]; have: number; made: number; lost: number }
const keeps = new WeakMap<Zone, Guard>();
export const guardOf = (z: Zone) => keeps.get(z);

/** souls with numbers on them: whoever is not weaker can swallow them */
export interface Soul { x: number; y: number; v: number; a: number; gone: number; big: boolean }
export interface Feast { power: number; souls: Soul[] }
const feasts = new WeakMap<Zone, Feast>();
export const feastOf = (z: Zone) => feasts.get(z);
const FED = [2, 3];
const menu = (z: Zone) => { let sum = FED[z.a]; const out: number[] = []; for (let i = 0; i < z.n; i++) { const v = i === z.n - 1 ? Math.round(sum * 0.8) : Math.max(1, Math.round(sum * (0.45 + at(z, 60 + i) * 0.35))); out.push(v); sum += v; } return out; };
export const soulR = (v: number, big: boolean) => (big ? 17 : 8 + Math.min(6, Math.log2(v + 1)));

/** the bat: how far up and down it may fly, how fast, and the stakes that come on */
export const BAT_X = -70, BAT_H = 60, BAT_V = 104, WALL_V = [104, 116], WALL_FROM = 150, HOLE = [26, 24];
export const holeAt = (z: Zone, i: number) => { const q = at(z, 20 + i), was = i ? at(z, 19 + i) : 0.5; return z.a && q > 0.4 && q < 0.6 ? 0 : (q < 0.5 ? -1 : 1) * (Math.abs(q - was) < 0.08 ? -1 : 1) * 36; };
export const wallX = (z: Zone, i: number, t: number) => z.x + WALL_FROM - (t - i * z.v) * WALL_V[z.a];

export const BREW_R = 19;
export const brewAt = (z: Zone, i: number): P2 => (z.n === 1 ? [z.x, z.y] : [Math.round(z.x + Math.cos(z.a + (i * TAU) / z.n) * 30), Math.round(z.y + Math.sin(z.a + (i * TAU) / z.n) * 26)]);

/** where a blade without a mouse should go */
export function riteFacing(z: Zone, x: number, y: number): number | null {
  const t = z.t - z.w;
  if (t < 0 || t > z.d) return null;
  if (z.k === SORT && gapAt(z, x, y) >= 0) return -Math.PI / 2;
  let R = GRAB + 2, b: P2 | null = null;
  const see = (u: number, v: number) => { const d = Math.hypot(u - x, v - y); if (d < R) { R = d; b = [u, v]; } };
  if (z.k === UNDEAD) for (const q of bonesOf(z) ?? []) if (q.s !== 4) see(q.x, q.y);
  if (z.k === BOWL) { const L = laneOf(z); if (L && !L.go && L.left > 0) see(L.x, L.y); }
  if (z.k === DEFEND) for (let i = 0; i < SLOT_N; i++) if (!guardOf(z)?.built[i]) see(...slotAt(z, i));
  return b && Math.atan2(b[1] - y, b[0] - x);
}

// ---------------- a step ----------------
export function stepRite(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem, here = can && near(z, p.x, p.y);
  /** (each hit of one game weighs less than the last: see graces.ts) */
  const smite = (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.8; return hit; };
  const say = (s: string, c = '#8affc0', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  const burst = (x: number, y: number, c: number, n = 8) => {
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n + Math.random(), v = 40 + Math.random() * 70; fx.spawn(PK.Chunk, x, y, Math.cos(a) * v, Math.sin(a) * v - 30, 0.5, i & 1 ? 0xffffff : c, { s: 2 }); }
    fx.light(x, y, 44, c, 0.8, 0.2);
  };
  const spray = (x: number, y: number, n: number, c: number) => fx.sparks(x, y, -Math.PI / 2, Math.PI, n, 80, c);
  const toward = (x: number, y: number) => Math.atan2(y - p.y, x - p.x);
  const reaches = (a: number | null, x: number, y: number, R: number) => { const d = Math.hypot(x - p.x, y - p.y); return a !== null && d < R && (d < 18 || Math.abs(angDiff(a, toward(x, y))) < 1.2); };
  const lose = (s: string, k = 1) => { sfx.cue('lg_wrong'); say(s, '#ffb0c0'); smite(z.dmg * k, toward(z.x, z.y)); };
  const win = (s: string, n = 13) => { say(s); sfx.cue('lg_won'); reward(run, n); };
  switch (z.k) {
    case CHESS: {
      // how many rounds went well
      const m = (z.mem ??= [0]), r = Math.floor(t / z.v), u = t - r * z.v;
      if (first) sfx.cue('dc_board');
      if (t < 0 || r >= z.n) return;
      const B = boardsOf(z)[r];
      if (on || u < dt) sfx.cue('dc_men', 0.9, 1 + r * 0.05);
      if (u >= DOWN && u - dt < DOWN) for (const [i] of B.men) { const [x, y] = squareAt(z, i); fx.dust(x, y + 6, 4); }
      if (!(u >= z.v - STRIKE && u - dt < z.v - STRIKE)) return;
      sfx.cue('dc_check');
      run.shake(5, true);
      B.hit.forEach((h, i) => { if (h) { const [x, y] = squareAt(z, i); fx.light(x, y, 20, RED, 0.5, 0.16); if (i % 2) spray(x, y, 2, 0xff8a9a); } });
      if (!here) return;
      const i = squareOf(z, p.x, p.y);
      if (i < 0 || B.hit[i]) { sfx.cue('lg_wrong'); say(i < 0 ? '판 밖입니다' : '잡혔습니다', '#ffb0c0'); smite(z.dmg, toward(z.x, z.y)); }
      else { m[0]++; sfx.cue('gr_answer', 0.8, 1 + r * 0.06); const [x, y] = squareAt(z, i); fx.ring(x, y, 6, 24, 0.22, GREEN, 2); }
      if (r === z.n - 1) { if (m[0] === z.n) win('체크메이트!'); else if (m[0]) reward(run, 2.5 * m[0]); }
      return;
    }
    case UNDEAD: {
      const m = (z.mem ??= [0, p.sword.combo]);
      if (first) { graves.set(z, Array.from({ length: z.n }, (_, i) => { const a = (i * TAU) / z.n + at(z, 9) * 6; return { x: z.x + Math.cos(a) * 74, y: z.y + Math.sin(a) * 60, s: 0, t: -i * 0.08, a: 0, walk: i, i }; })); sfx.cue('dc_grave'); }
      const L = graves.get(z);
      if (!L || t < 0 || m[0] || t > z.d) return;
      const a = can ? cut(p, m, 1) : null;
      let down = 0, felled = 0;
      for (const b of L) {
        b.t += dt;
        const d = Math.hypot(p.x - b.x, p.y - b.y), to = Math.atan2(p.y - b.y, p.x - b.x);
        if (b.s !== 4 && b.s !== 0 && here && reaches(a, b.x, b.y, GRAB)) {
          b.s = 4; b.t = 0; felled++;
          b.a = Math.atan2(b.y - p.y, b.x - p.x);
          burst(b.x, b.y, 0xf0e8d8, 6);
        }
        if (b.s === 0) { if (b.t > RISE) { b.s = 1; b.t = 0; } }
        else if (b.s === 1) {
          const v = here ? 46 : 0;
          let vx = Math.cos(to) * v, vy = Math.sin(to) * v;
          // they come from every side, never in one heap
          for (const o of L) if (o !== b && o.s !== 4) { const q = Math.hypot(b.x - o.x, b.y - o.y) || 1; if (q < 40) { vx += ((b.x - o.x) / q) * (40 - q) * 1.6; vy += ((b.y - o.y) / q) * (40 - q) * 1.6; } }
          b.x += vx * dt; b.y += vy * dt; b.walk += dt * 7; b.a = to;
          if (d < 24 && here) { b.s = 2; b.t = 0; sfx.cue('dc_rattle', 0.5); }
        } else if (b.s === 2) { if (b.t < DRAW * 0.7) b.a = to; if (b.t > DRAW) { b.s = 3; b.t = 0; sfx.cue('lg_slash', 0.5, 1.2); if (here && d < REACH && Math.abs(angDiff(b.a, to)) < 1.2) smite(z.dmg * 0.6, toward(b.x, b.y)); } }
        else if (b.s === 3) { if (b.t > CUTS + 0.5) { b.s = 1; b.t = 0; } }
        else if (b.t > z.v) { b.s = 0; b.t = 0; sfx.cue('dc_rise', 0.7); fx.dust(b.x, b.y + 5, 4); }
        if (b.s === 4) down++;
      }
      if (felled) { sfx.cue('dc_bones', 0.9, 0.95 + down * 0.04); run.hitstop(0.03); fx.pop(p.x, p.y - 22, `${down} / ${z.n}`, down === z.n ? '#8affc0' : '#fff0c0', 1.2, true); }
      if (down === z.n) { m[0] = 1; close(z, t, 0.9); win('모두 잠들었습니다!'); for (const b of L) fx.ring(b.x, b.y, 4, 26, 0.3, GREEN, 2); }
      else if (t + dt >= z.d && here) { m[0] = 2; for (const b of L) if (b.s !== 4) burst(b.x, b.y, 0xb07aff, 8); lose('뼈가 다시 일어납니다', 1.1); }
      return;
    }
    case BOWL: {
      const m = (z.mem ??= [0, p.sword.combo]);
      if (first) {
        const pins: Pin[] = [], rows = 3 + z.a, [X, Y] = teeOf(z);
        for (let r = 0; r < rows; r++) for (let i = 0; i <= r; i++) pins.push({ x: z.x + (i - r / 2) * 18, y: z.y - 12 - r * 12, vx: 0, vy: 0, down: 0 });
        lanes.set(z, { pins, x: X, y: Y, vx: 0, vy: 0, go: 0, left: z.n, wait: 0 });
        sfx.cue('dc_pins');
      }
      const L = lanes.get(z);
      if (!L || t < 0 || m[0]) return;
      const a = can && here ? cut(p, m, 1) : null;
      const fell = (q: Pin, vx: number, vy: number) => { q.down = t + 0.001; q.vx = vx; q.vy = vy; sfx.cue('dc_pin', 0.8, 0.9 + Math.random() * 0.25); burst(q.x, q.y, 0xf0e8d8, 4); };
      if (!L.go && L.left > 0 && t > L.wait && reaches(a, L.x, L.y, GRAB)) {
        const w = toward(L.x, L.y);
        L.go = t; L.left--; L.vx = Math.cos(w) * ROLL_V; L.vy = Math.sin(w) * ROLL_V;
        run.hitstop(0.05); run.shake(4, true); fx.ring(L.x, L.y, 6, 34, 0.2, 0xffffff, 3); sfx.cue('dc_bowl');
      }
      if (L.go) {
        L.x += L.vx * dt; L.y += L.vy * dt;
        if (Math.random() < 0.6) fx.dust(L.x, L.y + 6, 1);
        for (const q of L.pins) if (!q.down) {
          const dx = q.x - L.x, dy = q.y - L.y, d = Math.hypot(dx, dy) || 1;
          if (d > SKULL + PIN - 2) continue;
          fell(q, (dx / d) * 90 + L.vx * 0.42, (dy / d) * 90 + L.vy * 0.42);
          L.vx -= (dx / d) * 26; L.vy -= (dy / d) * 12;
        }
        if (Math.hypot(L.x - z.x, L.y - z.y) > 104) { [L.x, L.y] = teeOf(z); L.go = 0; L.wait = t + 0.25; if (L.left) { fx.ring(L.x, L.y, 20, 4, 0.25, 0xc0a0ff, 2); sfx.cue('dc_rattle', 0.7); } }
      }
      // a pin that flies takes others with it
      for (const q of L.pins) if (q.down && t - q.down < 0.42) {
        q.x += q.vx * dt; q.y += q.vy * dt;
        for (const o of L.pins) if (!o.down && Math.hypot(o.x - q.x, o.y - q.y) < PIN * 2 - 1) fell(o, q.vx * 0.8 + (o.x - q.x) * 3, q.vy * 0.8 + (o.y - q.y) * 3);
      }
      const up = L.pins.filter((q) => !q.down).length;
      if (!up) { m[0] = 1; close(z, t, 1); win(z.n - L.left === 1 ? '스트라이크!' : '모두 쓰러뜨렸습니다!', z.n - L.left === 1 ? 15 : 12); }
      else if ((!L.left && !L.go && t > L.wait) || t + dt >= z.d) { m[0] = 2; close(z, t, 0.7); for (const q of L.pins) if (!q.down) { burst(q.x, q.y, 0xb07aff, 6); fx.tracer(q.x, q.y, p.x, p.y, 0xc89aff, 2, 0.14); } if (here) lose(`${up}개가 남았습니다`, 0.55 + 0.5 * (up / L.pins.length)); }
      return;
    }
    case SORT: {
      const m = (z.mem ??= [0, p.sword.combo, -1, -9, ...shelf(z)]), N = booksIn(z);
      if (first) sfx.cue('dc_shelf');
      const a = can && t > -0.3 ? cut(p, m, 1) : null;
      if (m[0] || t < 0 || t > z.d) return;
      const g = here ? gapAt(z, p.x, p.y) : -1;
      if (a !== null && g >= 0) {
        const o = SF + g, up = m[o] > m[o + 1];
        [m[o], m[o + 1]] = [m[o + 1], m[o]];
        m[2] = g; m[3] = t;
        sfx.cue('dc_swap', 1, up ? 1.08 : 0.88);
        spray((bookX(z, g) + bookX(z, g + 1)) / 2, z.y - 10, 5, up ? 0xffe8a0 : 0xb0a0d0);
      }
      if (!wrongs(m.slice(SF, SF + N))) { m[0] = 1; close(z, t, 1); win('책을 정리했습니다!'); for (let i = 0; i < N; i++) fx.light(bookX(z, i), z.y - 12, 26, GOLD, 0.8, 0.3); }
      else if (t + dt >= z.d) { m[0] = 2; for (let i = 0; i < N; i++) burst(bookX(z, i), z.y - 10, 0xb07aff, 5); if (here) lose('책이 폭주합니다'); }
      return;
    }
    case INK: {
      const [C, R, , K] = inkGrid(z), N = C * R, m = (z.mem ??= [0, p.sword.combo, -9, ...Array.from({ length: N }, (_, i) => Math.floor(at(z, 100 + i) * K))]);
      if (first) sfx.cue('dc_ink');
      const a = can && t > -0.3 ? cut(p, m, 1) : null;
      if (m[0] || t < 0 || t > z.d) return;
      const i = here ? inkCell(z, p.x, p.y) : -1, mine = m[IF + (N - 1) / 2];
      if (a !== null && i >= 0) {
        if (m[IF + i] === mine) sfx.cue('of_stuck', 0.6);
        else {
          const L = blot(z, m), had = L.size, c = m[IF + i];
          for (const j of L) m[IF + j] = c;
          m[2] = t;
          const got = blot(z, m);
          for (const j of got) if (!L.has(j)) { const [x, y] = inkAt(z, j); burst(x, y, INKS[c], 3); }
          sfx.cue('dc_blot', 1, 0.86 + (got.size / N) * 0.4);
          if (got.size > had) fx.pop(p.x, p.y - 22, `${got.size} / ${N}`, '#fff0c0', 1.1, true);
        }
      }
      if (blot(z, m).size === N) { m[0] = 1; close(z, t, 1); win('모두 한 색이 되었습니다!'); fx.light(z.x, z.y, 120, INKS[m[IF]], 1, 0.4); }
      else if (t + dt >= z.d) { m[0] = 2; if (here) lose('잉크가 터집니다'); run.shake(5, true); }
      return;
    }
    case SLIDE: {
      // how it ended, where it is, which way it slides (-1 stands), where to
      const K = rinkOf(z), m = (z.mem ??= [0, K.from % IC, Math.floor(K.from / IC), -1, 0, 0, 0]);
      if (first) sfx.cue('dc_freeze');
      const put = () => { const [x, y] = iceAt(z, m[1], m[2]); p.x = x; p.y = y - 2; p.vx *= 0.5; p.vy *= 0.5; };
      if (t < 0) {
        // drawn to where one starts
        if (here && z.t > z.w * 0.45) { const [x, y] = iceAt(z, m[1], m[2]), f = Math.min(1, dt * 11); p.x += (x - p.x) * f; p.y += (y - 2 - p.y) * f; }
        return;
      }
      if (on) { m[6] = +here; p.vx = p.vy = 0; }
      if (!m[6] || m[0] || !can || t > z.d) return;
      if (m[3] < 0) {
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 10) {
          const d = mod(Math.round(p.moveAng / (Math.PI / 2)), 4), i = Math.round(m[2]) * IC + Math.round(m[1]), { end, past } = slide(K.block, i, d);
          if (past.length) { m[3] = d; m[4] = end % IC; m[5] = Math.floor(end / IC); sfx.cue('dc_slide', 0.8, 0.95 + Math.random() * 0.1); }
        }
      }
      if (m[3] >= 0) {
        const [u, v] = DIRS[m[3]], step = (GLIDE / IS) * dt, left = Math.abs(m[4] - m[1]) + Math.abs(m[5] - m[2]);
        m[1] += u * Math.min(step, left); m[2] += v * Math.min(step, left);
        if (Math.random() < 0.7) fx.spawn(PK.Spark, p.x, p.y + 6, -u * 30 + (Math.random() - 0.5) * 20, -v * 30 + (Math.random() - 0.5) * 20, 0.35, 0xe0f4ff, { s: 1 });
        const ox = K.out % IC, oy = Math.floor(K.out / IC);
        if (Math.abs(m[1] - ox) + Math.abs(m[2] - oy) < 0.5) {
          m[1] = ox; m[2] = oy; put();
          m[0] = 1; close(z, t, 0.9); win('빠져나왔습니다!'); fx.ring(p.x, p.y, 6, 46, 0.35, GREEN, 3);
          return;
        }
        if (left <= step) { m[1] = m[4]; m[2] = m[5]; m[3] = -1; p.vx = p.vy = 0; sfx.cue('dc_stop', 0.8); fx.dust(p.x + u * 8, p.y + v * 8 + 4, 3); run.shake(1.5, true); }
      }
      put();
      if (t + dt >= z.d) { m[0] = 2; run.shake(5, true); lose('얼음에 갇혔습니다'); burst(p.x, p.y, 0xbfe8ff, 12); }
      return;
    }
    case TEMPT: {
      const m = (z.mem ??= [0]), r = Math.floor(t / z.v), u = t - r * z.v;
      if (first) sfx.cue('dc_offer');
      if (t < 0 || r >= z.n) return;
      if ((on || u < dt) && r) sfx.cue('dc_ask', 0.8, 1 + r * 0.04);
      if (!(u >= z.v - 0.3 && u - dt < z.v - 0.3) || !here) return;
      const yes = askOf(z, r)[1], s = yesSide(z, r) * (yes ? 1 : -1), on2 = (q: number) => Math.hypot(p.x - z.x - q * PAD_AT, (p.y - z.y) / 0.8) < PAD;
      if (on2(s)) { m[0]++; sfx.cue('gr_answer', 0.9, 1 + r * 0.05); fx.ring(z.x + s * PAD_AT, z.y, 8, 44, 0.28, GREEN, 3); }
      else { sfx.cue('dc_fool'); say(on2(-s) ? '마왕의 꾐에 넘어갔습니다' : '대답하지 않았습니다', '#ffb0c0'); fx.light(p.x, p.y, 60, 0xb050ff, 1, 0.3); smite(z.dmg, toward(z.x, z.y - 40)); run.shake(4, true); }
      if (r === z.n - 1) { if (m[0] === z.n) win('마왕의 말을 물리쳤습니다!'); else if (m[0] > 1) reward(run, 2 * m[0]); }
      return;
    }
    case TROOPS: {
      // how it ended, crossings made, the end one comes from: 1 below, -1 above, 0 not yet on the way
      const m = (z.mem ??= [0, 0, 0]), edge = (RANKS / 2) * RANK;
      if (first) sfx.cue('dc_horn');
      if (t < 0 || t > z.d) return;
      if (Math.floor(t / 0.42) !== Math.floor(was / 0.42)) sfx.cue('dc_march', 0.5, 0.96 + (Math.floor(t / 0.42) & 1) * 0.08);
      if (!here) return;
      const dy = p.y - z.y;
      if (!m[2]) m[2] = dy > 0 ? 1 : -1;
      // whoever starts between the ranks has to reach either end first
      if (!m[0] && dy * m[2] < -edge - 2 && Math.abs(p.x - z.x) < 130) {
        m[1]++; m[2] = -m[2];
        sfx.cue('dc_flag', 1, 0.95 + m[1] * 0.1); burst(p.x, p.y - 8, GREEN, 9); reward(run, 3);
        fx.pop(p.x, p.y - 22, `${m[1]} / ${z.n}`, '#8affc0', 1.3, true);
        if (m[1] >= z.n) { m[0] = 1; close(z, t, 0.7); win('행렬을 뚫었습니다!', 7); return; }
      }
      const i = Math.round(dy / RANK + (RANKS - 1) / 2);
      if (m[0] || i < 0 || i >= RANKS || p.inv > 0) { if (!m[0] && t + dt >= z.d) { m[0] = 2; lose('행렬에 갇혔습니다', 0.8); } return; }
      if (filesAt(z, i, t).some((x) => Math.abs(x - p.x) < FILE / 2 + 3)) { const s = Math.sign(rankV(z, i)); if (smite(z.dmg * 0.7, s > 0 ? Math.PI : 0)) { p.vx += s * 260; sfx.cue('dc_trample'); run.shake(4, true); } }
      if (t + dt >= z.d) { m[0] = 2; lose('행렬에 갇혔습니다', 0.8); }
      return;
    }
    case TOWER: {
      const m = (z.mem ??= [0, p.sword.combo, 0, 0, 0]);
      if (first) sfx.cue('dc_stone');
      const a = can && t > -0.2 ? cut(p, m, 1) : null;
      if (m[0] || t < 0 || t > z.d) return;
      if (a !== null && here && t > m[3] + 0.12) {
        const n = m[2], x = slabX(z, m, t), [bx, bw] = n ? [m[TF + (n - 1) * 2], m[TF + (n - 1) * 2 + 1]] : [0, WIDE], y = groundY(z) - (n + 1) * SLAB;
        let l = Math.max(x - bw / 2, bx - bw / 2), r = Math.min(x + bw / 2, bx + bw / 2);
        const good = Math.abs(x - bx) < 4.5;
        if (r - l < 5) {
          m[4]++; m[3] = t + 0.35;
          sfx.cue('dc_miss'); burst(z.x + x, y, 0x8a7ab0, 9); run.shake(4, true);
          say('빗나갔습니다', '#ffb0c0'); smite(z.dmg * 0.6, toward(z.x, z.y));
          return;
        }
        if (good) { l = bx - bw / 2; r = bx + bw / 2; }
        m.push((l + r) / 2, r - l);
        m[2]++; m[3] = t + 0.2;
        sfx.cue('dc_drop', 1, 0.85 + m[2] * 0.05); run.shake(2.5, true);
        fx.dust(z.x + (l + r) / 2, y + SLAB, 5);
        if (good) { fx.pop(z.x, y - 12, '딱 맞습니다!', '#ffe46a', 1.2, true); fx.ring(z.x + bx, y + 4, 10, 40, 0.25, GOLD, 2); sfx.cue('gr_answer', 0.7, 1.1 + m[2] * 0.05); }
        else { const o = x > bx ? r + 4 : l - 4; for (let i = 0; i < 5; i++) fx.spawn(PK.Chunk, z.x + o, y + 4, (x > bx ? 1 : -1) * (20 + Math.random() * 40), -20, 0.6, 0x8a7ab0, { s: 3 }); }
        if (m[2] >= z.n) { m[0] = 1; close(z, t, 1.1); win('탑을 쌓았습니다!'); fx.light(z.x, y, 90, GOLD, 1.1, 0.4); }
      } else if (t + dt >= z.d) { m[0] = 2; run.shake(6, true); sfx.cue('dc_miss'); for (let i = 0; i < m[2]; i++) burst(z.x + m[TF + i * 2], groundY(z) - (i + 0.5) * SLAB, 0x8a7ab0, 5); if (here) lose('탑이 무너집니다'); }
      return;
    }
    case DEFEND: {
      const m = (z.mem ??= [0, p.sword.combo]);
      if (first) { keeps.set(z, { wisps: [], built: [], bolts: [], have: 1, made: 0, lost: 0 }); sfx.cue('dc_guard'); }
      const G = keeps.get(z);
      if (!G) return;
      const a = can && t > -0.3 ? cut(p, m, 1) : null;
      if (t < 0 || m[0]) return;
      if (Math.floor(t / CHARGE) > Math.floor(was / CHARGE)) { G.have++; sfx.cue('dc_charge', 0.7); }
      if (a !== null && here) {
        let b = -1, D = GRAB - 6;
        for (let i = 0; i < SLOT_N; i++) { const [x, y] = slotAt(z, i), d = Math.hypot(x - p.x, y - p.y); if (!G.built[i] && d < D) { D = d; b = i; } }
        if (b >= 0 && G.have > 0) { const [x, y] = slotAt(z, b); G.have--; G.built[b] = { t, cd: 0.25, a: -1.57 }; sfx.cue('dc_build'); burst(x, y, 0x8ad8ff, 9); fx.ring(x, y, 6, SHOOT, 0.35, 0x8ad8ff, 2); }
        else if (b >= 0) sfx.cue('of_stuck', 0.6);
      }
      if (G.made < z.n && t >= G.made * z.v) { const hp = 3 + z.a + (G.made > z.n * 0.6 ? 1 : 0); G.wisps.push({ s: 0, hp, max: hp, hit: -9 }); G.made++; }
      for (const w of G.wisps) {
        w.s += SOUL_V[z.a] * dt;
        if (w.s < ALL || w.hp <= 0) continue;
        w.hp = -9; G.lost++;
        const [x, y] = onRoad(z, ALL);
        sfx.cue('dc_crack'); burst(x, y, 0xc070ff, 9); run.shake(4, true);
        if (here) { fx.tracer(x, y, p.x, p.y, 0xc89aff, 2, 0.16); smite(z.dmg * 0.6, toward(x, y)); }
      }
      G.built.forEach((b, i) => {
        if (!b) return;
        b.cd -= dt;
        const [x, y] = slotAt(z, i);
        let q: Wisp | null = null;
        for (const w of G.wisps) if (w.hp > 0 && (!q || w.s > q.s)) { const [u, v] = onRoad(z, w.s); if (Math.hypot(u - x, v - y) < SHOOT) q = w; }
        if (!q) return;
        const [u, v] = onRoad(z, q.s);
        b.a = Math.atan2(v - y + 10, u - x);
        if (b.cd > 0) return;
        b.cd = 0.5;
        G.bolts.push({ x: x + Math.cos(b.a) * 8, y: y - 10 + Math.sin(b.a) * 8, w: q, t: 0 });
        sfx.cue('dc_shot', 0.45, 0.95 + Math.random() * 0.12);
      });
      for (const b of G.bolts) {
        const [u, v] = onRoad(z, b.w.s), d = Math.hypot(u - b.x, v - b.y), s = 300 * dt;
        b.t += dt;
        if (d > s) { b.x += ((u - b.x) / d) * s; b.y += ((v - b.y) / d) * s; continue; }
        b.t = 9;
        if (b.w.hp <= 0) continue;
        b.w.hp--; b.w.hit = t;
        fx.sparks(u, v, 0, Math.PI, 3, 70, 0x9ae4ff, 0xffffff, 0.2);
        if (!b.w.hp) { burst(u, v, 0xc89aff, 6); sfx.cue('dc_pop', 0.7, 0.95 + Math.random() * 0.15); }
      }
      G.bolts = G.bolts.filter((b) => b.t < 1.5);
      G.wisps = G.wisps.filter((w) => w.hp > 0);
      if (G.made >= z.n && !G.wisps.length) { m[0] = 1; close(z, t, 0.8); if (here) { if (!G.lost) win('수정을 지켰습니다!'); else if (G.lost < z.n / 2) reward(run, 6); } }
      return;
    }
    case SWALLOW: {
      const m = (z.mem ??= [0]);
      if (first) {
        const V = menu(z);
        feasts.set(z, { power: FED[z.a], souls: V.map((v, i) => { const big = i === V.length - 1, a = (i * TAU * 0.38) + at(z, 8) * TAU, R = big ? 84 : 52 + at(z, 80 + i) * 52; return { x: z.x + Math.cos(a) * R, y: z.y + Math.sin(a) * R * 0.78, v, a, gone: 0, big }; }) });
        sfx.cue('dc_souls');
      }
      const F = feasts.get(z);
      if (!F || t < 0 || m[0] || t > z.d) return;
      // of the stronger ones only the nearest gives chase, so there is always a way round
      let chaser: (typeof F.souls)[number] | null = null, near = 96;
      for (const s of F.souls) if (!s.gone && s.v > F.power) { const d = Math.hypot(p.x - s.x, p.y - s.y) - soulR(s.v, s.big); if (d < near) { near = d; chaser = s; } }
      for (const s of F.souls) {
        if (s.gone) continue;
        const d = Math.hypot(p.x - s.x, p.y - s.y) || 1, food = s.v <= F.power, R = soulR(s.v, s.big);
        // the weaker ones only drift, and never into a corner
        const v = !here ? 0 : food ? 0 : s === chaser ? 28 + z.a * 8 : d < 60 ? -14 : 0;
        s.a += dt * 0.8;
        s.x += (((p.x - s.x) / d) * v + Math.cos(s.a * 1.3 + s.v) * 11) * dt; s.y += (((p.y - s.y) / d) * v + Math.sin(s.a + s.v) * 9) * dt;
        for (const o of F.souls) if (o !== s && !o.gone) { const q = Math.hypot(s.x - o.x, s.y - o.y) || 1, w = R + soulR(o.v, o.big) + 5; if (q < w) { s.x += ((s.x - o.x) / q) * (w - q) * 3 * dt; s.y += ((s.y - o.y) / q) * (w - q) * 3 * dt; } }
        const ox = s.x - z.x, oy = (s.y - z.y) / 0.78, o = Math.hypot(ox, oy);
        const far = food ? 92 : 116;
        if (o > far) { const T = o + (far - o) * Math.min(1, dt * 4); s.x = z.x + (ox / o) * T; s.y = z.y + (oy / o) * T * 0.78; }
        if (!here || d > R + 6) continue;
        if (!food) { if (smite(z.dmg * 0.6, toward(s.x, s.y))) { s.x -= ((p.x - s.x) / d) * 34; s.y -= ((p.y - s.y) / d) * 34; sfx.cue('dc_fool', 0.7, 1.2); say('더 강한 영혼입니다', '#ffb0c0', 1.2); } continue; }
        s.gone = t + 0.001; F.power += s.v;
        sfx.cue('dc_gulp', 0.9, 0.85 + Math.min(0.6, F.souls.filter((q) => q.gone).length * 0.06));
        burst(s.x, s.y, 0x8affe0, 8); fx.tracer(s.x, s.y, p.x, p.y, 0xb0ffe8, 3, 0.12);
        fx.pop(p.x, p.y - 26, `+${s.v}`, '#8affc0', 1.2, true);
        if (s.big) { m[0] = 1; close(z, t, 0.9); win('가장 큰 영혼을 삼켰습니다!'); run.flash(0.25, 0xb0ffe8); return; }
      }
      if (t + dt >= z.d) { m[0] = 2; if (here) lose('영혼이 날뜁니다'); }
      return;
    }
    case BAT: {
      // how it ended, the last cut, how far up or down, which way its weight goes, whether it flies, stakes passed, hits
      const m = (z.mem ??= [0, p.taps, 0, 1, 0, 0, 0]);
      if (first) sfx.cue('dc_bat');
      if (t < 0) {
        if (here && z.t > z.w * 0.45) { const f = Math.min(1, dt * 11); p.x += (z.x + BAT_X - p.x) * f; p.y += (z.y - p.y) * f; }
        m[1] = p.taps;
        return;
      }
      if (on) { m[4] = +here; if (here) { burst(p.x, p.y, 0x8a5ad0, 12); fx.smoke(p.x, p.y, 5, 0x3a2458, 3, 0.4); } }
      if (!m[4] || m[0] || !can) return;
      // every press counts here, however slow the blade
      const pressed = p.taps > m[1];
      m[1] = p.taps;
      if (pressed) { m[3] = -m[3]; sfx.cue('dc_flip', 1, m[3] > 0 ? 0.9 : 1.1); fx.ring(p.x, p.y, 4, 22, 0.18, 0xd0a8ff, 2); }
      m[2] = clamp(m[2] + m[3] * BAT_V * dt, -BAT_H, BAT_H);
      p.x = z.x + BAT_X; p.y = z.y + m[2]; p.vx = p.vy = 0; p.dashT = 0;
      for (let i = 0; i < z.n; i++) {
        const x = wallX(z, i, t), w = wallX(z, i, was);
        if (x < p.x - 9 && w >= p.x - 9) { m[5]++; if (m[6] <= i) { reward(run, 1.2); sfx.cue('dc_past', 0.6, 0.9 + i * 0.05); } }
        if (Math.abs(x - p.x) > 12 || m[6] > i || p.inv > 0) continue;
        if (Math.abs(m[2] - holeAt(z, i)) < HOLE[z.a] - 4) continue;
        m[6] = i + 1; sfx.cue('dc_trample', 0.9); run.shake(5, true); burst(p.x, p.y, 0xd04a7a, 8);
        smite(z.dmg * 0.65, 0);
      }
      if (m[5] >= z.n) { m[0] = 1; close(z, t, 0.4); if (!m[6]) win('끝까지 날았습니다!', 7); fx.smoke(p.x, p.y, 5, 0x3a2458, 3, 0.4); burst(p.x, p.y, 0xd0a8ff, 10); }
      return;
    }
    case BREW: {
      if (first) { z.mem = [0]; sfx.cue('of_toss', 0.7, 1.2); }
      const m = z.mem!;
      if (on) {
        sfx.cue('dc_brew', 0.8);
        for (let i = 0; i < z.n; i++) { const [x, y] = brewAt(z, i); fx.light(x, y, 38, 0xb0ff6a, 0.9, 0.25); burst(x, y, 0x9aff5a, 7); fx.ring(x, y, 4, BREW_R + 8, 0.22, 0xd0ff9a, 3); }
        for (let i = 0; i < z.n && can; i++) { const [x, y] = brewAt(z, i); if (Math.hypot(x - p.x, y - p.y) < BREW_R + 2 && smite(z.dmg, toward(x, y))) { m[0] = 0.8; break; } }
      }
      m[0] -= dt;
      if (t < 0.15 || t > z.d * 0.72 || m[0] > 0 || !can) return;
      for (let i = 0; i < z.n; i++) { const [x, y] = brewAt(z, i); if (Math.hypot(x - p.x, (y - p.y) / 0.8) < BREW_R - 1 && blow(run, z.dmg * 0.5, toward(x, y))) { m[0] = 0.8; break; } }
      return;
    }
  }
}
