// How the reactor's heart is reached. No clock sends the bosses: the core heats up by itself, and faster with every mutant that
// falls into it. At a hundred per cent something gets out. Beat it, the core is quenched for a breath, and heats up again,
// hotter than before; the third time it is the heart itself. Shared by the solo run and the co-op room, like climb.ts.
import type { EType } from './enemies';
import type { WorldDef } from './worlds';
import type { ClimbHost, Floor } from './climb';
import { rand } from '../engine/math';

export const PARTS: Floor[] = [
  { name: '제1노심 · 점화', sub: '임계도가 100%가 되면 무언가 깨어납니다', c: '#9ae4ff', foes: [['rodder', 8], ['slagger', 2.2], ['mitote', 2.2], ['tosser', 1]], elites: ['rodder', 'slagger', 'mitote'] },
  { name: '제2노심 · 과열', sub: '다시 뜨거워집니다', c: '#ffc070', foes: [['rodder', 6], ['slagger', 2.4], ['mitote', 2.2], ['tosser', 2.4], ['artery', 2]], elites: ['tosser', 'artery', 'slagger'] },
  { name: '제3노심 · 용융', sub: '심장이 깨어나려 합니다', c: '#ff8a8a', foes: [['rodder', 5], ['slagger', 2.2], ['mitote', 2], ['tosser', 2.2], ['artery', 2.4], ['leadman', 1.6]], elites: ['leadman', 'artery', 'tosser'] },
];
/** what goes on: the core heats up, the alarm sounds, its master is out, it is quenched */
export const HEATING = 0, ALARM = 1, OUT = 2, QUENCH = 3;
export const ALARM_T = 2.8, QUENCH_T = 3.2;
/** per cent a second by itself, and for one foe */
const SLOW = 100 / 170, FOE = 0.3;

export class Core {
  /** which of the three times this is, 1 to 3 */
  at = 1;
  t = 0;
  part = HEATING;
  /** per cent */
  heat = 0;
  readonly broken = 0;
  private acc = 0;
  private elite = 14;
  private came = false;
  private was = -1;
  private half = false;

  constructor(private W: WorldDef, private done: () => boolean[]) {}

  left() { return this.part === HEATING ? 100 - Math.floor(this.heat) : 0; }
  note() { return this.part === OUT ? '' : this.part === ALARM ? '임계 도달' : this.part === QUENCH ? '냉각 중' : `임계도 ${Math.floor(this.heat)}%`; }
  floor() { return PARTS[this.at - 1]; }
  jump(boss: number, before: number) { this.at = Math.min(3, boss + 1); this.part = ALARM; this.heat = 100; this.t = ALARM_T - before; this.came = false; }
  pack() { return [this.at, Math.round(this.t * 100), this.part, Math.round(this.heat * 10)]; }
  load(h: number[]) { this.at = h[0]; this.t = h[1] / 100; this.part = h[2]; this.heat = h[3] / 10; }

  private go(part: number) { this.part = part; this.t = 0; }

  step(dt: number, H: ClimbHost) {
    this.t += dt;
    const fell = this.was < 0 ? 0 : H.kills - this.was, F = this.floor();
    this.was = H.kills;
    if (this.part === QUENCH) {
      this.heat = Math.max(0, 100 * (1 - this.t / (QUENCH_T - 0.6)));
      // the third time it stays cold
      if (this.t < QUENCH_T || this.at === 3) return;
      this.at++;
      this.heat = this.acc = 0;
      this.elite = 12;
      this.half = this.came = false;
      return this.go(HEATING);
    }
    if (this.part === HEATING) {
      // with more of them in the room more falls: it counts for less each
      this.heat = Math.min(100, this.heat + SLOW * dt + (fell * FOE) / (0.5 + H.cubes.length * 0.5));
      if (this.heat >= 100) return this.go(ALARM);
      if (!this.half && this.heat >= 50) { this.half = true; H.surround(this.at === 1 ? ['rodder', 'slagger'] : this.at === 2 ? ['rodder', 'mitote'] : ['rodder', 'artery']); }
      this.elite -= dt;
      if (this.elite <= 0) { this.elite = rand(22, 30); H.spawn(F.elites[Math.floor(Math.random() * F.elites.length)], true); }
      return this.pour(dt, H, 1);
    }
    if (this.part === ALARM) {
      if (this.t < ALARM_T) return;
      this.go(OUT);
    }
    if (this.done()[this.at - 1]) { H.clear(); return this.go(QUENCH); }
    if (!this.came) {
      this.came = true;
      const B = this.W.bosses[this.at - 1];
      return H.bring(this.at - 1, B.hp, B.dmg!);
    }
    if (this.at < 3) this.pour(dt, H, 1);
  }

  private pour(dt: number, H: ClimbHost, k: number) {
    if (H.foes > H.cap) return;
    this.acc += H.rate * k * dt;
    while (this.acc >= 1) {
      this.acc--;
      const L = this.floor().foes;
      let q = Math.random() * L.reduce((a, [, w]) => a + w, 0), pick: EType = L[0][0];
      for (const [n, w] of L) { q -= w; if (q <= 0) { pick = n; break; } }
      H.spawn(pick, false);
    }
  }
}
