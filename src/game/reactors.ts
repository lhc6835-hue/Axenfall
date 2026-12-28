// World Apocalypse, stage 4: the heart of the reactor. What those who worked here have become and what they do, their warnings
// on the floor, what each screen shows and plays for them, and when the blows of the three great ones fall: the molten giant,
// the hand, and the heart itself (fission.ts holds those). reactorsArt.ts draws the lesser ones, reactorsBoss.ts and
// kardiaArt.ts the great ones.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { ahead, close, flip, glide, go, hunt, idle, stalk, string } from './blows';
import { standBack } from './heavens';
import { BEAM, BEATS, BLINK, CHOP, CLENCH, FIST, FLICK, JET, MAW, MELT, NOVA, PUNCH, SCYTHE, SLAB, SLIDE, SLIDE_T, SNAPS, SPEAR, SPILL, SPLIT, STAFF, TOPPLE, UPPER, VAULT, VENT, PUNCH_T } from './fission';
import type { Run } from './run';

type Foe = 'rodder' | 'slagger' | 'mitote' | 'bud' | 'tosser' | 'artery' | 'leadman';
const FOES: EType[] = ['rodder', 'slagger', 'mitote', 'bud', 'tosser', 'artery', 'leadman'];
export const isReactors = (t: EType) => FOES.includes(t);
export const REACTORS: Record<Foe, number> = { rodder: 0x7ae0ff, slagger: 0xff9a3a, mitote: 0x9af07a, bud: 0xc8ff8a, tosser: 0xffd84a, artery: 0xff5a6a, leadman: 0xa8b8e0 };
const REST: Record<Foe, [number, number]> = { rodder: [2, 3], slagger: [2.8, 3.9], mitote: [2.8, 3.8], bud: [1.8, 2.8], tosser: [3.2, 4.4], artery: [2.4, 3.4], leadman: [3.2, 4.3] };
const KEEP: Record<Foe, number> = { rodder: 34, slagger: 70, mitote: 54, bud: 30, tosser: 112, artery: 46, leadman: 62 };
export const reactorsWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** a swing across, and the rod brought down in front */
export const RODS = [0.08, 0.62], ROD_R = 50, ROD_A = 0.95, ROD_D = 32, ROD_S = 21, ROD_END = 0.9;
/** up, and flat on its belly: what splashes off it goes on burning */
export const FLOP_T = 0.5, FLOP_R = 25, FLOP_END = 0.95, FLOP_L = 96;
/** two halves go by on either side, and snap together where its prey was */
export const TEAR_T = 0.3, MEET_T = 0.44, TEAR_L = 74, TEAR_W = 13, MEET_R = 20, TEAR_END = 0.85;
export const NIP_T = 0.16, NIP_L = 40, NIP_END = 0.4;
/** a canister that skips over the floor three times */
export const SKIPS = [0.36, 0.72, 1.08], SKIP_D = 42, SKIP_R = [15, 17, 25], SKIP_END = 1.3;
/** out of the ground, lashing from one side and from the other */
export const LASHED = [0.06, 0.52], VEIN_R = 66, VEIN_A = 0.85, VEIN_END = 0.85;
/** behind its door it comes on, and drops the door */
export const BASH_T = 0.34, BASH_L = 82, BASH_W = 15, DOOR_T = 0.74, DOOR_R = 34, DOOR_END = 1.2;
export const doorAt = (e: Enemy) => [e.x + Math.cos(e.atk) * 24, e.y + Math.sin(e.atk) * 24] as const;

