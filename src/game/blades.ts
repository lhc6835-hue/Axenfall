// A duel with swords and nothing else: what the white swordsman of World Heaven's last stage asks of a player. Cuts of two
// colours (white to be met with the blade, gold to be dashed through), a pass one steps out of on the side without a sword,
// two blades locked together, a world cut in half, a sword struck out of one's hand, swords left standing in the ground, the
// one place his longest cut does not reach, and a blade as large as the sky. Like the dangers in zones.ts they have no body,
// and every screen judges its own cube against them. bladesArt.ts draws them.
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { pace, smite as blow } from './counts';
import { PK } from './fx';
import { GOLD, GREEN, NEAR, at } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const TRADE = 106, PASS = 107, LOCK = 108, SPLIT = 109, DISARM = 110, SKY = 111, BEHIND = 112, GIANT = 113;
export const STEEL = 0xdce8ff;
export const bladesFor = (z: Zone) => z.d + (z.k === TRADE || z.k === DISARM || z.k === BEHIND ? 0.35 : 0.3);
const over = (z: Zone) => { z.t = z.w + z.d + 9; };
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;

/** what this screen has last seen his sword do: only for how he is drawn (duelArt.ts) */
export const view = { at: -9, a: 0, side: 1, gold: false, face: NaN, faceAt: -9, lock: -9, next: -9, heavy: false };

// ---------------- 1. an exchange of blows ----------------
/** how long each cut is seen coming, and how much longer a held-back one hangs in the air */
export const LEAD = 0.72, HELD = 0.3, GRACE = 0.11;
/** no beat is ever faster than this screen's own blade */
const beatOf = (z: Zone) => z.mem?.[0] ?? z.v;
export const SLOWEST = 1.3;
export const isGold = (z: Zone, i: number): boolean => i > 0 && at(z, 10 + i) < 0.42 && !isGold(z, i - 1);
export const isHeld = (z: Zone, i: number) => z.a > 0 && i > 0 && at(z, 40 + i) < 0.34;
export const blowAt = (z: Zone, i: number) => {
  let t = 0.75;
  for (let j = 1; j <= i; j++) t += beatOf(z) + (isHeld(z, j) ? HELD : 0) + (isGold(z, j) || isGold(z, j - 1) ? 0.12 : 0);
  return t;
};
export const tradeTime = (n: number) => 0.75 + (n - 1) * (SLOWEST + 0.2) + 0.4;

// ---------------- 2. the pass ----------------
/** how wide the side with the sword is, how little the other; how fast he goes by */
export const SWORD_SIDE = 58, FREE_SIDE = 8, PASS_T = 0.17;

// ---------------- 3. blades locked ----------------
export const GRIP = 25;

// ---------------- 5. the sword in the ground ----------------
export const FLY_T = 0.34;
export const landsAt = (z: Zone, i: number): [number, number] => { const a = z.a + (i ? (at(z, 3) < 0.5 ? 1 : -1) * 2 : 0) + (at(z, 5 + i) - 0.5) * 0.7; return [Math.round(z.x + Math.cos(a) * 112), Math.round(z.y + Math.sin(a) * 84)]; };

// ---------------- 6. swords for throwing ----------------
export const REACH_FOR = 17;
export const swordAt = (z: Zone, i: number): [number, number] => { const a = z.a + (i * TAU) / z.n, R = i & 1 ? 88 : 58; return [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)]; };

// ---------------- 7. behind his back ----------------
export const BACK = 0.52, SWEEP_T = 0.16;
/** which way he faces, u seconds into round r */
export const facing = (z: Zone, r: number, u: number) => {
  let a = z.a;
  for (let j = 0; j < r; j++) a += turnOf(z, j) * z.v + (0.55 + at(z, 20 + j) * 0.9) * Math.PI;
  return a + turnOf(z, r) * Math.min(u, z.v);
};
const turnOf = (z: Zone, r: number) => (at(z, 30 + r) < 0.5 ? 1 : -1) * 0.62;
export const roundsIn = (z: Zone) => Math.round((z.d - 0.05) / z.v);
export const behind = (a: number, x: number, y: number, px: number, py: number) => Math.abs(angDiff(a + Math.PI, Math.atan2(py - y, px - x))) < BACK;

