// What the ruined city of World Apocalypse asks of a player. The patchwork giant: gates that count, a body that has to be
// the right size in time, a stream of cells of which only the sick may be cut, the one in the crowd who is out of step, a
// wound to be sewn up. The brood mother: cells that divide faster than they are cut, a tangle to be undone, an antidote to
// be guessed, a dose to be measured, acid that rises over the rubble. Like the dangers in zones.ts they have no body, and
// every screen judges its own cube against them. strainsArt.ts draws them.
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, smite as blow } from './counts';
import { PK } from './fx';
import { GREEN, NEAR, RED, at, reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const GATES = 160, SIZES = 161, STREAM = 162, LINEUP = 163, STITCH = 164, MITOSIS = 165, TANGLE = 166, ANTIDOTE = 167, DOSE = 168, FLOOD = 169;
/** the lesser mutants' own: a spreading puddle, a spore that follows */
export const PUDDLE = 170, SPORE = 171;
export const strainsFor = (z: Zone) => z.d + (z.k === PUDDLE || z.k === SPORE ? 0.3 : 0.35);
type P2 = [number, number];
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;
const close = (z: Zone, t: number, s = 0.7) => { z.d = Math.min(z.d, t + s); };
/** `n` things in an order of their own */
const deal = (z: Zone, n: number, salt: number) => Array.from({ length: n }, (_, i) => i).sort((a, b) => at(z, salt + a) - at(z, salt + b));

// ---------------- the giant ----------------
/** gates: rows of two come down; whichever side a cube is on when a row passes it is the one it takes */
export const ROW_V = 74, ROW_FROM = -118, GW = 74, START = 5;
export interface Op { s: '+' | '-' | 'x' | '/'; n: number }
export const does = (o: Op, c: number) => Math.max(1, o.s === '+' ? c + o.n : o.s === '-' ? c - o.n : o.s === 'x' ? c * o.n : Math.floor(c / o.n));
const gateMemo = new WeakMap<Zone, { rows: [Op, Op][]; need: number; best: number }>();
export function gatesOf(z: Zone) {
  let g = gateMemo.get(z);
  if (g) return g;
  const rows: [Op, Op][] = [];
  let c = START;
  for (let i = 0; i < z.n; i++) {
    const r = at(z, 10 + i), v = at(z, 30 + i), sw = at(z, 50 + i) < 0.5;
    let a: Op, b: Op;
    if (i && (r < 0.3 || c > 90)) { const n = 2; a = { s: '/', n }; const half = c - Math.floor(c / 2); b = { s: '-', n: Math.max(2, Math.round(half * (v < 0.5 ? 0.45 : 1.6))) }; }
    else { const n = r > 0.72 && c < 26 ? 3 : 2; a = { s: 'x', n }; b = { s: '+', n: Math.max(2, Math.round(c * (n - 1) * (v < 0.5 ? 0.55 : 1.6))) }; }
    rows.push(sw ? [a, b] : [b, a]);
    c = Math.max(does(a, c), does(b, c));
  }
  gateMemo.set(z, (g = { rows, best: c, need: Math.ceil(c * 0.8) }));
  return g;
}
/** where row i is */
export const rowAt = (z: Zone, i: number, t = z.t - z.w) => z.y + ROW_FROM + (t - i * z.v) * ROW_V;

/** sizes: a pad to grow by, a pad to shrink by, and frames that close on whoever stands there */
export const PADR = 17, PADX = 64, FRAME = 1.5;
export const padSide = (z: Zone, s: number): P2 => [z.x + s * PADX, z.y + 14];
export const fits = [9, 14, 20];
export const frameAt = (z: Zone, i: number) => 1.5 + (i + 1) * z.v - z.v * 0.3;
/** the size frame i asks for: never the one before it */
export function sizeOf(z: Zone, i: number) { let q = 1; for (let j = 0; j <= i; j++) q = (q + (at(z, 10 + j) < 0.5 ? 1 : 2)) % 3; return q; }

/** the stream: cell i, where it is and whether it is sick */
export const CELL_R = 9, SPAN = 112;
export const sick = (z: Zone, i: number) => (i % 4 === 0 ? 1 : i % 4 === 2 ? 0 : at(z, 10 + i) < 0.55 ? 1 : 0);
/** how far the sickness has spread in it: later on some turn on the way */
export const turned = (z: Zone, i: number, u: number) => (sick(z, i) ? (z.a && at(z, 90 + i) < 0.5 ? clamp((u - 0.16) / 0.12, 0, 1) : 1) : 0);
export function cellAt(z: Zone, i: number, t = z.t - z.w): [number, number, number] | null {
  const s = i & 1 ? -1 : 1, speed = [58, 70][z.a], u = ((t - i * z.v) * speed) / (SPAN * 2);
  if (u < 0 || u > 1) return null;
  return [z.x + s * (u * 2 - 1) * SPAN, z.y + (at(z, 30 + i) - 0.5) * 104 + Math.sin(t * 2 + i) * 5, u];
}
export const onStream = (z: Zone) => (SPAN * 2) / [58, 70][z.a];

/** the crowd: everybody sways together, but for one */
export const CROWD_R = 10;
export const crowdOf = (z: Zone) => 6 + z.a * 2;
export function personAt(z: Zone, r: number, i: number): P2 {
  const n = crowdOf(z), a = (i / n) * TAU + at(z, 10 + r) * TAU, R = i & 1 ? 74 : 52;
  return [z.x + Math.cos(a) * R, z.y + Math.sin(a) * R * 0.86];
}
export const oddOne = (z: Zone, r: number) => Math.floor(at(z, 30 + r) * crowdOf(z));

/** the wound: where the stitches go, first one side and then the other */
export const WOUND = 78, HOLE_R = 13, GAPE = 1.15;
export const stitchAt = (z: Zone, i: number): P2 => { const u = z.n < 2 ? 0 : (i / (z.n - 1)) * 2 - 1; return [z.x + u * WOUND, z.y + seam(z, u) + (i & 1 ? 1 : -1) * 30]; };
/** the wound's own line */
export const seam = (z: Zone, u: number) => Math.sin(u * 3 + at(z, 5) * 6) * 9 + Math.sin(u * 8 + at(z, 6) * 6) * 3;
/** how wide it gapes, 0..1; it can be seen coming */
export const gape = (t: number) => { const f = ((t % GAPE) + GAPE) % GAPE; return t < 0 ? 0 : f < 0.62 ? 0 : f < 0.72 ? (f - 0.62) / 0.1 : f > 1.05 ? 1 - (f - 1.05) / 0.1 : 1; };
export const gapeSoon = (t: number) => { const f = ((t % GAPE) + GAPE) % GAPE; return f > 0.32 && f < 0.72; };

// ---------------- the mother ----------------
/** her cells */
export interface Germ { x: number; y: number; r: number; big: boolean; t: number; vx: number; vy: number; out: number }
export const GERMS = [13, 16], SPLIT = [3.5, 2.9];
const germMemo = new WeakMap<Zone, Germ[]>();
export const germsOf = (z: Zone) => germMemo.get(z);

/** the tangle: knots on a ring, and which hang together */
export const TR = 66, KNOT = 11;
export const knotAt = (z: Zone, i: number): P2 => { const a = (i / z.n) * TAU - TAU / 4; return [Math.round(z.x + Math.cos(a) * TR * 1.12), Math.round(z.y + Math.sin(a) * TR)]; };
/** by the knots' own numbers: a ring of them, and across it a strand or two that do not cross */
export const strands = (z: Zone): P2[] => [...Array.from({ length: z.n }, (_, i): P2 => [i, (i + 1) % z.n]), [0, 2], ...(z.n > 5 ? [[3, 5] as P2] : [])];
const crosses = (a: number, b: number, c: number, d: number) => { if (a === c || a === d || b === c || b === d) return false; const [p, q] = a < b ? [a, b] : [b, a], in1 = c > p && c < q, in2 = d > p && d < q; return in1 !== in2; };
/** m[2 + place] = knot there; which strands still cross another */
export function crossed(z: Zone, m: number[]) {
  const S = strands(z), place = Array(z.n).fill(0);
  for (let i = 0; i < z.n; i++) place[m[TM + i]] = i;
  return S.map(([a, b], i) => S.some(([c, d], j) => i !== j && crosses(place[a], place[b], place[c], place[d])));
}
export const TM = 5;
function tangled(z: Zone) {
  const m = Array.from({ length: z.n }, (_, i) => i);
  for (let k = 0, s = 0; k < 40 && s < 2 + z.a; k++) {
    const a = Math.floor(at(z, 10 + k) * z.n), b = Math.floor(at(z, 60 + k) * z.n);
    if (a === b) continue;
    [m[a], m[b]] = [m[b], m[a]]; s++;
  }
  // (should it have come undone by itself)
  if (!crossed(z, [0, 0, 0, 0, 0, ...m]).some(Boolean)) [m[0], m[2]] = [m[2], m[0]];
  return m;
}

/** the antidote: which three of the vials, in which order */
export const VIAL = 14;
export const vialAt = (z: Zone, i: number): P2 => { const a = TAU / 4 + (i - (z.n - 1) / 2) * -0.62; return [Math.round(z.x + Math.cos(a) * 70), Math.round(z.y - 6 + Math.sin(a) * 58)]; };
export const secret = (z: Zone) => deal(z, z.n, 10).slice(0, 3);
/** what is known of a try: 2 right, 1 in it but elsewhere, 0 not in it */
export const judge = (z: Zone, g: number[]) => { const s = secret(z); return g.map((c, i) => (s[i] === c ? 2 : s.includes(c) ? 1 : 0)); };

/** the dose: switches with a number on each */
export const SWITCH = 14;
export const switches = (z: Zone) => 5 + z.a;
export const switchAt = (z: Zone, i: number): P2 => { const n = switches(z), a = (i / n) * TAU - TAU / 4; return [Math.round(z.x + Math.cos(a) * 62), Math.round(z.y + 4 + Math.sin(a) * 52)]; };
export const worth = (z: Zone, r: number) => deal(z, 9, 20 + r * 20).slice(0, switches(z)).map((n) => n + 1);
export function wanted(z: Zone, r: number) { const w = worth(z, r), o = deal(z, w.length, 300 + r * 20), k = 2 + (z.a && at(z, 400 + r) < 0.7 ? 1 : 0); return o.slice(0, k).reduce((s, i) => s + w[i], 0); }

/** the flood: heaps of rubble, some higher than others */
export const HEAP = 17, STEPS = 5;
export const heapAt = (z: Zone, r: number, i: number): P2 => [Math.round(z.x + ((i % 4) - 1.5) * 47 + (at(z, 10 + r * 40 + i) - 0.5) * 12), Math.round(z.y + (Math.floor(i / 4) - 1) * 45 + (at(z, 30 + r * 40 + i) - 0.5) * 9)];
export const heapHigh = (z: Zone, r: number) => { const o = deal(z, 12, 200 + r * 30), h = Array(12).fill(0); o.forEach((i, n) => (h[i] = n < 3 ? 1 : n < 7 ? 2 : n < 10 ? 3 : 4)); return h; };
/** round, step in it, how far along that step; the last step is the ebb */
export const tide = (z: Zone, t = z.t - z.w) => { const s = Math.max(0, Math.floor(t / z.v)), r = Math.min(z.n - 1, Math.floor(s / STEPS)); return { r, s: s - r * STEPS, f: t < 0 ? 0 : t / z.v - s }; };
/** the height the acid stands at in step s (a heap must be at least as high) */
export const levelOf = (s: number) => (s >= STEPS - 1 ? 0 : s + 1);

// ---------------- the lesser mutants ----------------
export const PUD_R = [13, 27];
export const puddleR = (z: Zone) => { const t = z.t - z.w; return PUD_R[0] + (PUD_R[1] - PUD_R[0]) * clamp(t / 0.9, 0, 1) - clamp((t - z.d + 0.5) / 0.5, 0, 1) * 14; };
export const SPORE_V = 43, SPORE_R = 21;

/** where a blade had better point */
export function strainFacing(z: Zone, x: number, y: number): number | null {
  const t = z.t - z.w, m = z.mem;
  if (t < 0 || t > z.d || !m) return null;
  let R = 46, b: P2 | null = null;
  const see = (u: number, v: number) => { const d = Math.hypot(u - x, v - y); if (d < R) { R = d; b = [u, v]; } };
  if (z.k === STREAM) { for (let i = 0; i < z.n; i++) { const c = cellAt(z, i); if (c && !m[1 + i] && turned(z, i, c[2]) > 0.6) see(c[0], c[1]); } }
  else if (z.k === LINEUP) { const r = Math.min(z.n - 1, Math.floor(t / z.v)); if (m[1] !== r + 1) for (let i = 0; i < crowdOf(z); i++) see(...personAt(z, r, i)); }
  else if (z.k === MITOSIS) for (const q of germsOf(z) ?? []) see(q.x, q.y);
  else if (z.k === TANGLE && !m[0]) for (let i = 0; i < z.n; i++) see(...knotAt(z, i));
  else if (z.k === SPORE && !m[2]) see(m[0], m[1]);
  return b && Math.atan2(b[1] - y, b[0] - x);
}

// ---------------- a step ----------------
export function stepStrain(run: Run, z: Zone, dt: number) {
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
  const span = 44 * Math.max(1, run.mods.reach);
  const reaches = (a: number | null, x: number, y: number, R = span) => { const d = Math.hypot(x - p.x, y - p.y); return a !== null && d < R && (d < 16 || Math.abs(angDiff(a, toward(x, y))) < 1.15); };
  const lose = (s: string, k = 1) => { sfx.cue('ap_wrong'); say(s, '#ffb0c0'); smite(z.dmg * k, toward(z.x, z.y)); };
  const win = (s: string, n: number) => { say(s); sfx.cue('ap_won'); reward(run, n); };
  /** the nearest of n things under the feet, or -1 */
  const under = (n: number, R: number, f: (i: number) => P2) => { let b = -1, D = R; if (here) for (let i = 0; i < n; i++) { const [x, y] = f(i), d = Math.hypot(x - p.x, y - p.y); if (d < D) { D = d; b = i; } } return b; };
  switch (z.k) {
    case GATES: {
      // how many there are of one, rows taken
      const m = (z.mem ??= [START, 0]), G = gatesOf(z);
      if (first) sfx.cue('ap_gates');
      if (t > z.d) return;
      const i = m[1];
      if (i < z.n && rowAt(z, i) >= (here ? p.y : z.y)) {
        m[1]++;
        if (!here) return;
        const dx = p.x - z.x;
        if (Math.abs(dx) > GW) { m[0] = Math.max(1, Math.floor(m[0] / 2)); sfx.cue('ap_wrong', 0.7); smite(z.dmg * 0.5, Math.PI / 2); burst(p.x, p.y, RED); return; }
        const k = dx < 0 ? 0 : 1, c = m[0], o = G.rows[i], good = does(o[k], c) >= does(o[1 - k], c);
        m[0] = does(o[k], c);
        sfx.cue(good ? 'ap_more' : 'ap_less', 1, 0.95 + i * 0.05);
        burst(p.x, p.y - 4, good ? GREEN : 0xffb050, 10);
        fx.ring(p.x, p.y, 6, 34, 0.25, good ? GREEN : 0xffb050, 3);
        fx.pop(p.x, p.y - 26, `${m[0]}마리`, good ? '#8affc0' : '#ffd0a0', 1.5, true);
      }
      if (pass(z.d - 0.45) && here) {
        const won = m[0] >= G.need, e = run.boss;
        if (won) { const tx = e?.x ?? z.x, ty = e?.y ?? z.y - 90; for (let j = 0; j < 12; j++) { const a = Math.random() * TAU; fx.tracer(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 14, tx, ty, j & 1 ? GREEN : 0xffffff, 2, 0.24); } burst(tx, ty, GREEN, 18); run.shake(5, true); win('무리가 이겼습니다!', 13); }
        else { run.shake(6, true); lose(`무리가 모자랍니다 (${m[0]}/${G.need})`); }
      }
      return;
    }
    case SIZES: {
      // the size one has, the pad stood on (+1), frames gone by, when it last changed, how the last frame went, when
      const m = (z.mem ??= [1, 0, 0, -9, 0, -9]);
      if (first) sfx.cue('ap_sizes');
      if (t > z.d) return;
      // (whoever already stands on one as it opens is on it from then)
      if (pass(-0.29)) m[1] = 0;
      const b = under(2, PADR + 2, (i) => padSide(z, i ? 1 : -1)) + 1;
      if (b !== m[1]) {
        m[1] = b;
        if (b && t > -0.3) {
          const n = clamp(m[0] + (b === 2 ? 1 : -1), 0, 2);
          if (n !== m[0]) { m[0] = n; m[3] = t; sfx.cue(b === 2 ? 'ap_grow' : 'ap_shrink'); p.kSqV += 7; fx.ring(p.x, p.y, b === 2 ? 8 : 26, b === 2 ? 28 : 8, 0.22, 0xffffff, 2); }
        }
      }
      if (m[2] < z.n && t >= frameAt(z, m[2])) {
        const want = sizeOf(z, m[2]), ok = m[0] === want;
        m[2]++; m[4] = ok ? 1 : 2; m[5] = t;
        if (!here) return;
        if (ok) { sfx.cue('ap_fit', 1, 0.95 + m[2] * 0.04); fx.ring(p.x, p.y, fits[want], fits[want] + 22, 0.25, GREEN, 3); burst(p.x, p.y, GREEN, 6); if (m[2] === z.n) win('모두 맞췄습니다!', 11); else reward(run, 2); }
        else { sfx.cue('ap_crush'); run.shake(6, true); burst(p.x, p.y, RED, 12); say(m[0] > want ? '몸이 너무 큽니다' : '몸이 너무 작습니다', '#ffb0c0'); smite(z.dmg, Math.random() * TAU); }
      }
      return;
    }
    case STREAM: {
      const m = (z.mem ??= [p.sword.combo, ...Array(z.n).fill(0), 0]);
      if (first) sfx.cue('ap_stream');
      if (t < 0 || t > z.d) return;
      const a = can ? cut(p, m, 0) : null;
      for (let i = 0; i < z.n; i++) {
        if (m[1 + i]) continue;
        const c = cellAt(z, i);
        if (!c) { if (t > i * z.v + 1 && !m[1 + i]) m[1 + i] = 3; continue; }
        const bad = turned(z, i, c[2]) > 0.6;
        if (reaches(a, c[0], c[1])) {
          m[1 + i] = 1;
          if (bad) { m[z.n + 1]++; sfx.cue('ap_pop', 1, 0.92 + Math.random() * 0.16); burst(c[0], c[1], 0xff6a8a, 9); reward(run, 1.6); }
          // (one that would have turned a moment later counts for nothing)
          else if (!sick(z, i)) { burst(c[0], c[1], 0x7af0c8, 8); lose('건강한 세포입니다', 0.55); }
          else burst(c[0], c[1], 0xff6a8a, 6);
        } else if (bad && c[2] > 0.975 && here) {
          m[1 + i] = 2;
          fx.tracer(c[0], c[1], p.x, p.y, 0xff6a8a, 3, 0.2); burst(c[0], c[1], 0xff4a6a, 6); sfx.cue('ap_wrong', 0.7); say('놓쳤습니다', '#ffb0c0', 1.2); smite(z.dmg * 0.55, toward(c[0], c[1]));
        }
      }
      return;
    }
    case LINEUP: {
      // sword, the round already settled (+1), whom one struck (+1) and when, rounds won
      const m = (z.mem ??= [p.sword.combo, 0, 0, -9, 0]);
      if (first) sfx.cue('ap_crowd');
      if (t < 0 || t > z.d) return;
      const a = can ? cut(p, m, 0) : null, r = Math.floor(t / z.v), u = t - r * z.v;
      if (r < z.n && m[1] !== r + 1 && u > 0.35 && a !== null) {
        let b = -1, D = 99;
        for (let i = 0; i < crowdOf(z); i++) { const [x, y] = personAt(z, r, i), d = Math.hypot(x - p.x, y - p.y); if (reaches(a, x, y) && d < D) { D = d; b = i; } }
        if (b >= 0) {
          m[1] = r + 1; m[2] = b + 1; m[3] = t;
          const [x, y] = personAt(z, r, b);
          if (b === oddOne(z, r)) { m[4]++; burst(x, y, 0xff5a8a, 14); fx.ring(x, y, 6, 34, 0.25, GREEN, 3); sfx.cue('ap_found'); if (m[4] === z.n) win('모두 찾아냈습니다!', 9); else { say('찾았습니다!'); reward(run, 4); } }
          else { burst(x, y, 0xb8c4d8, 8); lose('감염자가 아닙니다', 0.7); }
        }
      }
      for (let i = 0; i < z.n; i++) if (pass((i + 1) * z.v - 0.02) && m[1] !== i + 1 && here) { m[1] = i + 1; const [x, y] = personAt(z, i, oddOne(z, i)); fx.tracer(x, y, p.x, p.y, 0xff5a8a, 5, 0.22); burst(x, y, 0xff5a8a, 12); run.shake(5, true); lose('감염자가 달려들었습니다'); }
      return;
    }
    case STITCH: {
      // stitches made, when bitten last, done
      const m = (z.mem ??= [0, -9, 0]);
      if (first) sfx.cue('ap_wound');
      if (t < 0 || t > z.d || m[2]) return;
      const [x, y] = stitchAt(z, m[0]);
      if (here && Math.hypot(x - p.x, y - p.y) < HOLE_R + 2) {
        m[0]++;
        sfx.cue('ap_stitch', 1, 0.9 + (m[0] / z.n) * 0.3);
        fx.ring(x, y, 4, 18, 0.2, 0xffffff, 2);
        if (m[0] >= z.n) { m[2] = 1; win('상처를 꿰맸습니다!', 13); for (let i = 0; i < z.n; i++) burst(...stitchAt(z, i), GREEN, 4); close(z, t, 1); return; }
      }
      const u = (p.x - z.x) / WOUND;
      if (here && gape(t) > 0.6 && Math.abs(u) < 1.04 && Math.abs(p.y - z.y - seam(z, u)) < 10 && t - m[1] > 0.7 && p.inv <= 0) { m[1] = t; sfx.cue('ap_bite'); burst(p.x, p.y, 0xff4a6a, 8); smite(z.dmg * 0.55, p.y < z.y ? -Math.PI / 2 : Math.PI / 2); }
      if (Math.floor(t / GAPE) !== Math.floor((t + dt) / GAPE)) sfx.cue('ap_gape', 0.5);
      if (pass(z.d - 0.03) && here) { run.shake(6, true); burst(z.x, z.y, 0xff4a6a, 18); lose('상처가 터졌습니다'); }
      return;
    }
    case MITOSIS: {
      // sword, 1 won 2 lost, last touch
      const m = (z.mem ??= [p.sword.combo, 0, -9]);
      if (first) sfx.cue('ap_split');
      let G = germMemo.get(z);
      if (!G) germMemo.set(z, (G = Array.from({ length: 4 + z.a }, (_, i) => { const n = 4 + z.a, a = (i / n) * TAU + at(z, 10) * TAU, R = 54 + at(z, 20 + i) * 30; return { x: z.x + Math.cos(a) * R, y: z.y + Math.sin(a) * R * 0.86, r: 12, big: true, t: -at(z, 40 + i) * 1.4, vx: 0, vy: 0, out: 0 }; })));
      if (t < 0 || t > z.d || m[1]) return;
      const a = can ? cut(p, m, 0) : null, more: Germ[] = [];
      for (const q of G) {
        q.t += dt;
        // they part, and keep out of one another's way, and do not stray
        for (const o of G) { if (o === q) continue; const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1; if (d < q.r + o.r + 4) { q.vx += (dx / d) * 150 * dt; q.vy += (dy / d) * 150 * dt; } }
        const hx = z.x - q.x, hy = z.y - q.y, H = Math.hypot(hx, hy) || 1;
        if (H > 86) { q.vx += (hx / H) * 160 * dt; q.vy += (hy / H) * 160 * dt; }
        q.vx *= 1 - 2.2 * dt; q.vy *= 1 - 2.2 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        if (reaches(a, q.x, q.y, span + q.r * 0.4)) {
          q.out = 1;
          burst(q.x, q.y, 0xff7ac0, q.big ? 10 : 7);
          sfx.cue('ap_pop', 0.9, q.big ? 0.85 : 1.1);
          if (q.big) { const w = toward(q.x, q.y); for (const s of [-1, 1]) more.push({ x: q.x + Math.cos(w + s * 1.3) * 7, y: q.y + Math.sin(w + s * 1.3) * 7, r: 8, big: false, t: 0, vx: Math.cos(w + s * 0.9) * 95, vy: Math.sin(w + s * 0.9) * 95, out: 0 }); }
          else reward(run, 0.8);
          continue;
        }
        if (q.t >= SPLIT[z.a]) {
          q.t = -Math.random() * 0.4;
          const w = Math.random() * TAU;
          more.push({ ...q, x: q.x + Math.cos(w) * 6, y: q.y + Math.sin(w) * 6, vx: Math.cos(w) * 70, vy: Math.sin(w) * 70, t: -Math.random() * 0.4 });
          q.vx -= Math.cos(w) * 70; q.vy -= Math.sin(w) * 70;
          sfx.cue('ap_divide', 0.7, 0.92 + Math.random() * 0.16);
        }
        if (here && t - m[2] > 0.8 && p.inv <= 0 && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 3) { m[2] = t; smite(z.dmg * 0.4, toward(q.x, q.y)); }
      }
      G = [...G.filter((q) => !q.out), ...more];
      germMemo.set(z, G);
      if (!G.length) { m[1] = 1; win('모두 잘라 냈습니다!', 12); close(z, t); return; }
      if (G.length > GERMS[z.a] || pass(z.d - 0.05)) { m[1] = 2; close(z, t, 0.5); if (here) { for (const q of G) { burst(q.x, q.y, 0xff5aa0, 5); fx.tracer(q.x, q.y, p.x, p.y, 0xff7ac0, 3, 0.2); } run.shake(7, true); lose('세포가 넘쳤습니다', 1.1); } }
      return;
    }
    case TANGLE: {
      // done, sword, the knot picked (+1), swaps, when the last was
      const m = (z.mem ??= [0, p.sword.combo, 0, 0, -9, ...tangled(z)]);
      if (first) sfx.cue('ap_tangle');
      const a = can && t > -0.3 ? cut(p, m, 1) : null;
      if (t > z.d || m[0]) return;
      if (a !== null) {
        let b = -1, D = 99;
        for (let i = 0; i < z.n; i++) { const [x, y] = knotAt(z, i), d = Math.hypot(x - p.x, y - p.y) + Math.abs(angDiff(a, toward(x, y))) * 6; if (reaches(a, x, y) && d < D) { D = d; b = i; } }
        if (b >= 0) {
          const [x, y] = knotAt(z, b);
          if (!m[2]) { m[2] = b + 1; sfx.cue('ap_pick'); fx.ring(x, y, 6, 24, 0.2, 0xffffff, 2); }
          else if (m[2] === b + 1) { m[2] = 0; sfx.cue('ap_pick', 0.7, 0.8); }
          else {
            const o = m[2] - 1, [u, v] = knotAt(z, o);
            [m[TM + o], m[TM + b]] = [m[TM + b], m[TM + o]];
            m[2] = 0; m[3]++; m[4] = t;
            sfx.cue('ap_swap'); fx.tracer(u, v, x, y, 0xffffff, 3, 0.18);
            if (!crossed(z, m).some(Boolean)) { m[0] = 1; for (let i = 0; i < z.n; i++) burst(...knotAt(z, i), GREEN, 6); win('다 풀었습니다!', 14); close(z, t, 1); return; }
          }
        }
      }
      if (pass(z.d - 0.03) && here) { for (let i = 0; i < z.n; i++) fx.tracer(...knotAt(z, i), p.x, p.y, 0xff5aa0, 4, 0.2); run.shake(6, true); lose('촉수에 휘감겼습니다'); }
      return;
    }
    case ANTIDOTE: {
      // done, the vial stood on (+1), when the last try was judged, then every vial taken so far
      const m = (z.mem ??= [0, 0, -9]);
      if (first) sfx.cue('ap_vials');
      if (t > z.d || m[0]) return;
      if (pass(-0.29)) m[1] = 0;
      const b = under(z.n, VIAL + 1, (i) => vialAt(z, i)) + 1;
      if (b !== m[1]) {
        m[1] = b;
        const got = m.length - 3, now = m.slice(3 + Math.floor(got / 3) * 3);
        // (each colour is in it only once)
        if (b && t > -0.3 && !now.includes(b - 1)) {
          m.push(b - 1);
          sfx.cue('ap_drip', 1, 0.9 + now.length * 0.14);
          const [x, y] = vialAt(z, b - 1);
          fx.ring(x, y, 5, 22, 0.2, 0xffffff, 2);
          if (now.length === 2) {
            m[2] = t;
            const j = judge(z, m.slice(-3));
            if (j.every((q) => q === 2)) { m[0] = 1; burst(z.x, z.y - 40, GREEN, 18); win('해독제를 완성했습니다!', 15); close(z, t, 1.1); return; }
            sfx.cue('ap_almost', 0.9, 0.85 + j.filter((q) => q === 2).length * 0.15);
          }
        }
      }
      if (pass(z.d - 0.03) && here) { burst(z.x, z.y - 40, 0xb8f04a, 18); fx.ring(z.x, z.y, 10, 130, 0.35, 0xb8f04a, 4); run.shake(6, true); lose('배합이 폭발했습니다'); }
      return;
    }
    case DOSE: {
      // round, bits that are down, the switch stood on (+1), when the round began, rounds measured right, settled
      const m = (z.mem ??= [0, 0, 0, 0, 0, 0]);
      if (first) sfx.cue('ap_dose');
      if (t < 0 || t > z.d) return;
      const r = Math.min(z.n - 1, Math.floor(t / z.v));
      if (r !== m[0]) { m[0] = r; m[1] = 0; m[5] = 0; m[3] = t; sfx.cue('ap_dose', 0.6, 1.1); }
      const b = under(switches(z), SWITCH + 1, (i) => switchAt(z, i)) + 1;
      if (b !== m[2]) {
        m[2] = b;
        if (b && !m[5]) {
          m[1] ^= 1 << (b - 1);
          const w = worth(z, r), sum = w.reduce((s, n, i) => s + (m[1] & (1 << i) ? n : 0), 0), want = wanted(z, r);
          sfx.cue(sum > want ? 'ap_less' : 'ap_switch', 1, 0.8 + (sum / want) * 0.4);
          fx.ring(...switchAt(z, b - 1), 5, 22, 0.2, 0xffffff, 2);
          if (sum === want) { m[5] = 1; m[4]++; burst(z.x, z.y, GREEN, 12); if (m[4] === z.n) win('정확한 용량입니다!', 9); else { say('딱 맞습니다!'); sfx.cue('ap_found'); reward(run, 5); } }
        }
      }
      for (let i = 0; i < z.n; i++) if (pass((i + 1) * z.v - 0.03) && !m[5] && here) { burst(z.x, z.y, RED, 14); fx.tracer(z.x, z.y, p.x, p.y, 0xb8f04a, 5, 0.22); run.shake(5, true); lose('용량이 맞지 않습니다', 0.9); }
      return;
    }
    case FLOOD: {
      // for how long the feet have been in it, last hurt, hits
      const m = (z.mem ??= [0, -9, 0]);
      if (first) sfx.cue('ap_flood');
      if (t < 0 || t > z.d) return;
      const q = tide(z), L = levelOf(q.s);
      if (Math.floor(was / z.v) !== Math.floor(t / z.v)) sfx.cue(L ? 'ap_rise' : 'ap_ebb', 0.9, 0.9 + L * 0.06);
      if (!here || !L) { m[0] = 0; return; }
      const H = heapHigh(z, q.r), i = under(12, HEAP + 2, (j) => heapAt(z, q.r, j));
      // the first moment of every step is still dry for whoever is on the way
      if (i >= 0 && H[i] >= L) { m[0] = Math.max(0, m[0] - dt * 3); }
      else if (p.dashT <= 0) {
        m[0] += dt;
        if (Math.random() < dt * 16) fx.spawn(PK.Mote, p.x + Math.random() * 10 - 5, p.y + 5, 0, -30, 0.4, 0xd8ff7a, { s: 2 });
        if (m[0] > 0.45 && t - m[1] > 0.6) { m[1] = t; m[2]++; sfx.cue('ap_sizzle'); burst(p.x, p.y + 4, 0xb8f04a, 7); smite(z.dmg * 0.5, Math.random() * TAU); }
      }
      if (pass(z.d - 0.05) && !m[2]) win('산을 모두 피했습니다!', 13);
      return;
    }
    case PUDDLE: {
      const m = (z.mem ??= [-9]);
      if (on) { sfx.cue('ap_splat', 0.8); burst(z.x, z.y, 0xb8f04a, 8); fx.ring(z.x, z.y, 5, 26, 0.25, 0xd8ff7a, 2, 0.7); }
      if (t < 0 || t > z.d || !can || t - m[0] < 0.7 || p.dashT > 0) return;
      const R = puddleR(z);
      if (Math.hypot(p.x - z.x, (p.y + 4 - z.y) * 1.3) < R) { m[0] = t; if (smite(on ? z.dmg : z.dmg * 0.5, toward(z.x, z.y))) sfx.cue('ap_sizzle', 0.7); }
      return;
    }
    case SPORE: {
      // where it hangs, gone, sword
      const m = (z.mem ??= [z.x, z.y, 0, p.sword.combo]);
      if (m[2] || t > z.d) return;
      const u = clamp(z.t / Math.max(0.01, z.w), 0, 1);
      if (t < 0) { m[0] = z.x + Math.cos(z.a) * 26 * u; m[1] = z.y + Math.sin(z.a) * 22 * u; m[3] = p.sword.combo; return; }
      const a = can ? cut(p, m, 3) : null, w = toward(m[0], m[1]), d = Math.hypot(m[0] - p.x, m[1] - p.y);
      const go = (hit: boolean) => { m[2] = 1; z.d = Math.min(z.d, t); burst(m[0], m[1], hit ? 0xff8ad0 : 0xffc0e4, hit ? 12 : 6); fx.ring(m[0], m[1], 4, hit ? SPORE_R + 6 : 14, 0.22, 0xff9ad8, 2); sfx.cue('ap_puff', hit ? 0.8 : 0.5, hit ? 0.9 : 1.15); };
      if (reaches(a, m[0], m[1])) return go(false);
      if (can) { m[0] -= Math.cos(w) * SPORE_V * dt; m[1] -= Math.sin(w) * SPORE_V * dt; }
      if (can && d < 9) { go(true); smite(z.dmg, w); return; }
      if (pass(z.d - 0.02)) { go(true); if (can && d < SPORE_R) smite(z.dmg, w); }
      return;
    }
  }
}
