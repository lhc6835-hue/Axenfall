// What the goblin wood of World Legacy asks of a player. The great shaman: rune stones to be paired from memory, stumps to
// be sat on the moment the drum stops, goblins of whom only the footprints show, a ladder of vines to be followed with the
// eye, and curses that must not run together. The goblin king: a field of buried powder with numbers on it, a board game
// with a die, three in a row, treasure to be balanced on the head, and a boar that will not stand still. Like the dangers in
// zones.ts they have no body, and every screen judges its own cube against them. grovesArt.ts draws them.
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, smite as blow } from './counts';
import { PK } from './fx';
import { GOLD, GREEN, NEAR, RED, at, reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const PAIRS = 124, STUMPS = 125, PRINTS = 126, LADDER = 127, MERGE = 128, MINES = 129, BOARD = 130, TICTAC = 131, STACK = 132, RODEO = 133;
/** two that belong to the lesser goblins: a hex that goes off, spores that hang about */
export const HEX = 134, SPORE = 135;
export const grovesFor = (z: Zone) => z.d + (z.k === SPORE ? 0 : 0.35);
type P2 = [number, number];
const ring = (z: { x: number; y: number }, a: number, R: number): P2 => [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)];
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;
/** a game that is decided ends a moment later */
const close = (z: Zone, t: number, s = 0.7) => { z.d = Math.min(z.d, t + s); };
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ---------------- the shaman ----------------
export const RUNE_R = 14, WRONG = 0.75;
export const runeAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / (z.n * 2), 66);
export const runeOf = (z: Zone, i: number) => {
  const p = Array.from({ length: z.n * 2 }, (_, j) => j);
  for (let j = p.length - 1; j > 0; j--) { const q = Math.floor(at(z, 10 + j) * (j + 1)); [p[j], p[q]] = [p[q], p[j]]; }
  return p[i] >> 1;
};

/** the dance: how long the drum goes on in each round, how long there is to find a seat, how near one has to be */
export const SEAT = 13, RACE = [1.55, 1.3];
export const seatsIn = (z: Zone) => 4 + z.a;
export const stopAt = (z: Zone, r: number) => r * z.v + (z.v - RACE[z.a] - 0.12) * (0.45 + at(z, 5 + r) * 0.55);
export const seatAt = (z: Zone, r: number, i: number) => ring(z, at(z, 50 + r) * TAU + (i * TAU) / seatsIn(z), 64 + at(z, 60 + r * 5 + i) * 14);
export interface Dancer { x: number; y: number; seat: number; there: number; run: boolean; a: number }
/** where every dancer is at t: round the ring while the drum goes, then off to a seat. One seat is always left over */
export function dancers(z: Zone, r: number, t: number): Dancer[] {
  const n = seatsIn(z) - 1, stop = stopAt(z, r), u = t - stop, turn = (r & 1 ? -1 : 1) * 1.9, free = Math.floor(at(z, 80 + r) * (n + 1)), seats = [...Array(n + 1).keys()].filter((i) => i !== free).map((i) => seatAt(z, r, i));
  const a0 = at(z, 90 + r) * TAU, from = (j: number, T: number) => ring(z, a0 + (j * TAU) / n + turn * T, 94);
  // everybody takes the seat that suits them all best
  let best = 1e9, off = 0;
  for (let o = 0; o < n; o++) { let s = 0; for (let j = 0; j < n; j++) { const [x, y] = from(j, stop), q = seats[(j + o) % n]; s += Math.hypot(x - q[0], y - q[1]); } if (s < best) { best = s; off = o; } }
  return Array.from({ length: n }, (_, j) => {
    const q = (j + off) % n, [x, y] = from(j, Math.min(t, stop)), [sx, sy] = seats[q], d = Math.hypot(sx - x, sy - y), wait = 0.28 + at(z, 100 + r * 5 + j) * 0.3, there = Math.min(RACE[z.a] - 0.12, wait + d / 118), f = clamp((u - wait) / (there - wait), 0, 1);
    const seat = q >= free ? q + 1 : q, way = a0 + (j * TAU) / n + turn * t + (turn > 0 ? Math.PI / 2 : -Math.PI / 2);
    return { x: x + (sx - x) * f, y: y + (sy - y) * f, seat, there: stop + there, run: u < 0 || (f > 0 && f < 1), a: u < 0 ? way : Math.atan2(sy - y, sx - x) };
  });
}

/** the unseen: where each is, what it is doing (0 comes, 1 stabs, 2 gone), and the prints they leave */
export interface Unseen { x: number; y: number; s: number; t: number; walk: number; a: number }
export interface Tracks { who: Unseen[]; prints: { x: number; y: number; a: number; t: number; s: number }[] }
const tracks = new WeakMap<Zone, Tracks>();
export const tracksOf = (z: Zone) => tracks.get(z);
export const STAB = 0.46, FIND = 38;
const CREEP = [92, 106];