// ---------------- 8. the great sword ----------------
export const HALF = 46;
/** signed distance from the middle of the great blade */
export const across = (z: Zone, x: number, y: number) => -(x - z.x) * Math.sin(z.a) + (y - z.y) * Math.cos(z.a);

/** which way a blade should face for the sake of this game, or null */
export function bladeFacing(z: Zone, run: Run, x: number, y: number): number | null {
  if (z.k < TRADE || !near(z, x, y)) return null;
  const e = run.boss;
  return z.k === PASS ? (z.t < z.w ? Math.atan2(z.y - y, z.x - x) : null) : e ? Math.atan2(e.y - y, e.x - x) : Math.atan2(z.y - y, z.x - x);
}

/** a duel is decided between the two of them: a point won here counts whatever weapon it was won with */
export function point(run: Run, n: number) {
  const e = run.boss, p = run.player, fx = run.fx;
  if (!e || e.dead) return;
  const a = Math.atan2(e.y - p.y, e.x - p.x), z = e.z;
  fx.crescent(e.x, e.y, e.r + 14, a + Math.PI - 1.2, a + Math.PI + 1.2, 4, 0xffffff, 0.16);
  fx.tracer(p.x, p.y, e.x, e.y, STEEL, 2, 0.14);
  fx.sparks(e.x, e.y, a, 0.9, 10, 210, 0xffffff, STEEL, 0.3);
  run.hitstop(0.05, true);
  e.z = 0;
  run.damageEnemy(e, p.sword.dmg() * n + e.max * 0.0021 * n, Math.cos(a) * 60, Math.sin(a) * 60, true, 'parry');
  e.z = z;
}

