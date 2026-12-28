// How the demon lord's castle is taken. No clock sends one boss after another: on every floor three gates stand open and
// foes come out of them for as long as they stand. Break all three and the floor's master comes; beat him and the doors
// to the next floor open. Shared by the solo run and the co-op room; a screen needs only a few numbers of it.
import type { Enemy, EType } from './enemies';
import type { WorldDef } from './worlds';
import { TAU, rand } from '../engine/math';

export interface Floor { name: string; sub: string; c: string; foes: [EType, number][]; elites: EType[] }
export const FLOORS: Floor[] = [
  { name: '1층 · 달빛 회랑', sub: '소환문 셋을 부수면 층의 주인이 나옵니다', c: '#a8c8ff', foes: [['bones', 8], ['imp', 3], ['mimic', 1.2], ['garg', 1.6]], elites: ['bones', 'garg', 'mimic'] },
  { name: '2층 · 금단의 서고', sub: '문 셋을 마저 부수세요', c: '#8affd8', foes: [['bones', 5], ['imp', 4], ['witch', 2.6], ['garg', 2], ['mimic', 1.6], ['dread', 1]], elites: ['witch', 'garg', 'mimic', 'dread'] },
  { name: '3층 · 마왕의 옥좌', sub: '마지막 문 셋 너머에 마왕이 있습니다', c: '#ff9ab0', foes: [['bones', 4], ['imp', 3.4], ['dread', 3], ['witch', 2.4], ['garg', 2.4], ['mimic', 1]], elites: ['dread', 'witch', 'garg'] },
];
export const GATES = 3;
/** what goes on: arriving, gates, their master, on the way up */
export const ARRIVE = 0, HOLDING = 1, MASTER = 2, UP = 3;
const COME = 1.8, CALL = 2.2, LEAVE = 2.6;

export interface ClimbHost {
  cubes: { x: number; y: number }[];
  boss: { type: EType } | null;
  foes: number;
  cap: number;
  rate: number;
  /** how many have fallen so far */
  kills: number;
  surround(kinds: EType[]): void;
  spawn(type: EType, elite: boolean, x?: number, y?: number): Enemy;
  bring(i: number, hp: number, dmg: number): void;
  clear(): void;
}

export class Climb {
  /** the floor, 1 to 3 */
  at = 1;
  t = 0;
  part = ARRIVE;
  broken = 0;
  private gates: Enemy[] = [];
  private acc = 0;
  private elite = 16;
  private came = false;

  constructor(private W: WorldDef, private done: () => boolean[]) {}

  /** gates still to be broken */
  left() { return this.part === MASTER || this.part === UP ? 0 : GATES - this.broken; }
  note() { return this.left() ? `소환문 ${this.left()}개 남음` : ''; }
  floor() { return FLOORS[this.at - 1]; }
  tune() { return this.W.battle; }
  jump(boss: number, before: number) {
    this.at = Math.min(3, boss + 1);
    this.part = MASTER;
    this.broken = GATES;
    this.t = CALL - before;
    this.came = false;
  }
  pack() { return [this.at, Math.round(this.t * 100), this.part, this.broken]; }
  load(h: number[]) { this.at = h[0]; this.t = h[1] / 100; this.part = h[2]; this.broken = h[3]; }

  private go(part: number) { this.part = part; this.t = 0; }

  step(dt: number, H: ClimbHost) {
    this.t += dt;
    const F = this.floor();
    if (this.part === UP) {
      if (this.t < LEAVE) return;
      this.at++;
      this.broken = 0;
      this.acc = 0;
      this.elite = 16;
      this.came = false;
      this.go(ARRIVE);
      return;
    }
    if (this.part === ARRIVE) {
      if (this.t < COME) return;
      // round the middle of them, a third of a circle apart
      const n = H.cubes.length, x = H.cubes.reduce((a, c) => a + c.x, 0) / n, y = H.cubes.reduce((a, c) => a + c.y, 0) / n, a0 = rand(0, TAU);
      this.gates = Array.from({ length: GATES }, (_, i) => { const a = a0 + (i * TAU) / GATES, R = 165 + n * 10; return H.spawn('gate', false, x + Math.cos(a) * R, y + Math.sin(a) * R * 0.8); });
      this.go(HOLDING);
      return;
    }
    if (this.part === HOLDING) {
      const live = this.gates.filter((e) => !e.dead);
      this.broken = GATES - live.length;
      if (!live.length) { this.go(MASTER); return; }
      // left behind, a gate opens again nearer to them
      for (const e of live) {
        const d = Math.min(...H.cubes.map((c) => Math.hypot(c.x - e.x, c.y - e.y)));
        if (d < 340) continue;
        const c = H.cubes[Math.floor(Math.random() * H.cubes.length)], a = Math.atan2(e.y - c.y, e.x - c.x);
        e.x = c.x + Math.cos(a) * 210; e.y = c.y + Math.sin(a) * 170;
        e.spawnT = 0.35;
        e.jumps++;
      }
      this.elite -= dt;
      if (this.elite <= 0) { this.elite = rand(20, 28); const e = live[Math.floor(Math.random() * live.length)]; H.spawn(F.elites[Math.floor(Math.random() * F.elites.length)], true, e.x, e.y + 12); }
      this.pour(dt, H, live);
      return;
    }
    if (this.done()[this.at - 1]) { H.clear(); this.go(UP); return; }
    if (!this.came) {
      if (this.t < CALL) return;
      this.came = true;
      const B = this.W.bosses[this.at - 1];
      H.bring(this.at - 1, B.hp, B.dmg!);
      return;
    }
    if (this.at < 3) this.pour(dt, H, []);
  }

  private pour(dt: number, H: ClimbHost, gates: Enemy[]) {
    if (H.foes > H.cap) return;
    this.acc += H.rate * dt;
    while (this.acc >= 1) {
      this.acc--;
      const L = this.floor().foes;
      let q = Math.random() * L.reduce((a, [, w]) => a + w, 0), pick = L[0][0];
      for (const [k, w] of L) { q -= w; if (q <= 0) { pick = k; break; } }
      const e = gates[Math.floor(Math.random() * gates.length)];
      // most come out of a gate, some have been about all the while
      if (e && Math.random() < 0.8) H.spawn(pick, false, e.x + rand(-6, 6), e.y + 12); else H.spawn(pick, false);
    }
  }
}
