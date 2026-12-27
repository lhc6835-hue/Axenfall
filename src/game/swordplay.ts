// How the white swordsman fences: his cuts, and how he stands between them. Every cut has a guard it is let go from and a
// place it ends in, and the end of one is the way into the next: he never goes back to a neutral pose between two blows.
// In each the weight moves first, the hand follows and the point comes last, fastest a little past the middle.
// Only what a screen shows: nothing here decides anything.
import { TAU, angDiff, clamp, ease, lerp } from '../engine/math';
import { LEAD, PASS_T, THRUST, WIDE, view } from './blades';
import { APART, BREAKS, CUT, DOWN, DRAWS, FLICK, GONE, LAND, LAND_T, PAST, SHEATHED, SPLITS, TOUCH, TURNS, UNFOLD, windOf } from './duel';
import type { Enemy } from './enemies';
import { BIRTH, FALL, SHIFT } from './origin';

const Q = Math.PI / 2;
const sm = (v: number) => ease.inOutSine(clamp(v, 0, 1)), out = (v: number) => ease.outCubic(clamp(v, 0, 1));

// ---------------- the cuts ----------------
/** what this screen's staging tells the drawing: which side the last cut goes past on, and whether the two stand close */
export const stage = { from: 1, near: 0 };
export interface Cut {
  /** blade: where it is let go from and where it ends, off the aim, on the side it comes from */
  from: number; to: number;
  /** the same for the hand, and how far from the body it is at the start, the middle and the end */
  hf: number; ht: number; r: [number, number, number];
  /** how long the stroke is, and how much of it lies before the moment it lands */
  T: number; pre: number;
  /** whole turns of the body; how high he leaps; how deep he sinks into it */
  spin: number; hop: number; sink: number;
  /** both hands on the grip */
  two: boolean;
  /** the next one comes from the other side */
  flip: boolean;
}
export const CUTS: Cut[] = [
  { from: 2.45, to: -1.45, hf: 1.75, ht: -0.75, r: [7, 15, 10], T: 0.17, pre: 0.08, spin: 0, hop: 0, sink: 0.5, two: true, flip: true },
  { from: 2.05, to: -2, hf: 1.35, ht: -1.2, r: [8, 14, 9], T: 0.17, pre: 0.08, spin: 0, hop: 5, sink: 0.8, two: false, flip: true },
  { from: 1.9, to: -5, hf: 1.3, ht: -4.4, r: [8, 13, 10], T: 0.27, pre: 0.17, spin: 1, hop: 0, sink: 0.4, two: false, flip: false },
  { from: 0.12, to: 0, hf: 2.6, ht: 0, r: [6, 8, 19], T: 0.11, pre: 0.06, spin: 0, hop: 0, sink: 0.9, two: false, flip: false },
  { from: 2.95, to: -0.3, hf: 2.5, ht: 0.05, r: [8, 13, 13], T: 0.15, pre: 0.1, spin: 0, hop: 24, sink: 0.6, two: true, flip: true },
  { from: 2, to: -7.7, hf: 1.6, ht: -7.2, r: [8, 14, 10], T: 0.36, pre: 0.27, spin: 2, hop: 11, sink: 0.7, two: true, flip: true },
  { from: Math.PI - 0.62, to: -Math.PI + 0.62, hf: 2.2, ht: -2.2, r: [11, 15, 12], T: 0.24, pre: 0.06, spin: 1, hop: 0, sink: 0.8, two: true, flip: true },
];
/** how far a stroke has come after share u of its time: slow to start, fastest past the middle, soon spent */
export const power = (u: number) => { u = clamp(u, 0, 1); const a = u ** 2.3, b = (1 - u) ** 1.35; return a / (a + b); };
/** how far he throws himself forward, to have somebody d away within his point */
export const lunge = (d: number, k: number) => (k === WIDE ? 0 : clamp(d - (k === THRUST ? 42 : 30), 7, 66));

// ---------------- how he stands ----------------
export interface Hold {
  /** blade; hand and how far out it is; both hands on it; where the empty one is held otherwise */
  a: number; ha: number; hr: number; two: number; free: number;
  /** z: how far off the ground */
  dx: number; dy: number; z: number; tilt: number; crouch: number; body: number;
  open: number; lift: number; rot: number; light: number; left: number; gone: number;
  /** how quickly he takes this pose */
  rate: number;
}
/** blade, hand, how far out, off the way he faces, on side s */
const pose = (h: Hold, f: number, s: number, a: number, ha: number, hr: number, two = 1) => { h.a = f + s * a; h.ha = f + s * ha; h.hr = hr; h.two = two; };

