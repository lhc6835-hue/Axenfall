// What keeps a great body from jumping. A pose is worked out afresh for every moment, so when a blow begins or ends, or a body
// turns about, the new pose may lie far from the last one. The gap is then remembered, with the speed the limb had, and let go
// over a quarter of a second. Between such turns nothing lags: a blow falls exactly where and when it is meant to.
const FREQ = 15, DAMP = 0.84, FAST = 420;
export interface Gap { /** what was asked for */ p: number[]; /** how far what is shown lies off it, and how fast that changes */ o: number[] | null; v: number[] | null; /** how fast it is moving */ s: number[] }

/** p is where it should be: moved to where it is shown. was: the same a step ago; fresh: a new pose has begun */
export function carry(p: number[], was: Gap | null, fresh: boolean, dt: number, dx = 0, dy = 0): Gap {
  const n = p.length, now: Gap = { p: p.slice(), o: null, v: null, s: new Array(n).fill(0) };
  if (!was) return now;
  if (dt <= 0) { now.o = was.o; now.v = was.v; now.s = was.s; if (now.o) for (let i = 0; i < n; i++) p[i] += now.o[i]; return now; }
  let o = was.o, v = was.v;
  if (fresh) {
    let far = 0; o = new Array(n); v = new Array(n);
    for (let i = 0; i < n; i++) { const q = (o[i] = was.p[i] + (was.o ? was.o[i] : 0) + (i & 1 ? dy : dx) - p[i]); v[i] = Math.max(-FAST, Math.min(FAST, was.s[i])) * 0.6; if (Math.abs(q) > far) far = Math.abs(q); }
    if (far > 300) o = v = null;
  }
  if (o && v) {
    const a: number[] = new Array(n), b: number[] = new Array(n); let live = 0;
    for (let i = 0; i < n; i++) {
      let x = o[i], w = v[i]; for (let k = 0, h = dt / 2; k < 2; k++) { w += (-FREQ * FREQ * x - 2 * DAMP * FREQ * w) * h; x += w * h; }
      a[i] = x; b[i] = w; if (Math.abs(x) > live) live = Math.abs(x); if (Math.abs(w) * 0.05 > live) live = Math.abs(w) * 0.05; p[i] += x;
    }
    if (live > 0.08) { now.o = a; now.v = b; }
  }
  for (let i = 0; i < n; i++) now.s[i] = fresh ? (v ? v[i] : 0) : (p[i] - was.p[i] - (was.o ? was.o[i] : 0) - (i & 1 ? dy : dx)) / dt;
  return now;
}

/** a word for the pose a body is in: it changes when a state, a blow or a side does */
const names = new WeakMap<object, number>(); let named = 0;
export function poseKey(e: { state: string; pattern: number; scene(): unknown }, z: object | null, side: number) {
  let n = 0; if (z) { n = names.get(z) ?? 0; if (!n) names.set(z, (n = ++named)); }
  return `${e.state}${e.pattern}${e.scene() ? 1 : 0}${side}:${n}`;
}
/** an angle told so that it lies next to the one before: a turn never goes the long way round */
const turns = new WeakMap<object, Map<string, number>>();
export function near(e: object, name: string, a: number): number {
  let m = turns.get(e); if (!m) turns.set(e, (m = new Map())); const o = m.get(name);
  if (o !== undefined) { let d = (a - o) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; a = o + d; }
  if (Math.abs(a) > 40) a %= Math.PI * 2; m.set(name, a); return a;
}
interface One { t: number; key: string; g: Gap }
const all = new WeakMap<object, Map<string, One>>();
const of = (e: object) => { let m = all.get(e); if (!m) all.set(e, (m = new Map())); return m; };
/** a handful of numbers of one body, that go over softly whenever key changes */
export function glide(e: object, name: string, key: string, time: number, vals: number[]): number[] {
  const m = of(e), w = m.get(name), dt = w ? time - w.t : 0, p = vals.slice(), old = !w || dt > 0.4 || dt < 0;
  m.set(name, { t: time, key, g: carry(p, old ? null : w!.g, !old && w!.key !== key, Math.min(dt, 0.05)) });
  return p;
}
interface Spring { t: number; x: number; v: number }
const springs = new WeakMap<object, Map<string, Spring>>();
/** one number that runs after another like a weight on a spring: damp under 1 lets it swing past */
export function spring(e: object, name: string, to: number, time: number, freq: number, damp = 1): number {
  let m = springs.get(e); if (!m) springs.set(e, (m = new Map()));
  let s = m.get(name); if (!s || time < s.t || time - s.t > 0.4 || Math.abs(to - s.x) > 300) { m.set(name, (s = { t: time, x: to, v: 0 })); return to; }
  const dt = Math.min(time - s.t, 0.05); s.t = time; if (dt <= 0) return s.x;
  const n = Math.max(1, Math.ceil(dt * freq * 4)), h = dt / n; for (let i = 0; i < n; i++) { s.v += (freq * freq * (to - s.x) - 2 * damp * freq * s.v) * h; s.x += s.v * h; }
  return s.x;
}
/** the same without any swing: it only draws near */
export const soft = (e: object, name: string, to: number, time: number, rate = 11) => spring(e, name, to, time, rate, 1);