/** the ladder lies on its side: from the marks on the left to the cells on the right */
export const LANE = 24, LEFT = -46, RIGHT = 46, CELL_X = 66, CELL_W = 16, RUNS = 0.68;
export const laneY = (z: Zone, i: number) => Math.round(z.y + (i - (z.a - 1) / 2) * LANE);
export const rungsIn = (z: Zone) => z.a + 2;
export const rungX = (z: Zone, j: number) => Math.round(z.x + LEFT + 9 + (j * (RIGHT - LEFT - 18)) / (rungsIn(z) - 1));
/** the upper lane each rung joins to the one under it; never the same twice running */
export const rungs = (z: Zone, r: number) => { const L: number[] = []; for (let j = 0; j < rungsIn(z); j++) { let q = Math.floor(at(z, 10 + r * 9 + j) * (z.a - 1)); if (j && q === L[j - 1]) q = (q + 1) % (z.a - 1); L.push(q); } return L; };
export const kindLane = (z: Zone, r: number) => Math.floor(at(z, 70 + r) * z.a);
/** the lanes a spark goes through: the one it starts in, then the one after every rung */
export const follow = (L: number[], s: number) => { const out = [s]; for (const q of L) { if (q === s) s++; else if (q === s - 1) s--; out.push(s); } return out; };
export const goodCell = (z: Zone, r: number) => { const L = follow(rungs(z, r), kindLane(z, r)); return L[L.length - 1]; };

/** the curses: five numbers each from FIRST on (x, y, vx, vy, 1 while it lives) */
export const FIRST = 2, MEET = 16, SHOVE_R = 50;
const PULL = [11, 12.5];

// ---------------- the king ----------------
export const MC = 24, FUSE = 0.36, BLAST_R = 23;
export const mineCols = (z: Zone) => 7 + z.a, mineRows = (z: Zone) => 5 + z.a;
export const mineAt = (z: Zone, i: number): P2 => { const C = mineCols(z); return [z.x + ((i % C) - (C - 1) / 2) * MC, z.y + (Math.floor(i / C) - (mineRows(z) - 1) / 2) * MC]; };
const mineIn = (z: Zone, x: number, y: number) => { const C = mineCols(z), R = mineRows(z), c = Math.floor((x - z.x) / MC + C / 2), r = Math.floor((y - z.y) / MC + R / 2); return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c; };
/** m: bags found, the fuse that burns (cell + 1) and since when, then for each cell: 0 covered 1 open 2 burst; 1 powder 2 powder with a flag on it; 1 a bag */
export const OPEN = 3;
export const around = (z: Zone, i: number) => { const C = mineCols(z), R = mineRows(z), c = i % C, r = Math.floor(i / C), L: number[] = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if ((x || y) && c + x >= 0 && c + x < C && r + y >= 0 && r + y < R) L.push((r + y) * C + c + x); return L; };
export const powder = (z: Zone, m: number[], i: number) => { const N = mineCols(z) * mineRows(z); return around(z, i).reduce((s, q) => s + (m[OPEN + N + q] ? 1 : 0), 0); };

export const TILES = 10, TILE = 17;
export const boardAt = (z: Zone, i: number) => ring(z, (mod(i, TILES) * TAU) / TILES - TAU / 4, 72);
export const rollOf = (z: Zone, r: number) => { let k = 0; for (let j = 0; j <= r; j++) { const q = 1 + Math.floor(at(z, 20 + j) * (z.a ? 6 : 4)); k = q === k ? (q % (z.a ? 6 : 4)) + 1 : q; } return k; };
export const wayOf = (z: Zone, r: number) => (z.a && at(z, 40 + r) < 0.4 ? -1 : 1);
export const TUMBLE = 0.28;

export const TC = 36, LINES = [0b111, 0b111000, 0b111000000, 0b1001001, 0b10010010, 0b100100100, 0b100010001, 0b1010100];
export const cellAt = (z: Zone, i: number): P2 => [z.x + ((i % 3) - 1) * TC, z.y + (Math.floor(i / 3) - 1) * TC];
export const cellIn = (z: Zone, x: number, y: number) => { const c = Math.floor((x - z.x) / TC + 1.5), r = Math.floor((y - z.y) / TC + 1.5); return c < 0 || r < 0 || c > 2 || r > 2 ? -1 : r * 3 + c; };
export const rowOf = (bits: number) => LINES.find((l) => (bits & l) === l) ?? 0;
/** the cell that would make three for whoever holds `bits` */
export const wants = (bits: number, other: number) => { for (const l of LINES) { const left = l & ~bits; if (left && !(left & (left - 1)) && !(left & other)) return Math.round(Math.log2(left)); } return -1; };

/** the pile: how far it leans (x, y; it falls at 1), what it does by itself and what a step does to it */
export const GUST = [1.5, 1.25], WARNS = 0.5;
const LEANS = [0.62, 0.78], STEP = 1.05;
export const gustOf = (z: Zone, j: number) => at(z, 20 + j) * TAU;

