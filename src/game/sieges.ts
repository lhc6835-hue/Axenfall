// What the orc fortress of World Legacy asks of a player. The smith: pipes to be turned before the metal runs, fires that
// light and put out their neighbours, metals to be mixed to order, hot plates that bear a foot only once, and a great
// crossbow that shoots away from whoever stands behind it. The warchief: which weapon beats which, axes to be stuck in a
// turning wheel, a wrestling ring, a floor to be turned over faster than the horde turns it back, and a file of orcs that
// can only be cut from behind. Like the dangers in zones.ts they have no body, and every screen judges its own cube
// against them. siegesArt.ts draws them.
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, smite as blow } from './counts';
import { PK } from './fx';
import { GOLD, GREEN, NEAR, RED, at, reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const PIPES = 136, FIRES = 137, ALLOY = 138, TRACE = 139, BALLISTA = 140, TRIAD = 141, HURL = 142, SUMO = 143, FLIP = 144, TAIL = 145;
/** the lesser orcs' own: a ladleful of metal */
export const SLAG = 146;
export const siegesFor = (z: Zone) => z.d + (z.k === SLAG ? 0 : 0.35);
type P2 = [number, number];
const ring = (z: { x: number; y: number }, a: number, R: number): P2 => [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)];
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;
const close = (z: Zone, t: number, s = 0.7) => { z.d = Math.min(z.d, t + s); };
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ---------------- the smith ----------------
/** pipes: sides are 0 right, 1 down, 2 left, 3 up. A straight piece joins r and r + 2, a bend r and r + 1 */
export const PT = 30, PR = 3, LEAD = [3.6, 3.2];
export const pipeCols = (z: Zone) => 4 + z.a;
export const pipeAt = (z: Zone, i: number): P2 => { const C = pipeCols(z); return [z.x + ((i % C) - (C - 1) / 2) * PT, z.y + (Math.floor(i / C) - (PR - 1) / 2) * PT]; };
const cellOf = (z: Zone, x: number, y: number, C: number, R: number, s: number) => { const c = Math.floor((x - z.x) / s + C / 2), r = Math.floor((y - z.y) / s + R / 2); return c < 0 || r < 0 || c >= C || r >= R ? -1 : r * C + c; };
export interface Works { bend: boolean[]; from: number; to: number; first: number[] }
const works = new WeakMap<Zone, Works>();
/** the pieces as they lie at first: one way through is sure to be there */
export function worksOf(z: Zone): Works {
  let w = works.get(z);
  if (w) return w;
  const C = pipeCols(z), N = C * PR, bend = Array.from({ length: N }, (_, i) => at(z, 200 + i) < 0.6), first = Array.from({ length: N }, (_, i) => Math.floor(at(z, 240 + i) * 4)), from = Math.floor(at(z, 10) * PR);
  let row = from, came = 2, last = from;
  for (let c = 0; c < C; c++) {
    // up or down in every other column at least
    let to = Math.floor(at(z, 20 + c) * PR);
    if (to === row && (c & 1)) to = (row + 1 + Math.floor(at(z, 30 + c) * 2)) % PR;
    for (;;) {
      const out = to === row ? 0 : to > row ? 1 : 3, i = row * C + c, turn = Math.abs(out - came) !== 2;
      bend[i] = turn;
      const right = turn ? (mod(came + 1, 4) === out ? came : out) : came % 2, off = turn ? 1 + Math.floor(at(z, 60 + i) * 2) : at(z, 60 + i) < 0.72 ? 1 : 0;
      first[i] = mod(right - (at(z, 90 + i) < 0.2 ? 0 : off), 4);
      if (!out) break;
      came = out === 1 ? 3 : 1;
      row += out === 1 ? 1 : -1;
    }
    came = 2; last = row;
  }
  works.set(z, (w = { bend, from, to: last, first }));
  return w;
}
export const sidesOf = (bend: boolean, r: number): P2 => [mod(r, 4), mod(r + (bend ? 1 : 2), 4)];
/** m: how it ended (1 through, 2 spilt), the last cut, how many cells hold metal, where it stands now and from which side it came in, then every piece's turn, then when metal came into each (+1) */
export const PF = 5;

/** fires in a ring: stepping up to one turns it and both its neighbours over */
export const FIRE_R = 15;
export const firesIn = (z: Zone) => 7 + z.a;
export const fireAt = (z: Zone, i: number) => ring(z, (i * TAU) / firesIn(z) - TAU / 4, 68);
export const trio = (z: Zone, i: number) => [i, mod(i + 1, firesIn(z)), mod(i - 1, firesIn(z))];
const litFirst = (z: Zone) => {
  const n = firesIn(z), L = [...Array(n).keys()].sort((a, b) => at(z, 20 + a) - at(z, 20 + b)).slice(0, 2 + z.a);
  return L.reduce((s, i) => trio(z, i).reduce((q, j) => q ^ (1 << j), s), 0);
};

