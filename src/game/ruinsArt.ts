// The mutants of World Apocalypse. Each was somebody's plain cube once; what grew out of it is what one knows it by: a fist
// too heavy for its owner, digging claws, a sac of acid, two bodies in one, a tentacle, pods full of spores. They move on
// the same springs as the folk of World Legacy (figures.ts). No faces, no black lines.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, hash2, lerp, mix } from '../engine/math';
import { pulse, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { beat, block, blow, carry, coat, edge, figure, legs, palm, rigOf, rigs, spentPose, stars, type Arm, type Fig, type Pose, type Rig } from './figures';
import { limb } from './mutateArt';
import { FISTS, LASH_L, LASH_T, PAIR, PAIR_L, RUINS, UNDER, lashAt } from './ruins';
import { throwGap } from './woods';

const Q = Math.PI / 2, CORAL = 0xff7a72, CORALD = 0xc84a68, BONE = 0xffeedd, LIME = 0xb8f04a, PINK = 0xff7ab8, VIOLET = 0xb47aff;
type Tone = (n: number) => number;
type P2 = [number, number];
const toned = (look: Look, wink: boolean): Tone => (n) => (look.flash ? mix(n, 0xffffff, 0.85) : look.stun ? mix(n, 0x7a7a88, 0.5) : wink ? mix(n, 0xffffff, 0.42) : n);
/** a lump of the other flesh: flat, lit from above on the left */
const lump = (X: Xf, u: number, v: number, r: number, c: number, q: Tone) => { X.disc(u, v, r + 0.9, edge(q(c))); X.disc(u, v, r, q(c)); if (r > 2) X.disc(u - r * 0.3, v - r * 0.35, r * 0.46, q(mix(c, 0xffffff, 0.35))); };
/** where the skin has turned: one stain of square patches spreading in from a corner, always the same one for the same body */
const patches = (X: Xf, w: number, h: number, id: number, n: number, c: number, q: Tone) => {
  const sx = id & 1 ? 1 : -1, sy = id & 2 ? 1 : -1;
  for (let i = 0; i < n; i++) { const far = i / n, z = 4.4 - far * 2.4, u = sx * (w - z / 2 - far * w * 1.15 * hash2(i, id + 1)), v = sy * (h - z / 2 - far * h * 1.2 * hash2(i, id + 3)); X.q(u - z / 2, v - z / 2, z, z, q(i % 3 === 2 ? mix(c, 0xffffff, 0.3) : c)); }
};
/** what is left of their trousers: whole across, one leg of them torn away */
const rag = (X: Xf, w: number, h: number, c: number, q: Tone) => { X.q(-w, h * 0.36, w * 2, h * 0.64, q(c)); X.q(-w, h * 0.36, w * 2, 1.2, q(mix(c, 0xffffff, 0.4))); X.q(w * 0.3, h * 0.72, w * 0.7, h * 0.28, q(mix(c, 0x1a1430, 0.45))); };

// ---------------- the lesser ones ----------------
/** a fist as big as its owner */
const fist = (s: number): Arm => (X, c) => {
  X.poly2([-7 * s, -4 * s, 1 * s, -7 * s, 11 * s, -7 * s, 14 * s, -3 * s, 14 * s, 4 * s, 10 * s, 7.4 * s, 0, 7 * s, -7 * s, 4 * s], edge(c(CORAL)));
  X.poly2([-6 * s, -3.2 * s, 1.2 * s, -6 * s, 10.6 * s, -6 * s, 13 * s, -2.6 * s, 13 * s, 3.6 * s, 9.6 * s, 6.4 * s, 0.2 * s, 6 * s, -6 * s, 3.2 * s], c(CORAL));
  X.poly2([1.2 * s, -6 * s, 10.6 * s, -6 * s, 12.4 * s, -3 * s, 1 * s, -3.4 * s], c(mix(CORAL, 0xffffff, 0.42)));
  // four knuckles of bone
  for (let i = 0; i < 4; i++) { X.q(11.2 * s, (-5 + i * 2.8) * s, 3.4 * s, 2 * s, edge(c(BONE))); X.q(11.8 * s, (-4.6 + i * 2.8) * s, 2.4 * s, 1.3 * s, c(BONE)); }
  X.q(-1 * s, -1 * s, 9 * s, 1 * s, c(CORALD)); X.q(2 * s, 2 * s, 7 * s, 1 * s, c(CORALD));
};
const shoulder = (X: Xf, w: number, h: number, m: Rig, y0: number, thick: number, c: number, q: Tone) => {
  const s = Math.cos(m.ha) >= 0 ? 1 : -1, from = X.pt(s * w * 0.72, -h * 0.3), to: P2 = [m.x + Math.cos(m.ha) * m.hr, y0 + Math.sin(m.ha) * m.hr * 0.9];
  limb(X.g, from, to, s * -4, thick, thick * 0.8, q(c), 7);
  lump(X, s * w * 0.8, -h * 0.5, thick * 0.72, c, q);
};
const HUSK: Fig = { s: 14, sx: 1, sy: 1.02, a: 0xa8b4cc, b: 0x66708c, h: 0xff9a90, arm: fist(1), len: [6, 22], smear: 0xffd0c0, front: (X, w, h, c, m) => { rag(X, w, h, 0x4a6a8c, c); patches(X, w, h, 3, 6, CORAL, c); shoulder(X, w, h, m, m.y, 6.4, CORAL, c); } };

function lurker(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face, s = Math.cos(F) >= 0 ? 1 : -1;
  if (live && t < UNDER) {
    // only broken paving shows where it is: slabs lift, one after another
    const soon = clamp((t - UNDER + 0.4) / 0.4, 0, 1);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + 1, r = 3 + (i % 4) * 3.4, u = x + Math.cos(a) * r, v = y + 4 + Math.sin(a) * r * 0.62, up = Math.max(0, Math.sin(time * 13 + i * 1.9)) * (2 + soon * 4) + soon * 2, X = new Xf(g, u, v - up, a + Math.sin(time * 9 + i) * 0.25), z = 3.6 - (i % 3) * 0.6;
      g.ellipse(u, v + 2, z + 1, z * 0.6, 0x141226, 0.55, true);
      X.poly2([-z, -z * 0.7, z * 0.8, -z, z, z * 0.6, -z * 0.5, z], 0x585c78); X.poly2([-z + 1, -z * 0.7 + 1, z * 0.7, -z + 1, z - 1, z * 0.4, -z * 0.4, z - 1], i & 1 ? 0x8a90a8 : 0x747a94);
    }
    g.glow(x, y + 3, 24, RUINS.lurker, 0.3 + soon * 0.5);
    return;
  }
  const out = live ? clamp((t - UNDER) / 0.24, 0, 1) : 1, hop = live ? Math.sin(out * Math.PI) * 15 : 0, dig = k;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 10, oa: F, or: 10, low: k * 0.35 - (live ? (1 - out) * 0.25 : 0) }), fast = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), w = 9.5 * (1 + m.sq * 0.6), h = 6 * (1 - m.sq * 0.6), Y = y + 3 - hop - Math.abs(Math.sin(m.walk * 1.5)) * fast * 1.6;
  const X = new Xf(g, x, Y, s > 0 ? m.tilt * 0.8 + dig * 0.3 : Math.PI + m.tilt * 0.8 - dig * 0.3, s);
  legs(X, [-7, -3.4, 3.4, 7], h - 1, 6.4 - Math.max(0, hop * 0.1), 2.8, m, fast + dig * 0.8, 0x5a3c86, q);
  // two spades of bone out in front, going like shears while it digs
  for (const o of [-1, 1]) { const a = 0.5 + o * 0.18 + (k > 0 ? Math.sin(time * 26 + o * 1.6) * 0.5 : Math.sin(m.walk * 1.5 + o) * 0.2 * fast), [u, v] = X.pt(w * 0.7, h * 0.1 + o * 1.4), Z = new Xf(g, u, v, s > 0 ? a : Math.PI - a, s); Z.poly2([-1, -3, 6, -3.6, 12, 0, 6, 2.6, -1, 2.4], edge(q(BONE))); Z.poly2([0, -2.1, 5.8, -2.6, 10.4, 0, 5.6, 1.7, 0, 1.5], q(o < 0 ? mix(BONE, 0x8a6a98, 0.35) : BONE)); }
  block(X, w + 1, h + 1, q(0x8a5ac8), q(0x4a2c78));
  // plates along the back, the last one lit
  for (let i = 0; i < 3; i++) { const u = -w + 2 + i * 6; X.poly2([u - 1, -h + 1, u + 1, -h - 3.6 - i * 0.4, u + 5, -h - 3.6 - i * 0.4, u + 6.6, -h + 1], edge(q(0xd08aff))); X.poly2([u + 0.2, -h + 1, u + 1.6, -h - 2.6 - i * 0.4, u + 4.6, -h - 2.6 - i * 0.4, u + 5.6, -h + 1], q(mix(0xd08aff, 0xffffff, 0.14 + 0.2 * Math.sin(time * 5 - i)))); }
  patches(X, w, h, 11, 5, 0xe8a8ff, q);
}