/** the boar: how fast it runs, how fast it turns, how near the middle of a gate counts */
export const GATE_R = 23;
const TROT = [112, 124], TURN = [3.7, 4];
export const gateAt = (z: Zone, a0: number, i: number) => { let a = a0; for (let j = 0; j <= i; j++) a += (at(z, 20 + j) < 0.5 ? 1 : -1) * (1.15 + at(z, 40 + j) * 0.75); return ring(z, a, 82); };

/** where a blade without a mouse should go */
export function groveFacing(z: Zone, x: number, y: number): number | null {
  const t = z.t - z.w;
  if ((z.k !== PRINTS && z.k !== MERGE) || t < 0 || t > z.d) return null;
  let R = SHOVE_R + 2, b: P2 | null = null;
  const see = (u: number, v: number) => { const d = Math.hypot(u - x, v - y); if (d < R) { R = d; b = [u, v]; } };
  if (z.k === PRINTS) for (const q of tracksOf(z)?.who ?? []) { if (q.s < 2) see(q.x, q.y); }
  if (z.k === MERGE && z.mem) for (let i = FIRST; i < z.mem.length; i += 5) if (z.mem[i + 4]) see(z.mem[i], z.mem[i + 1]);
  return b && Math.atan2(b[1] - y, b[0] - x);
}

