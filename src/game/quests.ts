// What the open country of World Legacy asks of a player. The goblin chief: holes he peeps out of, traps he can be led
// into, a flag to be held under falling javelins, trees to be felled on top of him, a wheat field on fire. The hero, for
// whom the player is the monster: a fight in turns, potions to be broken before he drinks, pots to be thrown at him, small
// errands against the clock, and chicks to be brought home. Like the dangers in zones.ts they have no body, and every
// screen judges its own cube against them. questsArt.ts draws them.
import { TAU, angDiff, clamp } from '../engine/math';
import { sfx } from '../engine/audio';
import { cut, smite as blow } from './counts';
import { PK } from './fx';
import { GOLD, GREEN, NEAR, RED, at, reward } from './graces';
import type { Run } from './run';
import type { Zone } from './zones';

export const MOLE = 114, SNARE = 115, BANNER = 116, TIMBER = 117, BACKFIRE = 118, COMMAND = 119, POTION = 120, POTS = 121, QUEST = 122, ESCORT = 123;
export const questsFor = (z: Zone) => z.d + 0.35;
type P2 = [number, number];
const ring = (z: Zone, a: number, R: number): P2 => [Math.round(z.x + Math.cos(a) * R), Math.round(z.y + Math.sin(a) * R * 0.86)];
const near = (z: Zone, x: number, y: number) => Math.hypot(x - z.x, y - z.y) < NEAR;
export const roundsIn = (z: Zone) => Math.round((z.d - 0.05) / z.v);

// ---------------- the chief ----------------
/** holes: how many, when in a round a head comes up, how near a blade has to be */
export const HOLES = 6, PEEP = 0.62, BONK = 32;
export const holeAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / HOLES, 60);
/** which hole he comes up in: never far from the last one */
export const moleIn = (z: Zone, r: number) => { let h = Math.floor(at(z, 2) * HOLES); for (let j = 1; j <= r; j++) h = (h + [1, 5, 2, 4][Math.floor(at(z, 3 + j) * 4)]) % HOLES; return h; };
/** the turnips held up beside him */
export const dollsIn = (z: Zone, r: number) => [0, 1].slice(0, z.a > 0 ? 2 : 1).map((j) => (moleIn(z, r) + [2, 3, 4][Math.floor(at(z, 40 + r * 2) * 3)] + j * 1) % HOLES).filter((h) => h !== moleIn(z, r));

export const TRAP_R = 14;
export const trapAt = (z: { x: number; y: number }, i: number, n: number): P2 => { const a = at(z as Zone, 1) * TAU + (i * TAU) / n + (at(z as Zone, 2 + i) - 0.5) * 0.5, R = 62 + at(z as Zone, 12 + i) * 26; return ring(z as Zone, a, R); };

/** the flag: the circle round it, and how much of the time one has to spend inside */
export const CIRCLE = 34, HELD = 0.6, SPEAR = 0.9, SPEAR_R = 12, SPEAR_GAP = 0.6;
export const flagAt = (z: Zone, t: number) => ring(z, at(z, 1) * TAU + (z.n > 1 && t > z.d * 0.5 ? 2.1 : 0), 68);

/** trees: how far from him they stand, how long they are, how straight they must fall */
export const TREE_R = 60, TREE_L = 80, STRAIGHT = 0.34, FALLS = 0.42, STONE_GAP = 1.05;
export const treeAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + i * (1.7 + at(z, 2 + i) * 1.2), TREE_R);

/** the field: its squares, and how long each burns */
export const FC = 13, FR = 8, FS = 20, BURNS = 1.5;
export const plotAt = (z: Zone, i: number): P2 => [z.x + ((i % FC) - (FC - 1) / 2) * FS, z.y + (Math.floor(i / FC) - (FR - 1) / 2) * FS];
const plotIn = (z: Zone, x: number, y: number) => { const c = Math.floor((x - z.x) / FS + FC / 2), r = Math.floor((y - z.y) / FS + FR / 2); return c < 0 || r < 0 || c >= FC || r >= FR ? -1 : r * FC + c; };

// ---------------- the hero ----------------
/** three commands on the ground: strike, guard, step aside */
export const TILE_R = 21;
export const tileAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / 3, 62);
/** what the round needs: 0 strike (he is winded), 1 guard (a heavy blow), 2 step aside (a spell) */
export const needs = (z: Zone, r: number) => { let k = Math.floor(at(z, 2) * 3); for (let j = 1; j <= r; j++) k = (k + 1 + Math.floor(at(z, 3 + j) * 1.999)) % 3; return k; };