function spitter(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', full = live ? 0.35 + 0.65 * clamp(e.t / 0.5, 0, 1) * 0.3 : 1 + ease.outQuad(k) * 0.42, F = e.face, s = Math.cos(F) >= 0 ? 1 : -1, m0 = rigs.get(e), p: Pose = k > 0 ? { a: F, ha: Q - s * 1.1, hr: 9, oa: Q + s * 1.1, or: 9, lean: -s * 0.2 * k, low: 0.12 * k } : live ? { a: F, ha: F, hr: 10, oa: F, or: 10, lean: s * 0.34 * Math.exp(-e.t * 6), low: -0.1 } : carry(F, 9, m0?.walk ?? 0);
  const back = (X: Xf, w: number, h: number, c: Tone, m: Rig) => {
    // the sac: it hangs behind and over the shoulders and quivers after the body
    const wob = clamp(m.sqv * 0.5, -2, 2), R = 9 * full, u = -s * w * 0.35 - m.vx * 0.02, v = -h - R * 0.5 + wob;
    X.disc(u, v, R + 1, edge(c(0x86bc34))); X.disc(u, v, R, c(0x9ad63e)); X.disc(u, v + R * 0.16, R * 0.8, c(0x7cb430));
    // what is in it stands at a level, and bubbles
    const lv = v + R * 0.1 + Math.sin(time * 5) * 0.8;
    for (let i = 0; i < 6; i++) { const yy = lv + (i / 6) * (R * 0.72), ww = Math.sqrt(Math.max(0, (R * 0.8) ** 2 - (yy - v - R * 0.16) ** 2)); X.q(u - ww, yy, ww * 2, R * 0.13 + 0.8, c(i ? 0xc8f45a : 0xf0ffb0)); }
    for (let i = 0; i < 3; i++) { const f = (time * 0.9 + i / 3) % 1; X.disc(u + (i - 1) * R * 0.36, lv + R * 0.55 * (1 - f), 1.2 + f, c(0xf0ffb0), 0.9); }
    X.poly2([u - R * 0.62, v - R * 0.42, u - R * 0.36, v - R * 0.68, u - R * 0.2, v - R * 0.56, u - R * 0.5, v - R * 0.24], c(0xffffff));
    X.glow(u, v, R * 2.2, LIME, 0.25 + k * 0.4);
  };
  figure(g, e, x, y, time, { s: 12.5, sx: 1.06, sy: 0.98, a: 0xc4b48c, b: 0x80704e, h: 0xd8caa4, back, front: (X, w, h, c) => { rag(X, w, h, 0x7a4a58, c); patches(X, w, h, 5, 6, 0xa8dc44, c); } }, p, look, grow, wink);
}

