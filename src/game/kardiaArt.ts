// What the heart looks like: in its cage, hung on the arteries it broke out of the floor; in the body those arteries wove for
// it, four arms and a breast of bare ribs that open on it; and at the last as light, with the heart itself a small sun in it.
// No face at any time: where a head would be there is what is left of the cage.
import { glide, poseKey, soft } from './supple';
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, mix } from '../engine/math';
import { doing, type P2 } from './blows';
import type { Body } from './boss';
import type { Enemy } from './enemies';
import { coat, rigOf, stars } from './figures';
import { BEAM, BEATS, BLINK, FIST, JET, MAW, NOVA, SCYTHE, SPEAR, SPLIT, turnAt } from './fission';
import { BIRTH, FALL, FLAT, GONE, HUSH, LASTS, LIGHT, OPENS, PLANTS, RISES, SHIFT, SLAMS, STANDS, WEAVE, depthAt } from './kardia';
import { BONE as OS, Flesh, MEAT, METAL, along, girth, mass } from './flesh';
import { curve, line, sideOf, toned, type Tone } from './ruinsBoss';
import { thump } from './thump';

const Q = Math.PI / 2;
interface Pal { flesh: number; dark: number; bone: number; steel: number; steelD: number; lit: number; core: number; heart: number; heartL: number; heartD: number }
const RAW: Pal = { flesh: 0xc83a56, dark: 0x8a2450, bone: 0xf4e4cc, steel: 0x8e9ac4, steelD: 0x5a6694, lit: 0xff9a7a, core: 0xffe0a0, heart: 0xe83c58, heartL: 0xff8a92, heartD: 0xa01e54 };
const PURE: Pal = { flesh: 0x56b4f0, dark: 0x2a62d0, bone: 0xe4f6ff, steel: 0xffb060, steelD: 0xe07040, lit: 0xffffff, core: 0xffffff, heart: 0xff6a4a, heartL: 0xffe090, heartD: 0xe03a50 };
const blend = (f: number): Pal => { const o = {} as Pal; for (const k in RAW) o[k as keyof Pal] = mix(RAW[k as keyof Pal], PURE[k as keyof Pal], f); return o; };