/** four metals: red, yellow, blue, white; what two of them make */
export const VAT = 18, METALS = [0xff4a4a, 0xffd23a, 0x3a86ff, 0xf4f4ff];
export const MIXES: [number, number, number][] = [[0, 1, 0xff8a2a], [1, 2, 0x4ad05a], [0, 2, 0xa050e8], [0, 3, 0xff9ac0], [2, 3, 0x8ad4ff]];
export const vatsIn = (z: Zone) => 3 + z.a;
/** which metal is in which vat */
export const metalIn = (z: Zone, i: number) => [...Array(vatsIn(z)).keys()].sort((a, b) => at(z, 20 + a) - at(z, 20 + b))[i];
export const vatAt = (z: Zone, i: number) => ring(z, (i * TAU) / vatsIn(z) - TAU / 4 + (z.a ? TAU / 8 : TAU / 6), 60);
export const orderOf = (z: Zone, r: number) => { const N = z.a ? 5 : 3; let k = -1; for (let j = 0; j <= r; j++) { const q = Math.floor(at(z, 40 + j) * N); k = q === k ? (q + 1) % N : q; } return k; };

/** plates over the fire: a way that treads each of them once, and the first one of it */
export const PLATE = 29;
export const plateGrid = (z: Zone): P2 => [4, 3 + z.a];
export const plateAt = (z: Zone, i: number): P2 => { const [C, R] = plateGrid(z); return [z.x + ((i % C) - (C - 1) / 2) * PLATE, z.y + (Math.floor(i / C) - (R - 1) / 2) * PLATE]; };
const ways = new WeakMap<Zone, number[]>();
export function wayOf(z: Zone): number[] {
  let w = ways.get(z);
  if (w) return w;
  const [C, R] = plateGrid(z), want = [8, 11][z.a];
  let calls = 0;
  const go = (path: number[]): number[] | null => {
    if (path.length === want) return path;
    const i = path[path.length - 1], c = i % C, r = Math.floor(i / C), next: number[] = [];
    if (c) next.push(i - 1); if (c < C - 1) next.push(i + 1); if (r) next.push(i - C); if (r < R - 1) next.push(i + C);
    calls++;
    next.sort((a, b) => at(z, 300 + ((a * 7 + calls * 13) % 190)) - at(z, 300 + ((b * 7 + calls * 13) % 190)));
    for (const q of next) if (!path.includes(q)) { const f = go([...path, q]); if (f) return f; }
    return null;
  };
  const s = Math.floor(at(z, 11) * C * R);
  w = go([s]) ?? go([0]) ?? [0];
  ways.set(z, w);
  return w;
}

/** the great crossbow: rams come on from all sides; a bolt goes the way one looks past it */
export const RAM_FROM = 132, RAM_TO = 20, BOLT = 380, RELOAD = 0.42;
export const ramT = (z: Zone) => [4.4, 3.9][z.a];
export const ramAngle = (z: Zone, i: number) => { let a = at(z, 9) * TAU; for (let j = 1; j <= i; j++) a += (at(z, 20 + j) < 0.5 ? 1 : -1) * (1 + at(z, 40 + j) * 1.4); return a; };
export function ramAt(z: Zone, i: number, t: number): [number, number, number, number] | null {
  const u = (t - i * z.v) / ramT(z);
  if (u < 0) return null;
  const a = ramAngle(z, i), d = RAM_FROM + (RAM_TO - RAM_FROM) * Math.min(1, u);
  return [z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.9, a, u];
}
/** m: how many are done with, hits, when it is wound again, the last cut, then for each ram 0 comes 1 broken 2 got here; bolts after them, four numbers each */
export const RAMS = 4;

// ---------------- the warchief ----------------
/** 0 sword, 1 axe, 2 spear: each beats the next one */
export const PAD = 18;
export const padAt = (z: Zone, i: number) => ring(z, (i * TAU) / 3 - TAU / 4, 58);
export const shown = (z: Zone, r: number) => Math.floor(at(z, 20 + r) * 3);
/** now and then he wants to be let win */
export const yields = (z: Zone, r: number) => z.a > 0 && r > 0 && at(z, 40 + r) < 0.45;
export const answer = (z: Zone, r: number) => mod(shown(z, r) + (yields(z, r) ? 1 : -1), 3);

/** the wheel: how big it is, how close two axes may stand, how it turns */
export const WHEEL = 31, GAP = 0.27, AXE_V = 320, AXE_CD = 0.36;
export const turnOf = (z: Zone, t: number) => at(z, 5) * TAU + (at(z, 6) < 0.5 ? -1 : 1) * (z.a ? t * 1.15 + Math.sin(t * 1.5) * 0.95 : t * 1.2);
/** m: how many have been thrown home, the last cut, when the next may go, the one in the air (from x, y, when it left, when it lands; 0 none), until when it shakes; then the angles of all that stick in it */
export const STUCK = 8;
/** whether a throw from (x, y) at t would find room */
export function clear(z: Zone, m: number[], x: number, y: number, t: number) {
  const d = Math.hypot(x - z.x, y - z.y), a = Math.atan2(y - z.y, x - z.x) - turnOf(z, t + Math.max(0, d - WHEEL) / AXE_V);
  for (let i = STUCK; i < m.length; i++) if (Math.abs(angDiff(m[i], a)) < GAP) return false;
  return true;
}

/** the wrestlers: 0 comes, 1 stamps, 2 charges, 3 is out of breath, 4 is out */
export const SR = 78, GRAB = 48, STAMP = 0.6;
export interface Wrestler { x: number; y: number; vx: number; vy: number; s: number; t: number; a: number; i: number }
const rings = new WeakMap<Zone, Wrestler[]>();
export const wrestlers = (z: Zone) => rings.get(z);
const inRing = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, (y - z.y) / 0.86);