function fused(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face;
  const m = rigOf(e, x, y, time, { a: F, ha: F, hr: 0, oa: F, or: 0, low: k * 0.2 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), st = Math.sin(m.walk), hop = Math.abs(st) * 2 * v;
  // blades of bone: out of both ends at once, then out of both sides
  const blades = (a: number, f: number, soon: number) => { if (f <= 0 && soon <= 0) return; for (const o of [0, Math.PI]) { const X = new Xf(g, x, y - 1, a + o), L = 8 + soon * 6 + (PAIR_L - 8) * f; X.poly2([4, -4.4, L * 0.6, -4, L, 0, L * 0.6, 4, 4, 4.4], edge(q(BONE))); X.poly2([4, -3.4, L * 0.6, -3, L - 2, 0, 4, 0], q(0xffffff)); X.poly2([4, 0, L - 2, 0, L * 0.6, 3, 4, 3.4], q(0xb8d8e8)); X.q(6, -0.6, Math.max(0, L * 0.5), 1.2, q(RUINS.fused)); } };
  const f = (T: number) => (live ? (t < T - 0.07 ? 0 : t < T + 0.04 ? ease.outCubic((t - T + 0.07) / 0.11) : 1 - ease.inOutCubic(clamp((t - T - 0.06) / 0.2, 0, 1))) : 0);
  blades(F, f(PAIR[0]), k); blades(F + Q, f(PAIR[1]), live ? clamp((t - PAIR[0]) / 0.4, 0, 1) * (t < PAIR[1] ? 1 : 0) : 0);
  const sh = k > 0 ? Math.sin(time * 40) * k * 0.8 : 0, tug = Math.sin(time * 3 + e.id) * 0.1;
  for (const o of [-1, 1]) {
    const X = new Xf(g, x + o * (6.4 + k * 1.2) + sh * o, y - (o > 0 ? hop : 2 * v - hop) + o * 0.6, m.tilt * 0.7 + o * tug + o * st * 0.08 * v), w = 6.2 * (1 + m.sq * 0.5), h = (o > 0 ? 7.6 : 6.6) * (1 - m.sq);
    X.q(-3.6, h - 1, 3, 4, edge(q(o > 0 ? 0x3c6c8c : 0x9a5a5c))); X.q(0.8, h - 1, 3, 4, edge(q(o > 0 ? 0x3c6c8c : 0x9a5a5c)));
    block(X, w + 1, h + 1, q(o > 0 ? 0x7ac4e0 : 0xf0a88a), q(o > 0 ? 0x3c7a9c : 0xb0605c)); rag(X, w, h, o > 0 ? 0x2c4c78 : 0x7a3a5c, q); patches(X, w, h, 9 + o, 3, PINK, q);
    const pw = new Xf(g, ...X.pt(o * (w + 3), 2 + st * o * 2 * v), 0); palm(pw, 2.4, q(o > 0 ? 0xa0dcf0 : 0xffc4a8));
  }
  // where they have grown together
  const X = new Xf(g, x + sh, y - hop * 0.5, m.tilt * 0.7);
  for (let i = 0; i < 4; i++) lump(X, Math.sin(i * 2 + time * 2) * 1.2, -5.4 + i * 3.4, 2.7 + Math.sin(time * 4 + i) * 0.3, i & 1 ? PINK : 0xf05a9a, q);
}

function tendril(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean) {
  const q = toned(look, wink), live = e.state === 'strike', t = e.t, F = e.state === 'windup' || live ? e.atk : e.face, o = e.id & 1 ? 1 : -1, c = q(0xe85a9c);
  const jerk = e.state === 'chase' ? Math.max(0, Math.sin(e.bob * 0.4 + e.id)) : 0, m = rigOf(e, x, y, time, { a: F, ha: F, hr: 8, oa: F, or: 8, low: k * 0.18 + jerk * 0.14 }), w = 8.6 * (1 + m.sq * 0.7), h = 8 * (1 - m.sq);
  // short ones all round, which pull it along
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4 + Math.sin(time * 2 + i * 2) * 0.16, L = 11 + Math.sin(time * 4 + i * 1.7) * 2 + jerk * 4; limb(g, [x + Math.cos(a) * 5, y + 4 + Math.sin(a) * 3], [x + Math.cos(a) * L, y + 7 + Math.sin(a) * L * 0.55], Math.sin(time * 3 + i) * 3, 3.6, 1.4, q(0xb04088), 5); }
  const a = live ? lashAt(e, t) : k > 0 ? angOf(m, F + o * 1.45, k, F) : F + Math.sin(time * 1.6 + e.id) * 0.7, L = live ? (t < LASH_T ? LASH_L : lerp(LASH_L, 24, ease.inOutCubic(clamp((t - LASH_T) / 0.22, 0, 1)))) : lerp(24, 44, ease.outCubic(k)), root: P2 = [x, y - h * 0.4], tip: P2 = [x + Math.cos(a) * L, y + Math.sin(a) * L * (live ? 1 : 0.8) - (live ? 0 : 6 * (1 - k))];
  const over = Math.sin(a) > -0.1, arm = () => {
    if (live && t < LASH_T) for (let j = 1; j < 9; j++) { const b0 = lashAt(e, t - j * 0.016), b1 = lashAt(e, t - (j - 1) * 0.016), f = 1 - j / 9; g.tri(x + Math.cos(b0) * L * 0.45, y + Math.sin(b0) * L * 0.45, x + Math.cos(b0) * L, y + Math.sin(b0) * L, x + Math.cos(b1) * L, y + Math.sin(b1) * L, 0xffa8d4, 0.34 * f, true); }
    limb(g, root, tip, live ? o * 22 * Math.sin(clamp(t / LASH_T, 0, 1) * Math.PI) : o * (8 + k * 14), 6.4, 2.2, c, 14, live ? 0 : 3, time);
    // a hook of bone at the end of it
    const X = new Xf(g, tip[0], tip[1], a + (live ? o * -0.5 : 0)); X.poly2([-3, -3.4, 5, -2.4, 9, 1.6, 2, 3.2, -3, 3], edge(q(BONE))); X.poly2([-2, -2.4, 4.6, -1.5, 7.4, 1.2, 1.8, 2.2, -2, 2], q(BONE));
  };
  if (!over) arm();
  const X = new Xf(g, x, y, m.tilt * 0.6);
  block(X, w + 1, h + 1, q(0x7a8a9c), q(0x465468)); rag(X, w, h, 0x9a5a3c, q); patches(X, w, h, 21, 7, PINK, q);
  X.poly2([-w, -h * 0.2, -w, -h, w * 0.7, -h, w * 0.2, -h * 0.3, -w * 0.3, 0], q(0xe85a9c)); X.q(-w, -h, w * 1.6, 1.6, q(PINK)); lump(X, -1, -h * 0.72, 5.6, 0xe85a9c, q);
  if (over) arm();
}
const angOf = (_m: Rig, to: number, k: number, from: number) => from + angDiff(from, to) * ease.outCubic(k);