const frame = (x: number, y: number, a: number, s = 1, fy = 1) => { const c = Math.cos(a), n = Math.sin(a); return (u: number, v: number): P2 => [x + (u * c - v * fy * n) * s, y + (u * n + v * fy * c) * s]; };
/** the heart itself: four chambers wound round each other, the great vessels torn off short at the top, a tear of light down it */
function heart(F: Flesh, x: number, y: number, s: number, a: number, b: number, P: Pal, open = 0, over = 1) {
  const O = frame(x, y, a, s), m = { m: MEAT, k: 5 * s, over };
  // vessels: each forks, and ends in a ragged mouth
  for (const [u, v, u1, v1, w] of [[-7, -9, -14, -25, 4.4], [2, -11, 1, -31, 5.6], [9, -10, 17, -23, 4]] as const) { F.tube([O(u, v), O((u + u1) / 2 - 1, (v + v1) / 2), O(u1, v1)], [w * 1.2 * s, w * 0.86 * s, w * s], [P.heartD, P.heart], { ...m, k: 5 * s }); F.blob(...O(u1, v1), w * 0.66 * s, w * 0.5 * s, a, mix(P.dark, 0x180a24, 0.5), { k: 0.8, over: 1, round: 0.3 }); }
  F.blob(...O(-6, -5), 12 * s, 11.4 * s, a - 0.3, P.heart, m); F.blob(...O(8, -4), 11 * s, 11 * s, a + 0.4, mix(P.heart, P.heartD, 0.5), { ...m, k: 4 * s, over: over * 0.5 });
  F.blob(...O(-2, 8), 13.6 * s, 14 * s, a + 0.2, P.heart, { ...m, k: 6 * s, over: over * 0.5 }); F.tube([O(1, 6), O(2, 16), O(0, 25)], [11 * s, 8 * s, 2.4 * s], [P.heart, P.heartD], { ...m, k: 7 * s, over: 0 });
  F.paint([O(-12, -9), O(-8, -11)], [4 * s, 3 * s], P.heartL, 0.6); F.paint([O(-12, 4), O(-9, 10)], [3 * s, 2.4 * s], P.heartL, 0.4);
  // what feeds it lies over it
  for (const V of [[-1, -10, -4, -2, -10, 3, -12, 10], [-4, -2, -2, 6, -6, 13], [9, -9, 10, 0, 6, 8, 7, 14], [10, 0, 15, 3]]) { const L: P2[] = []; for (let i = 0; i < V.length; i += 2) L.push(O(V[i], V[i + 1])); F.vein(L, L.map((_, i) => (1.7 - i * 0.34) * s), mix(P.dark, P.heartL, 0.35 + b * 0.4), 0.85); }
  F.gash([O(3, -12), O(1, -5), O(4, 1), O(1, 8), O(2, 15), O(0, 21)], [0.4, 1.3 + b * 0.8 + open * 4, 1.5 + b + open * 5, 1.4 + b + open * 5, 1 + b * 0.6 + open * 3, 0.4].map((n) => n * s), P.core, 2.6 * s, 1, P.lit);
}
const heartGlow = (g: Gfx, x: number, y: number, s: number, b: number, P: Pal, open = 0, glow = 1) => { g.glow(x, y, 46 * s, P.heart, (0.26 + 0.34 * b) * glow); if (open > 0.3) g.glow(x, y, 60 * s * open, P.core, open * glow); };
/** a plate off the pressure vessel, bitten into by what has grown round it */
function plate(F: Flesh, x: number, y: number, a: number, w: number, h: number, P: Pal, over = 1) {
  F.slab(x, y, a, [-w, -h + 2, -w + 4, -h, w * 0.2, -h - 1, w - 4, -h, w, -h + 2, w - 2, h, -w + 2, h], P.steel, { m: METAL, k: 2.4, over, bev: 3, rd: 1 }); const O = frame(x, y, a);
  for (let u = -w + 5; u < w - 3; u += 9) { F.spot(...O(u, -h * 0.3), 1.4, P.steelD, 1); F.paint([O(u, h - 1.4), O(u + 3, h - 1.4)], [1.1, 1.1], P === RAW ? 0xffc040 : P.core, 0.8); }
}
/** hands follow after: every body keeps its own four, so an arm never jumps to where it is wanted */
interface Hand { x: number; y: number; a: number }
const HANDS = new WeakMap<Enemy, { t: number; h: Hand[] }>();
function follow(e: Enemy, time: number, want: Hand[], stiff: number[]) {
  let m = HANDS.get(e); const dt = m ? clamp(time - m.t, 0, 0.1) : 0;
  if (!m || time - m.t > 0.4 || time < m.t) { m = { t: time, h: want.map((w) => ({ ...w })) }; HANDS.set(e, m); return m.h; }
  m.t = time; m.h.forEach((h, i) => { const f = 1 - Math.exp(-dt * stiff[i]), w = want[i]; h.x += (w.x - h.x) * f; h.y += (w.y - h.y) * f; h.a += angDiff(h.a, w.a) * f; });
  return m.h;
}
/** a rib as long as a tree, and the blade it ends in: gripped at 0, 0, the edge towards way */
function scythe(g: Gfx, x: number, y: number, a: number, L: number, way: number, q: Tone, P: Pal, glow: number) {
  const X = new Xf(g, x, y, a, way), n = 7, pt = (i: number): P2 => X.pt(lerp(-26, L - 8, i / n), Math.sin((i / n) * Math.PI) * -5);
  g.glowLine(...X.pt(L - 40, 0), ...X.pt(L, 0), 34, P.lit, 0.4 + glow * 0.5);
  const O = (u: number, v: number): P2 => X.pt(u, v);
  mass(g, q, (F) => {
    F.tube(Array.from({ length: n + 1 }, (_, i) => pt(i)), Array.from({ length: n + 1 }, (_, i) => 3.8 + (i % 2) * 0.9), [mix(P.flesh, P.bone, 0.5), P.bone], { m: OS, k: 3 });
    F.tube([O(L - 12, -3), O(L - 3, 5), O(L - 8, 22), O(L - 19, 38), O(L - 40, 52)], [6, 8, 7.4, 5, 0.5], P.bone, { m: OS, k: 4 }); F.tube([O(L - 8, -4), O(L + 6, -13)], [4.4, 0.5], P.bone, { m: OS, k: 4 }); F.tube([O(L - 18, 36), O(L - 14, 46)], [3, 0.4], P.bone, { m: OS, k: 3 });
    F.paint([O(L - 12, 9), O(L - 16, 22), O(L - 27, 38), O(L - 38, 50)], [1.4, 1.6, 1.5, 0.8], mix(0xffffff, P.lit, 0.4), 0.95);
    // it is still held together by what it was torn out of
    for (const u of [8, 24, L - 20]) F.tube([O(u, -6), O(u + 3, 0), O(u + 9, 5)], [2.4, 3, 1.4], P.flesh, { m: MEAT, k: 2, over: 0.9, root: 0.5 }); F.tube([O(L - 24, 0), O(L - 10, 4), O(L - 6, 14)], [3, 3.4, 0.6], P.flesh, { m: MEAT, k: 3, over: 0.8, root: 1 });
  }, { rim: P.lit });
}
function claw(F: Flesh, x: number, y: number, a: number, s: number, shut: number, P: Pal, pure: number) {
  const O = frame(x, y, a, s, Math.cos(a) >= 0 ? 1 : -1); F.blob(...O(0, 0), 11 * s, 9.6 * s, a, P.flesh, { m: MEAT, k: 5 * s });
  for (let i = 3; i >= 0; i--) { const v = -7.6 + i * 5, L = lerp(21 + pure * 9 - Math.abs(i - 1) * 2, 8, shut), sp = (i - 1.5) * lerp(2.4, 0, shut); F.tube([O(3, v), O(8 + L * 0.35, v + sp - 1.4), O(9 + L, v + sp + 2 + shut * 3)], [3.8 * s, 2.8 * s, 0.4], [mix(P.flesh, P.bone, 0.3), P.bone], { m: OS, k: 2.4, over: 0.8, root: 5 }); }
  F.tube([O(-4, 7), O(4, 12), O(12 - shut * 3, 12 - shut * 3)], [4 * s, 3 * s, 0.4], [P.flesh, P.bone], { m: OS, k: 3 });
}

/** an arm that ends in a hook of bone: out of b, over m, down on t, the hook pointing along z */
export interface Hook { b: P2; m: P2; t: P2; z: number; s: number; w: number }
function hook(F: Flesh, { b, m, t, z, s, w }: Hook, P: Pal, time: number, i: number) {
  const L: P2[] = []; for (let j = 0; j <= 9; j++) { const u = j / 9, v = 1 - u, n = Math.sin(u * 6 - time * 5 + i) * 1.2 * u * v * 4; L.push([v * v * b[0] + 2 * u * v * m[0] + u * u * t[0] + n, v * v * b[1] + 2 * u * v * m[1] + u * u * t[1]]); }
  const d = Math.cos(z) >= 0 ? 1 : -1; F.tube(L, girth(9, 8, 5, 3.8, 4.4).map((n) => n * s * w), [P.dark, P.flesh], { m: MEAT, k: 6 * s });
  F.tube([t, [t[0] + Math.cos(z) * 9 * s, t[1] + Math.sin(z) * 9 * s], [t[0] + Math.cos(z + d * 0.5) * 20 * s, t[1] + Math.sin(z + d * 0.5) * 20 * s]], [4.4 * s * w, 3.2 * s * w, 0.4], [P.flesh, P.bone], { m: OS, k: 3 });
}
export function hooks(g: Gfx, H: Hook[], time: number, dim = 0) { mass(g, (n) => mix(n, 0x1a0820, dim), (F) => H.forEach((h, i) => hook(F, h, RAW, time, i)), { rim: 0xff90b0 }); }

