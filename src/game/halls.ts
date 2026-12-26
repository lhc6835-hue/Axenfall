// How World Arcade's last stage runs. There is no clock that sends one boss after another: the cube stands in a hall
// with three machines, steps up to one of them and is taken inside. There the floor, the foes and the music are that
// machine's own; its master beaten, the cube is back in the hall with a coin. Three coins start the last machine.
// Shared by the solo run and the co-op room; everything a screen has to know travels as a few numbers.
import type { EType } from './enemies';
import type { WorldDef } from './worlds';

export interface Machine { stage: number; name: string; c: number; foes: [EType, number][]; elites: EType[]; swarm: [EType, EType]; x: number; y: number }
/** in the order of the stage's bosses */
export const MACHINES: Machine[] = [
  { stage: 11, name: '블록 공장', c: 0xb08aff, foes: [['mino', 8], ['fall', 2], ['bar', 3], ['wall', 1.6], ['crate', 1.2], ['crane', 1]], elites: ['wall', 'fall', 'crate', 'bar'], swarm: ['mino', 'bar'], x: -88, y: 0 },
  { stage: 12, name: '네온 미로', c: 0x5af0c0, foes: [['pip', 8], ['elbow', 3], ['racer', 2.2], ['lamp', 1.2], ['vault', 1.2], ['post', 0.8]], elites: ['vault', 'racer', 'elbow', 'lamp'], swarm: ['pip', 'elbow'], x: 0, y: -14 },
  { stage: 13, name: '핀볼 궁전', c: 0xffc840, foes: [['marble', 8], ['spring', 2], ['flipper', 2], ['popper', 1.4], ['dicer', 2], ['coiner', 0.8]], elites: ['popper', 'dicer', 'flipper', 'spring'], swarm: ['marble', 'dicer'], x: 88, y: 0 },
];
/** seconds: inside before the master comes, the hall's countdown, at a machine before it starts, before the last one */
export const WAVE = 80, PICK = 20, HOLD = 0.9, LAST_WAIT = 5.5;
/** half the size of the pad before a machine: a cube on it is playing */
export const PAD_X = 20, PAD_Y = 10;
/** the second machine's master is tougher than the first's, whichever they are */
const RISE = { hp: [52000, 76000, 104000], dmg: [74, 82, 90] };

export interface HallHost {
  cubes: { x: number; y: number }[];
  boss: { type: EType } | null;
  foes: number;
  /** how many of its lesser foes may stand at once, and how fast they come */
  cap: number;
  rate: number;
  spawn(type: EType, elite: boolean): void;
  surround(kinds: [EType, EType]): void;
  /** the stage's boss i comes in */
  bring(i: number, hp: number, dmg: number): void;
  /** everything lesser goes */
  clear(): void;
}

export class Halls {
  /** 0 in the hall, 1 to 3 inside a machine, 4 the last machine is on */
  at = 0;
  /** seconds since that began */
  t = 0;
  /** where the hall's middle is */
  x = 0;
  y = 0;
  /** the machine somebody stands at, and for how long */
  who = -1;
  held = 0;
  private acc = 0;
  private elite = 14;
  private rushed = false;
  private came = false;

  constructor(private W: WorldDef, private done: () => boolean[]) {}

  coins() {
    return this.done().slice(0, 3).filter(Boolean).length;
  }
  /** machine i's place */
  spot(i: number): [number, number] {
    return [this.x + MACHINES[i].x, this.y + MACHINES[i].y - 14];
  }
  /** what counts down on the screen: the hall's choice, or the way to the master */
  left() {
    return Math.max(0, this.at === 0 ? PICK - this.t : this.at < 4 ? WAVE - this.t : LAST_WAIT - this.t);
  }
  tune() {
    return this.at > 0 && this.at < 4 ? ({ 11: 'battle_blocks', 12: 'battle_maze', 13: 'battle_palace' } as const)[MACHINES[this.at - 1].stage as 11 | 12 | 13] : this.W.battle;
  }
  /** straight to one of the masters, for practice */
  jump(boss: number, before: number) {
    this.at = boss + 1;
    this.t = (boss < 3 ? WAVE : LAST_WAIT) - before;
    this.rushed = true;
    this.came = false;
  }
  pack() {
    return [this.at, Math.round(this.t * 100), Math.round(this.x), Math.round(this.y), this.who, Math.round(this.held * 100)];
  }
  load(h: number[]) {
    [this.at, , this.x, this.y, this.who] = h;
    this.t = h[1] / 100;
    this.held = h[5] / 100;
  }

  private enter(to: number, H: HallHost) {
    this.at = to;
    this.t = this.acc = this.held = 0;
    this.who = -1;
    this.elite = 14;
    this.rushed = this.came = false;
    H.clear();
  }

  step(dt: number, H: HallHost) {
    const done = this.done(), n = this.coins();
    this.t += dt;
    if (this.at > 0 && this.at < 4 && done[this.at - 1]) {
      // back out, and the hall stands where the cubes are
      if (this.t < 1e4) { this.t = 1e4; H.clear(); }
      if (this.t < 1e4 + 2.4) return;
      this.x = Math.round(H.cubes.reduce((a, c) => a + c.x, 0) / H.cubes.length);
      this.y = Math.round(H.cubes.reduce((a, c) => a + c.y, 0) / H.cubes.length);
      this.enter(n === 3 ? 4 : 0, H);
    }
    if (this.at === 0) {
      if (this.t < 1) return;
      let at = -1;
      for (let i = 0; i < 3; i++) if (!done[i]) { const [x, y] = this.spot(i); if (H.cubes.some((c) => Math.abs(c.x - x) < PAD_X && Math.abs(c.y - y - 12) < PAD_Y)) { at = i; break; } }
      if (at !== this.who) { this.who = at; this.held = 0; }
      else if (at >= 0) this.held += dt;
      if (this.held >= HOLD) this.enter(at + 1, H);
      else if (this.t >= PICK) this.enter(done.findIndex((d) => !d) + 1, H);
      return;
    }
    if (H.boss || this.came) {
      if (!H.boss) return;
    } else if (this.t >= (this.at < 4 ? WAVE : LAST_WAIT)) {
      this.came = true;
      if (this.at < 4) H.bring(this.at - 1, RISE.hp[Math.min(2, n)], RISE.dmg[Math.min(2, n)]);
      else { const B = this.W.bosses[3]; H.bring(3, B.hp, B.dmg!); }
      return;
    }
    if (this.at === 4) return;
    const M = MACHINES[this.at - 1];
    if (!this.rushed && this.t >= 42) {
      this.rushed = true;
      H.surround(M.swarm);
    }
    this.elite -= dt;
    if (this.elite <= 0) {
      this.elite = 24 + Math.random() * 8;
      H.spawn(M.elites[Math.floor(Math.random() * M.elites.length)], true);
    }
    if (H.foes > H.cap) return;
    this.acc += H.rate * dt;
    while (this.acc >= 1) {
      this.acc--;
      // the machines are wired together: those already beaten leak into the ones still running
      const old = MACHINES.filter((_, i) => done[i]), from = old.length && Math.random() < 0.3 ? old[Math.floor(Math.random() * old.length)] : M;
      let q = Math.random() * from.foes.reduce((a, [, w]) => a + w, 0), pick = from.foes[0][0];
      // what stands still or needs room to be read comes later into the round
      for (const [k, w] of from.foes) { q -= w; if (q <= 0) { pick = k; break; } }
      H.spawn(pick, false);
    }
  }
}
