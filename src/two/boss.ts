// Every fifth floor a fortress like one's own, with a weapon nobody else has.
// Red blows are for batting away; bat the great weapon away often enough and it comes off. Violet ones are for dashing.
import { PK } from '../game/fx';
import { TAU, angDiff, clamp, ease, lerp, mix, pick, rand } from '../engine/math';
import { ARMS, might, type Kind } from './arms';
import { Fort, S, newCell, type Cell } from './fort';
import { CUE, VIOLET, type World } from './world';

interface Look { name: string; c: number; guns: Kind[]; wind: number; hits: number }
const LOOK: Record<string, Look> = {
  great: { name: '대검의 요새', c: 0xb83048, guns: ['cannon', 'twin', 'cannon', 'twin'], wind: 0.95, hits: 1 },
  hammer: { name: '망치의 요새', c: 0xb87a2c, guns: ['cannon', 'cannon', 'twin', 'cannon'], wind: 1.1, hits: 1 },
  scythe: { name: '낫의 요새', c: 0x7440bc, guns: ['laser', 'twin', 'gun', 'twin'], wind: 0.8, hits: 3 },
};
type State = 'enter' | 'walk' | 'wind' | 'hit' | 'rest' | 'stun' | 'volley' | 'ram' | 'crouch' | 'up' | 'down' | 'die';

export class Boss {
  f: Fort; name: string; kind: Kind; look: Look;
  t = 0; hp: number; max: number; shown = 1;
  st: State = 'enter'; at = 0;
  /** the block that holds the great weapon; it slides round the body to whoever is fought */
  big: Cell | null;
  size: number;
  side = 1; left = 0; no = 0; cued = false; bats = 0; wind = 1; hot = 0; aim = 0; haste = 1;
  /** where a leap comes down */
  mark: { x: number; y: number; r: number; k: number; fixed: boolean } | null = null;
  private last = ''; private plain = 0; private queue: Cell[] = []; private struck = false; private next = 0;

  constructor(private w: World, public floor: number, x: number, y: number) {
    const n = floor / 5 - 1, tier = Math.floor(n / 3);
    this.kind = (['great', 'hammer', 'scythe'] as Kind[])[n % 3]; this.look = LOOK[this.kind];
    this.name = this.look.name; this.haste = Math.max(0.72, 1 - n * 0.05);
    const f = (this.f = new Fort(x, y, this.look.c)), lv = Math.min(5, 1 + Math.floor((floor - 1) / 10));
    for (let i = 0; i < Math.min(34, 19 + n * 3); i++) { const q = f.add('gun', lv, lv, true); q.kind = null; q.t = 9; q.c = i % 5 === 2 ? mix(this.look.c, 0xffffff, 0.16) : i % 4 === 1 ? mix(this.look.c, 0x0a0818, 0.22) : this.look.c; }
    // the guns sit at the corners, two more with every turn of the three
    const spots = [[-2, -1], [2, -1], [-2, 1], [2, 1], [0, -2], [0, 2]];
    for (let i = 0; i < Math.min(6, 4 + tier); i++) { const q = f.cells.find((o) => o.gx === spots[i][0] && o.gy === spots[i][1]); if (q) { q.kind = this.look.guns[i % 4]; q.a = Math.atan2(q.gy, q.gx); q.s = 1.35; } }
    const b = newCell(this.kind, lv, lv, mix(this.look.c, 0xffffff, 0.3));
    b.t = 9; b.gx = -3; b.s = 1.12 + tier * 0.12; this.big = b;
    f.cells.push(b);
    this.plain = f.cells.filter((q) => !q.core && !q.kind).length;
    this.size = 30 + n * 2;
    this.hp = this.max = w.foeHp * Math.max(120, 360 - floor * 12);
    f.z = 190;
    w.say('start_1', 0.7); w.say2(this.name);
    w.tell('boss', '빨간 공격은 쳐내고, 보라색 공격은 대시로 피하세요!');
  }
  get solid() { return this.f.z < 12 && this.st !== 'die' && this.st !== 'enter'; }
  private go(st: State) { this.st = st; this.at = 0; this.cued = false; this.struck = false; }

