// Plays by itself: behind the title, and for trying the balance.
import { ARMS } from './arms';
import { GAUGE } from './team';
import { CUE, WIN, type Ctl, type World } from './world';

export class Auto {
  private seen = new WeakMap<object, number>(); private wait = 0;
  /** skill: how many of ten blows it sees coming */
  constructor(private skill = 0.8, private rnd: () => number = Math.random) {}
  /** decided once for every blow: how long before it lands to press, or never */
  private plan(o: object, id: number) {
    const had = this.seen.get(o);
    if (had !== undefined && Math.floor(had) === id) return had - id;
    const v = this.rnd() < this.skill ? 0.02 + this.rnd() * (WIN * 0.62) : 0.99;
    this.seen.set(o, id + v);
    return v;
  }
  ctl(w: World, dt: number): Ctl {
    const c: Ctl = { x: 0, y: 0, parry: false, dash: false, merge: w.team.gauge >= GAUGE && (!!w.boss || w.foes.length > 3) }, m = w.me;
    this.wait -= dt;
    if (w.ask) { this.wait = this.wait < -0.6 ? 0 : this.wait; c.parry = this.wait <= -0.5; return c; }
    if (w.team.robot) { c.parry = w.targets().some((e) => Math.hypot(e.x - m.x, e.y - m.y) < 90); }
    else {
      for (const e of w.foes) if (e.st === 'wind' && (ARMS[e.kind].melee || e.kind === 'laser')) { const left = e.wind - e.t, p = this.plan(e, e.no); if (p < 0.9 && left < p && left < CUE) c.parry = true; }
      for (const s of w.shots) if (s.hostile) { const [, , gap] = w.near(s.x, s.y, m), left = (gap - 2) / Math.hypot(s.vx, s.vy), p = this.plan(s, 0); if (p < 0.9 && left < p) c.parry = true; }
      const b = w.boss;
      if (b?.st === 'ram' && b.at > 0.7 && w.near(b.f.x, b.f.y)[2] - b.size < 26) { const p = this.plan(b.f, 900 + Math.round(b.t / 3)); if (p < 0.9) c.parry = true; }
      if (b?.st === 'hit' && b.at < 0.1) { const p = this.plan(b.f, b.no); if (p < 0.9) c.parry = true; }
      if (b?.mark) { const d = Math.hypot(m.x - b.mark.x, m.y - b.mark.y) || 1; c.x = (m.x - b.mark.x) / d || 1; c.y = (m.y - b.mark.y) / d; if (b.mark.fixed && d < b.mark.r + w.size && this.rnd() < 0.5) c.dash = true; return c; }
    }
    // loot first, then whoever is closest and still armed
    let bx = 0, by = 0, bd = 1e9;
    for (const l of w.loot) { const d = Math.hypot(l.x - m.x, l.y - m.y); if (d < bd && d < 130) { bd = d; bx = l.x; by = l.y; } }
    let want = 0;
    if (bd > 1e8) for (const e of w.foes) { const d = Math.hypot(e.x - m.x, e.y - m.y); if (d < bd && !e.robbed) { bd = d; bx = e.x; by = e.y; want = ARMS[e.kind].melee ? 12 : 44; } }
    if (w.boss && bd > 60) { bx = w.boss.f.x; by = w.boss.f.y; bd = Math.hypot(bx - m.x, by - m.y) - w.boss.size; want = 16; }
    if (bd < 1e8) { const k = bd > want + w.size * +(want > 0) ? 1 : 0, d = Math.hypot(bx - m.x, by - m.y) || 1; c.x = ((bx - m.x) / d) * k; c.y = ((by - m.y) / d) * k; }
    return c;
  }
}