export function stepBlade(run: Run, z: Zone, dt: number) {
  const p = run.player, fx = run.fx, t = z.t - z.w, was = t - dt, can = !p.dead && !run.over, on = was < 0 && t >= 0, first = !z.mem, e = run.boss;
  const smite = (dmg: number, a: number) => { const hit = blow(run, dmg, a); if (hit) z.dmg *= 0.82; return hit; };
  const pass = (T: number) => was < T && t >= T;
  const say = (s: string, c = '#dfe9ff', n = 1.4) => fx.pop(p.x, p.y - 20, s, c, n, true);
  const mine = can && near(z, p.x, p.y);
  const from = Math.atan2((e?.y ?? z.y) - p.y, (e?.x ?? z.x) - p.x);
  /** his sword goes across: seen from him toward the cube */
  const slash = (gold: boolean, a = from + Math.PI, R = 0) => {
    view.side = -view.side; view.at = run.clock; view.a = a; view.gold = gold;
    const c = gold ? GOLD : 0xffffff, x = e?.x ?? z.x, y = e?.y ?? z.y, d = R || Math.min(130, Math.max(48, Math.hypot(p.x - x, p.y - y)));
    fx.crescent(x, y, d, a - 1.25, a + 1.25, gold ? 7 : 5, c, 0.2);
    fx.crescent(x, y, d - 7, a - 1, a + 1, 3, gold ? 0xfff4c8 : 0x9cc0ff, 0.26);
    fx.light(x + Math.cos(a) * d * 0.7, y + Math.sin(a) * d * 0.7, 70, c, 0.8, 0.16);
  };
  /** a white blow lands: to be met with the blade, or slipped by a dash. True once it has been settled */
  const meet = (T: number, k: number): 'parry' | 'dash' | 'hit' | null => {
    if (t < T) return null;
    if (!p.sword.guards(from) && p.inv <= 0 && t < T + GRACE) return null;
    const r = run.hazard(k, from);
    if (r === 'hit') z.dmg *= 0.82;
    return r;
  };
  switch (z.k) {
    case TRADE: {
      // the beat, blows settled, blows met
      const m = (z.mem ??= [clamp(Math.max(z.v, pace(run)), z.v, SLOWEST), 0, 0, 0]);
      if (first) sfx.cue('dl_stance');
      const i = m[1];
      if (i >= z.n) return;
      const T = blowAt(z, i), gold = isGold(z, i);
      view.next = run.clock + T - t; view.heavy = gold;
      if (pass(T - LEAD)) sfx.cue(gold ? 'dl_gold' : 'dl_white', 0.75, 1 + i * 0.02);
      if (pass(T)) { slash(gold); sfx.cue(gold ? 'dl_heavy' : 'dl_cut', 0.9, 0.96 + (i % 3) * 0.05); run.camKick(from + Math.PI, 2); }
      let r: string | null = mine ? null : t >= T + GRACE ? 'far' : null;
      if (mine && !gold) r = meet(T, z.dmg);
      else if (mine && t >= T) {
        if (p.inv > 0) r = p.hurtFlash > 0 ? 'far' : 'slip';
        else if (t >= T + GRACE) { smite(z.dmg * 1.15, from); r = 'hit'; }
      }
      if (!r) return;
      m[1]++;
      if (r === 'parry' || r === 'slip') {
        m[2]++;
        if (r === 'slip') { run.dashDodges++; fx.pop(p.x, p.y - 16, '통과!', '#ffe08a', 1.2, true); sfx.cue('dl_slip'); fx.ring(p.x, p.y, 5, 26, 0.25, GOLD, 2); }
        point(run, r === 'slip' ? 1.5 : 1.2);
      } else if (r === 'dash') m[2]++;
      if (m[1] < z.n) return;
      if (m[2] === z.n && mine) { say('한 치도 밀리지 않았습니다!'); point(run, 2.5); sfx.cue('dl_win'); }
      over(z);
      return;
    }
    case PASS: {
      if (first) { z.mem = [0]; sfx.cue('dl_crouch'); }
      if (on) { sfx.cue('dl_dash'); run.shake(4, true); fx.dust(z.x, z.y + 6, 8, z.a + Math.PI, 0.7); }
      if (t < 0 || z.mem![0]) return;
      const u0 = (p.x - z.x) * Math.cos(z.a) + (p.y - z.y) * Math.sin(z.a), v = (-(p.x - z.x) * Math.sin(z.a) + (p.y - z.y) * Math.cos(z.a)) * z.n, f = z.v * clamp(t / PASS_T, 0, 1);
      if (f < u0 && t < PASS_T) return;
      z.mem![0] = 1;
      if (!mine || u0 < -12 || u0 > z.v + 14 || v > SWORD_SIDE || v < -70) return;
      const a = Math.atan2(z.y - p.y, z.x - p.x);
      if (v > -FREE_SIDE) {
        const r = run.hazard(z.dmg, a);
        if (r === 'parry') point(run, 1.6);
        return;
      }
      fx.pop(p.x, p.y - 16, '스쳐 벴습니다!', '#dfe9ff', 1.2, true);
      fx.crescent(p.x, p.y, 20, z.a + Math.PI / 2 * -z.n - 1, z.a + Math.PI / 2 * -z.n + 1, 4, 0xffffff, 0.18);
      sfx.cue('dl_graze');
      point(run, 1.8);
      return;
    }
    case LOCK: {
      // how far the crossing has been pushed (1: won, 0: lost), presses counted so far, where the cube is held, whether it is over
      if (first) sfx.cue('dl_raise');
      if (t < 0) return;
      if (!z.mem) {
        z.mem = [0.5, p.taps, mine ? Math.atan2(p.y - z.y, p.x - z.x) : NaN, 0];
        if (mine) { sfx.cue('dl_clash'); run.shake(7, true); run.flash(0.25, 0xe8f0ff); }
      }
      const m = z.mem, a = m[2];
      if (Number.isNaN(a) || m[3] || !can) return;
      const u = clamp(t / 0.18, 0, 1), lean = (m[0] - 0.5) * 16, gx = z.x + Math.cos(a) * (GRIP - lean * 0.4), gy = z.y + Math.sin(a) * (GRIP - lean * 0.4);
      p.x += (gx - p.x) * (u >= 1 ? 1 : u * 0.35);
      p.y += (gy - p.y) * (u >= 1 ? 1 : u * 0.35);
      p.vx = p.vy = 0;
      p.hopping = 2;
      p.gripped = 2;
      p.sword.deflect(a + Math.PI, false);
      p.sword.lunge = 0;
      view.lock = run.clock;
      const n = p.taps - m[1];
      m[1] = p.taps;
      const X = z.x + Math.cos(a) * (GRIP * 0.52 - lean), Y = z.y + Math.sin(a) * (GRIP * 0.52 - lean);
      if (n > 0) {
        m[0] += n * 0.095;
        fx.sparks(X, Y, a + Math.PI, 1, 5, 170, 0xffffff, STEEL, 0.22);
        run.camKick(a + Math.PI, 1.6);
        sfx.cue('dl_push', 0.7, 0.9 + m[0] * 0.4);
      }
      m[0] -= z.v * dt;
      // now and then he throws his whole weight into it
      for (let i = 1; i < z.d; i++) if (pass(i)) { m[0] -= 0.09; fx.ring(X, Y, 4, 30, 0.22, 0xffffff, 3); run.shake(4, true); sfx.cue('dl_grind'); }
      if (Math.random() < 0.8) fx.sparks(X, Y, Math.random() * TAU, 0.6, 1, 120, 0xffffff, GOLD, 0.2);
      if (m[0] >= 1) {
        m[3] = 1;
        say('밀어냈습니다!');
        sfx.cue('dl_win');
        run.flash(0.35, 0xffffff);
        run.shake(8, true);
        fx.ring(X, Y, 6, 80, 0.4, 0xffffff, 4);
        point(run, 6.5);
        p.vx = Math.cos(a) * 60; p.vy = Math.sin(a) * 60;
        over(z);
      } else if (m[0] <= 0 || t > z.d - 0.05) {
        const lost = m[0] < 0.4;
        m[3] = 1;
        p.vx = Math.cos(a) * 380; p.vy = Math.sin(a) * 380;
        fx.ring(X, Y, 6, 60, 0.3, 0xffffff, 4);
        run.shake(7, true);
        sfx.cue('dl_thrown');
        if (lost) smite(z.dmg, a + Math.PI);
        else { fx.pop(p.x, p.y - 18, '비겼습니다', '#dfe9ff', 1.2, true); point(run, 2); }
        over(z);
      }
      return;
    }
    case SPLIT: {
      const s = (-(p.x - z.x) * Math.sin(z.a) + (p.y - z.y) * Math.cos(z.a)) * z.n;
      if (first) { z.mem = [0]; sfx.cue('dl_raise'); }
      if (on) {
        view.at = run.clock; view.a = z.a; view.gold = false;
        sfx.cue('dl_split');
        run.shake(11, true);
        run.flash(0.4, 0xf0f6ff);
        const c = Math.cos(z.a), q = Math.sin(z.a);
        fx.tracer(z.x - c * 300, z.y - q * 300, z.x + c * 300, z.y + q * 300, 0xffffff, 7, 0.22);
        for (let i = -8; i <= 8; i++) fx.shards(z.x + c * i * 26, z.y + q * i * 26, 2, 0x8ea4dc, 0x2c3670, 1.2);
        if (mine && s > 5) { z.mem![0] = 2; point(run, 2.6); sfx.cue('dl_good'); }
      }
      if (t < 0 || t > z.d || !mine || s > 2) return;
      // the ground is gone on this side: it is a long way down, and the cube is thrown back up
      if (!z.mem![0]) { z.mem![0] = 1; if (smite(z.dmg, z.a - (Math.PI / 2) * z.n)) fx.pop(p.x, p.y - 18, '떨어졌습니다!', '#ff8a9a', 1.3, true); }
      p.x += -Math.sin(z.a) * z.n * 210 * dt;
      p.y += Math.cos(z.a) * z.n * 210 * dt;
      return;
    }
    case DISARM: {
      // where the sword is: 0 in hand, 1 flying, 2 in the ground, 3 taken up again; the round it belongs to; blow settled
      const m = (z.mem ??= [0, -1, 1]);
      if (first) sfx.cue('dl_stance');
      const r = Math.floor(t / z.v), u = t - r * z.v;
      if (t >= 0 && r < z.n && m[1] !== r) {
        m[1] = r; m[0] = mine ? 1 : 3; m[2] = mine ? 0 : 1;
        slash(false);
        if (mine) {
          sfx.cue('dl_disarm');
          run.shake(7, true);
          run.hitstop(0.08, true);
          fx.sparks(p.x, p.y, from + Math.PI, 1.2, 16, 230, 0xffffff, STEEL, 0.35);
          fx.pop(p.x, p.y - 18, '검을 놓쳤습니다!', '#ffb0b8', 1.4, true);
        }
      }
      if (m[1] < 0 || !can) return;
      const [x, y] = landsAt(z, m[1]);
      if (m[0] === 1 || m[0] === 2) p.bare = 2;
      if (m[0] === 1 && u >= FLY_T) { m[0] = 2; sfx.cue('dl_stuck'); fx.dust(x, y + 3, 6); fx.ring(x, y, 3, 26, 0.3, STEEL, 2); }
      if (m[0] === 2 && Math.hypot(p.x - x, p.y - y) < 15) { m[0] = 3; sfx.cue('dl_draw'); fx.ring(x, y, 4, 34, 0.3, GREEN, 3); fx.sparks(x, y, -Math.PI / 2, 0.9, 10, 160, 0xffffff, STEEL, 0.3); fx.pop(p.x, p.y - 18, '받아치세요!', '#8affc0', 1.3, true); }
      const T = m[1] * z.v + z.v - 0.4;
      if (t < T) { view.next = run.clock + T - t; view.heavy = true; }
      if (pass(T - LEAD) && mine) sfx.cue('dl_white', 0.8, 0.85);
      if (pass(T)) { slash(false, from + Math.PI); sfx.cue('dl_heavy', 0.9, 0.85); run.shake(5, true); }
      if (m[2]) return;
      if (t < T) return;
      let q: string | null;
      if (m[0] < 3) { q = p.inv > 0 ? 'dash' : 'hit'; if (q === 'hit') smite(z.dmg * 1.1, from); } else q = meet(T, z.dmg);
      if (!q) return;
      m[2] = 1;
      m[0] = 3;
      if (q === 'parry') { point(run, 3.4); say('되받아쳤습니다!'); }
      return;
    }
    case SKY: {
      // swords thrown so far, presses counted so far, then which are gone
      const m = (z.mem ??= [0, p.taps, ...Array(z.n).fill(0)]);
      if (first) sfx.cue('dl_rise');
      if (t < 0 || !can) { m[1] = p.taps; return; }
      const tap = p.taps > m[1];
      m[1] = p.taps;
      if (on) for (let i = 0; i < z.n; i++) { const [x, y] = swordAt(z, i); fx.tracer(x, y - 170, x, y, 0xffffff, 3, 0.16); fx.dust(x, y + 3, 4); if (i === 0) sfx.cue('dl_rain'); }
      if (t >= z.d) {
        if (!pass(z.d)) return;
        view.at = run.clock; view.a = Math.PI / 2; view.gold = false;
        run.shake(11, true);
        fx.ring(e?.x ?? z.x, e?.y ?? z.y, 8, 120, 0.45, 0xffffff, 5);
        if (m[0] >= z.v) { sfx.cue('dl_crash'); say('떨어뜨렸습니다!'); point(run, 7); }
        else { sfx.cue('dl_dive'); if (mine && smite(z.dmg, from)) fx.pop(p.x, p.y - 18, '너무 늦었습니다', '#ff8a9a', 1.2, true); }
        return;
      }
      if (!tap || m[0] >= z.v) return;
      for (let i = 0; i < z.n; i++) {
        const [x, y] = swordAt(z, i);
        if (m[2 + i] || Math.hypot(p.x - x, p.y - y) > REACH_FOR) continue;
        m[2 + i] = t + 0.001;
        m[0]++;
        const X = e?.x ?? z.x, Y = (e?.y ?? z.y) - 78;
        fx.tracer(x, y, X, Y, 0xffffff, 4, 0.22);
        fx.sparks(X, Y, Math.atan2(Y - y, X - x), 0.9, 12, 200, 0xffffff, STEEL, 0.35);
        fx.light(X, Y, 70, 0xffffff, 0.9, 0.2);
        run.camKick(Math.atan2(y - Y, x - X), 2);
        sfx.cue('dl_throw', 1, 0.94 + m[0] * 0.08);
        fx.pop(p.x, p.y - 18, m[0] >= z.v ? '명중!' : `${m[0]} / ${z.v}`, m[0] >= z.v ? '#8affc0' : '#dfe9ff', 1.3, true);
        point(run, 1);
        break;
      }
      return;
    }
    case BEHIND: {
      // rounds got through
      const m = (z.mem ??= [0]), r = Math.floor(t / z.v), u = t - r * z.v;
      if (first) sfx.cue('dl_raise', 0.9, 0.85);
      if (t < 0 || r >= roundsIn(z)) { if (t < 0) { view.face = facing(z, 0, 0); view.faceAt = run.clock; } return; }
      view.face = facing(z, r, u);
      view.faceAt = run.clock;
      if (pass(r * z.v)) sfx.cue('dl_charge', 0.9, 1 + r * 0.05);
      const T = (r + 1) * z.v - 0.02 - SWEEP_T;
      if (!pass(T)) return;
      const a = facing(z, r, z.v);
      view.at = run.clock; view.a = a; view.gold = false;
      for (let i = 0; i < 4; i++) fx.crescent(z.x, z.y, 40 + i * 34, a - Math.PI + BACK + 0.08, a + Math.PI - BACK - 0.08, 8 - i, i & 1 ? 0x9cc0ff : 0xffffff, 0.24 + i * 0.03);
      fx.light(z.x, z.y, 190, 0xffffff, 0.8, 0.2);
      run.shake(8, true);
      sfx.cue('dl_wide');
      if (!mine) return;
      if (behind(a, z.x, z.y, p.x, p.y)) { m[0]++; fx.pop(p.x, p.y - 16, '등을 잡았습니다!', '#8affc0', 1.2, true); point(run, 2.6); if (m[0] === roundsIn(z) && m[0] > 1) point(run, 1.5); }
      else smite(z.dmg, from);
      return;
    }
    default: {
      // how high it still hangs (1: out of reach, 0: down), presses counted so far, whether the cube got out from under it
      const m = (z.mem ??= [1, p.taps, 0]);
      if (first) sfx.cue('dl_giant');
      const v = Math.abs(across(z, p.x, p.y)), under = v < HALF && mine;
      if (t < 0 || m[2] === 2) { m[1] = p.taps; return; }
      const n = p.taps - m[1];
      m[1] = p.taps;
      m[0] -= (dt / z.v) * (1 + t * 0.35);
      if (under) {
        // its weight presses on whoever stands beneath
        p.x -= p.vx * dt * 0.48;
        p.y -= p.vy * dt * 0.48;
        if (n > 0) {
          m[0] = Math.min(1, m[0] + n * 0.15);
          fx.sparks(p.x, p.y - 12, -Math.PI / 2, 1.3, 7, 170, 0xffffff, STEEL, 0.25);
          fx.ring(p.x, p.y - 8, 3, 20, 0.18, 0xffffff, 2);
          sfx.cue('dl_push', 0.8, 1.1);
        }
      } else if (!m[2] && mine) { m[2] = 1; fx.pop(p.x, p.y - 16, '빠져나왔습니다!', '#8affc0', 1.2, true); }
      if (m[0] > 0 && t < z.d - 0.1) return;
      m[2] = 2;
      const c = Math.cos(z.a), q = Math.sin(z.a);
      sfx.cue('dl_slam');
      run.shake(12, true);
      run.flash(0.35, 0xf0f6ff);
      for (let i = -9; i <= 9; i++) { fx.dust(z.x + c * i * 24, z.y + q * i * 24, 3); fx.shards(z.x + c * i * 24, z.y + q * i * 24, 2, 0xb8c8f4, 0x38447c, 1.4); }
      if (under) smite(z.dmg, Math.atan2(z.y - p.y, z.x - p.x));
      else if (mine) point(run, 3.6);
      z.t = Math.max(z.t, z.w + z.d - 0.12);
      for (let i = 0; i < 14; i++) fx.spawn(PK.Star, z.x + c * (Math.random() - 0.5) * 340, z.y + q * (Math.random() - 0.5) * 340, 0, -30, 0.7, i & 1 ? 0xffffff : 0x9cc0ff, { s: 2 });
    }
  }
}
