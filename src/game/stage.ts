// The stage weapon effects play on: things drawn for a while, things that move, and things that happen a moment later.
import type { Gfx } from '../engine/gfx';
import type { Enemy } from './enemies';
import type { Run } from './run';

export type Src = 'gun' | 'shot';
/** something drawn for a while */
export interface Scene { t: number; dur: number; floor: boolean; draw: (g: Gfx, k: number, t: number) => void }
/** something that lives and moves: `step` returns true when it is over */
export interface Actor { t: number; step: (dt: number, t: number) => boolean | void; draw: (g: Gfx, t: number) => void }

export class Stage {
  protected scenes: Scene[] = [];
  protected actors: Actor[] = [];
  private later: { t: number; f: () => void }[] = [];

  constructor(protected run: Run) {}

  protected after(t: number, f: () => void) {
    this.later.push({ t, f });
  }
  protected scene(dur: number, floor: boolean, draw: Scene['draw']) {
    if (this.scenes.length > 90) this.scenes.shift();
    this.scenes.push({ t: 0, dur, floor, draw });
  }
  /** false: the stage is full and this one never appears */
  protected actor(step: Actor['step'], draw: Actor['draw']) {
    if (this.actors.length > 90) return false;
    this.actors.push({ t: 0, step, draw });
    return true;
  }
  /** hurt everyone in a circle; `met` keeps one effect from striking the same foe twice */
  protected area(x: number, y: number, r: number, dmg: number, src: Src, knock: number, crit: boolean, puppet: boolean, met?: Set<Enemy>) {
    if (puppet) return 0;
    let n = 0;
    for (const e of this.run.enemies) {
      if (e.dead || met?.has(e)) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
      if (d - e.r > r) continue;
      met?.add(e);
      n++;
      this.run.damageEnemy(e, dmg, (dx / d) * knock, (dy / d) * knock, crit, src);
    }
    return n;
  }
  protected seen(x: number, y: number, pad: number) {
    const g = this.run.g;
    return Math.abs(x - this.run.camX) < g.w / 2 + pad && Math.abs(y - this.run.camY) < g.h / 2 + pad;
  }
  /** the nearest foe not in `skip` */
  protected next(x: number, y: number, range: number, skip?: Set<Enemy>): Enemy | undefined {
    let b: Enemy | undefined, bd = range;
    for (const e of this.run.enemies) {
      if (e.dead || skip?.has(e) || e.hidden || e.untouchable()) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd) {
        bd = d;
        b = e;
      }
    }
    return b;
  }

  update(dt: number) {
    const due = this.later;
    if (due.length) {
      this.later = [];
      for (const l of due) {
        l.t -= dt;
        if (l.t <= 0) l.f();
        else this.later.push(l);
      }
    }
    for (const s of this.scenes) s.t += dt;
    if (this.scenes.length) this.scenes = this.scenes.filter((s) => s.t < s.dur);
    if (this.actors.length) {
      const over = new Set<Actor>();
      for (const a of this.actors.slice()) {
        a.t += dt;
        if (a.step(dt, a.t)) over.add(a);
      }
      if (over.size) this.actors = this.actors.filter((a) => !over.has(a));
    }
  }
  drawFloor(g: Gfx) {
    for (const s of this.scenes) if (s.floor) s.draw(g, s.t / s.dur, s.t);
  }
  draw(g: Gfx) {
    for (const a of this.actors) a.draw(g, a.t);
    for (const s of this.scenes) if (!s.floor) s.draw(g, s.t / s.dur, s.t);
  }
}