// ---------------- a step ----------------
export function stepGrove(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem, here = can && near(z, p.x, p.y);
  /** (each hit of one game weighs less than the last: see graces.ts) */
  const smite = (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.8; return hit; };
  const pass = (T: number) => was < T && t >= T;
  const say = (s: string, c = '#8affc0', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  const burst = (x: number, y: number, c: number, n = 8) => {
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n + Math.random(), v = 40 + Math.random() * 70; fx.spawn(PK.Chunk, x, y, Math.cos(a) * v, Math.sin(a) * v - 30, 0.5, i & 1 ? 0xffffff : c, { s: 2 }); }
    fx.light(x, y, 44, c, 0.8, 0.2);
  };
  const toward = (x: number, y: number) => Math.atan2(y - p.y, x - p.x);
  const reaches = (a: number | null, x: number, y: number, R: number) => { const d = Math.hypot(x - p.x, y - p.y); return a !== null && d < R && (d < 16 || Math.abs(angDiff(a, toward(x, y))) < 1.2); };
  switch (z.k) {
    case PAIRS: {
      // the first stone turned (+1), pairs found (bits), two that did not match (+1) and until when, the stone one stands on (+1)
      const m = (z.mem ??= [0, 0, 0, 0, 0, 0]), all = (1 << z.n) - 1;
      if (first) sfx.cue('gw_runes');
      if (on) sfx.cue('gw_turn', 1, 0.8);
      if (t < 0 || t > z.d || m[1] === all) return;
      if (m[4] && t > m[4]) { m[2] = m[3] = m[4] = 0; sfx.cue('gw_turn', 0.7, 0.85); }
      let i = -1;
      if (here && p.dashT <= 0) for (let j = 0; j < z.n * 2; j++) { const [x, y] = runeAt(z, j); if (Math.hypot(x - p.x, y - p.y) < RUNE_R) i = j; }
      if (i + 1 !== m[5]) {
        m[5] = i + 1;
        if (i >= 0 && !m[4] && i + 1 !== m[0] && !(m[1] & (1 << runeOf(z, i)))) {
          const [x, y] = runeAt(z, i), k = runeOf(z, i);
          fx.ring(x, y, 5, 24, 0.22, 0xe8dcff, 2);
          if (!m[0]) { m[0] = i + 1; sfx.cue('gw_turn', 1, 1.1); }
          else if (runeOf(z, m[0] - 1) === k) {
            const [u, v] = runeAt(z, m[0] - 1);
            m[0] = 0; m[1] |= 1 << k;
            sfx.cue('gw_pair', 1, 1 + bits(m[1]) * 0.07);
            fx.tracer(u, v, x, y, GREEN, 4, 0.25);
            burst(x, y, GREEN); burst(u, v, GREEN);
            reward(run, m[1] === all ? 5 : 2.8);
            if (m[1] === all) { say('짝을 모두 맞췄습니다!'); sfx.cue('lg_won'); close(z, t); }
          } else {
            m[2] = m[0]; m[3] = i + 1; m[0] = 0; m[4] = t + WRONG;
            sfx.cue('gw_curse');
            burst(x, y, 0xb060ff);
            say('짝이 아닙니다', '#ffb0c0');
            smite(z.dmg * 0.6, toward(x, y));
          }
        }
      }
      if (pass(z.d - 0.03) && here) { sfx.cue('lg_wrong'); say('짝이 남았습니다', '#ffb0c0'); smite(z.dmg, toward(z.x, z.y)); }
      return;
    }
    case STUMPS: {
      // seats won, the round it was won in (+1), which seat
      const m = (z.mem ??= [0, 0, 0]);
      if (first) sfx.cue('gw_drum', 1, 0.9);
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= z.n) return;
      const stop = stopAt(z, r), end = stop + RACE[z.a];
      if (t < stop && Math.floor((t - r * z.v) / 0.24) !== Math.floor((was - r * z.v) / 0.24)) sfx.cue('gw_drum', 0.7, [1, 1.25, 1, 1.12][Math.floor((t - r * z.v) / 0.24) & 3]);
      if (pass(stop)) { sfx.cue('gw_stop'); for (let i = 0; i < seatsIn(z); i++) fx.dust(...seatAt(z, r, i), 6); if (here) say('앉으세요!', '#fff0b0'); }
      if (t < stop || t > end || m[1] === r + 1) return;
      if (here) for (let i = 0; i < seatsIn(z); i++) {
        const [x, y] = seatAt(z, r, i);
        if (Math.hypot(x - p.x, y - p.y) > SEAT || dancers(z, r, t).some((q) => q.seat === i && t >= q.there)) continue;
        m[0]++; m[1] = r + 1; m[2] = i;
        sfx.cue('gw_sit', 1, 1 + m[0] * 0.06);
        burst(x, y, GREEN);
        fx.ring(x, y, 5, 38, 0.3, GREEN, 3);
        if (m[0] === z.n) say('한 번도 안 뺏겼습니다!');
        reward(run, 3.6);
        return;
      }
      if (!pass(end - 0.01) || !here) return;
      sfx.cue('lg_wrong');
      say('자리를 뺏겼습니다', '#ffb0c0');
      burst(p.x, p.y, RED);
      smite(z.dmg, toward(z.x, z.y));
      return;
    }
    case PRINTS: {
      const m = (z.mem ??= [0, p.sword.combo]), q = z.a, T = tracks.get(z) ?? { who: [], prints: [] };
      if (first) { tracks.set(z, T); sfx.cue('gw_vanish'); }
      if (t < 0 || t > z.d) return;
      const a = can ? cut(p, m, 1) : null;
      for (let j = T.who.length; j < z.n && t >= j * z.v; j++) {
        const b = at(z, 20 + j) * TAU, [x, y] = ring(p, b, 124);
        T.who.push({ x, y, s: here ? 0 : 2, t: 0, walk: 0, a: b + Math.PI });
        sfx.cue('lg_rustle', 0.8, 0.9 + (j % 3) * 0.1);
        fx.dust(x, y, 5);
      }
      for (const o of T.who) {
        if (o.s === 2) continue;
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        if (reaches(a, o.x, o.y, FIND)) {
          o.s = 2; o.t = 0; m[0]++;
          burst(o.x, o.y, 0xa8d84a, 12);
          run.hitstop(0.06, true); run.shake(4, true);
          sfx.cue('lg_bonk', 1, 1.05 + m[0] * 0.03);
          fx.pop(o.x, o.y - 14, '찾았습니다!', '#e4ffa0', 1.2, true);
          reward(run, 2.6);
          continue;
        }
        o.t += dt;
        if (o.s === 0) {
          // it does not come straight on
          const w = toward(o.x, o.y) + Math.PI + Math.sin(o.walk * 0.05 + z.x + o.a) * 0.75 * clamp((d - 26) / 60, 0, 1), v = CREEP[q] * dt;
          o.x += Math.cos(w) * v; o.y += Math.sin(w) * v; o.a = w;
          const had = Math.floor(o.walk / 9);
          o.walk += v;
          if (Math.floor(o.walk / 9) !== had) { const s = had & 1 ? 1 : -1; T.prints.push({ x: o.x - Math.sin(w) * 3 * s, y: o.y + Math.cos(w) * 3 * s + 4, a: w, t, s }); if (d < 80) sfx.cue('gw_step', 0.5 + (1 - d / 80) * 0.5, 0.9 + (had & 3) * 0.06); }
          if (d < 23) { o.s = 1; o.t = 0; sfx.cue('gw_blade'); }
          else if (o.t > 5) { o.s = 2; fx.dust(o.x, o.y, 4); }
        } else if (o.t >= STAB) {
          o.s = 2;
          fx.dust(o.x, o.y, 6);
          if (!can || d > 36) continue;
          sfx.cue('lg_slash');
          fx.tracer(o.x, o.y, p.x, p.y, 0xffffff, 3, 0.12);
          smite(z.dmg * 0.75, toward(o.x, o.y));
        }
      }
      while (T.prints.length && t - T.prints[0].t > 1.3) T.prints.shift();
      if (T.who.length === z.n && T.who.every((o) => o.s === 2) && t < z.d - 0.8) { if (m[0] === z.n) { say('모두 찾아냈습니다!'); sfx.cue('lg_won'); reward(run, 3); } close(z, t, 0.6); }
      return;
    }
    case LADDER: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('lg_grow', 1, 0.85);
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= z.n) return;
      if (pass(r * z.v + 0.01)) sfx.cue('gw_vine', 0.9, 1 + r * 0.06);
      if (pass((r + 1) * z.v - 0.05 - RUNS)) sfx.cue('gw_spark');
      if (!pass((r + 1) * z.v - 0.05)) return;
      const c = goodCell(z, r), X = z.x + CELL_X;
      sfx.cue('gw_blast');
      run.shake(4, true);
      for (let i = 0; i < z.a; i++) { const y = laneY(z, i); fx.light(X, y, 34, i === c ? GREEN : 0xff7a3a, 0.9, 0.22); if (i !== c) burst(X, y, 0xff8a3a, 6); }
      if (!here) return;
      if (Math.abs(p.x - X) < CELL_W + 1 && Math.abs(p.y - laneY(z, c)) < LANE / 2 + 1) {
        m[0]++;
        burst(p.x, p.y, GREEN);
        if (m[0] === z.n) say('길을 모두 찾았습니다!');
        sfx.cue('gw_pair', 1, 1 + m[0] * 0.08);
        reward(run, 4);
      } else { sfx.cue('lg_wrong'); smite(z.dmg, toward(X, laneY(z, c)) + Math.PI); }
      return;
    }
    case MERGE: {
      const m = (z.mem ??= [0, p.sword.combo, ...Array.from({ length: z.n }, (_, i) => [...ring(z, at(z, 1) * TAU + (i * TAU) / z.n, 92), 0, 0, 1]).flat()]), live = () => { const L: number[] = []; for (let i = FIRST; i < m.length; i += 5) if (m[i + 4]) L.push(i); return L; };
      if (first) sfx.cue('gw_bubble');
      if (t < 0 || t > z.d) return;
      const a = can ? cut(p, m, 1) : null, L = live();
      for (const i of L) {
        // each is drawn to whichever is nearest
        let D = 1e9, ax = 0, ay = 0;
        for (const j of L) { if (j === i) continue; const dx = m[j] - m[i], dy = m[j + 1] - m[i + 1], d = Math.hypot(dx, dy) || 1; if (d < D) { D = d; ax = dx / d; ay = dy / d; } }
        const v = PULL[z.a] * (1 + t * 0.07);
        if (reaches(a, m[i], m[i + 1], SHOVE_R)) {
          const b = toward(m[i], m[i + 1]);
          m[i + 2] = Math.cos(b) * 215; m[i + 3] = Math.sin(b) * 215;
          sfx.cue('gw_push', 0.9, 0.95 + Math.random() * 0.15);
          fx.ring(m[i], m[i + 1], 5, 22, 0.2, 0xe0b8ff, 2);
        }
        const k = Math.exp(-dt * 2.9);
        m[i + 2] *= k; m[i + 3] *= k;
        m[i] += (m[i + 2] + ax * v) * dt; m[i + 1] += (m[i + 3] + ay * v) * dt;
        const ox = m[i] - z.x, oy = m[i + 1] - z.y, o = Math.hypot(ox, oy / 0.86);
        if (o > 108) { m[i] -= (ox / o) * (o - 108); m[i + 1] -= (oy / o) * (o - 108); }
      }
      for (const i of L) for (const j of L) {
        if (j <= i || !m[i + 4] || !m[j + 4] || Math.hypot(m[i] - m[j], m[i + 1] - m[j + 1]) > MEET) continue;
        const x = (m[i] + m[j]) / 2, y = (m[i + 1] + m[j + 1]) / 2;
        m[i + 4] = m[j + 4] = 0; m[0]++;
        burst(x, y, 0xb060ff, 16);
        for (let q = 0; q < 2; q++) fx.ring(x, y, 8, 70 + q * 50, 0.35, q ? 0xffffff : 0xb060ff, 4);
        run.shake(7, true);
        sfx.cue('gw_curse', 1, 0.85);
        if (here) { say('저주가 합쳐졌습니다', '#ffb0c0'); smite(z.dmg * 0.95, toward(x, y)); }
      }
      if (live().length < 2) { close(z, t, 0.4); return; }
      if (pass(z.d - 0.03) && !m[0] && here) { say('저주를 막아 냈습니다!'); sfx.cue('lg_won'); for (const i of live()) burst(m[i], m[i + 1], GREEN); reward(run, 12); }
      return;
    }
    case MINES: {
      const N = mineCols(z) * mineRows(z), m = (z.mem ??= [0, 0, 0, ...Array(N * 3).fill(0)]), A = OPEN + N, B = A + N, want = 3 + z.a;
      if (first) {
        sfx.cue('lg_dig');
        // nothing is buried where one stands; bags lie well apart
        const own = mineIn(z, p.x, p.y), free = own < 0 ? [] : [own, ...around(z, own)], C = mineCols(z), far = (i: number, j: number) => Math.max(Math.abs((i % C) - (j % C)), Math.abs(Math.floor(i / C) - Math.floor(j / C)));
        const order = [...Array(N).keys()].sort((a, b) => at(z, 100 + a) - at(z, 100 + b)), bags: number[] = [];
        for (const gap of [3, 2]) for (const i of order) if (bags.length < want && !free.includes(i) && bags.every((j) => far(i, j) >= gap)) bags.push(i);
        for (const i of bags) m[B + i] = 1;
        // no bag is ever shut in: one can walk from each to the next
        const joined = () => { const seen = [bags[0]]; for (const c of seen) for (const q of around(z, c)) if ((Math.abs(q - c) === 1 || Math.abs(q - c) === C) && !m[A + q] && !seen.includes(q)) seen.push(q); return bags.every((q) => seen.includes(q)) && (own < 0 || seen.includes(own)); };
        let n = [7, 10][z.a];
        for (const i of order.reverse()) {
          if (n <= 0 || free.includes(i) || m[B + i]) continue;
          m[A + i] = at(z, 200 + i) < 0.45 ? 2 : 1;
          if (joined()) n--; else m[A + i] = 0;
        }
      }
      const open = (i: number) => { if (m[OPEN + i] || m[A + i]) return; m[OPEN + i] = 1; if (!powder(z, m, i)) for (const q of around(z, i)) open(q); };
      if (t < 0 || t > z.d) return;
      if (m[1] && t >= m[2] + FUSE) {
        const i = m[1] - 1, [x, y] = mineAt(z, i);
        m[1] = 0; m[OPEN + i] = 2;
        sfx.cue('gw_boom');
        burst(x, y, 0xff9a3a, 14); fx.ring(x, y, 5, BLAST_R + 12, 0.25, 0xffd060, 4); fx.smoke(x, y, 6, 0x5a4a48, 3, 0.7);
        run.shake(6, true);
        if (here && Math.hypot(x - p.x, y - p.y) < BLAST_R) smite(z.dmg * 0.85, toward(x, y));
      }
      const i = here && p.dashT <= 0 ? mineIn(z, p.x, p.y) : -1;
      if (i >= 0 && !m[OPEN + i]) {
        if (!m[A + i]) { open(i); sfx.cue('gw_dig', 0.8, 0.95 + powder(z, m, i) * 0.08); fx.dust(...mineAt(z, i), 4); }
        else if (!m[1]) { m[1] = i + 1; m[2] = t; sfx.cue('gw_fuse'); }
      }
      if (i >= 0 && m[B + i] && m[OPEN + i]) {
        m[B + i] = 0; m[0]++;
        sfx.cue('gw_gold', 1, 1 + m[0] * 0.07);
        burst(...mineAt(z, i), GOLD, 10);
        reward(run, m[0] === want ? 4.5 : 3);
        if (m[0] === want) { say('금화 자루를 모두 찾았습니다!'); close(z, t); }
      }
      if (pass(z.d - 0.03) && m[0] < want && here) { sfx.cue('lg_wrong'); say('자루가 남았습니다', '#ffb0c0'); smite(z.dmg, toward(z.x, z.y)); }
      return;
    }
    case BOARD: {
      // the tile it counts from, rounds won
      const m = (z.mem ??= [0, 0]);
      if (first) {
        sfx.cue('gw_board');
        let D = 1e9;
        for (let i = 0; i < TILES; i++) { const [x, y] = boardAt(z, i), d = Math.hypot(x - p.x, y - p.y); if (d < D) { D = d; m[0] = i; } }
      }
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= z.n) return;
      if (pass(r * z.v + 0.01)) sfx.cue('gw_dice');
      if (pass(r * z.v + TUMBLE)) sfx.cue('gw_roll', 1, 0.8 + rollOf(z, r) * 0.08);
      if (!pass((r + 1) * z.v - 0.06)) return;
      const to = mod(m[0] + wayOf(z, r) * rollOf(z, r), TILES), [x, y] = boardAt(z, to);
      m[0] = to;
      run.shake(4, true);
      for (let i = 0; i < TILES; i++) if (i !== to) { const [u, v] = boardAt(z, i); fx.dust(u, v, 2); fx.light(u, v, 26, RED, 0.7, 0.18); }
      if (!here) return;
      if (Math.hypot(x - p.x, y - p.y) < TILE + 1) { m[1]++; burst(x, y, GOLD); sfx.cue('gw_gold', 1, 1 + m[1] * 0.06); if (m[1] === z.n) say('한 칸도 안 틀렸습니다!'); reward(run, 3.6); }
      else { sfx.cue('lg_wrong'); fx.tracer(p.x, p.y, x, y, GREEN, 3, 0.3); smite(z.dmg, toward(z.x, z.y)); }
      return;
    }
    case TICTAC: {
      // his cells, mine, how it ended (1 won, 2 lost, 3 even), the row that did it
      const m = (z.mem ??= [0, 0, 0, 0]);
      if (first) sfx.cue('gw_board', 1, 0.85);
      if (t < 0 || t > z.d || m[2]) return;
      const r = Math.floor(t / z.v), full = () => (m[0] | m[1]) === 511;
      const end = (k: number, row: number) => {
        m[2] = k; m[3] = row;
        close(z, t, 0.9);
        if (!here) return;
        if (k === 1) { say('세 칸을 이었습니다!'); sfx.cue('lg_won'); reward(run, 12); }
        else if (k === 2) { say('왕이 세 칸을 이었습니다', '#ffb0c0'); sfx.cue('lg_wrong'); run.shake(8, true); smite(z.dmg * 1.2, toward(z.x, z.y)); }
        else { say('비겼습니다', '#fff0b0'); reward(run, 5); }
      };
      if (pass(r * z.v + 0.02)) {
        const luck = at(z, 20 + r), win = wants(m[0], m[1]), stop = wants(m[1], m[0]), open = [...Array(9).keys()].filter((i) => !((m[0] | m[1]) & (1 << i)));
        // he sees his own chance more often than he sees yours
        const c = win >= 0 && luck < [0.75, 1][z.a] ? win : stop >= 0 && luck < [0.45, 0.8][z.a] ? stop : r === 0 ? [4, 0, 2, 6, 8][Math.floor(luck * 5)] : open[Math.floor(at(z, 40 + r) * open.length)];
        m[0] |= 1 << c;
        const [x, y] = cellAt(z, c);
        sfx.cue('lg_chop', 1, 0.8); fx.dust(x, y, 7); run.shake(3, true);
        const row = rowOf(m[0]);
        if (row) return end(2, row);
        if (full()) return end(3, 0);
      }
      if (!pass((r + 1) * z.v - 0.06)) return;
      const c = here ? cellIn(z, p.x, p.y) : -1;
      if (c < 0 || (m[0] | m[1]) & (1 << c)) { if (here) { sfx.cue('lg_wrong', 0.7, 1.1); say('빈칸에 서야 합니다', '#ffd0a0'); } return; }
      m[1] |= 1 << c;
      sfx.cue('gw_mark', 1, 0.95 + r * 0.07);
      burst(...cellAt(z, c), GREEN);
      const row = rowOf(m[1]);
      if (row) end(1, row); else if (full()) end(3, 0);
      return;
    }
    case STACK: {
      // the lean, how often it fell, until when it is being picked up again
      const m = (z.mem ??= [0, 0, 0, 0]);
      if (first) sfx.cue('gw_pile');
      if (t < 0 || t > z.d || !here) return;
      for (let j = 0; (j + 1) * GUST[z.a] < z.d - 0.4; j++) {
        const T = (j + 1) * GUST[z.a];
        if (pass(T - WARNS)) sfx.cue('gw_wind', 0.7);
        if (!pass(T) || t < m[3]) continue;
        const a = gustOf(z, j), k = [0.36, 0.42][z.a];
        m[0] += Math.cos(a) * k; m[1] += Math.sin(a) * k;
        for (let i = 0; i < 7; i++) fx.spawn(PK.Spark, p.x - Math.cos(a) * 24 + Math.random() * 16 - 8, p.y - 24 - Math.sin(a) * 18 + Math.random() * 14 - 7, Math.cos(a) * 170, Math.sin(a) * 170, 0.28, 0xe8f8ff, { s: 1 });
      }
      if (t < m[3]) { m[0] = m[1] = 0; return; }
      // a step takes the foot from under it: it leans the other way
      const top = p.speed || 92, v = Math.hypot(p.vx, p.vy) / top, c = v > 1.15 ? 1.15 / v : 1;
      m[0] += (m[0] * LEANS[z.a] - (p.vx / top) * c * STEP) * dt; m[1] += (m[1] * LEANS[z.a] - (p.vy / top) * c * STEP) * dt;
      const l = Math.hypot(m[0], m[1]), q = Math.hypot(m[0] - 0, m[1]);
      if (q > 0.6 && Math.floor(t / 0.22) !== Math.floor(was / 0.22)) sfx.cue('gw_rattle', 0.5 + q * 0.4, 0.9 + q * 0.3);
      if (l >= 1) {
        const x = p.x + m[0] * 26, y = p.y + m[1] * 18;
        m[2]++; m[3] = t + 1; m[0] = m[1] = 0;
        sfx.cue('gw_spill');
        for (let i = 0; i < 16; i++) fx.spawn(PK.Chunk, x, y - 10, Math.random() * 130 - 65, -60 - Math.random() * 60, 0.7, i & 1 ? 0xffe890 : GOLD, { s: 2 });
        run.shake(5, true);
        say('보물을 쏟았습니다', '#ffb0c0');
        smite(z.dmg * 0.85, toward(z.x, z.y));
      }
      if (pass(z.d - 0.03) && !m[2]) { say('하나도 안 쏟았습니다!'); sfx.cue('lg_won'); burst(p.x, p.y - 26, GOLD, 14); reward(run, 12); }
      return;
    }
    case RODEO: {
      // where the boar is and which way it runs, gates behind it, gates made, when this one opened, in the saddle, the first bearing, until it is bumped again
      const m = (z.mem ??= [p.x, p.y, 0, 0, 0, 0, 0, 0, 0]);
      if (first) sfx.cue('foe_boar', 1, 0.8);
      if (on) { m[0] = p.x; m[1] = p.y; m[7] = Math.atan2(p.y - z.y, p.x - z.x); m[2] = m[7] + Math.PI / 2; m[6] = +here; if (here) { sfx.cue('gw_mount'); fx.dust(p.x, p.y + 6, 12); } }
      if (t < 0 || t > z.d || !can || !m[6]) return;
      const sp = Math.hypot(p.vx, p.vy);
      // the stick only says where one would like to go
      if (sp > 12 && Math.hypot(m[0] - z.x, m[1] - z.y) < 158) { const w = Math.atan2(p.vy, p.vx), turn = TURN[z.a] * dt; m[2] += clamp(angDiff(m[2], w), -turn, turn); }
      const v = TROT[z.a] * (p.dashT > 0 ? 1.7 : 1), ox = m[0] - z.x, oy = m[1] - z.y, o = Math.hypot(ox, oy);
      if (o > 140) m[2] += clamp(angDiff(m[2], Math.atan2(-oy, -ox)), -3.5 * dt, 3.5 * dt);
      m[0] += Math.cos(m[2]) * v * dt; m[1] += Math.sin(m[2]) * v * dt;
      if (o < 32 && t > m[8]) {
        m[8] = t + 1; m[2] = Math.atan2(oy, ox);
        run.shake(6, true); sfx.cue('lg_heavy'); fx.ring(m[0], m[1], 5, 34, 0.25, RED, 3);
        smite(z.dmg * 0.6, toward(z.x, z.y));
      }
      p.x = m[0]; p.y = m[1];
      if (Math.floor(t / 0.17) !== Math.floor(was / 0.17)) { sfx.cue('gw_gallop', 0.6, 0.95 + (Math.floor(t / 0.17) & 1) * 0.12); fx.dust(p.x - Math.cos(m[2]) * 12, p.y - Math.sin(m[2]) * 12 + 5, 2); }
      if (m[3] >= z.n) return;
      const [x, y] = gateAt(z, m[7], m[3]), made = Math.hypot(x - p.x, y - p.y) < GATE_R;
      if (!made && t < m[5] + z.v) return;
      if (made) { m[4]++; sfx.cue('gw_gold', 1, 1 + m[4] * 0.07); burst(x, y, GREEN, 10); fx.ring(x, y, 8, 42, 0.3, GREEN, 3); reward(run, 3); }
      else { sfx.cue('lg_wrong'); say('문을 놓쳤습니다', '#ffb0c0'); smite(z.dmg * 0.75, toward(z.x, z.y)); }
      m[3]++; m[5] = t;
      if (m[3] >= z.n) { if (m[4] === z.n) { say('문을 모두 지났습니다!'); reward(run, 3); } m[6] = 0; fx.dust(p.x, p.y + 6, 12); close(z, t, 0.5); }
      return;
    }
    case HEX: {
      if (first) { z.mem = [0]; sfx.cue('gw_hex', 0.8); }
      if (!on) return;
      sfx.cue('gw_flame', 0.8);
      for (let i = 0; i < z.n; i++) { const [x, y] = hexAt(z, i); fx.light(x, y, 40, 0x7aff9a, 0.9, 0.25); fx.ring(x, y, 4, HEX_R + 8, 0.22, 0x7aff9a, 3); if (can && Math.hypot(x - p.x, y - p.y) < HEX_R + 2 && smite(z.dmg, toward(x, y))) break; }
      return;
    }
    case SPORE: {
      const m = (z.mem ??= [0.3]);
      m[0] -= dt;
      if (Math.random() < 0.5) { const a = Math.random() * TAU, q = Math.random() * SPORE_R; fx.spawn(PK.Spark, z.x + Math.cos(a) * q, z.y + Math.sin(a) * q * 0.86, 0, -12, 0.6, Math.random() < 0.4 ? 0xffffff : 0xf0b0ff, { s: 1 }); }
      if (can && t < z.d - 0.3 && m[0] <= 0 && Math.hypot(z.x - p.x, (z.y - p.y) / 0.86) < SPORE_R && blow(run, z.dmg, toward(z.x, z.y))) m[0] = 0.8;
      return;
    }
  }
}
export const HEX_R = 17, SPORE_R = 30;
/** one hex, or three round the first */
export const hexAt = (z: Zone, i: number): P2 => (i ? [z.x + Math.cos(z.a + ((i - 1) * TAU) / (z.n - 1)) * 38, z.y + Math.sin(z.a + ((i - 1) * TAU) / (z.n - 1)) * 32] : [z.x, z.y]);
const bits = (n: number) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