/** potions: where each stands, whether it is a bad one that he should be let drink */
export const BOTTLE = 28, STOPS = 0.4;
export const potionAt = (z: { x: number; y: number }, i: number): P2 => { if (i < 0) return [z.x, z.y]; let a = at(z as Zone, 1) * TAU; for (let j = 1; j <= i; j++) a += (at(z as Zone, 2 + j) < 0.5 ? 1 : -1) * (1.7 + at(z as Zone, 12 + j) * 0.9); return ring(z as Zone, a, 66); };
export const foul = (z: Zone, i: number) => z.n > 4 && (i === 1 || (i > 2 && at(z, 30 + i) < 0.45));
/** where he is on his round, t seconds into it */
export const heroAt = (z: { x: number; y: number }, n: number, v: number, t: number): P2 => {
  const i = clamp(Math.floor(t / v), 0, n - 1), f = clamp((t - i * v - 0.25) / (v - 0.25 - STOPS), 0, 1), q = f * f * (3 - 2 * f), [ax, ay] = potionAt(z, i - 1), [bx, by] = potionAt(z, i);
  const d = Math.hypot(bx - ax, by - ay) || 1, L = 1 - 13 / d;
  return [ax + (bx - ax) * q * L, ay + (by - ay) * q * L];
};

/** pots: how near one is picked up, and the bar of his shield */
export const PICK = 12, FLY = 0.24, BEAM = 0.72, BEAM_W = 9;
export const potAt = (z: Zone, i: number) => ring(z, at(z, 1) * TAU + (i * TAU) / (z.n + 2), 78 + at(z, 2 + i) * 10);

/** errands: 0 slimes to cut, 1 flowers to pick, 2 a flag to run to, 3 to stand still */
export const TASKS = ['슬라임 셋을 베세요', '꽃 네 송이를 모으세요', '깃발까지 달리세요', '가만히 멈춰 서세요'];
export const taskOf = (z: Zone, r: number) => { let k = Math.floor(at(z, 2) * 4); for (let j = 1; j <= r; j++) k = (k + 1 + Math.floor(at(z, 3 + j) * 2.999)) % 4; return k; };
export const goalOf = (k: number) => [3, 4, 1, 1][k];
export const thingAt = (z: Zone, r: number, i: number): P2 => { const a = at(z, 30 + r) * TAU, k = taskOf(z, r); return k === 2 ? ring(z, a, 98) : ring(z, a + (i - 1.5) * (k === 1 ? 0.62 : 0.8), 56 + at(z, 50 + r * 5 + i) * 26); };

/** chicks: how many points of the path lie between them, and the gate */
export const GAP = 5, STEP = 3, CHICKS = 4, DROP = 0.95, DROP_R = 14, OPENS = 0.56;
export const gateAt = (z: Zone) => ring(z, at(z, 1) * TAU, 84);
/** the notes kept for the chicks: lost, home (bits), then a pair for each falling blade, then the path */
export const PATH = 2 + 24;
export const chickAt = (m: number[], i: number): P2 => { const n = (m.length - PATH) / 2, j = clamp(n - 1 - (i + 1) * GAP, 0, n - 1); return [m[PATH + j * 2], m[PATH + j * 2 + 1]]; };

/** spears that come down where one stood: number j lands at (j + 1) * gap; its place is noted when it is first seen */
export const landsAt = (j: number, gap: number) => 0.55 + (j + 1) * gap;