/** the cage: act one, and what bursts at the start of act two */
function caged(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, q: Tone, o: { grow: number; brk: number; beat: number; open: boolean; hurt: number; up?: { deep: number; legs: number; lamp: number; hold: number[]; rear: number; out: number; slam: number } }) {
  const P = RAW, U = o.up, ox = x, oy = y; if (U) y += U.deep;
  const live = e.state === 'strike' && !e.scene(), A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, c = A ? Math.cos(A.a) : 0, n = A ? Math.sin(A.a) : 0, { grow, brk, beat } = o;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: o.open ? 0.24 : k * 0.12 }), sway = Math.sin(time * 1.7) * 0.03 + m.tilt * 0.5 + (o.open ? 0.12 : 0), squeeze = A?.k === BEATS ? (T < 0 ? K * 0.24 : -0.22 * Math.exp(-T * 9)) : A?.k === JET ? (T < 0 ? -0.14 * K + 0.03 * Math.sin(time * 40) * K : 0.12) : 0;
  const cx = x, cy = y - 20 - Math.sin(time * 2.2) * 1.6 + m.sq * 18 + (1 - grow) * 30 + (o.open ? 6 : 0), X = new Xf(g, cx, cy, sway), hs = (1.06 + beat * 0.1 + squeeze) * grow, W = 27 * (1 + Math.max(0, squeeze) * 0.7) * grow, H = 31 * grow;
  if (!U || U.deep < 2) g.ellipse(x, y + 26, 40 * grow, 12 * grow, 0x140616, 0.45, true); g.glow(cx, cy, 80 * grow, P.heart, (0.24 + 0.16 * beat) * (U ? U.lamp : 1));
  // coming up: only what is above the near edge of the shaft shows
  const cut = U && U.deep > 0 ? Array.from({ length: 34 }, (_, i) => { const u = -51 + i * 3, r = 50; return g.keep(ox + u, oy + 8 + 31 * Math.sqrt(Math.max(0, 1 - ((u + 1.5) / r) ** 2)), 3, 170); }) : null;
  const at = (u: number, v: number) => X.pt(u * grow, v * grow), G = (n: number) => n * grow;
  // the bars: bent out by what beats behind them, and overgrown
  const bar = (F: Flesh, u: number, bulge: number, w: number, C: number, over: number) => { const j = brk * (u < 0 ? -1 : 1) * 40, n = Math.sin(u * 9) * 2, p: P2[] = [X.pt(u * W * 0.72 + j * 0.6, -H + 2), X.pt(u * W * bulge * 0.94 + j + n, -H * 0.4), X.pt(u * W * bulge + j - n, H * 0.3), X.pt(u * W * 0.72 + j * 0.7, H - 2)]; F.tube(p, [w * 0.6, w * 0.5, w * 0.5, w * 0.6], C, { m: METAL, k: 1.6, over, root: 0.5 }); };
  // four more, free, that do its hitting: they rear when it is about to. Climbing, each has hold of the edge of the shaft
  const free = (F: Flesh, tip = false) => {
    for (let i = 0; i < 4; i++) {
      const d = i & 1 ? 1 : -1, hi = i > 1 ? 1 : 0, up = U ? U.rear : A?.k === SPEAR ? (T < -0.08 ? K : -0.6) : k * 0.7, a0 = -Q + d * (0.75 + hi * 0.55 - up * 0.42) + Math.sin(time * 1.9 + i * 1.7) * 0.12, L = (52 - hi * 8 + up * 9) * grow, b = at(d * 17, -20 + hi * 18);
      let t: P2 = [b[0] + Math.cos(a0) * L, b[1] + Math.sin(a0) * L - (up < 0 ? up * 24 : 0)], bend = d * (13 + Math.sin(time * 2.3 + i) * 4), z = Math.atan2(t[1] - b[1], t[0] - b[0]) + d * 0.7, w = 1;
      if (U) {
        const f = U.hold[i], E: P2 = hi ? [ox + d * 58, oy + 4] : [ox + d * 40, oy + 33], S: P2 = hi ? [ox + d * 74, oy + 16] : [ox + d * 46, oy + 44], n = U.slam;
        if (f < 0) continue;
        w = Math.min(1, f * 3); b[1] = Math.min(b[1], oy + 14);
        // over the edge from below, then flat on it
        if (U.deep > 0 || f < 1) { const e2 = ease.outCubic(clamp(f, 0, 1)); t = [lerp(ox + d * 26, E[0], e2), lerp(oy + 12, E[1], e2) - Math.sin(e2 * Math.PI) * 30]; bend = -d * lerp(20, 13, e2); z = lerp(-Q, Q - d * 0.35, e2); }
        const l = U.deep > 0 ? 0 : clamp(U.out, 0, 1);
        if (U.deep <= 0 && f >= 1) { const r: P2 = [b[0] + Math.cos(a0) * L, b[1] + Math.sin(a0) * L], u = l; t = [lerp(E[0], r[0], u), lerp(E[1], r[1], u)]; bend = lerp(-d * 13, d * 13, u); z = lerp(Q - d * 0.35, Math.atan2(r[1] - b[1], r[0] - b[0]) + d * 0.7, u); }
        if (n > 0) { t = [lerp(t[0], S[0], n), lerp(t[1], S[1], n)]; bend = lerp(bend, -d * 22, n); z = lerp(z, Q - d * 0.5, n); }
      }
      const o = tip ? 5 : 0; F.tube(along(b, t, bend, 9, 1.4, time).slice(o), girth(9, 8, 4.4, 3.4, 4).slice(o).map((n) => G(n) * w), [P.dark, P.flesh], { m: MEAT, k: G(8) }); F.tube([t, [t[0] + Math.cos(z) * G(9), t[1] + Math.sin(z) * G(9)], [t[0] + Math.cos(z + d * 0.4) * G(20), t[1] + Math.sin(z + d * 0.4) * G(20)]], [G(4) * w, G(3) * w, 0.4], [P.flesh, P.bone], { m: OS, k: 3 });
    }
  };
  mass(g, q, (F) => {
    // it hangs on arteries: down into the floor, where they feel their way
    for (let i = 0; i < 7; i++) { const u = (i - 3) / 3, ph = time * 2.4 + i * 1.8 + m.walk * 0.6, lash = A?.k === SPEAR && T > -0.14 && T < 0.16 ? 1 : 0, f: P2 = [x + u * (54 * (U ? 0.25 + 0.75 * U.legs : 1)) * grow - m.vx * 0.12 + Math.sin(ph) * 5, y + 25 - Math.abs(u) * 7 + Math.cos(ph) * 2 + lash * 6], L = along(at(u * 15, 20), f, (i < 3 ? 1 : -1) * (9 + 3 * Math.sin(ph * 0.7)), 9, 1, time); L.push([f[0] + Math.sign(u || 1) * G(6), f[1] + 1]); F.tube(L, girth(10, 8 - Math.abs(u) * 2, 4.6, 3.6, 0.6).map(G), [i % 2 ? P.flesh : P.dark, i % 2 ? P.dark : P.flesh], { m: MEAT, k: G(7) }); }
    free(F);
    if (brk < 0.9) for (const u of [-0.5, 0, 0.5]) bar(F, u, 1, 4 * grow, P.steelD, 0);
    // a net of it, grown through the back of the cage
    F.blob(...at(0, -1), G(25), G(28), sway, mix(P.dark, 0x180a24, 0.35), { m: MEAT, k: 8 });
    heart(F, ...at(0, -1), hs, sway + 0.12 + Math.sin(time * 1.3) * 0.04, beat, P, brk);
    if (A?.k === JET) { // its great vessel comes round between the bars and points
      const a = T < 0 ? A.a : turnAt(A), r = (T < 0 ? 18 + 8 * K : 25), t: P2 = [x + Math.cos(a) * r, y + Math.sin(a) * r - 4]; F.tube(along(at(2, -22), t, Math.cos(a) >= 0 ? 12 : -12, 8, 0.6, time), girth(8, 5, 5.4 + 1.5 * K, 8 + 2 * K), [P.heartD, P.heart], { m: MEAT, k: 4, over: 1, root: 4 }); F.blob(t[0] + Math.cos(a) * 5, t[1] + Math.sin(a) * 5, 3, 6, a, mix(P.dark, 0x180a24, 0.4), { k: 0.8, over: 1, round: 0.3 }); }
    if (brk < 0.9) for (const u of [-1, 1, -0.28, 0.34]) bar(F, u, Math.abs(u) === 1 ? 1.16 : 1.06, (Math.abs(u) === 1 ? 6.4 : 4.8) * grow, P.steel, 1);
    if (brk < 1) { const t = X.pt(0, -H - brk * 60), a = sway + brk * 0.9, O = frame(t[0], t[1], a, grow); F.tube([O(0, -3), O(0, -12)], [G(11), G(8)], P.steelD, { m: METAL, k: 2 }); plate(F, t[0], t[1], a, G(25), G(6), P); }
    { const t = X.pt(0, H + brk * 14); plate(F, t[0], t[1], sway - brk * 0.3, G(25), G(6), P); }
    // and it has begun to climb the bars
    if (brk < 0.5) for (const [u, v, u1, v1, b] of [[-22, 27, -29, 2, 5], [-29, 4, -20, -18, -4], [24, 26, 30, 6, -6], [16, 28, 8, 10, 4], [22, -26, 30, -10, 4], [-8, 28, -10, 14, -3]] as const) F.tube(along(at(u, v), at(u1, v1), b, 6), girth(6, 4.6, 2.6, 0.6).map(G), [P.flesh, mix(P.flesh, P.heartL, 0.3)], { m: MEAT, k: 3, over: 1, root: 0.5 });
    const cut = Math.floor(o.hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-9, -4], [8, 3], [-4, 10], [10, -8], [2, -10]][i]; F.gash([at(u - 5, w - 3), at(u, w), at(u + 5, w + 4)], [0.4, 2, 0.4], P.core, 2, 1, P.lit); }
  }, { rim: 0xff90b0 }, { e, key: poseKey(e, A, 0), t: time, x, y });
  heartGlow(g, ...at(0, -1), hs, beat, P, brk, U ? U.lamp : 1);
  if (cut) for (const k of cut) g.lay(k);
  // the ends of its arms lie on this side of the edge
  if (cut) mass(g, q, (F) => free(F, true), { rim: 0xff90b0 });
  void c; void n;
}