export function holdOf(e: Enemy, time: number): Hold {
  const f = Number.isFinite(e.face) ? e.face : Q, right = Math.cos(f) >= 0 ? 1 : -1, t = e.t, breath = Math.sin(time * 2.1), big = e.type === 'seraph', S = view.side, cf = Math.cos(f), sf = Math.sin(f);
  const h: Hold = { a: 0, ha: 0, hr: 9, two: 1, free: 2.4, dx: 0, dy: 0, z: 0, tilt: 0, crouch: 0, body: 1, open: big ? 0.72 + breath * 0.04 : 0, lift: 0, rot: 0, light: 0, left: 1, gone: 0, rate: 1 };
  // at rest: hands before him, the point toward the other and never quite still
  pose(h, f, S, 0.42 + Math.sin(time * 1.7) * 0.07, 0.95 + breath * 0.05, 8.5);
  const sc = e.scene();
  if (sc === LAND || sc === BIRTH) {
    const [t0, t1] = sc === LAND ? [0, LAND_T - 0.5] : DOWN, d = out((t - t0) / (t1 - t0));
    h.z = (1 - d) * 210;
    h.body = clamp((t - t0) / 0.3, 0, 1);
    h.open = 0;
    // point down, both hands on it, until he stands
    h.a = Q; h.ha = Q - right * 0.15; h.hr = 8;
    h.crouch = 1.4 * sm((t - t1 + 0.1) / 0.08) * (1 - sm((t - t1 - 0.12) / 0.34));
    if (sc === LAND) { if (t > t1 + 0.1) { pose(h, f, right, 0.42, 0.95, 8.5); h.rate = 0.6; } return h; }
    const u = ease.outBack(clamp((t - UNFOLD) / 0.5, 0, 1));
    h.open = u;
    h.lift = u * 0.7 - 0.3 * clamp((t - UNFOLD - 0.6) / 1, 0, 1);
    if (t > UNFOLD - 0.25 && t < UNFOLD) h.crouch = 1.6;
    if (t > DRAWS) {
      // out to one side with a turn of the wrist, then the point is laid on the one before him
      const q = clamp((t - DRAWS) / 0.6, 0, 1);
      h.a = f - right * (2.1 - 2.1 * ease.inOutCubic(q)) + right * TAU * (1 - ease.outCubic(q)) * 0.5;
      h.ha = f + right * (1.5 - q * 0.9);
      h.hr = 11;
      h.two = q > 0.8 ? 1 : 0;
      h.lift = 0.4;
      h.light = q * 0.5;
    }
    if (t > FLICK) {
      // the bullets are behind him: down onto his heel, the blade drawn right back along his side
      const q = sm((t - FLICK) / 0.3);
      pose(h, f, right, 2.75, 2.2, 7);
      h.crouch = 1.5 * q; h.tilt = -right * 0.3 * q; h.dx = -cf * 9 * q; h.dy = -sf * 9 * q;
      h.open = 0.72 - 0.4 * q; h.lift = -0.7 * q; h.light = q;
    }
    if (t > CUT) {
      // past, and quite still, his back to what he has done
      pose(h, e.atk, right, -0.5, -0.35, 13, 0);
      h.crouch = 1.5; h.tilt = right * 0.3; h.open = 0.5; h.lift = -0.5; h.light = 1 - out((t - CUT) / 0.6); h.rot = right * 0.2;
      h.rate = 1.8;
    }
    if (t > SPLITS - 0.12) {
      // he straightens, and flicks the blade clean: that is when it comes apart
      const q = out((t - SPLITS + 0.12) / 0.3);
      h.crouch = 1.5 * (1 - q); h.tilt *= 1 - q; h.open = 0.5 + 0.35 * q; h.lift = -0.5 + q; h.rot *= 1 - q;
      h.a = Q + right * 0.5; h.ha = Q - right * 0.8; h.hr = 11;
    }
    if (t > TURNS) { pose(h, f, right, 0.42, 0.95, 8.5); h.rate = 0.5; }
    return h;
  }
  if (sc === SHIFT) {
    // struck down onto one knee over the blade; then the wings throw him up and open
    const down = sm(t / 0.25) * (1 - sm((t - 0.8) / 0.25)), u = Math.sin(clamp((t - 0.8) / 1.6, 0, 1) * Math.PI);
    h.z = 30 * u;
    h.crouch = down * 1.5;
    h.lift = 0.95 * u - 0.9 * down;
    h.open = 0.72 + 0.35 * u - 0.45 * down;
    h.a = down > 0.4 ? Q + right * 0.1 : lerp(Q, -Q, sm((t - 0.85) / 0.25)) ;
    h.ha = down > 0.4 ? Q - right * 0.4 : h.a;
    h.hr = down > 0.4 ? 8 : 11;
    h.tilt = down * right * 0.16;
    h.light = u;
    if (t > 1.9) { pose(h, f, S, 0.42, 0.95, 8.5); h.light = 0.4; }
    return h;
  }
  if (sc === FALL) {
    const F = stage.from, to = F > 0 ? 0 : Math.PI, q = sm((t - 0.2) / APART);
    // the hand on the hilt at his hip, low, then past, then still
    pose(h, to, F, 2.9, 1.9, 7);
    h.crouch = 1.2 * q;
    h.tilt = -F * 0.22 * q;
    h.dx = -F * 5 * q * (t < PAST ? 1 : 0);
    h.open = 0.72 - q * 0.42;
    h.lift = -0.6 * q;
    if (t > TOUCH) { h.light = 1; h.crouch = 1.7; }
    if (t > PAST) {
      h.dx = F * 93 * ease.outExpo(clamp((t - PAST) / 0.2, 0, 1));
      pose(h, to, F, -0.45, -0.3, 13, 0);
      const s = clamp((t - PAST - 0.5) / 0.9, 0, 1);
      h.crouch = 1.4 * (1 - s); h.tilt = F * 0.28 * (1 - s);
      h.open = lerp(0.3, 0.95, out((t - PAST) / 0.3)) * (1 - 0.25 * clamp((t - SHEATHED) / 1, 0, 1));
      h.lift = 0.5 - 0.9 * clamp((t - PAST - 0.4) / 1.6, 0, 1);
      h.light = clamp(1 - (t - PAST) / 0.5, 0, 1);
      h.rate = 2;
    }
    if (t > SHEATHED) { h.tilt = 0.24 * sm((t - SHEATHED) / 0.7) * F; h.crouch = sm((t - SHEATHED) / 0.7); h.a = Q; h.ha = Q - F * 0.3; h.hr = 9; h.rate = 0.7; }
    if (t > BREAKS) { h.left = 0.42; h.gone = clamp((t - BREAKS) / 1.3, 0, 1); h.a = Q; h.body = clamp(1 - (t - BREAKS - 0.9) / (GONE - BREAKS - 0.9), 0, 1); }
    return h;
  }
  if (e.state === 'chase') {
    // on the move the blade trails low behind him; close by it comes up between the two of them
    const v = view.speed, q = clamp((v - 70) / 90, 0, 1), m = view.way;
    if (q > 0) { h.a += angDiff(h.a, m + Math.PI - S * 0.35) * q; h.ha += angDiff(h.ha, m + S * 1.9) * q; h.hr = lerp(8.5, 9.5, q); h.two = 1 - q; h.crouch = q * 0.5; }
    h.open -= q * 0.25; h.lift = -0.4 * q;
    return h;
  }
  if (e.state === 'windup') {
    const k = windOf(e), q = sm(k), tw = (n: number) => S * TAU * n * (1 - ease.outCubic(k));
    h.light = k * 0.6;
    h.open += k * 0.14;
    switch (e.pattern) {
      // the blade is turned once over the hand and taken up by the shoulder
      case 0: pose(h, f, S, 2.3, 1.7, 8); h.a += tw(1); h.crouch = 0.4 * q; h.lift = 0.35 * q; h.two = k > 0.6 ? 1 : 0; break;
      case 1: pose(h, f, S, 2.75, 2.1, 7); h.crouch = 1.2 * q; h.tilt = -S * 0.24 * q; h.lift = -0.5 * q; h.open -= 0.3 * q; h.dx = -cf * 5 * q; h.dy = -sf * 5 * q; break;
      case 2: pose(h, f, S, 2.95, 2.5, 8); h.crouch = 0.7 * q; h.lift = 0.7 * q; break;
      case 3: h.a = -Q + tw(1); h.ha = -Q + S * 0.4; h.hr = 11; h.lift = q; h.crouch = 1.2 * Math.sin(k * Math.PI); break;
      // the point is laid on the other, and begins to circle
      case 4: pose(h, f, S, 0.35 * Math.sin(time * 13) * q, 0.5, 11); h.dx = cf * 3 * q; h.dy = sf * 3 * q; break;
      case 5: h.a = Q + S * 0.7; h.ha = Q + S * 1.2; h.crouch = 1.8 * q; h.lift = 1 * q; h.open += 0.15 * q; break;
      case 6: pose(h, f, S, 2.6, 2.2, 11); h.a += tw(1); h.crouch = q; h.lift = 0.4 * q; break;
      default: h.a = -Q + tw(1); h.ha = -Q + S * 0.25; h.hr = 12; h.lift = q; h.crouch = 0.8 * Math.sin(k * Math.PI); break;
    }
    return h;
  }
  if (e.state === 'recover') {
    // spent: down on one knee, leaning on the blade, the wings hang; at the end he rises with a turn of the wrist
    const u = out(t / 0.3), rise = sm((t - e.sub + 0.5) / 0.4);
    h.a = Q + right * 0.14; h.ha = Q - right * 0.55; h.hr = 8.5;
    h.crouch = 1.35 * u * (1 - rise);
    h.tilt = 0.15 * u * right * (1 - rise);
    h.dy = 1.5 * u * (1 - rise);
    h.open = big ? lerp(0.72, 0.42, u * (1 - rise)) : 0;
    h.lift = -0.95 * u * (1 - rise) + 0.6 * rise;
    if (rise > 0) { h.a += right * TAU * ease.inOutCubic(rise); h.hr = 11; h.two = 0; }
    return h;
  }
  // ---- in the middle of an exchange
  const since = time - view.at, left = view.next - time;
  switch (e.pattern) {
    case 0:
    case 4: {
      const K = CUTS[view.kind2], coming = left > -0.02 && left < 3, up = coming ? sm((LEAD - left) / 0.34) : 0, load = coming ? sm((0.36 - left) / 0.24) : 0, d = view.gap;
      if (e.pattern === 4 && (!coming || left > LEAD)) {
        // he takes his time: the sword over his shoulder, or the point dragging along the ground
        pose(h, f, S, left > 1.5 || !coming ? 2.75 : 2.3, left > 1.5 || !coming ? 0.8 : 1.9, 8.5, 0);
        h.lift = 0.15;
      }
      if (up > 0) {
        const a0 = h.a, b0 = h.ha;
        pose(h, f, S, K.from + load * 0.3, K.hf + load * 0.15, K.r[0] - load * 1.5, K.two ? 1 : 0);
        h.a = a0 + angDiff(a0, h.a) * up; h.ha = b0 + angDiff(b0, h.ha) * up;
      }
      // the weight goes back and down before it goes forward
      const back = (view.kind2 === THRUST ? 8 : view.heavy ? 9 : 6) * load - 4 * up * (1 - load) * (d > 40 ? 1 : 0);
      h.dx = -cf * back; h.dy = -sf * back;
      h.crouch = 0.2 * up + load * (0.6 + K.sink * 0.8);
      h.tilt = S * (0.12 * up + 0.24 * load) * (K.spin ? 1.2 : 1);
      h.light = 0.15 + load * 0.6;
      h.open += 0.1 * up - (view.kind2 === THRUST ? 0.3 * load : 0);
      h.lift = 0.1 + (view.heavy ? 0.9 : 0.4) * load;
      h.rot = S * 0.12 * load;
      // off the ground for the heavy ones
      if (view.heavy && coming && K.hop && left < 0.4) { const q = clamp(1 - left / 0.4, 0, 1) ** 1.35; h.z = K.hop * 4 * q * (1 - q); h.crouch = 0; h.lift = 1 - q * 1.6; }
      break;
    }
    case 1: {
      // u: seconds since this pass was chosen
      const u = time - view.pass, w = view.wait, go = u - w, s = -view.hand;
      if (go < 0) {
        const q = sm(u / Math.max(0.2, w * 0.6)), last = sm((go + 0.16) / 0.12);
        pose(h, e.atk, s, -2.8, -2.05, 7);
        h.crouch = 0.6 * q + 1.1 * last; h.tilt = -s * 0.22 * q - right * 0.12 * last;
        h.dx = -Math.cos(e.atk) * (6 * q + 5 * last); h.dy = -Math.sin(e.atk) * (6 * q + 5 * last);
        h.open = big ? 0.72 - 0.4 * q : 0; h.lift = -0.6 * q; h.light = 0.3 + last * 0.7;
      } else if (go < PASS_T + 0.24) {
        // the edge out on that side as he goes by, then round before him
        pose(h, e.atk, s, lerp(-1.5, 0.55, out((go - PASS_T * 0.6) / 0.16)), lerp(-1.25, 0.35, out((go - PASS_T * 0.6) / 0.16)), 13, 0);
        h.open = big ? 0.34 : 0; h.lift = -0.9; h.light = 1; h.crouch = go > PASS_T ? 1.4 : 0; h.tilt = right * (go > PASS_T ? -0.34 : 0.3); h.rate = 3;
      } else { pose(h, f, s, -2.2, -1.6, 9, 0); h.crouch = 0.5; }
      break;
    }
    case 2: {
      if (time - view.lock < 0.1) {
        // blade on blade: whoever is winning leans over the other
        const m = view.push, press = Math.exp(-(time - view.shove) * 9), given = Math.exp(-(time - view.shoved) * 12), sh = Math.sin(time * 61) * 0.6;
        pose(h, f, S, 0.72, 0.28, 10.5);
        const fwd = (0.5 - m) * 13 + 5 * press - 3.5 * given;
        h.dx = cf * fwd + sh; h.dy = sf * fwd + Math.sin(time * 47) * 0.4;
        h.tilt = right * (0.16 + (0.5 - m) * 0.5 + press * 0.2) + S * 0.05;
        h.crouch = 0.8 + press * 0.7; h.light = 0.7; h.lift = 0.3 + press * 0.7; h.open += press * 0.2; h.rot = -right * (0.5 - m) * 0.3; h.rate = 2.4;
      } else { pose(h, f, S, 2.9, 2.4, 9); h.crouch = 0.8; h.lift = 0.5; }
      break;
    }
    case 3: {
      // up with the blade behind him, and down with all of it
      const u = left > 0 && left < 3 ? left : 9, q = sm((0.75 - u) / 0.45);
      pose(h, f, S, lerp(2.3, 3.0, q), lerp(1.7, 2.6, q), 10);
      h.crouch = 1.4 * sm((0.95 - u) / 0.2) * (1 - sm((0.62 - u) / 0.1));
      if (u < 0.62) { const j = clamp(1 - u / 0.62, 0, 1) ** 1.5; h.z = 30 * 4 * j * (1 - j); h.lift = 1 - j * 1.7; }
      h.light = 0.3 + q * 0.7; h.open += 0.15 * q;
      break;
    }
    case 5: {
      // hanging in the air on slow wings, all his light going into the point; then he turns it on the ground
      const q = sm((t - 0.2) / 0.5), end = sm((t - view.dive + 1.1) / 0.35), hit = Math.exp(-(time - view.jolt) * 5);
      h.dx = Math.sin(time * 1.5) * 9 * q * (1 - end); h.dy = Math.cos(time * 2.7) * 4 * q * (1 - end) - 9 * end;
      h.a = lerp(-Q, Q + TAU * S, end); h.ha = lerp(-Q + S * 0.3, Q, end); h.hr = 12 - end * 3;
      h.tilt = Math.cos(time * 1.5) * 0.12 * (1 - end); h.lift = 0.3 + end * 0.7; h.light = 0.4 + 0.5 * end; h.open = big ? 0.92 : 0;
      if (hit > 0.02) { h.dy -= 9 * hit; h.tilt += S * 1.1 * hit; h.a += S * 1.6 * hit; h.crouch = hit; h.lift -= hit; }
      break;
    }
    case 6: {
      const F = time - view.faceAt < 0.1 ? view.face : f, q = view.charge;
      pose(h, F, S, CUTS[WIDE].from + 0.25 * q, 2.2 + 0.2 * q, 12);
      h.crouch = 0.6 + q; h.tilt = Math.cos(F) * 0.16 + S * 0.1 * q; h.light = 0.3 + 0.7 * q; h.lift = 0.1 + 0.6 * q; h.rot = Math.cos(F) * 0.1; h.dx = Math.sin(time * 50) * q * 0.7;
      break;
    }
    default: {
      // what he holds up is what hangs over them: it presses down as his arms do
      const q = 1 - view.push;
      h.a = -Q + S * 0.12; h.ha = -Q + S * 0.2; h.hr = 13 - q * 3;
      h.crouch = 0.3 + q * 1; h.lift = 0.9 - q * 0.3; h.light = 0.9; h.open += 0.15; h.dy = -5 + Math.sin(time * 2.4) * 2; h.dx = Math.sin(time * 40) * 0.5 * q;
      if (since < 0.6) { h.a = Q; h.ha = Q; h.hr = 11; h.crouch = 1.6; h.dy = 0; h.lift = -0.7; }
    }
  }
  return h;
}