  hurt(dmg: number, x: number, y: number) {
    if (!this.solid) return;
    this.hp -= dmg * (this.st === 'stun' ? 1.7 : 1);
    if (Math.random() < 0.4) this.w.fx.sparks(x, y, rand(0, TAU), 0.8, 2, 120, 0xffb06a);
    let near: Cell | null = null, d = 1e9;
    for (const q of this.f.cells) { const [X, Y] = this.f.pos(q), k = Math.hypot(X - x, Y - y); if (k < d) { d = k; near = q; } }
    if (near) near.hit = 1;
    // blocks come off as its strength goes
    const plain = this.f.cells.filter((q) => !q.core && !q.kind), want = this.plain * (0.35 + 0.65 * clamp(this.hp / this.max, 0, 1));
    if (plain.length > want + 1) this.shed(plain.sort((a, b) => Math.hypot(b.gx, b.gy) - Math.hypot(a.gx, a.gy))[0]);
    if (this.hp <= 0) this.die();
  }
  private shed(q: Cell, force = 1) {
    const [x, y] = this.f.pos(q), a = Math.atan2(y - this.f.y, x - this.f.x) + rand(-0.4, 0.4), fx = this.w.fx;
    this.f.drop(q);
    fx.chunk(x, y, Math.cos(a) * 110 * force, Math.sin(a) * 110 * force, q.c, S - 1, S - 1, 1.1);
    fx.shards(x, y, 5, q.c, mix(q.c, 0x0a0818, 0.5), 1.2); fx.ring(x, y, 2, 16, 0.22, 0xffd0a0, 2);
    this.w.say('fin_break', 0.24, 0.12);
  }
  /** one of its bullets came back: the gun that fired it goes with it */
  rip(q: Cell, perfect: boolean) {
    if (!q.kind || !this.f.cells.includes(q)) return;
    const [x, y] = this.f.pos(q), up = perfect ? 1 : 0;
    this.w.take(q.kind, Math.min(5, q.g + up), q.g + up, x, y, q.a);
    q.kind = null; q.t = 0;
    this.f.white = 0.5; this.w.fx.shards(x, y, 6, this.look.c, 0x1a0a18, 1.2);
    this.hp -= this.max * 0.03;
  }
  /** its great weapon was met in full swing */
  batted(perfect: boolean) {
    const f = this.f, a = Math.atan2(f.y - this.w.me.y, f.x - this.w.me.x);
    f.white = 1; f.px += Math.cos(a) * 14; f.py += Math.sin(a) * 14; f.sqv += 7;
    this.hp -= this.max * (perfect ? 0.05 : 0.03);
    this.bats += perfect ? 1.5 : 1;
    if (this.left > 0 && this.bats < 3) { this.struck = true; return; }
    this.left = 0;
    if (this.bats >= (this.look.hits > 1 ? 3 : 2) && this.big) {
      const q = this.big, [x, y] = f.pos(q);
      f.drop(q); this.big = null; this.bats = 0;
      this.w.take(q.kind!, q.g, q.lv, x, y, q.a, true);
      this.w.fx.shards(x, y, 14, this.look.c, 0x1a0a18, 1.6); this.w.fx.ring(x, y, 4, 60, 0.4, ARMS[this.kind].tint, 4);
      this.w.say('dl_disarm', 1); this.w.stop(0.05, 0.34);
      this.go('stun'); this.at = -1.1;
    } else this.go('stun');
  }
  private die() {
    if (this.st === 'die') return;
    this.go('die'); this.hp = 0; this.mark = null; this.queue = [];
    this.w.shots = this.w.shots.filter((s) => !s.gun); this.w.late = [];
    this.w.stop(0.15, 0.6); this.w.quake(8); this.w.flash = 0.3;
    this.w.say('dl_break', 0.7);
  }