/** the body its arteries wove, and what is left of it when all of that has burnt off */
function titan(g: Gfx, e: Enemy, x: number, y: number, k: number, time: number, q: Tone, o: { grow: number; pure: number; beat: number; open: boolean; hurt: number; kneel: number; arms: number; crack: number }) {
  const { grow, pure, beat } = o, P = blend(pure), live = e.state === 'strike' && !e.scene(), A = live ? doing(e, time) : null, T = A ? A.t - A.w : 0, K = A ? clamp(A.t / A.w, 0, 1) : 0, side = sideOf(e, Math.cos(e.face) >= 0 ? 1 : -1, time), s = side >= 0 ? 1 : -1;
  const m = rigOf(e, x, y, time, { a: 0, ha: 0, hr: 0, oa: 0, or: 0, low: o.open ? 0.26 : k * 0.12 }), v = clamp(Math.hypot(m.vx, m.vy) / 60, 0, 1), hover = pure * (8 + Math.sin(time * 2) * 3) * (1 - o.kneel), down = o.kneel * 12;
  let lean = m.tilt * 0.6 + Math.sin(time * 1.5) * 0.02 + (o.open ? side * 0.16 : 0);
  // where the four hands are: two above, two below. On the way to hit something they are where it is
  const X0 = x, Y0 = y - 40 - hover + down + m.sq * 20 + soft(e, 'sag', o.open ? 8 : 0, time) + (1 - grow) * 34, br = Math.sin(time * 2.1) * 2;
  const rest = (i: number): Hand => { const d = i & 1 ? 1 : -1, lo = i > 1, w = Math.sin(m.walk + (lo ? 1.6 : 0)) * 5 * v; 
    // down: on two fists, the other two held to the wound. Up: all four thrown wide, none level with another
    if (o.open || o.kneel) return lo ? { x: X0 + d * 9 + side * 5, y: Y0 + 20 + d * 5, a: d > 0 ? Math.PI - 0.5 : 0.5 } : { x: X0 + d * 60, y: y + 13 + d * 3, a: Q - d * 0.35 };
    const up = lo ? 0 : d > 0 ? 1 : 0.35, j = Math.sin(time * 1.3 + i * 1.9) * 3; return { x: X0 + d * ((lo ? 62 : 58) + k * 8 - (lo && d < 0 ? 8 : 0)) + w, y: Y0 + (lo ? (d > 0 ? 14 : 30) : lerp(-14, -40, up)) + j + (lo ? -br : br) - k * (lo ? 4 : 16) - pure * 6, a: lo ? (d > 0 ? 0.35 : Math.PI - 0.75) : -Q + d * lerp(1.15, 0.6, up) }; };
  const W = [0, 1, 2, 3].map(rest), st = [13, 13, 12, 12], fist = [0.4 + k * 0.4, 0.4 + k * 0.4, 0.5, 0.5]; let sc: [number, number, number, number, number] | null = null, open = clamp(k * 0.2, 0, 0.3);
  if (A?.k === FIST) {
    const four = A.n === 4, list = four ? [0, 1, 2, 3] : [[0, 1, 2, 3][(A.n + (s > 0 ? 1 : 0)) % 2 + (A.n > 1 ? 2 : 0)]], up = clamp(K * 1.6, 0, 1), f = T < -0.1 ? 0 : clamp((T + 0.1) / 0.1, 0, 1) ** 2;
    for (const i of list) { const d = i & 1 ? 1 : -1, ox = four ? (i & 1 ? 20 : -20) : 0, oy = four ? (i > 1 ? 12 : -8) : 0; W[i] = { x: lerp(lerp(X0 + d * 34, A.x, 0.42), A.x + ox, f), y: lerp(Y0 - 62 * up - (i > 1 ? 0 : 8), A.y + oy - 6, f), a: lerp(-Q, Q, f) }; st[i] = f > 0 ? 90 : 17; fist[i] = 1; }
    lean += Math.cos(A.a) * (f ? 0.16 : -0.08 * up);
  } else if (A?.k === MAW) { open = T < -0.09 ? ease.outCubic(K) : 1 - clamp((T + 0.09) / 0.09, 0, 1); const c = Math.cos(A.a), n = Math.sin(A.a), f = T < -0.09 ? 0 : 1; for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1, r = i > 1 ? 40 : 58; W[i] = { x: X0 + c * lerp(8, 44, f) - n * d * lerp(r, 10, f), y: Y0 + 14 + n * lerp(8, 40, f) + c * d * lerp(r, 10, f) * 0.7, a: A.a + d * lerp(-0.7, 0.2, f) }; st[i] = f ? 70 : 14; fist[i] = 0; } lean += c * (f ? 0.2 : -0.12 * K); }
  else if (A?.k === SCYTHE || A?.k === SPLIT) {
    const cut = A.k === SPLIT, g0 = cut ? s : Math.sign(A.n), a = cut ? (T < -0.1 ? -Q - Math.cos(A.a) * 0.6 * K : lerp(-Q, 0, 0)) : T < 0 ? A.a - g0 * 0.5 * ease.outCubic(K) : turnAt(A) + g0 * 0.35 * clamp((T - A.d) / 0.2, 0, 1), f = cut ? clamp((T + 0.1) / 0.1, 0, 1) ** 2 : 0, aim = cut ? (T < -0.1 ? a : -Q + angDiff(-Q, A.a) * f) : a, r = 22, gx = X0 + Math.cos(aim) * r, gy = lerp(Y0 + 12, y - 8, cut ? f : 0.5) + Math.sin(aim) * r * 0.8, L = cut ? lerp(96, 118, f) : A.v - r - 4;
    sc = [gx, gy, aim, L, g0]; const H = (u: number): P2 => [gx + Math.cos(aim) * u, gy + Math.sin(aim) * u]; const at = g0 > 0 ? [30, 4, 46, -14] : [4, 30, -14, 46]; for (let i = 0; i < 4; i++) { const [hx, hy] = H(at[i]); W[i] = { x: hx, y: hy, a: aim + Q * g0 }; st[i] = 60; fist[i] = 1; } lean += Math.cos(aim) * 0.12; open = 0.12;
  } else if (A?.k === BLINK) { const f = clamp((T + 0.06) / 0.1, 0, 1); for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1, b = A.a + (T < -0.06 ? d * (2.2 + (i > 1 ? 0.5 : 0)) : d * lerp(2, -0.5 - (i > 1 ? 0.4 : 0), f)); W[i] = { x: X0 + Math.cos(b) * 56, y: Y0 + 12 + Math.sin(b) * 44, a: b + (T < -0.06 ? 0 : d * -0.6) }; st[i] = T < -0.06 ? 18 : 80; fist[i] = 0; } lean += Math.cos(A.a) * (f ? 0.4 : -0.2 * K); }
  else if (A?.k === NOVA) { const f = T < 0 ? ease.inOutSine(K) : 0, go = T < 0 ? 0 : 1; for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1; W[i] = go ? { x: X0 + d * (i > 1 ? 62 : 74), y: Y0 + (i > 1 ? 30 : -26), a: d > 0 ? (i > 1 ? 0.4 : -0.6) : Math.PI - (i > 1 ? 0.4 : -0.6) } : { x: X0 + d * lerp(52, 24, f), y: Y0 + (i > 1 ? 30 : 2) + 12 * f, a: d > 0 ? Math.PI : 0 }; st[i] = go ? 60 : 9; fist[i] = go ? 0 : 0.3; } open = go; }
  else if (A?.k === BEAM) { open = T < 0 ? K : 1 - clamp((T - A.d) / 0.2, 0, 1); for (let i = 0; i < 4; i++) { const d = i & 1 ? 1 : -1; W[i] = { x: X0 + d * (i > 1 ? 40 : 50) + (T > 0 ? Math.sin(time * 60 + i) * 1.4 : 0), y: Y0 + (i > 1 ? 34 : -20) - 10 * open, a: d > 0 ? -0.9 : Math.PI + 0.9 }; st[i] = 14; fist[i] = 0.1; } lean += -Math.cos(T < 0 ? A.a : turnAt(A)) * 0.1; }
  else if (A?.k === BEATS) { open = T < 0 ? 0.5 * K : 0.7 * Math.exp(-T * 6); }
  if (e.state === 'chase' || e.state === 'windup') for (const i of [0, 1, 2, 3]) st[i] = 11;
  const key = poseKey(e, A, 0); lean = glide(e, 'lean', key, time, [lean * 60])[0] / 60; open = clamp(glide(e, 'ribs', key, time, [open * 50])[0] / 50, 0, 1.2);
  const H = follow(e, time, W, st), X = new Xf(g, X0, Y0, lean), S = (p: number[]) => p.map((n) => n * grow), hue = mix(0xff5a6a, 0x8ae8ff, pure);
  g.ellipse(x, y + 24, 44 * grow, 13 * grow, 0x140616, 0.45, true); g.glow(X0, Y0 + 8, 100 * grow, hue, 0.1 + 0.08 * beat);
  // behind it, once it is light: what is left of the vessel's rim, broken in three
  if (pure > 0.1 && o.arms > 0.2) for (let i = 0; i < 3; i++) { const a = time * 0.35 + i * (TAU / 3), r = 58 + i * 3; g.arc(X0, Y0 - 6, r, 7 * pure, a, a + 1.5, line(q(P.steel)), pure); g.arc(X0, Y0 - 6, r, 4.4 * pure, a + 0.03, a + 1.47, q(P.steel), pure); g.arc(X0, Y0 - 6, r + 1, 1.4, a + 0.03, a + 1.47, 0xfff4d0, pure); }
  const at = (u: number, v: number) => X.pt(u * grow, v * grow), G = (n: number) => n * grow, near = 1;
  const arm = (F: Flesh, i: number, over: number) => {
    const d = i & 1 ? 1 : -1, lo = i > 1, gone = clamp(o.arms * 4 - (3 - i), 0, 1); if (gone <= 0.02) return;
    const h = H[i], b = at(d * (lo ? 21 : 29), lo ? 9 : -17), t: P2 = [lerp(b[0], h.x, grow * gone), lerp(b[1], h.y, grow * gone)], D = Math.hypot(t[0] - b[0], t[1] - b[1]), bend = d * (Math.max(6, 34 - D * 0.24)) * (t[1] < b[1] - 10 ? 1 : -1), w = G(lo ? 7 : 9) * (1 - pure * 0.2), E = along(b, t, bend, 10, 0.6, time);
    F.tube(E, girth(10, 1.5, 0.94, 0.7, 0.9, 0.7).map((n) => n * w), [P.flesh, mix(P.flesh, P.heartL, 0.2)], { m: MEAT, k: G(8), over, root: G(12) });
    // cords wound round it, and a clamp off some pipe that it has grown over
    F.vein(E.map(([u, v], j) => [u + Math.sin(j * 1.3) * w * 0.4, v + Math.cos(j * 1.3) * w * 0.4] as P2), girth(10, 1.5, 0.9), P.dark, 0.7); F.tube([E[5], [E[5][0] + d * w * 0.4, E[5][1] - w * 1.7]], [w * 0.55, 0.4], [P.flesh, P.bone], { m: OS, k: 3 });
    if (!lo) { const z = Math.atan2(E[8][1] - E[7][1], E[8][0] - E[7][0]); F.slab(E[8][0], E[8][1], z, [-4, -w * 0.94, 4, -w * 0.86, 4, w * 0.86, -4, w * 0.94], P.steel, { m: METAL, k: 1.2, over: 1, bev: 2.4, rd: 0.6 }); }
    if (sc && !lo) return; claw(F, t[0], t[1], h.a, (lo ? 0.9 : 1.08) * grow * gone, fist[i], P, pure);
  };
  mass(g, q, (F) => {
    // it stands on what it is made of
    for (let i = 0; i < 8; i++) { const u = (i - 3.5) / 3.5, ph = time * 2 + i * 1.7, f: P2 = [x + u * 46 * grow * (1 - pure * 0.42) - m.vx * (0.1 + pure * 0.16) + Math.sin(ph) * (4 + pure * 4), y + 23 - Math.abs(u) * 6 - hover * 0.4 + Math.sin(m.walk * 1.4 + i * 2.1) * -4 * v], L = along(at(u * 11, 24), f, (i < 4 ? 1 : -1) * (7 + 2 * Math.sin(ph)), 9, 1, time); if (pure < 0.5) L.push([f[0] + Math.sign(u) * G(7), f[1] + 1]); F.tube(L, girth(L.length - 1, 8, 5, pure > 0.5 ? 1.6 : 3.4, 0.5).map(G), [i % 2 ? P.flesh : P.dark, i % 2 ? P.dark : P.flesh], { m: MEAT, k: G(8) }); }
    // the cage, worn: bars bent up out of its shoulders, no two alike
    for (const [u, h, b] of [[-15, 26, -9], [-6, 38, -4], [5, 32, 4], [15, 22, 10]] as const) F.tube([at(u, -26), at(u + b * 0.3, -31 - h * 0.5), at(u + b, -31 - h)], [G(4.4), G(3), 0.6], [P.steelD, P.steel], { m: METAL, k: G(4) });
    arm(F, 2, 0); arm(F, 3, 0); arm(F, 1 - near, 0);
    // shoulders to waist, bundled: long muscles that cross and dive under one another
    F.tube([at(0, -18), at(0, 4), at(0, 30)], [G(24), G(20), G(13)], P.dark, { m: MEAT, k: G(9) });
    for (const d of [-1, 1]) { F.blob(...at(d * 27, -18), G(14), G(12), lean + d * 0.4, P.flesh, { m: MEAT, k: G(9) }); F.tube([at(d * 31, -16), at(d * 27, 0), at(d * 17, 16), at(d * 9, 32)], [10, 9, 8, 5].map(G), [mix(P.flesh, P.dark, 0.5), mix(P.dark, 0x180a24, 0.2)], { m: MEAT, k: G(4), over: 0.5, root: 8 }); F.tube([at(d * 22, -22), at(d * 20, -4), at(d * 12, 14), at(d * 2, 28)], [8, 7, 6, 4].map(G), [P.flesh, P.dark], { m: MEAT, k: G(3), over: 0.7, root: 8 }); }
    // the breast stands open, and in it hangs what it was all made for
    F.gash([at(0, -27), at(0, -14), at(0, 4), at(0, 20)], [G(8), G(16.6 + open * 3), G(15 + open * 3), 2], mix(0x32081f, 0x1c4ab0, pure), G(4), 0, P.heartL);
    heart(F, ...at(0, -5), (0.8 + beat * 0.1 + open * 0.1) * grow, lean + 0.1, beat, P, Math.max(o.crack, open > 0.6 && pure > 0.5 ? open * 0.7 : 0));
    // the ribs: shut over it like fingers, or swung wide
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const a0 = lerp(0.28 + i * 0.1, -0.7 + i * 0.34, open), L = (15.6 - i * 1.3) * grow * (1 + open * 0.9), b = at(d * (21 - i * 2), -23 + i * 10), z = d > 0 ? Math.PI + lean - a0 * 0.3 - open * 2.1 : lean + a0 * 0.3 + open * 2.1, mid: P2 = [b[0] + Math.cos(z) * L * 0.55, b[1] + Math.sin(z) * L * 0.55 - 3 * (1 - open)], t: P2 = [b[0] + Math.cos(z) * L, b[1] + Math.sin(z) * L + 5 * (1 - open)]; F.tube([b, mid, t], [G(4.6), G(2.9), 0.5], [mix(P.flesh, P.bone, 0.35), P.bone], { m: OS, k: 3.4, over: 1, root: 1.6 }); }
    // plates of the vessel, grown into the shoulders
    plate(F, ...at(0, -31), lean, G(27), G(5.4), P); for (const d of [-1, 1]) { plate(F, ...at(d * 32, -24), lean + d * 0.5, G(12), G(7), P); F.tube([at(d * 20, -24), at(d * 27, -29), at(d * 36, -30)], [G(4), G(3), 0.6], P.flesh, { m: MEAT, k: 3, over: 1, root: 0.5 }); }
    const cut = Math.floor(o.hurt * 5); for (let i = 0; i < cut; i++) { const [u, w] = [[-27, -8], [25, -2], [-20, 14], [20, 20], [28, -16]][i]; F.gash([at(u - 6, w - 5), at(u, w), at(u + 6, w + 6)], [0.4, 2.6, 0.4], P.core, 2.4, 1, P.lit); }
    if (!sc) arm(F, near, 1);
  }, { rim: pure > 0.5 ? 0xb0f4ff : 0xff80a0 }, { e, id: 1, key, t: time, x, y });
  heartGlow(g, ...at(0, -5), 0.5 * grow, beat, P, (open > 0.6 && pure > 0.5 ? open * 0.7 : o.crack) * 0.7, 0.8 - pure * 0.4);
  if (o.arms > 0.3) { const [fx, fy] = at(0, -44); g.glow(fx, fy, 20 * grow, P.lit, 0.4 + 0.4 * beat); for (let i = 0; i < 4; i++) { const u = (time * 1.1 + i * 0.25) % 1; g.disc(fx + Math.sin(i * 5 + time * 3) * 5, fy + 8 - u * 22, 2.8 * (1 - u) * grow, i & 1 ? P.core : P.lit, 1 - u); } }
  if (sc) { scythe(g, sc[0], sc[1], sc[2], sc[3], sc[4], q, P, T > 0 ? 1 : K * 0.5); mass(g, q, (F) => { arm(F, near, 0); for (const i of [0, 1]) claw(F, H[i].x, H[i].y, H[i].a, 0.98 * grow, 1, P, 0); }, { rim: pure > 0.5 ? 0xb0f4ff : 0xff80a0 }); }
  if (pure > 0.4 && o.arms > 0.4) for (let i = 0; i < 5; i++) { const u = (time * 0.6 + i * 0.2) % 1, a = i * 2.3 + Math.floor(time * 0.6 + i * 0.2); g.rect(Math.round(X0 + Math.cos(a) * 30), Math.round(Y0 + 20 - u * 66), 2, 2, i & 1 ? 0xffffff : 0xffd890, 1 - u); }
}