function brood(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const live = e.state === 'strike', F = e.face, s = Math.cos(F) >= 0 ? 1 : -1, m0 = rigs.get(e), shed = live || e.state === 'recover', z = shed ? 0.42 + 0.2 * clamp(e.t, 0, 1) : clamp(0.62 + e.t * (e.state === 'chase' ? 0.12 : 0) + k * 0.6, 0.62, 1.22);
  const p: Pose = k > 0 || live ? { a: 0, ha: -Q - s * 0.8, hr: 10, oa: -Q + s * 0.8, or: 10, low: live ? -0.12 : 0.16 * k } : carry(F, 9, m0?.walk ?? 0);
  const back = (X: Xf, w: number, h: number, c: Tone, m: Rig) => {
    // pods on stalks: they swing after it, fill, and split along the top
    [[-7, 4.6, 0], [7, 4.6, 2], [0, 6.4, 1]].forEach(([u, r, i]) => {
      const sw = clamp(-m.vx * 0.03, -3, 3) + Math.sin(time * 2.4 + i * 2) * 1.2, v = -h - 7 - (i === 1 ? 5 : 0) + clamp(m.sqv * 0.4, -2, 2), R = r * z;
      X.g.beam(...X.pt(u * 0.4, -h + 2), ...X.pt(u + sw, v + R * 0.6), 2.6, c(0x8a5a9c));
      X.disc(u + sw, v, R + 1, edge(c(0xe88ac8))); X.disc(u + sw, v, R, c(0xf2a0d4)); X.poly2([u + sw - R * 0.7, v - R * 0.1, u + sw - R * 0.3, v - R * 0.75, u + sw, v - R * 0.6, u + sw - R * 0.36, v + R * 0.1], c(0xffd8f0));
      const gap = k * 1.6; if (gap > 0.2) { X.poly2([u + sw - gap, v - R, u + sw + gap, v - R, u + sw + 0.4, v + R * 0.3, u + sw - 0.4, v + R * 0.3], c(0x8a2c70)); }
      if (k > 0) X.glow(u + sw, v, R * 2.4, 0xffa0dc, 0.4 * k);
    });
  };
  figure(g, e, x, y, time, { s: 12, sx: 1, sy: 1, a: 0x9ca4d0, b: 0x5a6094, h: 0xb8c0e4, back, front: (X, w, h, c) => { rag(X, w, h, 0x4a4078, c); patches(X, w, h, 15, 7, 0xf2a0d4, c); } }, p, look, grow, wink);
}