/** where a blade without a mouse should go: the thing one is asked to cut, when it is near */
export function questFacing(z: Zone, x: number, y: number): number | null {
  const m = z.mem, t = z.t - z.w;
  if (z.k < MOLE || z.k > ESCORT || !m || t < 0 || t > z.d) return null;
  const r = Math.floor(t / z.v), to = (L: P2[], R: number) => { let b: P2 | null = null; for (const q of L) { const d = Math.hypot(q[0] - x, q[1] - y); if (d < R) { R = d; b = q; } } return b && Math.atan2(b[1] - y, b[0] - x); };
  switch (z.k) {
    case MOLE: return r < roundsIn(z) && m[2] !== r && t - r * z.v > PEEP - 0.15 ? to([moleIn(z, r), ...dollsIn(z, r)].map((i) => holeAt(z, i)), BONK + 4) : null;
    case TIMBER: return r < z.n && m[2 + r * 3] < 2 ? to([treeAt(z, r)], 36) : null;
    case POTION: return r < z.n && !m[2 + r] ? to([potionAt(z, r)], BOTTLE + 6) : null;
    case POTS: return m[2] ? Math.atan2(z.y - y, z.x - x) : null;
    case QUEST: return m[4] === r && taskOf(z, r) === 0 && m[2] < 3 ? to([0, 1, 2].filter((i) => !(m[3] & (1 << i))).map((i) => thingAt(z, r, i)), 40) : null;
  }
  return null;
}