export const kardia: Body = (g, e, { x, y, k, time }, look, hurt) => {
  const sc = e.scene(), t = e.t, wink = k > 0.6 && Math.sin(time * 30) > 0.4, q = toned(look, wink), open = e.opened, fast = 1 + e.phase * 0.25;
  let beat = thump(time * fast);
  if (sc === BIRTH) {
    if (t < RISES) return;
    // black against the light it climbs out of, until the first beat goes through it from the middle outward
    const lit = clamp((t - OPENS) / 0.16, 0, 1), rear = ease.outBack(clamp((t - OPENS - 0.1) / 0.34, 0, 1)) * (1 - clamp((t - SLAMS + 0.02) / 0.5, 0, 1)), down = clamp((t - SLAMS + 0.09) / 0.09, 0, 1) ** 2 * (1 - ease.inOutCubic(clamp((t - SLAMS - 0.4) / 0.6, 0, 1)));
    // still leaning on the edge until it rears; after the blow the arms rise to where they always hang
    const free = t > SLAMS ? 1 : rear, deep = depthAt(t) < 0.4 ? 0 : depthAt(t);
    beat = t < OPENS ? 0 : Math.max(Math.exp(-(t - OPENS) * 3), t > SLAMS + 0.4 ? thump(time) : 0);
    return caged(g, e, x + (t > HUSH || !deep ? 0 : Math.sin(time * 34) * 0.7), y, 0, time, (n) => mix(lit > 0 && lit < 1 ? mix(n, 0xffffff, 0.7 * (1 - lit)) : n, 0x1a0822, (1 - lit) * 0.8), { grow: 1, brk: 0, beat, open: false, hurt: 0, up: { deep, legs: ease.outBack(clamp((t - OPENS) / 0.4, 0, 1)), lamp: lit ? lerp(0.45, 1, clamp((t - SLAMS) / 1, 0, 1)) : 0.1, hold: PLANTS.map((T) => (t < T ? -1 : clamp((t - T) / 0.16, 0.05, 1))), rear, out: free, slam: down } });
  }
  if (sc === SHIFT && e.phase === 1) {
    const jit = t < STANDS ? Math.sin(time * 62) * 1.6 : 0, f = clamp((t - WEAVE - 0.3) / (STANDS - WEAVE - 0.3), 0, 1);
    if (f < 0.12) { caged(g, e, x + jit, y, 0, time, q, { grow: 1, brk: ease.outCubic(clamp((t - 0.3) / 0.7, 0, 1)), beat: 1, open: false, hurt: 0.9 }); }
    else titan(g, e, x + jit, y, 0, time, t > STANDS && t < STANDS + 0.1 ? (n) => mix(n, 0xffffff, 0.8) : q, { grow: 0.5 + 0.5 * ease.outBack(clamp(f, 0, 1)), pure: 0, beat, open: false, hurt: 0, kneel: 1 - f, arms: clamp(f * 1.3, 0, 1), crack: 0 });
    // threads of it, thrown round and pulled tight
    if (t > WEAVE && t < STANDS) for (let i = 0; i < 9; i++) { const a = i * 0.7 + t * 5, r = 96 * (1 - f) + 14, u = clamp((t - WEAVE) * 2.4 - i * 0.12, 0, 1); if (u > 0) curve(g, [x + Math.cos(a) * r, y - 26 + Math.sin(a) * r * 0.7], [x + Math.cos(a + 1.5 * u) * r * 0.5, y - 26 + Math.sin(a + 1.5 * u) * r * 0.5], 16, 5, 3, 0xe8405a, 7, 1, time, 1.2); }
    return;
  }
  if (sc === SHIFT) { const f = clamp((t - WEAVE) / (STANDS - WEAVE), 0, 1), jit = t < STANDS ? Math.sin(time * 66) * (1 + f * 2) : 0; return titan(g, e, x + jit, y, 0, time, t > STANDS && t < STANDS + 0.12 ? () => 0xffffff : (n) => mix(q(n), 0xffffff, t < STANDS ? f * 0.55 : 0), { grow: 1 + 0.06 * Math.sin(f * Math.PI), pure: t < STANDS ? f * 0.6 : 1, beat: Math.max(beat, f), open: false, hurt: 0.9 * (1 - f), kneel: t < STANDS ? 1 - f * 0.4 : 0, arms: 1, crack: f * 0.8 * (t < STANDS ? 1 : 0) }); }
  if (sc === FALL) {
    if (t > GONE) return;
    let b = 0; for (const T of LASTS) if (t >= T) b = Math.max(b, Math.exp(-(t - T) * 5) * (1 - LASTS.indexOf(T) * 0.16)); const dim = clamp(t / FLAT, 0, 1), away = clamp((t - LIGHT) / (GONE - LIGHT), 0, 1), cr = t > LIGHT - 0.4 ? clamp((t - LIGHT + 0.4) / 0.5, 0, 1) : 0;
    if (away < 0.4) titan(g, e, x, y, 0, time, (n) => mix(mix(q(n), 0x7a88b0, dim * 0.4 * (1 - cr)), 0xffffff, away * 2), { grow: 1 - away * 0.3, pure: 1 - dim * 0.25, beat: b, open: true, hurt: 1, kneel: clamp(t / 0.6, 0, 1), arms: 1 - clamp((t - 0.9) / 3, 0, 1), crack: cr });
    if (away > 0) { const r = 60 * ease.outCubic(away); g.glow(x, y - 30, 160, 0xd8f8ff, 1 - away); g.disc(x, y - 30, r * (1 - away), 0xffffff, 1 - away); }
    return;
  }
  if (!e.phase) caged(g, e, x, y, k, time, q, { grow: 1, brk: 0, beat, open, hurt }); else titan(g, e, x, y, k, time, q, { grow: 1, pure: e.phase > 1 ? 1 : 0, beat, open, hurt, kneel: 0, arms: 1, crack: 0 });
  coat(g, e, x, y - (e.phase ? 28 : 18), e.phase ? 80 : 60, e.phase > 1 ? 0xffb060 : 0xff8a9a, time, open);
  if (open) stars(g, x, y - (e.phase ? 96 : 66), time);
};