/** the lesser mutants */
export function drawMutants(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, look: Look, wink: boolean, grow: number) {
  const F = e.face, live = e.state === 'strike', walk = rigs.get(e)?.walk ?? 0;
  switch (e.type) {
    case 'husk': figure(g, e, x, y, time, HUSK, live ? beat(e.atk, e.t, FISTS, 14, 0.46, 1.1) : k > 0 ? blow(e.atk, 1, k, 0, 14, 1.1) : e.state === 'stun' ? spentPose(F, 13, time) : dragged(F, walk), look, grow, wink); return;
    case 'lurker': return lurker(g, e, x, y, k, time, look, wink);
    case 'spitter': return spitter(g, e, x, y, k, time, look, wink, grow);
    case 'fused': return fused(g, e, x, y, k, time, look, wink);
    case 'tendril': return tendril(g, e, x, y, k, time, look, wink);
    default: return brood(g, e, x, y, k, time, look, wink, grow);
  }
}
/** the fist is too heavy to be carried: it trails behind on the ground */
const dragged = (F: number, w: number): Pose => { const s = Math.cos(F) >= 0 ? 1 : -1; return { a: Q - s * 0.5 + Math.sin(w) * 0.1, ha: Q + s * (0.85 + Math.sin(w) * 0.12), hr: 12, oa: Q - s * (0.95 + Math.sin(w) * 0.35), or: 10, lean: s * 0.1 }; };