export function reactorsUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t], c = Math.cos(e.atk), s = Math.sin(e.atk);
  const strike = (k = 1) => run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  const from = (x: number, y: number, k = 1) => run.meleeStrike(e, e.dmg * k, x, y);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, true)) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.75 : 0, w = t === 'mitote' ? (e.id & 1 ? 0.8 : -0.8) * (d < 110 ? 1 : 0.2) : Math.sin(e.bob * 0.13 + e.id * 1.9) * 0.45;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * w) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * w) * sp * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup'; e.t = e.sub = 0; e.struck = false; e.atk = toP;
      break;
    }
    case 'windup':
      if (e.t < reactorsWind(e) * 0.68) { e.atk = toP; e.face = toP; }
      if (e.t < reactorsWind(e)) break;
      e.state = 'strike'; e.t = e.sub = 0; e.struck = false; e.homeX = e.x; e.homeY = e.y;
      if (t === 'slagger') { const u = Math.min(d, FLOP_L); e.tx = e.x + c * u; e.ty = e.y + s * u; }
      if (t === 'mitote') { const u = clamp(d + 12, 44, TEAR_L); e.tx = e.x + c * u; e.ty = e.y + s * u; }
      break;
    case 'strike': {
      const i = Math.floor(e.sub), end = (T: number, rest: number) => { if (e.state === 'strike' && e.t > T) e.toRecover(rest); };
      if (t === 'rodder') {
        if (i < 2 && e.t >= RODS[i]) { e.sub = i + 1; if (i ? Math.hypot(p.x - e.x - c * ROD_D, p.y - e.y - s * ROD_D) < ROD_S + 4 : d < ROD_R + 4 && Math.abs(angDiff(e.atk, toP)) < ROD_A + 0.1) strike(i ? 1.1 : 0.9); }
        end(ROD_END, 0.85);
      } else if (t === 'slagger') {
        const f = clamp(e.t / FLOP_T, 0, 1);
        if (!e.struck) { e.x = lerp(e.homeX, e.tx, f); e.y = lerp(e.homeY, e.ty, f); }
        if (f >= 1 && !e.struck) { e.struck = true; run.zone({ k: SPILL, x: Math.round(e.x), y: Math.round(e.y + 4), a: e.id, n: FLOP_R, v: 0, w: 0.3, d: 2.6, dmg: e.dmg * 0.34, c: REACTORS.slagger }); if (Math.hypot(p.x - e.x, p.y - e.y) < FLOP_R + 4) strike(); }
        end(FLOP_END, 0.9);
      } else if (t === 'mitote') {
        // the halves run down both sides of the lane; between them one is safe until they meet
        if (i === 0 && e.t >= TEAR_T * 0.5) { e.sub = 1; e.x = lerp(e.homeX, e.tx, 0.5); e.y = lerp(e.homeY, e.ty, 0.5); }
        if (i === 1) { const f = clamp(e.t / MEET_T, 0, 1); e.x = lerp(e.homeX, e.tx, f); e.y = lerp(e.homeY, e.ty, f); if (e.t >= MEET_T) { e.sub = 2; if (Math.hypot(p.x - e.tx, p.y - e.ty) < MEET_R + 4) strike(); } }
        end(TEAR_END, 0.85);
      } else if (t === 'bud') {
        const f = clamp(e.t / NIP_T, 0, 1);
        e.x = e.homeX + c * NIP_L * f; e.y = e.homeY + s * NIP_L * f;
        if (!e.struck && d < e.r + 8) { e.struck = true; strike(); }
        end(NIP_END, 0.7);
      } else if (t === 'tosser') {
        if (i < 3 && e.t >= SKIPS[i]) { e.sub = i + 1; const u = 18 + (i + 1) * SKIP_D, x = e.x + c * u, y = e.y + s * u; if (Math.hypot(p.x - x, p.y - y) < SKIP_R[i] + 4) from(x - c * 8, y - s * 8, i === 2 ? 1.15 : 0.8); }
        end(SKIP_END, 0.9);
      } else if (t === 'artery') {
        if (i < 2 && e.t >= LASHED[i]) { e.sub = i + 1; if (d < VEIN_R + 4 && Math.abs(angDiff(e.atk, toP)) < VEIN_A + 0.1) strike(i ? 1 : 0.85); }
        else if (i === 1 && e.t < LASHED[1] - 0.3) e.atk = toP;
        end(VEIN_END, 0.9);
      } else {
        if (e.t < BASH_T + dt) { const f = clamp(e.t / BASH_T, 0, 1); e.x = e.homeX + c * BASH_L * f; e.y = e.homeY + s * BASH_L * f; if (!e.struck && d < e.r + 11 && Math.abs(angDiff(e.atk, toP)) < 1.3) { e.struck = true; strike(); } }
        else if (i === 0 && e.t < DOOR_T - 0.26) e.atk = toP;
        if (e.state === 'strike' && i === 0 && e.t >= DOOR_T) { e.sub = 1; const [x, y] = doorAt(e); if (Math.hypot(p.x - x, p.y - y) < DOOR_R + 4) from(x, y, 1.1); }
        end(DOOR_END, 1.05);
      }
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase'; e.t = 0; e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the molten giant ----------------
export const STAVES = { at: [[0, 0.95, 1.9, 3.05], [0, 0.8, 1.6, 2.4, 3.4]], end: [4.9, 5.2], w: [0.72, 0.62], up: [1, 0.88] };
export const SLABS = { at: [[0, 1.6, 3.2], [0, 1.35, 2.7, 4.05]], end: [5.1, 5.8], w: [1.05, 0.9] };
export const SLIDES = { at: [[0, 1.15, 2.75], [0, 1, 2.35, 3.35]], end: [4.5, 5.1], w: [0.8, 0.68] };
export const VENTS = { at: [[0, 1.2, 2.4], [0, 1.05, 2.1, 3.15]], end: [4.2, 4.9], w: [0.95, 0.85] };
export const MELTS = { at: [[0, 2.35], [0, 2, 4]], end: [4.8, 6.1], w: [1.25, 1.05] };
export function coriumStrike(e: Enemy, run: Run, q: number, dt: number) {
  const c = 0xffa040, X = () => Math.round(e.x), Y = () => Math.round(e.y);
  switch (e.pattern) {
    // a control rod for a staff: it comes on swinging it from side to side, and vaults over it at last
    case 0: {
      const S = STAVES, at = S.at[q], n = at.length;
      if (e.sub === n) go(e, e.t, at[n - 1] + S.up[q] - 0.42, 0.42, dt); else glide(e, dt);
      return string(e, q, at, S.end[q], (i) => {
        if (i === n - 1) { const o = ahead(e, run, 0.5, 220); e.tx = o.x; e.ty = o.y; run.zone({ k: VAULT, x: o.x, y: o.y, a: o.a, n: X(), v: Y(), w: S.up[q], d: 0.34, dmg: e.dmg * 0.66, c }); return; }
        const o = close(e, run, 0.25, 56, 84); run.zone({ k: STAFF, x: o.x, y: o.y, a: o.a, n: flip(i + e.id), v: 0, w: S.w[q], d: 0.26, dmg: e.dmg * 0.56, c });
      });
    }
    // it tears up a reactor lid, stands it on its rim and lets it topple over
    case 1: {
      const S = SLABS, at = S.at[q]; if (idle(e, at, S.w[q] + 0.1)) stalk(e, run, dt, 60, 62);
      return string(e, q, at, S.end[q], (i) => { const o = ahead(e, run, i & 1 ? 0.55 : 0.3, 999); run.zone({ k: SLAB, x: X(), y: Y(), a: o.a, n: 142, v: 27, w: S.w[q], d: 0.4, dmg: e.dmg * 0.66, c }); });
    }
    // on its belly over its own melt: past its prey, and back again
    case 2: {
      const S = SLIDES, at = S.at[q], last = at[Math.max(0, e.sub - 1)]; go(e, e.t, last + S.w[q], SLIDE_T, dt);
      return string(e, q, at, S.end[q], (i) => { const o = ahead(e, run, i & 1 ? 0.45 : 0.3, 240), L = Math.min(o.d + 72, 250); e.tx = Math.round(e.x + Math.cos(o.a) * L); e.ty = Math.round(e.y + Math.sin(o.a) * L); run.zone({ k: SLIDE, x: e.tx, y: e.ty, a: o.a, n: X(), v: Y(), w: S.w[q], d: SLIDE_T + 0.2, dmg: e.dmg * 0.62, c }); });
    }
    // steam out of every crack: three ways at a time, and one can stand between them
    case 3: {
      const S = VENTS, at = S.at[q];
      return string(e, q, at, S.end[q], (i) => { const o = ahead(e, run, 0.1, 999); run.zone({ k: VENT, x: X(), y: Y(), a: o.a + (i & 1 ? Math.PI / 3 : 0), n: 142, v: 0.36, w: S.w[q], d: 0.6, dmg: e.dmg * 0.6, c }); });
    }
    // it runs all to a puddle, follows, and comes up again under its prey: the fist first
    default: {
      const S = MELTS, at = S.at[q], last = at[Math.max(0, e.sub - 1)], u = e.t - last;
      if (u > 0.2 && u < S.w[q] - 0.46) hunt(e, run, dt, 178, 0.34);
      else if (u < S.w[q]) go(e, e.t, last + S.w[q] - 0.46, 0.2, dt);
      if (e.sub && u >= S.w[q] - 0.46 && u - dt < S.w[q] - 0.46) { const o = ahead(e, run, 0.42, 74); e.tx = o.x; e.ty = o.y; run.zone({ k: MELT, x: o.x, y: o.y, a: o.a, n: 0, v: 0, w: 0.46, d: 0.86, dmg: e.dmg * 0.6, c }); }
      return string(e, q, at, S.end[q], () => undefined);
    }
  }
}

// ---------------- the hand ----------------
export const FLICKS = { at: [[0, 0.85, 1.7, 2.7], [0, 0.72, 1.44, 2.16, 2.88, 3.7]], end: [4.3, 5.1], w: [0.78, 0.66] };
export const PUNCHES = { at: [[0, 0.98, 2.4, 3.38], [0, 0.88, 2.15, 3.03, 4.3, 5.18]], end: [4.9, 6.6], w: [0.86, 0.74], up: [0.56, 0.52] };
export const CHOPS = { at: [[0, 0.95, 2.4, 3.35], [0, 0.85, 2.1, 2.95, 4.2, 5.05]], end: [4.9, 6.5], w: [0.84, 0.72], fall: [0.62, 0.56] };
export const CLENCHES = { at: [[0, 1.05, 2.9, 3.95], [0, 0.95, 2.55, 3.5]], end: [5.4, 5], w: [1, 0.88], up: [0.62, 0.56] };
export const SNAPPED = { at: [[0, 0.55, 1.1, 1.65, 2.8], [0, 0.55, 1.1, 1.65, 2.2, 3.3]], end: [4.3, 4.8], w: [0.95, 0.88] };
export function manusStrike(e: Enemy, run: Run, q: number, dt: number) {
  const p = run.player, c = 0xff9a8a, X = () => Math.round(e.x), Y = () => Math.round(e.y);
  switch (e.pattern) {
    // a finger drawn back and let go
    case 0: {
      const S = FLICKS, at = S.at[q], n = at.length; if (idle(e, at, 0.55)) stalk(e, run, dt, 60, 66);
      return string(e, q, at, S.end[q], (i) => { const last = i === n - 1, o = ahead(e, run, i % 3 === 1 ? 0.55 : 0.3, 999); run.zone({ k: FLICK, x: X(), y: Y(), a: o.a, n: 210, v: last ? 24 : 13, w: S.w[q] + (last ? 0.2 : 0), d: 0.3, dmg: e.dmg * (last ? 0.64 : 0.54), c }); });
    }
    // knuckles first across the floor, and up from under
    case 1: {
      const S = PUNCHES, at = S.at[q], last = at[Math.max(0, e.sub - 1)]; if (e.sub & 1) go(e, e.t, last + S.w[q], PUNCH_T, dt); else glide(e, dt);
      return string(e, q, at, S.end[q], (i) => {
        if (i & 1) { const o = close(e, run, 0.3, 20, 60), P = ahead(e, run, 0.3, 84); void o; run.zone({ k: UPPER, x: P.x, y: P.y, a: P.a, n: X(), v: Y(), w: S.up[q], d: 0.34, dmg: e.dmg * 0.62, c }); return; }
        const o = ahead(e, run, 0.35, 230), L = o.d + 18; e.tx = Math.round(e.x + Math.cos(o.a) * L); e.ty = Math.round(e.y + Math.sin(o.a) * L); run.zone({ k: PUNCH, x: e.tx, y: e.ty, a: o.a, n: X(), v: Y(), w: S.w[q], d: PUNCH_T + 0.12, dmg: e.dmg * 0.58, c });
      });
    }
    // the edge of the hand, and then the whole palm falls over to one side
    case 2: {
      const S = CHOPS, at = S.at[q]; if (!(e.sub & 1)) { if (idle(e, at, 0.8)) stalk(e, run, dt, 80, 60); }
      return string(e, q, at, S.end[q], (i) => {
        if (i & 1) { const a = e.homeX, s = Math.sin(angDiff(a, Math.atan2(p.y + p.vy * 0.2 - e.y, p.x + p.vx * 0.2 - e.x))) >= 0 ? 1 : -1; run.zone({ k: TOPPLE, x: X(), y: Y(), a, n: s, v: 0, w: S.fall[q], d: 0.34, dmg: e.dmg * 0.62, c }); return; }
        const o = ahead(e, run, 0.3, 999); e.homeX = o.a; run.zone({ k: CHOP, x: X(), y: Y(), a: o.a, n: 150, v: 15, w: S.w[q], d: 0.95, dmg: e.dmg * 0.58, c });
      });
    }
    // five fingers dig in round it and close; then the fist comes down where it went
    case 3: {
      const S = CLENCHES, at = S.at[q], last = at[Math.max(0, e.sub - 1)]; if (e.sub) go(e, e.t, last + 0.1, 0.32, dt);
      return string(e, q, at, S.end[q], (i) => { const o = ahead(e, run, i & 1 ? 0.35 : 0.42, i & 1 ? 120 : 250); e.tx = o.x; e.ty = o.y; run.zone(i & 1 ? { k: UPPER, x: o.x, y: o.y, a: o.a, n: X(), v: Y(), w: S.up[q] + 0.1, d: 0.34, dmg: e.dmg * 0.62, c } : { k: CLENCH, x: o.x, y: o.y, a: 0.3 + i, n: 56, v: 0, w: S.w[q], d: 0.34, dmg: e.dmg * 0.66, c }); });
    }
    // it snaps its fingers, and where it points the air goes off
    default: {
      const S = SNAPPED, at = S.at[q], n = at.length;
      return string(e, q, at, S.end[q], (i) => { const last = i === n - 1, P = ahead(e, run, last ? 0.5 : i & 1 ? 0.7 : 0.25, 260); run.zone({ k: SNAPS, x: P.x, y: P.y, a: P.a, n: X(), v: last ? 50 : 27, w: S.w[q] + (last ? 0.1 : 0), d: 0.3, dmg: e.dmg * (last ? 0.66 : 0.52), c }); });
    }
  }
}

// ---------------- the heart: q is 0 in its cage, 1 once it is out ----------------
const CH = 0xff5a6a;
export const SPEARS = { at: [[0, 0.3, 1.5, 1.8, 3, 3.3, 3.6], [0, 0.3, 1.35, 1.65, 2.7, 3, 3.3]], end: [5.1, 4.8], w: [0.95, 0.85] };
export const PULSES = { at: [[0, 0.55, 2, 2.55, 4], [0, 0.52, 1.75, 2.27, 3.5]], end: [6, 5.4], w: [0.7, 0.62] };
export const JETS = { at: [[0, 1.75, 3.5], [0, 1.5, 3]], end: [5.4, 4.8], w: [0.85, 0.75], d: [0.62, 0.56] };
export const FISTS = { at: [0, 0.68, 1.36, 2.04, 3.1, 4.3], end: 6, w: 0.7 };
export const REAPS = { at: [0, 1.25, 2.4, 3.6], end: 5, w: [0.85, 0.75, 0.7, 0.85] };
export const FLASHES = { at: [0, 0.56, 1.12, 1.68, 2.24, 3.1], end: 6.4, w: 0.62, nova: 2.3 };
export const BEAMS = { at: [0, 2.55, 5.1], end: 6.9, w: 1.05, d: 1.05 };
export function kardiaStrike(e: Enemy, run: Run, q: number, dt: number) {
  const c = CH, X = () => Math.round(e.x), Y = () => Math.round(e.y), p = run.player;
  switch (e.pattern) {
    // arteries burst out of the floor and through its prey: two at a time, like the beat, and three to end it
    case 0: {
      const S = SPEARS, at = S.at[q]; if (idle(e, at, 0.5)) stalk(e, run, dt, 40, 70);
      return string(e, q, at, S.end[q], (i) => { const gx = p.x + p.vx * 0.38, gy = p.y + p.vy * 0.38, a = Math.atan2(gy - e.y, gx - e.x) + [0.5, -1.3, 2.4, -0.4, 1.4, 3, -1.9][i], R = 92; run.zone({ k: SPEAR, x: Math.round(gx - Math.cos(a) * R), y: Math.round(gy - Math.sin(a) * R), a, n: 184, v: 9, w: S.w[q], d: 0.4, dmg: e.dmg * 0.54, c }); });
    }
    // two beats, and the floor carries them outward
    case 1: {
      const S = PULSES, at = S.at[q], n = at.length;
      return string(e, q, at, S.end[q], (i) => run.zone({ k: BEATS, x: X(), y: Y(), a: 0, n: i & 1 || i === n - 1 ? 1 : 0, v: 215, w: S.w[q] + (i === n - 1 ? 0.35 : 0), d: 1.15, dmg: e.dmg * (i === n - 1 ? 0.66 : i & 1 ? 0.5 : 0.58), c }));
    }
    // it wrings itself out: a jet from one side to the other
    case 2: {
      const S = JETS, at = S.at[q]; if (idle(e, at, S.w[q] + S.d[q] + 0.1)) stalk(e, run, dt, 70, 72);
      return string(e, q, at, S.end[q], (i) => { const o = ahead(e, run, 0.3, 999), s = flip(i + e.id); run.zone({ k: JET, x: X(), y: Y(), a: o.a - s * 1.15, n: s * 2.3, v: 178, w: S.w[q], d: S.d[q], dmg: e.dmg * 0.6, c }); });
    }
    // four fists, one after another; then all of them, and the ribs open
    case 3: {
      const S = FISTS; if (e.sub === 5) go(e, e.t, S.at[4] + 0.4, 0.3, dt); else glide(e, dt);
      return string(e, q, S.at, S.end, (i) => {
        if (i === 5) { const o = ahead(e, run, 0.2, 999); run.zone({ k: MAW, x: X(), y: Y(), a: o.a, n: 82, v: 0.95, w: 0.95, d: 0.34, dmg: e.dmg * 0.64, c }); return; }
        if (i === 4) { const o = ahead(e, run, 0.45, 190); e.tx = Math.round(e.x + Math.cos(o.a) * Math.max(0, o.d - 40)); e.ty = Math.round(e.y + Math.sin(o.a) * Math.max(0, o.d - 40)); run.zone({ k: FIST, x: o.x, y: o.y, a: o.a, n: 4, v: 54, w: 0.95, d: 0.4, dmg: e.dmg * 0.66, c }); return; }
        const k = close(e, run, 0.3, 74, 70), o = ahead(e, run, i & 1 ? 0.45 : 0.25, 190); void k; run.zone({ k: FIST, x: o.x, y: o.y, a: o.a, n: i, v: 29, w: S.w, d: 0.34, dmg: e.dmg * 0.54, c });
      });
    }
    // a rib torn out of its own side: three great reaps and one straight down
    case 4: {
      const S = REAPS; glide(e, dt);
      return string(e, q, S.at, S.end, (i) => { const o = close(e, run, 0.3, i === 3 ? 84 : 62, 96), s = flip(i + e.id); run.zone(i === 3 ? { k: SPLIT, x: o.x, y: o.y, a: o.a, n: 205, v: 15, w: S.w[i], d: 0.4, dmg: e.dmg * 0.66, c } : { k: SCYTHE, x: o.x, y: o.y, a: o.a - s * 2, n: s * 4, v: 118, w: S.w[i], d: 0.3, dmg: e.dmg * 0.58, c }); });
    }
    // too fast to be seen: through its prey again and again; then everything goes into itself, and out at once
    case 6: {
      const S = FLASHES, last = S.at[Math.max(0, e.sub - 1)]; if (e.sub < 6) go(e, e.t, last + S.w - 0.05, 0.1, dt); else go(e, e.t, S.at[5] + 0.1, 0.5, dt);
      return string(e, q, S.at, S.end, (i) => {
        if (i === 5) { const o = ahead(e, run, 0, 999); e.tx = Math.round(p.x - Math.cos(o.a) * 74); e.ty = Math.round(p.y - Math.sin(o.a) * 74); run.zone({ k: NOVA, x: e.tx, y: e.ty, a: 0, n: 300, v: 0, w: S.nova, d: 0.7, dmg: e.dmg * 0.7, c }); return; }
        const gx = p.x + p.vx * 0.34, gy = p.y + p.vy * 0.34, a = Math.atan2(gy - e.y, gx - e.x) + (i ? rand(-0.35, 0.35) : 0); e.tx = Math.round(gx + Math.cos(a) * 82); e.ty = Math.round(gy + Math.sin(a) * 82); run.zone({ k: BLINK, x: e.tx, y: e.ty, a, n: X(), v: Y(), w: S.w, d: 0.3, dmg: e.dmg * 0.54, c });
      });
    }
    // its breast opens, and what is in there sweeps the hall
    default: {
      const S = BEAMS, at = S.at; if (idle(e, at, S.w + S.d + 0.15)) stalk(e, run, dt, 80, 82);
      return string(e, q, at, S.end, (i) => { const o = ahead(e, run, 0.25, 999), s = flip(i + e.id); run.zone({ k: BEAM, x: X(), y: Y(), a: o.a - s * 1.7, n: s * 3.4, v: 340, w: S.w, d: S.d, dmg: e.dmg * 0.66, c }); });
    }
  }
}
/** gone to a puddle, on its belly, or faster than the eye: nobody is pushed by it */
export function adrift(e: Enemy) {
  if (e.state !== 'strike') return false;
  return e.type === 'corium' ? e.pattern === 2 || e.pattern === 4 || (e.pattern === 0 && e.sub >= 4) : e.type === 'manus' ? e.pattern === 1 || e.pattern === 3 : e.type === 'kardia' && (e.pattern === 6 || (e.pattern === 3 && e.sub >= 5));
}
/** how far the giant has run to a puddle, 0..1 */
export function molten(e: Enemy) {
  if (e.type !== 'corium' || e.state !== 'strike' || e.pattern !== 4 || !e.sub) return 0;
  const q = e.phase ? 1 : 0, u = e.t - MELTS.at[q][e.sub - 1], w = MELTS.w[q];
  return u < 0.2 ? ease.inOutSine(clamp(u / 0.2, 0, 1)) : u < w ? 1 : 1 - ease.outBack(clamp((u - w - 0.3) / 0.32, 0, 1));
}

// ---------------- warnings on the floor ----------------
export function reactorsFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, live = e.state === 'strike', i = Math.floor(e.sub), k = live ? 1 : clamp(e.t / reactorsWind(e), 0, 1), c = Math.cos(e.atk), s = Math.sin(e.atk);
  const hot = (q: number) => (q > 0.7 && blink ? 0xffffff : 0xff5464);
  const fan = (R: number, A: number, q: number) => { g.arc(e.x, e.y, R / 2 + 4, R - 8, e.atk - A, e.atk + A, 0xff3040, 0.12 + q * 0.2); g.arc(e.x, e.y, R, 1.4, e.atk - A, e.atk + A, hot(q), 0.9); };
  const lane = (L: number, w: number, q: number) => { g.quad(e.x, e.y, e.atk, 0, -w, L, w * 2, 0xff3040, 0.12 + q * 0.2, 1, true); for (const o of [-w, w]) g.line(e.x - s * o, e.y + c * o, e.x + c * L - s * o, e.y + s * L + c * o, hot(q), 0.8); };
  const spot = (x: number, y: number, r: number, q: number) => { g.ellipse(x, y, r, r * 0.86, 0xff3040, 0.12 + q * 0.2, true); g.ring(x, y, r, 1.4, hot(q), 0.9, 0.86); };
  if (live) {
    if (e.type === 'rodder' && i === 1) spot(e.x + c * ROD_D, e.y + s * ROD_D, ROD_S, clamp((e.t - RODS[0]) / (RODS[1] - RODS[0]), 0, 1));
    else if (e.type === 'slagger' && !e.struck) spot(e.tx, e.ty + 4, FLOP_R, clamp(e.t / FLOP_T, 0, 1));
    else if (e.type === 'mitote' && i < 2) spot(e.tx, e.ty, MEET_R, clamp(e.t / MEET_T, 0, 1));
    else if (e.type === 'tosser') for (let j = i; j < 3; j++) { const u = 18 + (j + 1) * SKIP_D; spot(e.x + c * u, e.y + s * u, SKIP_R[j], clamp(1 - (SKIPS[j] - e.t) / 0.5, 0, 1)); }
    else if (e.type === 'artery' && i === 1) fan(VEIN_R, VEIN_A, clamp((e.t - LASHED[0]) / (LASHED[1] - LASHED[0]), 0, 1));
    else if (e.type === 'leadman' && !i && e.t > BASH_T) { const [x, y] = doorAt(e); spot(x, y, DOOR_R, clamp((e.t - BASH_T) / (DOOR_T - BASH_T), 0, 1)); }
    return;
  }
  if (e.state !== 'windup') return;
  if (e.type === 'rodder') fan(ROD_R, ROD_A, k);
  else if (e.type === 'slagger') lane(46, 7, k);
  else if (e.type === 'mitote') { for (const o of [-TEAR_W, TEAR_W]) g.beam(e.x - s * o, e.y + c * o, e.x + c * TEAR_L - s * o * 0.2, e.y + s * TEAR_L + c * o * 0.2, 2, hot(k), 0.7); spot(e.x + c * 60, e.y + s * 60, MEET_R, k); }
  else if (e.type === 'bud') lane(NIP_L + 6, 6, k);
  else if (e.type === 'tosser') for (let j = 0; j < 3; j++) { const u = 18 + (j + 1) * SKIP_D; spot(e.x + c * u, e.y + s * u, SKIP_R[j], clamp(k * 1.5 - j * 0.2, 0, 1)); }
  else if (e.type === 'artery') fan(VEIN_R, VEIN_A, k);
  else lane(BASH_L + 12, BASH_W, k);
}