/** the floor of two colours: 1 where it belongs to the horde */
export const FT = 27, FC = 6, FR = 4;
export const tileAt = (z: Zone, i: number): P2 => [z.x + ((i % FC) - (FC - 1) / 2) * FT, z.y + (Math.floor(i / FC) - (FR - 1) / 2) * FT];
export interface Runner { x: number; y: number; to: number; stun: number; walk: number; a: number }
const crews = new WeakMap<Zone, Runner[]>();
export const crewOf = (z: Zone) => crews.get(z);

/** the file: a head that hunts, and the way it has come, one point every 2 px */
export const LINK = 17, BITE = 46;
export interface File { path: P2[]; a: number; n: number; safe: number; lost: { x: number; y: number; t: number; a: number }[] }
const files = new WeakMap<Zone, File>();
export const fileOf = (z: Zone) => files.get(z);
export const linkAt = (f: File, i: number): P2 => f.path[Math.min(f.path.length - 1, Math.round((i * LINK) / 2))];

/** where a blade without a mouse should go */
export function siegeFacing(z: Zone, x: number, y: number): number | null {
  const t = z.t - z.w;
  if (t < 0 || t > z.d) return null;
  if (z.k === HURL && near(z, x, y)) return Math.atan2(z.y - y, z.x - x);
  let R = GRAB + 2, b: P2 | null = null;
  const see = (u: number, v: number) => { const d = Math.hypot(u - x, v - y); if (d < R) { R = d; b = [u, v]; } };
  if (z.k === SUMO) for (const q of wrestlers(z) ?? []) { if (q.s < 4) see(q.x, q.y); }
  if (z.k === FLIP) for (const q of crewOf(z) ?? []) if (q.stun <= 0) see(q.x, q.y);
  if (z.k === TAIL) { const f = fileOf(z); if (f && f.n > 1) see(...linkAt(f, f.n - 1)); }
  return b && Math.atan2(b[1] - y, b[0] - x);
}