// ---------------- the giant: sewn together from whoever was there ----------------
const PIECES: [number, number, number, number, number][] = [[-1, -1, 0.5, 0.56, 0x9ab4b8], [0, -1, 0.5, 0.42, 0xe08a7c], [-1, 0.12, 0.62, 0.44, 0xb88ad8], [0, -0.16, 0.5, 0.58, 0xd8c08c], [0.24, 0.12, 0.38, 0.44, 0x88a8d8]];
const GOLIATH: Fig = {
  s: 44, sx: 1.12, sy: 1, a: 0x9ab4b8, b: 0x586c80, h: 0xff9a90, arm: fist(2.1), len: [12, 46], smear: 0xffc8b8, big: 2.6,
  back: (X, w, h, c, m) => {
    // pipes torn out of a wall somewhere, driven into its back, still steaming
    for (const [u, L, a] of [[-13, 17, -0.24], [3, 22, 0.06], [15, 13, 0.3]] as const) { const Z = new Xf(X.g, ...X.pt(u, -h + 4), a + Math.sin(m.walk) * 0.03); Z.q(-3.6, -L, 7.2, L, edge(c(0x6a7490))); Z.q(-2.6, -L + 1, 5.2, L, c(0x8a96b0)); Z.q(-2.6, -L + 1, 1.8, L, c(0xc4cede)); Z.q(-5, -L - 2, 10, 5, edge(c(0x6a7490))); Z.q(-4, -L - 1, 8, 3, c(0xa8b4c8)); for (let i = 0; i < 3; i++) { const f = (m.clock * 0.8 + i / 3 + u * 0.1) % 1; Z.disc(Math.sin(m.clock * 2 + i) * 3, -L - 4 - f * 16, 2 + f * 4, 0xd8f0a0, 0.34 * (1 - f)); } }
    void w;
  },
  front: (X, w, h, c, m) => {
    for (const [u, v, a, b, col] of PIECES) { X.q(u * w, v * h, a * 2 * w, b * 2 * h, c(col)); X.q(u * w, v * h, a * 2 * w, 1.6, c(mix(col, 0xffffff, 0.4))); }
    // the seams, and the thread across them
    const seams: [number, number, number, number][] = [[0, -1, 0, 1], [-1, 0.12, 1, 0.12], [0, -0.16, 1, -0.16], [0.24, 0.12, 0.24, 1]];
    for (const [a, b, u, v] of seams) { const x0 = a * w, y0 = b * h, x1 = u * w, y1 = v * h, L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / 6), dx = (x1 - x0) / L, dy = (y1 - y0) / L; X.g.beam(...X.pt(x0, y0), ...X.pt(x1, y1), 1.8, c(0x5a3458)); for (let i = 1; i < n; i++) { const p = (i / n) * L, sx = x0 + dx * p, sy = y0 + dy * p, z = 3; X.g.beam(...X.pt(sx - dy * z - dx * 1.2, sy + dx * z - dy * 1.2), ...X.pt(sx + dy * z + dx * 1.2, sy - dx * z + dy * 1.2), 1.4, c(BONE)); } }
    // round the edge again, so that it stays one body
    X.q(-w, -h, 1.4, h * 2, c(0xc8dce0)); X.q(w - 1.8, -h, 1.8, h * 2, c(0x4c5c78)); X.q(-w, h - 1.8, w * 2, 1.8, c(0x4c5c78));
    patches(X, w * 0.9, h * 0.9, 31, 8, CORAL, c);
    shoulder(X, w, h, m, m.y, 15, CORAL, c);
    lump(X, -w * 0.86, -h * 0.72, 5, CORAL, c); lump(X, -w * 0.62, -h * 0.94, 3.4, 0xffa090, c);
  },
};
export const goliath: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), t = e.t, F = e.face, R = 38, open = e.opened, m = rigs.get(e), s = Math.cos(F) >= 0 ? 1 : -1, wink = k > 0.6 && Math.sin(time * 30) > 0.4;
  let p: Pose = { ...dragged(F, m?.walk ?? 0), hr: R - 2, or: 30 };
  if (open) p = { ...spentPose(F, R, time), a: Q };
  else if (e.scene()) p = { a: -Q, ha: -Q + s * 0.7, hr: R, oa: -Q - s * 0.9, or: 32, low: -0.05 };
  else if (k > 0) p = blow(F, 1, k, 0, R);
  // it beats time on the ground while it watches
  else if (live) { const b = Math.max(0, Math.sin(time * 5)) ** 2, thr = throwGap(e) && e.guardCd > throwGap(e) - 0.3; p = thr ? blow(F, 1, 1, clamp((throwGap(e) - e.guardCd) / 0.25, 0, 1), R) : { a: Q - s * 0.2, ha: Q - s * 0.75, hr: R - 2 - b * 12, oa: Q + s, or: 30, low: 0.03 + b * 0.06 }; }
  void t; void hurt;
  figure(g, e, Math.round(x), y, time, GOLIATH, p, look, 1, wink);
  g.glow(x, y - 20, 40, CORAL, 0.08 + pulse(time, 2.2) * 0.1);
  coat(g, e, x, y, 60, 0xff9a7a, time, open);
  if (open) stars(g, x, y - 58, time);
};