// ---------------- seen and heard ----------------
export function reactorsShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = Math.cos(e.atk), s = Math.sin(e.atk), hue = REACTORS[t];
  if (e.state === 'windup' && at(0)) return sfx.cue(`foe_${t}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'rodder') {
    if (at(RODS[0])) { sfx.cue('nu_rod', 0.8); fx.crescent(e.x, e.y, ROD_R - 7, e.atk - ROD_A, e.atk + ROD_A, 8, 0xa0ecff, 0.16); }
    if (at(RODS[1])) { const x = e.x + c * ROD_D, y = e.y + s * ROD_D; sfx.cue('nu_rodslam', 0.8); fx.ring(x, y, 3, ROD_S + 5, 0.2, 0x8ae8ff, 3, 0.86); fx.sparks(x, y, 0, Math.PI, 7, 120, hue, 0xffffff); fx.dust(x, y, 4); fx.light(x, y, 40, hue, 0.8, 0.15); }
  } else if (t === 'slagger') {
    if (at(0)) sfx.cue('nu_leap', 0.7);
    if (at(FLOP_T)) { sfx.cue('nu_splat', 0.9); run.shake(2, true); fx.ring(e.x, e.y + 4, 5, FLOP_R + 6, 0.22, 0xffc060, 3, 0.8); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, v = rand(50, 110); fx.spawn(PK.Chunk, e.x + Math.cos(a) * 10, e.y + 4, Math.cos(a) * v, Math.sin(a) * v * 0.7 - 40, rand(0.3, 0.5), i & 1 ? 0xffd060 : 0xff7a2a, { s: 1 + (i % 3) }); } }
  } else if (t === 'mitote') {
    if (at(0)) sfx.cue('nu_tear', 0.8);
    if (at(MEET_T)) { sfx.cue('nu_meet', 0.8); fx.ring(e.tx, e.ty, 3, MEET_R + 6, 0.2, hue, 3, 0.9); fx.sparks(e.tx, e.ty, 0, Math.PI, 8, 110, hue, 0xffffff); }
  } else if (t === 'bud') { if (at(0)) { sfx.cue('nu_nip', 0.6, rand(0.95, 1.15)); fx.sparks(e.x, e.y, e.atk + Math.PI, 0.6, 4, 90, hue); } }
  else if (t === 'tosser') {
    if (at(0)) sfx.cue('nu_toss', 0.8);
    for (let i = 0; i < 3; i++) if (at(SKIPS[i])) { const u = 18 + (i + 1) * SKIP_D, x = e.x + c * u, y = e.y + s * u; sfx.cue(i === 2 ? 'nu_burst' : 'nu_skip', 0.75, 1 + i * 0.12); fx.ring(x, y, 3, SKIP_R[i] + 5, 0.2, i === 2 ? 0xffe880 : 0xfff0b0, 3, 0.86); fx.sparks(x, y, 0, Math.PI, i === 2 ? 12 : 5, 140, hue, 0xffffff); if (i === 2) { fx.light(x, y, 60, hue, 1, 0.2); run.shake(2, true); } }
  } else if (t === 'artery') {
    for (let i = 0; i < 2; i++) if (at(LASHED[i])) { const g0 = i ? -1 : 1; sfx.cue('nu_lash', 0.75, 1 - i * 0.12); fx.crescent(e.x, e.y, VEIN_R - 8, e.atk - VEIN_A * g0, e.atk + VEIN_A * g0, 8, 0xff9aa0, 0.17); }
  } else {
    if (at(0)) sfx.cue('nu_bash', 0.8);
    if (e.t < BASH_T && Math.random() < 0.6) fx.dust(e.x - c * 10, e.y + 10, 1);
    if (at(DOOR_T)) { const [x, y] = doorAt(e); sfx.cue('nu_door', 0.9); run.shake(4, true); fx.ring(x, y, 6, DOOR_R + 8, 0.24, 0xd0e0ff, 4, 0.86); fx.sparks(x, y, 0, Math.PI, 9, 140, 0xffe0a0); fx.dust(x, y, 8); }
  }
}