// ---------------- a step ----------------
export function stepQuest(run: Run, z: Zone, dt: number) {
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
  /** a cut made just now that reaches (x, y) */
  const reaches = (a: number | null, x: number, y: number, R: number) => { const d = Math.hypot(x - p.x, y - p.y); return a !== null && d < R && (d < 16 || Math.abs(angDiff(a, toward(x, y))) < 1.15); };
  /** things thrown at the place where one stands: noted from m[o], three numbers each */
  const rain = (m: number[], o: number, gap: number, lead: number, R: number, till: number, aim: (j: number) => P2, c: number) => {
    for (let j = 0; landsAt(j, gap) < till; j++) {
      const T = landsAt(j, gap);
      if (t < T - lead || was > T) continue;
      if (m[o + j * 2] === undefined || m[o + j * 2] !== m[o + j * 2]) { [m[o + j * 2], m[o + j * 2 + 1]] = aim(j); }
      if (!pass(T)) continue;
      const x = m[o + j * 2], y = m[o + j * 2 + 1];
      sfx.cue('lg_spear', 0.7, 0.92 + (j % 3) * 0.08);
      fx.light(x, y, 34, c, 0.8, 0.16);
      fx.ring(x, y, 3, R + 6, 0.2, c, 2);
      fx.dust(x, y, 5);
      if (here && Math.hypot(x - p.x, y - p.y) < R + 3) smite(z.dmg * 0.7, toward(x, y));
    }
  };
  switch (z.k) {
    case MOLE: {
      // heads struck, the blade's last cut, the last round that is settled
      const m = (z.mem ??= [0, p.sword.combo, -1]);
      if (first) { sfx.cue('lg_dig'); fx.dust(z.x, z.y, 14); }
      const r = Math.floor(t / z.v), u = t - r * z.v;
      if (t < 0 || r >= roundsIn(z)) return;
      const h = moleIn(z, r), [x, y] = holeAt(z, h), a = can ? cut(p, m, 1) : null;
      if (pass(r * z.v)) { for (const q of [h, ...dollsIn(z, r)]) fx.dust(...holeAt(z, q), 4); sfx.cue('lg_rustle', 0.7, 0.9 + (r % 3) * 0.1); }
      if (pass(r * z.v + PEEP)) sfx.cue('lg_peep', 0.9, 0.95 + r * 0.04);
      if (u > PEEP - 0.05 && m[2] !== r) {
        if (reaches(a, x, y, BONK)) {
          m[2] = r; m[0]++;
          burst(x, y, GOLD, 12);
          fx.ring(x, y, 4, 40, 0.25, GOLD, 4);
          run.hitstop(0.08, true); run.shake(6, true);
          sfx.cue('lg_bonk', 1, 0.95 + m[0] * 0.05);
          reward(run, 3.4);
          if (m[0] === roundsIn(z)) say('모두 맞혔습니다!');
        } else for (const q of dollsIn(z, r)) {
          const [X, Y] = holeAt(z, q);
          if (m[2] === r || !reaches(a, X, Y, BONK - 6)) continue;
          m[2] = r;
          burst(X, Y, 0xff8ab0, 12);
          sfx.cue('lg_decoy');
          say('순무였습니다', '#ffb0c0');
          smite(z.dmg * 0.7, toward(X, Y));
        }
      }
      if (!pass((r + 1) * z.v - 0.03) || m[2] === r) return;
      // missed: a clod of earth in the face
      m[2] = r;
      sfx.cue('lg_throw');
      if (!here) return;
      fx.tracer(x, y - 8, p.x, p.y, 0xc88a50, 5, 0.18);
      burst(p.x, p.y, 0x9a6a3a, 8);
      smite(z.dmg * 0.85, toward(x, y));
      return;
    }
    case SNARE: {
      const m = (z.mem ??= [0]), e = run.boss, mask = e && e.type === 'grab' && e.pattern === 1 && e.state === 'strike' ? Math.round(e.ty) : m[0];
      if (first) sfx.cue('lg_set');
      for (let i = 0; i < z.n; i++) {
        const [x, y] = trapAt(z, i, z.n), bit = 1 << i;
        if (m[0] & bit) continue;
        if (mask & bit) {
          m[0] |= bit;
          sfx.cue('lg_snap');
          burst(x, y, GOLD, 14);
          run.hitstop(0.1, true); run.shake(8, true);
          if (here) { fx.pop(x, y - 30, '덫에 걸렸습니다!', '#ffe46a', 1.4, true); reward(run, 5.5); }
        } else if (t > 0 && here && p.dashT <= 0 && Math.hypot(x - p.x, y - p.y) < TRAP_R - 3) {
          m[0] |= bit;
          sfx.cue('lg_snap', 1, 1.2);
          burst(x, y, RED, 10);
          say('덫은 피해 다니세요', '#ffb0c0');
          smite(z.dmg * 0.8, toward(x, y));
        }
      }
      return;
    }
    case BANNER: {
      // time spent in the circle, whether it is won, then the javelins
      const m = (z.mem ??= [0, 0]);
      if (first) sfx.cue('lg_flag');
      if (t < 0 || t > z.d) return;
      const [x, y] = flagAt(z, t), need = z.d * HELD, inside = here && Math.hypot(x - p.x, (y - p.y) / 0.86) < CIRCLE;
      if (z.n > 1 && pass(z.d * 0.5)) { sfx.cue('lg_flag', 1, 1.15); fx.ring(x, y, 4, CIRCLE + 10, 0.4, GOLD, 3); }
      if (!m[1]) {
        m[0] = clamp(m[0] + (inside ? dt : -dt * 0.25), 0, need);
        if (inside && Math.floor(m[0] / 0.5) !== Math.floor((m[0] - dt) / 0.5)) sfx.cue('lg_tick', 0.6, 0.8 + (m[0] / need) * 0.6);
        if (m[0] >= need) { m[1] = 1; sfx.cue('lg_won'); say('깃발을 차지했습니다!'); fx.ring(x, y, 8, 70, 0.4, GREEN, 4); reward(run, 11); }
      }
      if (!m[1]) rain(m, 2, SPEAR_GAP, SPEAR, SPEAR_R, z.d - 0.1, (j) => (j % 3 === 2 ? [x + (at(z, 60 + j) - 0.5) * 40, y + (at(z, 90 + j) - 0.5) * 34] : [p.x + (at(z, 60 + j) - 0.5) * 12, p.y + (at(z, 90 + j) - 0.5) * 12]), RED);
      if (pass(z.d - 0.03) && !m[1] && here) { sfx.cue('lg_wrong'); smite(z.dmg * 1.1, toward(x, y)); }
      return;
    }
    case TIMBER: {
      // trees that fell on him, the last cut, then for each: cuts, when it fell, which way
      const m = (z.mem ??= [0, p.sword.combo, ...Array(z.n * 3).fill(0)]), o = 2 + z.n * 3;
      if (first) sfx.cue('lg_flag', 0.8, 0.85);
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= z.n) return;
      const [x, y] = treeAt(z, r), q = 2 + r * 3, a = can ? cut(p, m, 1) : null;
      if (pass(r * z.v)) { sfx.cue('lg_grow', 0.8, 1 + r * 0.08); fx.dust(x, y, 8); }
      if (m[q] < 2 && reaches(a, x, y, 30)) {
        m[q]++;
        for (let i = 0; i < 7; i++) fx.spawn(PK.Chunk, x, y - 6, Math.random() * 90 - 45, -40 - Math.random() * 50, 0.5, i & 1 ? 0xd8a060 : 0x8a5a34, { s: 2 });
        sfx.cue('lg_chop', 1, 0.9 + m[q] * 0.12);
        run.hitstop(0.05, true);
        if (m[q] === 2) { m[q + 1] = t; m[q + 2] = Math.atan2(y - p.y, x - p.x); sfx.cue('lg_timber'); }
      }
      if (m[q] === 2 && pass(m[q + 1] + FALLS)) {
        const b = m[q + 2], good = Math.abs(angDiff(b, Math.atan2(z.y - y, z.x - x))) < STRAIGHT;
        for (let i = 2; i < 9; i++) fx.dust(x + Math.cos(b) * i * 9, y + Math.sin(b) * i * 9, 3);
        run.shake(9, true);
        sfx.cue('lg_crash');
        if (good) { m[0]++; burst(z.x, z.y - 10, 0x6ad05a, 14); reward(run, 6.5); if (m[0] === z.n) say('나무를 모두 쓰러뜨렸습니다!'); }
        else if (here) say('두목 쪽으로 쓰러뜨리세요', '#ffd0a0');
      }
      rain(m, o, STONE_GAP, SPEAR, SPEAR_R + 1, z.d - 0.3, () => [p.x, p.y], 0xffa860);
      if (!pass((r + 1) * z.v - 0.05)) return;
      if (m[q] === 2 && Math.abs(angDiff(m[q + 2], Math.atan2(z.y - y, z.x - x))) < STRAIGHT) return;
      sfx.cue('lg_wrong');
      if (here) { fx.tracer(z.x, z.y, p.x, p.y, 0xc88a50, 7, 0.2); burst(p.x, p.y, 0x9a6a3a); smite(z.dmg, toward(z.x, z.y)); }
      return;
    }
    case BACKFIRE: {
      // times hurt, the last cut, then for each square: 0 wheat, -1 cut down, else when it caught fire
      const m = (z.mem ??= [0, p.sword.combo, 0, ...Array(FC * FR).fill(0)]), S = 3;
      if (first) sfx.cue('lg_field');
      const a = can ? cut(p, m, 1) : null;
      if (a !== null) {
        let n = 0;
        for (let i = 0; i < FC * FR; i++) { if (m[S + i]) continue; const [x, y] = plotAt(z, i); if (Math.hypot(x - p.x, y - p.y) > 40 || (Math.hypot(x - p.x, y - p.y) > 14 && Math.abs(angDiff(a, toward(x, y))) > 1.2)) continue; m[S + i] = -1; n++; for (let j = 0; j < 3; j++) fx.spawn(PK.Chunk, x, y, Math.random() * 80 - 40, -30 - Math.random() * 50, 0.6, j ? 0xffd860 : 0xc89030, { s: 1 }); }
        if (n) sfx.cue('lg_scythe', 0.9, 0.9 + Math.random() * 0.2);
      }
      if (t < 0) return;
      const light = (i: number, T: number) => { if (m[S + i] === 0) m[S + i] = Math.max(0.01, T); };
      if (on) { sfx.cue('lg_fire'); for (let i = 0; i < FC * FR; i++) { const c = i % FC, r = Math.floor(i / FC); if (!c || !r || c === FC - 1 || r === FR - 1) light(i, 0.01 + at(z, 20 + i) * 0.5); } }
      // it goes from square to square, each in its own time
      for (let i = 0; i < FC * FR; i++) {
        const T = m[S + i];
        if (T <= 0 || !pass(T + z.v * (0.75 + at(z, 200 + i) * 0.6))) continue;
        const c = i % FC, r = Math.floor(i / FC);
        if (c) light(i - 1, t); if (c < FC - 1) light(i + 1, t); if (r) light(i - FC, t); if (r < FR - 1) light(i + FC, t);
      }
      // and now and then a spark leaps ahead
      for (let j = 0; j < z.n; j++) if (pass(1 + j * 0.8)) { const i = plotIn(z, p.x + (at(z, 400 + j) - 0.5) * 66, p.y + (at(z, 430 + j) - 0.5) * 56); if (i >= 0 && m[S + i] === 0) { const [x, y] = plotAt(z, i); m[S + i] = t; fx.tracer(z.x, z.y - 14, x, y, 0xffb040, 3, 0.18); sfx.cue('lg_ember', 0.7); } }
      m[2] -= dt;
      if (here && t < z.d && m[2] <= 0) {
        const i = plotIn(z, p.x, p.y), T = i < 0 ? 0 : m[S + i], hot = i < 0 ? t > 0.5 && Math.abs(p.x - z.x) < (FC * FS) / 2 + 30 && Math.abs(p.y - z.y) < (FR * FS) / 2 + 30 : T > 0 && t > T + 0.3 && t < T + BURNS;
        if (hot && smite(z.dmg * 0.6, Math.atan2(z.y - p.y, z.x - p.x))) { m[0]++; m[2] = 0.7; sfx.cue('lg_ember'); }
      }
      if (pass(z.d - 0.03) && here && !m[0] && plotIn(z, p.x, p.y) >= 0) { say('불길을 막아 냈습니다!'); sfx.cue('lg_won'); reward(run, 11); }
      return;
    }
    case COMMAND: {
      const m = (z.mem ??= [0]);
      if (first) sfx.cue('lg_window');
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= roundsIn(z)) return;
      const k = needs(z, r);
      if (pass(r * z.v + 0.02)) sfx.cue('lg_select', 0.9, [1.15, 0.85, 1][k]);
      if (!pass((r + 1) * z.v - 0.06) || !here) return;
      const [x, y] = tileAt(z, k), ok = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) < TILE_R;
      if (ok) {
        m[0]++;
        sfx.cue(['lg_hit', 'lg_guard', 'lg_step'][k] as 'lg_hit', 1, 1);
        fx.ring(p.x, p.y, 4, 34, 0.3, GREEN, 3);
        say(['회심의 일격!', '막아 냈습니다!', '피했습니다!'][k]);
        if (m[0] === roundsIn(z)) fx.pop(z.x, z.y - 40, '전투에서 승리했습니다!', '#ffe46a', 1.4, true);
        run.hitstop(0.06, true);
        reward(run, 3.4);
        return;
      }
      sfx.cue('lg_wrong');
      run.shake(7, true);
      fx.tracer(z.x, z.y, p.x, p.y, k === 2 ? 0x9ad0ff : RED, 6, 0.2);
      burst(p.x, p.y, RED, 10);
      smite(z.dmg, toward(z.x, z.y));
      return;
    }
    case POTION: {
      // bottles settled well, the last cut, then for each: 1 broken
      const m = (z.mem ??= [0, p.sword.combo, ...Array(z.n).fill(0)]);
      if (first) sfx.cue('lg_window', 1, 1.1);
      const r = Math.floor(t / z.v);
      if (t < 0 || r >= z.n) return;
      const [x, y] = potionAt(z, r), bad = foul(z, r), a = can ? cut(p, m, 1) : null;
      if (pass(r * z.v + 0.01)) { sfx.cue('lg_bottle', 0.9, bad ? 0.75 : 1.1); fx.ring(x, y, 4, 26, 0.3, bad ? 0xc07aff : RED, 2); }
      if (!m[2 + r] && reaches(a, x, y, BOTTLE)) {
        m[2 + r] = 1;
        burst(x, y, bad ? 0xc07aff : 0xff5a78, 14);
        sfx.cue('lg_glass');
        if (bad) { say('독약이었습니다', '#dcb0ff'); fx.smoke(x, y, 8, 0x8a4ac8, 4, 0.8); smite(z.dmg * 0.8, toward(x, y)); }
        else { m[0]++; run.hitstop(0.05, true); reward(run, 2.8); if (m[0] === z.n) say('물약을 모두 깼습니다!'); }
      }
      if (!pass((r + 1) * z.v - STOPS * 0.4) || m[2 + r]) return;
      sfx.cue('lg_drink');
      const [hx, hy] = heroAt(z, z.n, z.v, t);
      if (bad) { m[0]++; fx.pop(hx, hy - 24, '독을 마셨습니다!', '#dcb0ff', 1.3, true); fx.smoke(hx, hy, 8, 0x8a4ac8, 4, 0.8); if (here) reward(run, 5); return; }
      fx.ring(hx, hy, 6, 90, 0.35, 0xff7a90, 4);
      fx.light(hx, hy, 90, 0xff7a90, 1, 0.3);
      if (here) { say('용사가 힘을 되찾았습니다', '#ffb0c0'); smite(z.dmg, toward(hx, hy)); }
      return;
    }
    case POTS: {
      // hits, the last cut, the pot in hand (0 none), pots gone (bits), when the throw left, from where, whether it hits, then his beams
      const m = (z.mem ??= [0, p.sword.combo, 0, 0, -9, 0, 0, 0, 0, 0]), B = 10;
      if (first) sfx.cue('lg_barrier');
      if (t < 0 || t > z.d) return;
      const a = can ? cut(p, m, 1) : null;
      if (!m[2] && here && m[0] < z.n) for (let i = 0; i < z.n + 2; i++) { const [x, y] = potAt(z, i); if (m[3] & (1 << i) || Math.hypot(x - p.x, y - p.y) > PICK) continue; m[2] = i + 1; m[3] |= 1 << i; sfx.cue('lg_lift', 1, 0.95 + i * 0.02); break; }
      if (m[2] && a !== null) {
        const d = Math.hypot(z.x - p.x, z.y - p.y), hit = d < 135 && Math.abs(angDiff(a, toward(z.x, z.y))) < Math.max(0.28, Math.atan2(20, d));
        m[2] = 0; m[4] = t; m[5] = p.x; m[6] = p.y; m[7] = hit ? 1 : 0; m[8] = hit ? z.x : p.x + Math.cos(a) * 110; m[9] = hit ? z.y : p.y + Math.sin(a) * 110;
        sfx.cue('lg_throw');
      }
      if (pass(m[4] + FLY)) {
        burst(m[8], m[9], 0xc87a4a, 14);
        sfx.cue('lg_pot');
        if (m[7]) {
          m[0]++;
          run.shake(6, true); run.hitstop(0.06, true);
          fx.ring(z.x, z.y, 20, 44, 0.25, 0x8ad8ff, 3);
          reward(run, 2.6);
          if (m[0] === z.n) { say('방어막을 깼습니다!'); sfx.cue('lg_glass'); fx.shards(z.x, z.y, 24, 0x8ad8ff, 0xffffff, 2); reward(run, 3); }
        }
      }
      if (m[0] < z.n) for (let j = 0; landsAt(j, z.v) < z.d - 0.1; j++) {
        const T = landsAt(j, z.v), o = B + j;
        if (t < T - BEAM || was > T) continue;
        if (m[o] === undefined) { m[o] = Math.atan2(p.y - z.y, p.x - z.x); sfx.cue('lg_charge', 0.6); }
        if (!pass(T)) continue;
        const ca = Math.cos(m[o]), sa = Math.sin(m[o]), u = (p.x - z.x) * ca + (p.y - z.y) * sa, v = Math.abs((p.y - z.y) * ca - (p.x - z.x) * sa);
        sfx.cue('lg_beam', 0.8);
        fx.tracer(z.x + ca * 16, z.y + sa * 16, z.x + ca * 210, z.y + sa * 210, 0xfff0a0, 11, 0.2);
        fx.tracer(z.x + ca * 16, z.y + sa * 16, z.x + ca * 210, z.y + sa * 210, 0xffffff, 5, 0.16);
        if (here && u > 0 && v < BEAM_W + 4) smite(z.dmg * 0.75, m[o] + Math.PI);
      }
      if (pass(z.d - 0.03) && m[0] < z.n && here) { sfx.cue('lg_wrong'); fx.ring(z.x, z.y, 20, 150, 0.35, 0x8ad8ff, 5); smite(z.dmg * 1.1, toward(z.x, z.y)); }
      return;
    }
    case QUEST: {
      // errands done, the last cut, how far this one is, its things (bits), which round it belongs to
      const m = (z.mem ??= [0, p.sword.combo, 0, 0, -1]);
      if (first) sfx.cue('lg_window', 1, 0.92);
      const r = Math.floor(t / z.v), u = t - r * z.v;
      if (t < 0 || r >= roundsIn(z)) return;
      const k = taskOf(z, r), goal = goalOf(k), a = can ? cut(p, m, 1) : null;
      if (m[4] !== r) { m[4] = r; m[2] = m[3] = 0; sfx.cue('lg_quest', 1, 1 + r * 0.05); if (here) fx.pop(p.x, p.y - 52, `의뢰: ${TASKS[k]}`, '#fff0b0', 1.35, true); }
      if (m[2] < goal && here) {
        const had = m[2];
        if (k === 3) { m[2] = Math.hypot(p.vx, p.vy) > 14 || p.dashT > 0 || u < 0.5 ? 0 : Math.min(1, m[2] + dt / 1.1); }
        else for (let i = 0; i < goal; i++) {
          const [x, y] = thingAt(z, r, i);
          if (m[3] & (1 << i) || !(k === 0 ? reaches(a, x, y, 34) : Math.hypot(x - p.x, y - p.y) < (k === 2 ? 15 : 12))) continue;
          m[3] |= 1 << i; m[2]++;
          burst(x, y, [0x6ac8ff, 0xff9ad0, GOLD][k]);
          sfx.cue(k === 0 ? 'lg_splat' : 'lg_item', 0.9, 0.95 + m[2] * 0.08);
        }
        if (had < goal && m[2] >= goal) { m[0]++; sfx.cue('lg_won', 0.8, 1 + r * 0.05); say(m[0] === roundsIn(z) ? '의뢰를 모두 마쳤습니다!' : '의뢰 완료!'); reward(run, 3); }
      }
      if (pass((r + 1) * z.v - 0.04) && m[2] < goal && here) { sfx.cue('lg_wrong'); say('의뢰 실패', '#ffb0c0'); burst(p.x, p.y, RED); smite(z.dmg, toward(z.x, z.y)); }
      return;
    }
    case ESCORT: {
      const m = (z.mem ??= [0, 0, ...Array(24).fill(NaN), p.x, p.y]);
      if (first) sfx.cue('lg_chick');
      const n = m.length, X = m[n - 2], Y = m[n - 1], d = Math.hypot(p.x - X, p.y - Y);
      if (can && d > STEP) { for (let i = STEP; i <= d; i += STEP) m.push(X + ((p.x - X) * i) / d, Y + ((p.y - Y) * i) / d); const long = PATH + (CHICKS * GAP + 8) * 2; if (m.length > long) m.splice(PATH, m.length - long); }
      if (t < 0 || t > z.d) return;
      const [gx, gy] = gateAt(z), open = z.d * OPENS;
      if (pass(open)) { sfx.cue('lg_gate'); fx.ring(gx, gy, 6, 60, 0.5, GREEN, 4); if (here) say('문이 열렸습니다!'); }
      const alive = [...Array(CHICKS).keys()].filter((i) => !((m[0] | m[1]) & (1 << i)));
      for (let j = 0; j < 12; j++) {
        const T = landsAt(j, z.v), o = 2 + j * 2;
        if (T > z.d - 0.2 || t < T - DROP || was > T) continue;
        if (m[o] !== m[o]) {
          // on one of the little ones, or on the road ahead
          const q = alive.length ? chickAt(m, alive[Math.floor(at(z, 30 + j) * alive.length)]) : [p.x, p.y] as P2;
          [m[o], m[o + 1]] = j & 1 ? [p.x + p.vx * 0.72, p.y + p.vy * 0.72] : q;
        }
        if (!pass(T)) continue;
        const x = m[o], y = m[o + 1];
        sfx.cue('lg_sword', 0.8, 0.95 + (j % 3) * 0.06);
        fx.ring(x, y, 3, DROP_R + 8, 0.22, RED, 3); fx.sparks(x, y, -Math.PI / 2, 1.4, 6, 130, 0xffffff, GOLD, 0.25);
        if (here && Math.hypot(x - p.x, y - p.y) < DROP_R + 2) smite(z.dmg * 0.6, toward(x, y));
        for (const i of alive) { const [cx, cy] = chickAt(m, i); if (Math.hypot(cx - x, cy - y) > DROP_R + 1) continue; m[0] |= 1 << i; sfx.cue('lg_lost'); for (let q = 0; q < 8; q++) fx.spawn(PK.Star, cx, cy, Math.random() * 80 - 40, -20 - Math.random() * 50, 0.7, q & 1 ? 0xffffff : 0xffe060, { s: 1 }); if (here) smite(z.dmg * 0.4, toward(cx, cy)); }
      }
      if (t > open) for (const i of alive) {
        const [cx, cy] = chickAt(m, i);
        if (m[0] & (1 << i) || Math.hypot(cx - gx, cy - gy) > 17) continue;
        m[1] |= 1 << i;
        sfx.cue('lg_chick', 0.9, 1 + i * 0.08);
        burst(gx, gy, GREEN, 6);
        reward(run, 2.8);
        if (m[1] === (1 << CHICKS) - 1) say('모두 무사히 데려왔습니다!');
      }
      if (pass(z.d - 0.03) && here && alive.some((i) => !((m[0] | m[1]) & (1 << i)))) { sfx.cue('lg_wrong'); smite(z.dmg, toward(z.x, z.y)); }
      return;
    }
  }
}