  step(dt: number) {
    const w = this.w, f = this.f, m = w.team.robot ?? w.me, [cx, cy, gap0] = w.near(f.x, f.y), gap = gap0 - this.size, dx = cx - f.x, dy = cy - f.y, aim = Math.atan2(dy, dx), big = this.big;
    this.t += dt; this.at += dt;
    this.shown += (this.hp / this.max - this.shown) * (1 - Math.exp(-5 * dt));
    f.step(dt);
    if (big) {
      // the shoulder slides round to face the fight
      const h = Math.atan2(big.gy, big.gx) + angDiff(Math.atan2(big.gy, big.gx), aim) * (1 - Math.exp(-(this.st === 'hit' ? 0 : 5) * dt)), R = (this.size + 3) / S;
      big.gx = Math.cos(h) * R; big.gy = Math.sin(h) * R * 0.9;
    }
    for (const q of f.cells) if (q.kind && q !== big && this.st !== 'die') q.a += angDiff(q.a, this.queue.includes(q) || this.st === 'volley' ? aim : Math.atan2(q.gy, q.gx)) * (1 - Math.exp(-7 * dt));
    const idle = aim + this.side * -0.9 + Math.sin(this.t * 2) * 0.06;
    const turn = (a: number, k: number) => { if (big) big.a += angDiff(big.a, a) * (1 - Math.exp(-k * dt)); };
    this.hot = Math.max(0, this.hot - dt * 3);
    switch (this.st) {
      case 'enter': {
        const k = clamp(this.at / 0.75, 0, 1);
        f.z = 190 * (1 - ease.inCubic(k)); turn(idle, 9);
        if (k >= 1 && !this.struck) {
          this.struck = true; f.z = 0; f.sqv += 12; w.quake(9); w.say('dl_slam', 0.8);
          w.fx.ring(f.x, f.y + 12, 8, 90, 0.5, 0xffd0a0, 4); w.fx.dust(f.x, f.y + 18, 26, 0, Math.PI);
          const a = Math.atan2(w.me.y - f.y, w.me.x - f.x); w.vx += Math.cos(a) * 150; w.vy += Math.sin(a) * 150;
        }
        if (this.at > 1.5) this.go('walk');
        break;
      }
      case 'walk': {
        turn(idle, 6);
        const v = (gap > 60 ? 54 : 36) / this.haste, go = gap > 22 ? 1 : 0;
        f.x += Math.cos(aim) * v * go * dt; f.y += Math.sin(aim) * v * go * dt;
        if (w.dead) break;
        const guns = f.cells.filter((q) => q.kind && q !== big), wait = 0.55 * this.haste;
        if (this.at < wait) break;
        const all = [...(big && gap < 40 ? ['blow', 'blow'] : []), ...(guns.length ? ['volley'] : []), ...(!big && gap < 90 ? ['ram', 'ram'] : []), ...(gap < 130 ? ['leap'] : [])], other = all.filter((k) => k !== this.last || k === 'blow'), can = other.length ? other : all;
        if (!can.length || (big && gap > 40 && this.at < 1.9)) break;
        const what = pick(can);
        this.last = what;
        if (what === 'blow') { this.side = -this.side; this.left = this.look.hits + (this.hp < this.max * 0.5 ? 1 : 0) - 1; this.wind = this.look.wind * this.haste; this.go('wind'); w.say('dl_charge', 0.5); }
        else if (what === 'volley') { this.queue = guns.sort(() => Math.random() - 0.5).slice(0, 4); this.next = 0.55; this.go('volley'); }
        else if (what === 'ram') { this.go('ram'); w.say('dl_charge', 0.5); }
        else { this.go('crouch'); f.sqv += 5; }
        break;
      }
      case 'wind': {
        // raised far back, and it lights up as it comes
        const k = clamp(this.at / this.wind, 0, 1), left = this.wind - this.at, up = this.kind === 'hammer' ? 2.5 : 2.1;
        if (left > 0.15) this.aim = aim;
        turn(this.aim - this.side * up * ease.outCubic(Math.min(1, k * 1.4)), 16);
        this.hot = 0.25 + 0.6 * k;
        if (gap > 26 && left > 0.2) { f.x += Math.cos(aim) * 62 * dt; f.y += Math.sin(aim) * 62 * dt; }
        if (!this.cued && left < CUE) {
          this.cued = true; const [x, y] = f.pos(big!), L = ARMS[this.kind].len * big!.s!;
          w.stars.push({ x: x + Math.cos(big!.a) * L * 0.8, y: y + Math.sin(big!.a) * L * 0.8, s: 18, t: 0, d: 0.26, a: 0.78, c: 0xff5a7a }); w.say('ch_glint', 0.6);
        }
        if (this.at >= this.wind) { this.no++; this.go('hit'); }
        break;
      }
      case 'hit': {
        // the contact is where the weapon crosses the line of sight
        const D = 0.24, k = clamp(this.at / D, 0, 1), up = this.kind === 'hammer' ? 2.5 : 2.1, a = this.aim + this.side * lerp(-up, 1.35, ease.outQuad(k)), [x, y] = f.pos(big!), L = ARMS[this.kind].len * big!.s!;
        if (this.at <= dt * 1.5) { w.cuts.push({ x, y, r: L, a0: this.aim - this.side * up, a1: this.aim + this.side * 1.35, w: 30, c: 0xff4a60, t: 0, d: 0.42, f, q: big! }); w.say('cut_heavy1', 0.9); }
        big!.a = a; this.hot = 0.9;
        if (!this.struck && k > 0.42) {
          this.struck = true;
          const [nx, ny, g] = w.near(x, y);
          if (g < L + 4) w.land({ x: nx - Math.cos(aim) * 6, y: ny - Math.sin(aim) * 6, power: w.sting * 2, t: 0, boss: this, sweep: true });
          if (this.st !== 'hit') break;
          if (this.kind === 'hammer') { const X = x + Math.cos(this.aim) * L * 0.8, Y = y + Math.sin(this.aim) * L * 0.8; w.fx.ring(X, Y, 6, 60, 0.4, 0xffd68a, 4); w.fx.dust(X, Y, 16, 0, Math.PI); w.quake(7); w.say('dl_slam', 0.6); }
        }
        if (this.at > D + 0.12) { if (this.left > 0) { this.left--; this.side = -this.side; this.wind = 0.52 * this.haste; this.go('wind'); } else this.go('rest'); }
        break;
      }
      case 'rest': turn(this.aim + this.side * 1.5, 5); if (this.at > 0.95) this.go('walk'); break;
      case 'stun': {
        turn(Math.PI / 2 + this.side * 0.5, 7); f.px += Math.sin(this.t * 46) * 0.35;
        if (Math.random() < 0.3) w.fx.spawn(PK.Spark, f.x + rand(-20, 20), f.y - 20, rand(-30, 30), -40, 0.4, 0xffe08a, {});
        if (this.at > 1.5) { this.bats = Math.min(this.bats, 2); this.go('walk'); }
        break;
      }
      case 'volley': {
        turn(idle, 6);
        this.next -= dt;
        const q = this.queue[0];
        if (!q || w.dead) { if (this.next < -0.5) this.go('walk'); break; }
        if (!q.kind) { this.queue.shift(); break; }
        q.sa = clamp(1 - this.next / 0.5, 0, 1);
        if (this.next < CUE && !this.cued) { this.cued = true; const [x, y] = f.pos(q); w.stars.push({ x: x + Math.cos(q.a) * 14, y: y + Math.sin(q.a) * 14, s: 8, t: 0, d: 0.2, a: 0.78, c: 0xff5a7a }); w.say('ch_glint', 0.25); }
        if (this.next <= 0) {
          const [x, y] = f.pos(q), L = ARMS[q.kind].len * 1.35, a = Math.atan2(cy - y, cx - x);
          q.a = a; q.kick = 1; q.sa = 0; w.fire({ x: x + Math.cos(a) * L, y: y + Math.sin(a) * L }, a, q.kind, (q.kind === 'cannon' ? 116 : 138) / this.haste, null, q, q.kind === 'cannon' ? 1.7 : 1.2);
          this.queue.shift(); this.next = 0.46 * this.haste; this.cued = false;
        }
        break;
      }
      case 'ram': {
        // bare-handed, it throws its whole body
        const D = 0.7 * this.haste, k = this.at / D;
        if (k < 1) {
          this.aim = aim; this.hot = k; f.white = Math.max(f.white, 0); f.px = -Math.cos(aim) * 9 * ease.outCubic(k) + rand(-0.6, 0.6); f.py = -Math.sin(aim) * 9 * ease.outCubic(k);
          if (!this.cued && D - this.at < CUE) { this.cued = true; w.stars.push({ x: f.x + Math.cos(aim) * this.size, y: f.y + Math.sin(aim) * this.size, s: 17, t: 0, d: 0.26, a: 0.78, c: 0xff5a7a }); w.say('ch_glint', 0.6); }
          break;
        }
        const v = 360 * clamp(1.35 - (this.at - D) / 0.42, 0.1, 1);
        f.x += Math.cos(this.aim) * v * dt; f.y += Math.sin(this.aim) * v * dt; this.hot = 0.8;
        if (Math.random() < 0.7) w.fx.dust(f.x, f.y + 18, 2, this.aim + Math.PI, 0.7);
        if (!this.struck && gap < 5) { this.struck = true; w.land({ x: cx - Math.cos(aim) * 6, y: cy - Math.sin(aim) * 6, power: w.sting * 2, t: 0, boss: this, sweep: true }); if (this.st !== 'ram') break; }
        if (this.at > D + 0.5) this.go('rest');
        break;
      }
      case 'crouch': turn(-Math.PI / 2, 8); f.sq = lerp(f.sq, 0.3, 0.2); if (this.at > 0.42) { this.go('up'); w.say('dl_rise', 0.6); w.fx.dust(f.x, f.y + 18, 18, 0, Math.PI); this.mark = { x: f.x, y: f.y, r: 46, k: 0, fixed: false }; } break;
      case 'up': {
        const k = clamp(this.at / 1.05, 0, 1), M = this.mark!;
        f.z = 210 * ease.outCubic(Math.min(1, k * 2)); M.k = k;
        if (k < 0.62) { M.x += (m.x - M.x) * (1 - Math.exp(-9 * dt)); M.y += (m.y - M.y) * (1 - Math.exp(-9 * dt)); } else M.fixed = true;
        if (k >= 1) { f.x = M.x; f.y = M.y; this.go('down'); }
        break;
      }
      case 'down': {
        const k = clamp(this.at / 0.16, 0, 1), M = this.mark;
        f.z = 210 * (1 - k); turn(Math.PI / 2 - this.side * 0.6, 20);
        if (k >= 1 && !this.struck && M) {
          this.struck = true; f.z = 0; f.sqv += 14; w.quake(11); w.say('dl_slam', 0.9);
          w.fx.ring(M.x, M.y, 10, M.r + 8, 0.35, VIOLET, 5); w.fx.ring(M.x, M.y, 10, M.r * 1.9, 0.6, 0xe0c0ff, 2); w.fx.dust(M.x, M.y, 30, 0, Math.PI); w.fx.light(M.x, M.y, 90, VIOLET, 0.6, 0.3);
          const [nx, ny, g] = w.near(M.x, M.y); if (g < M.r - 4) w.land({ x: nx, y: ny, power: Math.ceil(w.sting * 1.5), t: 0, violet: true });
          this.mark = null;
        }
        if (this.at > 1.05) this.go('walk');
        break;
      }
      case 'die': {
        f.px += rand(-1.2, 1.2); f.py += rand(-1.2, 1.2);
        const rest = f.cells.filter((q) => !q.core);
        this.next -= dt;
        if (this.at > 0.35 && this.next <= 0 && rest.length) { this.next = 0.035; const q = pick(rest); if (q === big) { this.big = null; w.spill(this.kind, q.g, q.lv, ...f.pos(q)); } this.shed(q, 1.4); }
        if (!rest.length && this.at > 1.4) {
          w.fx.shards(f.x, f.y, 44, this.look.c, 0x2a0a1a, 2); w.fx.fireball(f.x, f.y, 30, undefined, 0.9);
          for (const [r, d] of [[170, 0.9], [100, 0.6]]) w.fx.ring(f.x, f.y, 8, r, d, 0xffe0a0, 5);
          w.fx.light(f.x, f.y, 160, 0xffc080, 0.8, 0.6); w.flash = 0.5; w.quake(15); w.stop(0.1, 0.35); w.say('boom_nova', 1);
          w.bossDown();
        }
        break;
      }
    }
    // it stands its ground: whoever walks into it slides off
    if (this.solid && gap < 0 && !w.team.robot) { const a = Math.atan2(w.me.y - f.y, w.me.x - f.x); w.me.x += Math.cos(a) * Math.min(4, -gap); w.me.y += Math.sin(a) * Math.min(4, -gap); }
  }
  /** its body as the picture needs it */
  heat(q: Cell) { return q === this.big ? this.hot : this.st === 'volley' && this.queue[0] === q ? q.sa * 0.8 : 0; }
  static strength(q: Cell) { return ARMS[q.kind!].dmg * might(q.lv); }
}