// ---------------- a step ----------------
export function stepSiege(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem, here = can && near(z, p.x, p.y);
  /** (each hit of one game weighs less than the last: see graces.ts) */
  const smite = (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.8; return hit; };
  const pass = (T: number) => was < T && t >= T;
  const say = (s: string, c = '#8affc0', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  const burst = (x: number, y: number, c: number, n = 8) => {
    for (let i = 0; i < n; i++) { const a = (i * TAU) / n + Math.random(), v = 40 + Math.random() * 70; fx.spawn(PK.Chunk, x, y, Math.cos(a) * v, Math.sin(a) * v - 30, 0.5, i & 1 ? 0xffffff : c, { s: 2 }); }
    fx.light(x, y, 44, c, 0.8, 0.2);
  };
  const spray = (x: number, y: number, n: number, c: number) => fx.sparks(x, y, -Math.PI / 2, Math.PI, n, 80, c);
  const toward = (x: number, y: number) => Math.atan2(y - p.y, x - p.x);
  const reaches = (a: number | null, x: number, y: number, R: number) => { const d = Math.hypot(x - p.x, y - p.y); return a !== null && d < R && (d < 18 || Math.abs(angDiff(a, toward(x, y))) < 1.2); };
  const lose = (s: string, k = 1) => { sfx.cue('lg_wrong'); say(s, '#ffb0c0'); smite(z.dmg * k, toward(z.x, z.y)); };
  switch (z.k) {
    case PIPES: {
      const w = worksOf(z), C = pipeCols(z), N = C * PR, m = (z.mem ??= [0, p.sword.combo, 0, w.from * C, 2, ...w.first, ...Array(N).fill(0)]), F = PF + N;
      if (first) sfx.cue('of_pipes');
      const a = can && t > -0.3 ? cut(p, m, 1) : null, i = here ? cellOf(z, p.x, p.y, C, PR, PT) : -1;
      if (m[0] || t > z.d) return;
      if (a !== null && i >= 0) {
        if (m[F + i]) sfx.cue('of_stuck', 0.6);
        else { m[PF + i] = mod(m[PF + i] + 1, 4); sfx.cue('of_turn', 1, 0.95 + Math.random() * 0.1); const [x, y] = pipeAt(z, i); spray(x, y, 5, 0xffe0a0); fx.ring(x, y, 5, 20, 0.18, 0xfff0d0, 2); }
      }
      if (pass(LEAD[z.a] - 0.5)) sfx.cue('of_pour');
      if (t < LEAD[z.a] + m[2] * z.v) return;
      // the metal comes to the next piece: is there a mouth on this side?
      const c = m[3], S = sidesOf(w.bend[c] ?? false, m[PF + c] ?? 0), spill = (x: number, y: number) => {
        m[0] = 2; close(z, t, 0.9);
        burst(x, y, 0xff8a2a, 18); fx.ring(x, y, 8, 90, 0.4, 0xffa040, 4); fx.smoke(x, y, 6, 0x5a4a48, 3, 0.7);
        run.shake(7, true); sfx.cue('of_spill');
        if (here) { say('쇳물이 샜습니다', '#ffb0c0'); smite(z.dmg * 1.1, toward(x, y)); }
      };
      const [x, y] = c < 0 ? [z.x, z.y] : pipeAt(z, c);
      if (c < 0 || m[F + c] || !S.includes(m[4])) return spill(x, y);
      m[F + c] = t + 1;
      m[2]++;
      sfx.cue('of_flow', 0.8, 0.9 + m[2] * 0.05);
      const out = S[0] === m[4] ? S[1] : S[0], u = c % C, v = Math.floor(c / C);
      if (out === 0 && u === C - 1 && v === w.to) {
        m[0] = 1; close(z, t, 1.3);
        fx.pop(x + 34, y - 16, '연결했습니다!', '#8affc0', 1.4, true); sfx.cue('of_quench');
        burst(x + 34, y, GREEN, 14); fx.smoke(x + 34, y, 9, 0xe8f0f4, 4, 0.9);
        if (here) { reward(run, 14); sfx.cue('lg_won'); }
        return;
      }
      const nu = u + (out === 0 ? 1 : out === 2 ? -1 : 0), nv = v + (out === 1 ? 1 : out === 3 ? -1 : 0);
      m[3] = nu < 0 || nv < 0 || nu >= C || nv >= PR ? -1 : nv * C + nu; m[4] = (out + 2) % 4;
      if (m[3] < 0) spill(x + (nu - u) * 15, y + (nv - v) * 15);
      return;
    }
    case FIRES: {
      // which are lit, the one stood by (+1), how many times one has stepped up
      const m = (z.mem ??= [litFirst(z), 0, 0]);
      if (first) sfx.cue('of_fires');
      if (t < 0 || t > z.d || !m[0]) return;
      let i = -1;
      if (here && p.dashT <= 0) for (let j = 0; j < firesIn(z); j++) { const [x, y] = fireAt(z, j); if (Math.hypot(x - p.x, y - p.y) < FIRE_R) i = j; }
      if (i + 1 !== m[1]) {
        m[1] = i + 1;
        if (i >= 0) {
          m[2]++;
          for (const j of trio(z, i)) { m[0] ^= 1 << j; const [x, y] = fireAt(z, j), lit = m[0] & (1 << j); if (lit) { fx.light(x, y - 8, 40, 0xff8a3a, 0.9, 0.25); spray(x, y - 8, 6, 0xffb050); } else fx.smoke(x, y - 8, 3, 0x9aa0b0, 2, 0.6); }
          sfx.cue('of_flip', 1, 0.95 + (m[2] % 4) * 0.05);
          fx.ring(...fireAt(z, i), 6, 30, 0.22, 0xffffff, 2);
          if (!m[0]) { say('화로를 모두 껐습니다!'); sfx.cue('lg_won'); for (let j = 0; j < firesIn(z); j++) burst(...fireAt(z, j), GREEN, 5); reward(run, 13); close(z, t); return; }
        }
      }
      if (pass(z.d - 0.03) && here) { for (let j = 0; j < firesIn(z); j++) if (m[0] & (1 << j)) { const [x, y] = fireAt(z, j); burst(x, y, 0xff7a2a); fx.tracer(x, y, p.x, p.y, 0xffa040, 4, 0.2); } run.shake(6, true); lose('불씨가 남았습니다'); }
      return;
    }
    case ALLOY: {
      // the round it stands at (+1), what has gone in (bits), rounds made, the vat stood in (+1), how this one went (1 made 2 spoilt)
      const m = (z.mem ??= [0, 0, 0, 0, 0]);
      if (first) sfx.cue('of_vats');
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= z.n) return;
      let i = -1;
      if (here && p.dashT <= 0) for (let j = 0; j < vatsIn(z); j++) { const [x, y] = vatAt(z, j); if (Math.hypot(x - p.x, y - p.y) < VAT) i = j; }
      if (m[0] !== r + 1) { m[0] = r + 1; m[1] = m[4] = 0; m[3] = i + 1; sfx.cue('of_order', 0.9, 1 + r * 0.05); }
      const [a, b] = MIXES[orderOf(z, r)], both = (1 << a) | (1 << b);
      if (i + 1 !== m[3]) {
        m[3] = i + 1;
        if (i >= 0 && !m[4]) {
          const k = metalIn(z, i), [x, y] = vatAt(z, i);
          burst(x, y, METALS[k], 7);
          if (k !== a && k !== b) { m[4] = 2; sfx.cue('of_spill', 0.8, 1.2); lose('다른 쇳물입니다', 0.9); return; }
          fx.tracer(x, y, z.x, z.y, METALS[k], 4, 0.25);
          m[1] |= 1 << k;
          sfx.cue('of_dip', 1, m[1] === both ? 1.2 : 1);
          if (m[1] === both) { m[4] = 1; m[2]++; sfx.cue('of_clang', 1, 1 + m[2] * 0.04); burst(z.x, z.y, MIXES[orderOf(z, r)][2], 14); fx.ring(z.x, z.y, 8, 46, 0.3, GREEN, 3); if (m[2] === z.n) say('주문을 모두 맞췄습니다!'); reward(run, 3.4); }
        }
      }
      if (pass((r + 1) * z.v - 0.04) && !m[4] && here) { burst(z.x, z.y, RED, 10); lose('주문에 늦었습니다', 0.9); }
      return;
    }
    case TRACE: {
      // the plate stood on (+1), trodden ones (bits), when the fire may burn again, how many
      const W = wayOf(z), m = (z.mem ??= [0, 0, 0, 0]), [C, R] = plateGrid(z);
      if (first) sfx.cue('of_plates');
      if (t < 0 || t > z.d || m[3] === W.length || !here) return;
      const i = cellOf(z, p.x, p.y, C, R, PLATE), k = W.includes(i) ? i : -1;
      if (p.dashT > 0) return;
      if (!m[3]) { if (k !== W[0]) { if (pass(z.d - 0.03)) lose('밟지 않은 철판이 있습니다'); return; } }
      if (k >= 0 && k + 1 !== m[0]) {
        const [x, y] = plateAt(z, k);
        if (m[1] & (1 << k)) { if (t > m[2]) { m[2] = t + 0.7; sfx.cue('of_sizzle'); burst(x, y, 0xff7a2a, 8); say('이미 달아오른 철판입니다', '#ffb0c0', 1.2); smite(z.dmg * 0.55, toward(x, y)); } }
        else { m[1] |= 1 << k; m[3]++; sfx.cue('of_step', 1, 0.85 + m[3] * 0.05); fx.ring(x, y, 5, 22, 0.2, 0xfff0c0, 2); spray(x, y, 4, 0xffc070); }
        m[0] = k + 1;
        if (m[3] === W.length) { say('철판을 모두 밟았습니다!'); sfx.cue('lg_won'); for (const q of W) burst(...plateAt(z, q), GREEN, 4); reward(run, 14); close(z, t); return; }
      } else if (k < 0) {
        // a little grace at the rims
        const off = W.every((q) => { const [x, y] = plateAt(z, q); return Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > PLATE / 2 + 5; });
        if (off) { m[0] = 0; if (t > m[2]) { m[2] = t + 0.8; sfx.cue('of_sizzle'); burst(p.x, p.y + 4, 0xff7a2a, 10); smite(z.dmg * 0.55, toward(z.x, z.y)); } }
      }
      if (pass(z.d - 0.03)) lose('밟지 않은 철판이 있습니다');
      return;
    }
    case BALLISTA: {
      const m = (z.mem ??= [0, 0, 0, p.sword.combo, ...Array(z.n).fill(0)]), B = RAMS + z.n;
      if (first) sfx.cue('of_wind');
      if (t < 0 || t > z.d) return;
      const a = can ? cut(p, m, 3) : null;
      if (a !== null && here && t > m[2]) {
        const b = Math.atan2(z.y - p.y, z.x - p.x);
        m[2] = t + RELOAD;
        m.push(z.x + Math.cos(b) * 14, z.y + Math.sin(b) * 14, b, 0);
        sfx.cue('of_bolt'); fx.light(z.x, z.y, 40, 0xffe0a0, 0.8, 0.12); run.shake(2, true);
      }
      for (let q = B; q < m.length; q += 4) {
        if (m[q + 3]) continue;
        m[q] += Math.cos(m[q + 2]) * BOLT * dt; m[q + 1] += Math.sin(m[q + 2]) * BOLT * dt;
        for (let i = 0; i < z.n; i++) {
          const o = !m[RAMS + i] && ramAt(z, i, t);
          if (!o || Math.hypot(o[0] - m[q], o[1] - m[q + 1]) > 15) continue;
          m[q + 3] = 1; m[RAMS + i] = 1; m[0]++; m[1]++;
          burst(o[0], o[1], 0xffb050, 14); fx.ring(o[0], o[1], 6, 36, 0.25, 0xffe0a0, 3); fx.smoke(o[0], o[1], 4, 0x5a4a48, 3, 0.5);
          run.hitstop(0.05, true); run.shake(5, true); sfx.cue('of_wreck', 1, 0.95 + m[1] * 0.03); reward(run, 2.4);
          break;
        }
        if (Math.hypot(m[q] - z.x, m[q + 1] - z.y) > 300) m[q + 3] = 1;
      }
      for (let i = 0; i < z.n; i++) {
        const o = !m[RAMS + i] && ramAt(z, i, t);
        if (!o) continue;
        if (o[3] < 1) { if (pass(i * z.v + 0.01)) { sfx.cue('of_ram', 0.8); fx.dust(o[0], o[1], 6); } continue; }
        m[RAMS + i] = 2; m[0]++;
        burst(z.x, z.y, RED, 14); fx.ring(z.x, z.y, 8, 90, 0.35, 0xff8a5a, 4); run.shake(8, true); sfx.cue('of_wreck', 1, 0.7);
        if (here) { say('발리스타를 들이받았습니다', '#ffb0c0'); smite(z.dmg * 0.85, toward(z.x, z.y)); }
      }
      if (m[0] === z.n && t < z.d - 0.8) { if (m[1] === z.n && here) { say('모두 막아 냈습니다!'); sfx.cue('lg_won'); reward(run, 2); } close(z, t, 0.6); }
      return;
    }
    case TRIAD: {
      // rounds won, how the last one went (1 good 2 bad), which that was (+1)
      const m = (z.mem ??= [0, 0, 0]);
      if (first) sfx.cue('of_stand');
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= z.n) return;
      if (pass(r * z.v + 0.12)) { const y = yields(z, r); sfx.cue(y ? 'of_yield' : 'of_show', 1, 1 + shown(z, r) * 0.08); if (here) fx.pop(z.x, z.y - 46, y ? '이번에는 지세요' : '이기세요', y ? '#8ad4ff' : '#8affc0', 1.2, true); }
      if (!pass((r + 1) * z.v - 0.08)) return;
      const w = answer(z, r);
      m[2] = r + 1; m[1] = 2;
      run.shake(4, true);
      for (let i = 0; i < 3; i++) { const [x, y] = padAt(z, i); fx.light(x, y, 34, i === w ? GREEN : RED, 0.8, 0.2); if (i !== w) fx.dust(x, y, 4); }
      if (!here) return;
      const [x, y] = padAt(z, w);
      if (Math.hypot(x - p.x, y - p.y) < PAD + 1) { m[1] = 1; m[0]++; burst(x, y, GREEN, 12); sfx.cue('of_clash', 1, 1 + m[0] * 0.05); if (m[0] === z.n) say('한 번도 틀리지 않았습니다!'); reward(run, 3.2); }
      else { sfx.cue('of_clash', 1, 0.7); lose(yields(z, r) ? '이번에는 져야 합니다' : '이기는 무기가 아닙니다', 0.95); }
      return;
    }
    case HURL: {
      const m = (z.mem ??= [0, p.sword.combo, 0, 0, 0, 0, 0, 0, ...Array.from({ length: 2 + z.a }, (_, i) => (i * TAU) / (2 + z.a) + at(z, 30 + i) * 0.9)]);
      if (first) sfx.cue('of_wheel');
      if (t < 0 || t > z.d || m[0] === z.n) return;
      const a = can ? cut(p, m, 1) : null, d = Math.hypot(p.x - z.x, p.y - z.y);
      if (a !== null && here && t > m[2] && !m[6] && d > WHEEL + 4) {
        m[2] = t + AXE_CD; m[3] = p.x; m[4] = p.y; m[5] = t; m[6] = t + (d - WHEEL) / AXE_V;
        sfx.cue('of_throw');
      }
      if (m[6] && t >= m[6]) {
        const b = Math.atan2(m[4] - z.y, m[3] - z.x), x = z.x + Math.cos(b) * WHEEL, y = z.y + Math.sin(b) * WHEEL, s = b - turnOf(z, m[6]);
        let bad = false;
        for (let i = STUCK; i < m.length; i++) if (Math.abs(angDiff(m[i], s)) < GAP) bad = true;
        m[6] = 0; m[7] = t + 0.18;
        if (bad) {
          sfx.cue('of_clash', 1, 1.25); burst(x, y, 0xffe0a0, 10); fx.tracer(x, y, p.x, p.y, 0xffffff, 2, 0.12);
          if (here) { say('도끼끼리 부딪쳤습니다', '#ffb0c0', 1.2); smite(z.dmg * 0.6, toward(z.x, z.y)); }
        } else {
          m.push(s); m[0]++;
          sfx.cue('of_stick', 1, 0.95 + m[0] * 0.03); burst(x, y, 0xe0b070, 7); run.shake(3, true); reward(run, 1.9);
          if (m[0] === z.n) { say('도끼를 모두 꽂았습니다!'); sfx.cue('lg_won'); fx.ring(z.x, z.y, 20, 90, 0.4, GREEN, 4); reward(run, 2.5); close(z, t, 0.8); return; }
        }
      }
      if (pass(z.d - 0.03) && here) lose('도끼가 남았습니다');
      return;
    }
    case SUMO: {
      // put out, the last cut, when the rope may bite again
      const m = (z.mem ??= [0, p.sword.combo, 0]), L = rings.get(z) ?? [];
      if (first) { rings.set(z, L); sfx.cue('of_gong'); }
      if (t < 0 || t > z.d || m[0] === z.n) return;
      const a = can ? cut(p, m, 1) : null;
      if (L.length < z.n && here && (t >= L.length * z.v || L.every((q) => q.s === 4))) {
        const b = toward(z.x, z.y) + (at(z, 20 + L.length) - 0.5) * 1.6, [x, y] = ring(z, b, SR - 10);
        L.push({ x, y, vx: 0, vy: 0, s: 0, t: 0, a: b + Math.PI, i: L.length });
        fx.dust(x, y + 6, 10); sfx.cue('of_enter', 1, 0.95 + L.length * 0.04);
      }
      for (const o of L) {
        if (o.s === 4) { o.t += dt; continue; }
        const d = Math.hypot(p.x - o.x, p.y - o.y), b = toward(o.x, o.y) + Math.PI;
        if (reaches(a, o.x, o.y, GRAB)) {
          const v = o.s === 3 ? 330 : o.s === 1 ? 265 : 215, q = toward(o.x, o.y);
          o.vx = Math.cos(q) * v; o.vy = Math.sin(q) * v;
          if (o.s !== 3) { o.s = 0; o.t = 0; }
          sfx.cue('of_push', 1, 0.9 + Math.random() * 0.2); fx.ring(o.x, o.y, 6, 26, 0.2, 0xfff0d0, 2); fx.dust(o.x, o.y + 6, 5, q);
          run.hitstop(0.04, true); run.shake(3, true);
        }
        o.t += dt;
        const k = Math.exp(-dt * (o.s === 2 ? 1.6 : 3.8));
        o.vx *= k; o.vy *= k;
        if (o.s === 0) { const v = 40 * dt; if (d > 24) { o.x += Math.cos(b) * v; o.y += Math.sin(b) * v; } o.a = b; if (o.t > 0.75 && d < 110) { o.s = 1; o.t = 0; sfx.cue('of_stamp'); fx.dust(o.x, o.y + 8, 5); } }
        else if (o.s === 1) { if (o.t < STAMP * 0.7) o.a = b; if (o.t >= STAMP) { o.s = 2; o.t = 0; o.vx = Math.cos(o.a) * 270; o.vy = Math.sin(o.a) * 270; sfx.cue('of_rush'); } }
        else if (o.s === 2) {
          if (Math.random() < 0.6) fx.dust(o.x, o.y + 7, 1, o.a + Math.PI, 0.6);
          if (can && d < 19) {
            o.s = 3; o.t = 0.35; o.vx *= 0.2; o.vy *= 0.2;
            sfx.cue('of_push', 1, 0.7);
            if (smite(z.dmg * 0.75, b + Math.PI)) { p.x += Math.cos(o.a) * 18; p.y += Math.sin(o.a) * 18; run.shake(6, true); }
          } else if (o.t > 0.62) { o.s = 3; o.t = 0; }
        } else if (o.t > 1.15) { o.s = 0; o.t = 0; }
        o.x += o.vx * dt; o.y += o.vy * dt;
        if (inRing(z, o.x, o.y) > SR + 5) {
          o.s = 4; o.t = 0; m[0]++;
          fx.pop(o.x, o.y - 16, '장외!', '#e4ffa0', 1.4, true); burst(o.x, o.y, 0x9cc4a4, 12); fx.dust(o.x, o.y + 6, 12); run.shake(5, true);
          sfx.cue('of_out', 1, 0.95 + m[0] * 0.04); reward(run, [3.6, 2.4][z.a]);
          if (m[0] === z.n) { say('모두 밀어냈습니다!'); sfx.cue('lg_won'); reward(run, 2); close(z, t); return; }
        }
      }
      for (const o of L) for (const q of L) if (q.i > o.i && o.s < 4 && q.s < 4) { const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < 22) { const s = (22 - d) / 2; o.x -= (dx / d) * s; o.y -= (dy / d) * s; q.x += (dx / d) * s; q.y += (dy / d) * s; } }
      if (here && t > 1 && t > m[2] && inRing(z, p.x, p.y) > SR + 6) { m[2] = t + 1; say('씨름판 밖입니다', '#ffb0c0', 1.2); sfx.cue('lg_wrong', 0.8); smite(z.dmg * 0.45, toward(z.x, z.y)); }
      if (pass(z.d - 0.03) && here) lose('상대가 남았습니다');
      return;
    }
    case FLIP: {
      // how it ended, the last cut, then the tiles
      const N = FC * FR, m = (z.mem ??= [0, p.sword.combo, ...[...Array(N).keys()].map((i) => +((i % FC) + (Math.floor(i / FC) & 1) >= FC / 2 + 0.5))]), L = crews.get(z) ?? [];
      if (first) { for (let i = 0; i < 2 + z.a; i++) { const q = tileAt(z, FC - 1 + i * FC); L.push({ x: q[0] + 20, y: q[1], to: -1, stun: 0, walk: 0, a: Math.PI }); } crews.set(z, L); sfx.cue('of_plates', 1, 1.15); }
      if (t < 0 || t > z.d || m[0]) return;
      const a = can ? cut(p, m, 1) : null, i = here ? cellOf(z, p.x, p.y, FC, FR, FT) : -1;
      if (i >= 0 && m[2 + i]) { m[2 + i] = 0; const [x, y] = tileAt(z, i); sfx.cue('of_tile', 0.9, 1 + Math.random() * 0.12); fx.ring(x, y, 4, 18, 0.18, GREEN, 2); }
      for (const o of L) {
        if (reaches(a, o.x, o.y, GRAB)) { if (o.stun <= 0) { sfx.cue('lg_bonk'); burst(o.x, o.y - 6, 0xffe870, 8); run.hitstop(0.05, true); reward(run, 0.8); } o.stun = [1.8, 1.5][z.a]; const q = toward(o.x, o.y); o.x += Math.cos(q) * 7; o.y += Math.sin(q) * 7; }
        if (o.stun > 0) { o.stun -= dt; continue; }
        if (o.to < 0 || m[2 + o.to]) {
          let D = 1e9; o.to = -1;
          for (let j = 0; j < N; j++) { if (m[2 + j] || L.some((q) => q !== o && q.to === j)) continue; const [x, y] = tileAt(z, j), d = Math.hypot(x - o.x, y - o.y) + (j === i ? 40 : 0); if (d < D) { D = d; o.to = j; } }
        }
        if (o.to < 0) continue;
        const [x, y] = tileAt(z, o.to), d = Math.hypot(x - o.x, y - o.y), v = [46, 50][z.a] * dt;
        o.a = Math.atan2(y - o.y, x - o.x); o.walk += v;
        if (d <= v + 3) { m[2 + o.to] = 1; o.to = -1; sfx.cue('of_tile', 0.6, 0.7); fx.dust(x, y, 2); } else { o.x += ((x - o.x) / d) * v; o.y += ((y - o.y) / d) * v; }
      }
      if (!pass(z.d - 0.75)) return;
      const red = m.slice(2).reduce((s, v) => s + v, 0), won = red * 2 <= N;
      m[0] = won ? 1 : 2;
      sfx.cue('of_gong');
      for (let j = 0; j < N; j++) if (+!m[2 + j] === +won) fx.ring(...tileAt(z, j), 4, 18, 0.3, won ? GREEN : RED, 2);
      if (!here) return;
      if (won) { say('판을 지켜 냈습니다!'); sfx.cue('lg_won'); reward(run, 12); } else { run.shake(7, true); lose('판을 빼앗겼습니다', 1.1); }
      return;
    }
    case TAIL: {
      const m = (z.mem ??= [0, p.sword.combo, 0]);
      let f = files.get(z);
      if (first) {
        const b = at(z, 3) * TAU, a = b + Math.PI, path: P2[] = [];
        for (let i = 0; i < 400; i++) { const u = b + i * 0.012, [x, y] = [z.x + Math.cos(u) * 112, z.y + Math.sin(u) * 100]; path.push([x, y]); }
        files.set(z, (f = { path, a, n: z.n, safe: 0, lost: [] })); sfx.cue('of_march');
      }
      if (!f) return;
      for (const q of f.lost) q.t += dt;
      if (t < 0 || t > z.d || f.n < 2) return;
      const a = can ? cut(p, m, 1) : null, h = f.path[0], turn = [2.5, 2.9][z.a] * dt, v = ([64, 70][z.a] + (z.n - f.n) * 4) * clamp(t / 0.6, 0.2, 1) * dt;
      if (here) f.a += clamp(angDiff(f.a, toward(...h) + Math.PI), -turn, turn);
      // points are kept 2 px apart; what is left over is made up by the next step
      m[2] += v;
      if (m[2] >= 2) { const n = Math.floor(m[2] / 2); m[2] -= n * 2; for (let i = 0; i < n; i++) { const o = f.path[0]; f.path.unshift([o[0] + Math.cos(f.a) * 2, o[1] + Math.sin(f.a) * 2]); } f.path.length = Math.min(f.path.length, Math.ceil((z.n * LINK) / 2) + 8); }
      if (Math.floor(t / 0.3) !== Math.floor(was / 0.3)) sfx.cue('of_foot', 0.5, 0.95 + (Math.floor(t / 0.3) & 1) * 0.1);
      f.safe -= dt;
      const [tx, ty] = linkAt(f, f.n - 1);
      if (f.safe <= 0 && reaches(a, tx, ty, BITE)) {
        f.n--; f.safe = 0.3; m[0]++;
        f.lost.push({ x: tx, y: ty, t: 0, a: toward(tx, ty) });
        burst(tx, ty, 0x9cc4a4, 10); fx.pop(tx, ty - 14, '꼬리를 끊었습니다!', '#e4ffa0', 1.1, true);
        run.hitstop(0.05, true); run.shake(4, true); sfx.cue('of_push', 1, 1 + m[0] * 0.05); reward(run, [3, 2.2][z.a]);
        if (f.n < 2) { const [u, w] = linkAt(f, 0); f.lost.push({ x: u, y: w, t: 0, a: toward(u, w) }); say('줄을 모두 끊었습니다!'); sfx.cue('lg_won'); reward(run, 2); close(z, t, 0.8); return; }
      }
      if (can && t > 0.3) for (let i = 0; i < f.n; i++) { const [u, w] = linkAt(f, i); if (Math.hypot(u - p.x, w - p.y) < (i ? 12 : 15)) { if (smite(z.dmg * 0.7, toward(u, w))) { sfx.cue('lg_heavy'); run.shake(5, true); f.safe = 0.5; } break; } }
      if (pass(z.d - 0.03) && here) lose('줄이 남았습니다');
      return;
    }
    case SLAG: {
      if (first) { z.mem = [0]; sfx.cue('of_toss', 0.8); }
      const m = z.mem!;
      if (on) {
        sfx.cue('of_splash', 0.9);
        for (let i = 0; i < z.n; i++) { const [x, y] = slagAt(z, i); fx.light(x, y, 40, 0xffa040, 0.9, 0.25); burst(x, y, 0xff9a3a, 8); fx.ring(x, y, 4, SLAG_R + 8, 0.22, 0xffd080, 3); }
        for (let i = 0; i < z.n && can; i++) { const [x, y] = slagAt(z, i); if (Math.hypot(x - p.x, y - p.y) < SLAG_R + 2 && smite(z.dmg, toward(x, y))) { m[0] = 0.8; break; } }
      }
      m[0] -= dt;
      if (t < 0.15 || t > z.d * 0.72 || m[0] > 0 || !can) return;
      for (let i = 0; i < z.n; i++) { const [x, y] = slagAt(z, i); if (Math.hypot(x - p.x, (y - p.y) / 0.8) < SLAG_R - 1 && blow(run, z.dmg * 0.5, toward(x, y))) { m[0] = 0.8; sfx.cue('of_sizzle', 0.7); break; } }
    }
  }
}
export const SLAG_R = 17;
/** one ladleful, or three in a row across the way */
export const slagAt = (z: Zone, i: number): P2 => { const o = (i - (z.n - 1) / 2) * 34; return [z.x - Math.sin(z.a) * o, z.y + Math.cos(z.a) * o]; };