// ---------------- the mother: a comb of living cells ----------------
/** one cell: six straight sides, two flat tones, a wall between it and the next */
function cell(g: Gfx, x: number, y: number, r: number, a: number, c: number, rim: number, k: number) {
  const P = (R: number) => Array.from({ length: 6 }, (_, i) => { const b = a + (i / 6) * TAU; return [x + Math.cos(b) * R, y + Math.sin(b) * R]; });
  g.poly(P(r + 1.4).flat(), edge(rim)); g.poly(P(r).flat(), rim);
  const q = P(r - 2);
  g.poly(q.flat(), c); g.poly([...q[2], ...q[3], ...q[4], ...q[5]], mix(c, 0xffffff, 0.24));
  // what it is made of runs across in bands that slide with time
  for (let i = 0; i < 3; i++) { const u = ((k + i / 3) % 1) * 2 - 1, w = Math.sqrt(1 - u * u) * (r - 3.4) * 0.8; g.beam(x - w, y + u * (r - 4), x + w, y + u * (r - 4) - 1, 1.5, mix(c, i & 1 ? 0xffffff : rim, 0.45), 0.8); }
}
export const matron: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const live = e.state === 'strike' && !e.scene(), open = e.opened, m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: open ? 0.14 : k * 0.12 }), q = toned(look, k > 0.6 && Math.sin(time * 30) > 0.4), hot = e.phase ? 1 : 0, turn = time * (live ? 0.5 : 0.22) + (e.id % 7), beatN = pulse(time, live ? 5 : 2.6), Y = y - 3 + (open ? 5 : Math.sin(time * 1.8) * 2);
  const LEAF = hot ? 0xff6a9a : 0xa8dc4a, WALL = hot ? 0xffb0a0 : 0xe8ffa0;
  g.glow(x, Y, 74, LEAF, 0.2 + beatN * 0.12);
  // feelers between the outer cells, trailing after it
  for (let i = 0; i < 6; i++) { const a = turn + ((i + 0.5) / 6) * TAU, L = 35 + Math.sin(time * 3 + i * 2) * 3 - (open ? 6 : 0); limb(g, [x + Math.cos(a) * 14, Y + Math.sin(a) * 14], [x + Math.cos(a) * L - m.vx * 0.05, Y + Math.sin(a) * L - m.vy * 0.05 + (open ? 5 : 0)], Math.sin(time * 2.4 + i) * 6, 5, 1.6, q(PINK), 7, 1.6, time + i); }
  // six cells round the seventh: as it is worn down they go out one by one
  const gone = Math.floor(hurt * 5.4);
  for (let i = 0; i < 6; i++) {
    const a = turn + (i / 6) * TAU, D = 24 * (1 + m.sq * 0.4) + k * 3 + (open ? 3 : 0) + Math.sin(time * 2.6 + i * 1.05) * 1.1, dead = i < gone, r = 12.5 + Math.sin(time * 2.6 + i * 1.05) * 0.8;
    cell(g, x + Math.cos(a) * D, Y + Math.sin(a) * D, dead ? 11 : r, turn + Q / 3, q(dead ? 0x5a4a6c : i & 1 ? LEAF : VIOLET), q(dead ? 0x7a6a8c : WALL), dead ? 0.2 : time * 0.35 + i * 0.4);
  }
  cell(g, x, Y, 16 + beatN * 1.4 + k * 2, turn + Q / 3, q(mix(PINK, 0xffffff, k * 0.5)), q(WALL), time * 0.45);
  coat(g, e, x, y, 58, hot ? 0xff8ab0 : 0xc8f07a, time, open);
  if (open) stars(g, x, y - 50, time);
};
