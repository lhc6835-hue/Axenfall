import { FORM_MUL, asForm, formOf } from './realmArt';
import { gripHand } from './hyeonGun';
import { Gfx, Xf } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, lerp, rand, rayCircle, seg, segDist, spring, mix } from '../engine/math';
import { sfx, type SfxName } from '../engine/audio';
import type { Cue } from '../engine/sounds';
import { gunLook, swordLook, type GunDef, type GunKind, type GunLook, type SwordDef, type SwordKind, type SwordLook } from './data';
import { BLADE_LEN, MUZZLE, PORT, blankPose, hand, type GunPose } from './art';
import { PK } from './fx';
import { Fuel, fuelOf } from './fire';
import { gunAt, levelMul, swordAt } from './awaken';
import { AW_BARREL, drawGunOf, drawSwordOf } from './awakenArt';
import type { Run } from './run';
import type { Enemy } from './enemies';

interface Hold {
  d: number;
  side: number;
  two: boolean;
  fore: [number, number];
  /** recoil per shot: slide back (px), muzzle flip (rad), shove on the body (px/s), camera kick (px) */
  kick: number;
  climb: number;
  push: number;
  cam: number;
  /** how stiffly it comes back (higher = snappier) */
  ret: number;
  /** sideways wobble on automatic fire (rad) */
  yaw?: number;
  /** a sliver of hit-stop on the shot itself for heavy guns */
  stop?: number;
}
const HOLD: Record<GunKind, Hold> = {
  pistol: { d: 7.5, side: 2, two: false, fore: [0, 0], kick: 2.6, climb: 0.28, push: 30, cam: 1.6, ret: 1 },
  revolver: { d: 7.5, side: 2, two: false, fore: [0, 0], kick: 3.4, climb: 0.5, push: 55, cam: 2.6, ret: 0.8 },
  smg: { d: 7.5, side: 2.5, two: false, fore: [0, 0], kick: 1.3, climb: 0.07, push: 9, cam: 0.7, ret: 1.4, yaw: 0.06 },
  shotgun: { d: 7, side: 4, two: true, fore: [8.5, -1.2], kick: 4.5, climb: 0.38, push: 130, cam: 4.5, ret: 0.75, stop: 0.02 },
  sniper: { d: 6, side: 4, two: true, fore: [10, -1.5], kick: 5, climb: 0.3, push: 110, cam: 4.5, ret: 0.7, stop: 0.02 },
  minigun: { d: 7, side: 4.5, two: true, fore: [-1.5, -9], kick: 1, climb: 0.035, push: 7, cam: 0.5, ret: 1.6, yaw: 0.05 },
  railgun: { d: 7, side: 4, two: true, fore: [8, 0], kick: 6, climb: 0.35, push: 170, cam: 6.5, ret: 0.6, stop: 0.03 },
  derringer: { d: 7.5, side: 2, two: false, fore: [0, 0], kick: 2, climb: 0.32, push: 25, cam: 1.5, ret: 1.1 },
  lever: { d: 7.5, side: 2.5, two: false, fore: [0, 0], kick: 3.4, climb: 0.36, push: 55, cam: 2.6, ret: 0.9 },
  rifle: { d: 6, side: 4, two: true, fore: [10, -1.5], kick: 1.7, climb: 0.1, push: 16, cam: 1.1, ret: 1.3, yaw: 0.04 },
  laser: { d: 7.5, side: 2, two: false, fore: [0, 0], kick: 1, climb: 0.06, push: 6, cam: 0.6, ret: 1.4, yaw: 0.03 },
  dbarrel: { d: 7.5, side: 2, two: false, fore: [0, 0], kick: 5, climb: 0.75, push: 150, cam: 5, ret: 0.65, stop: 0.025 },
  cannon: { d: 7.5, side: 2, two: false, fore: [0, 0], kick: 5, climb: 0.95, push: 150, cam: 5.5, ret: 0.55, stop: 0.03 },
  musket: { d: 5, side: 4, two: true, fore: [12, -1.5], kick: 6, climb: 0.38, push: 180, cam: 6.5, ret: 0.6, stop: 0.03 },
  launcher: { d: 6, side: 4.5, two: true, fore: [10.8, 0.5], kick: 5, climb: 0.3, push: 140, cam: 5, ret: 0.65, stop: 0.02 },
};

/** post-shot action length (pump, bolt) */
const CYCLE: Partial<Record<GunKind, number>> = { shotgun: 0.32, sniper: 0.55, lever: 0.42, launcher: 0.22 };
/** guns that reload one round at a time */
const PER_SHELL: Partial<Record<GunKind, true>> = { shotgun: true, lever: true, launcher: true };
const FLOURISH = 0.85;

/** what replaces the shared reload sounds on the odd ones (null: nothing there to click) */
const PARTS: Partial<Record<GunLook, Partial<Record<SfxName, Cue | null>>>> = {
  nailgun: { smg_out: 'rl_nail_out', smg_in: 'rl_nail_in' },
  crossbow: { bolt_up: null, bolt_back: 'rl_bow_draw', clip: 'rl_bow_load', shell_in: null, bolt_fwd: 'rl_bow_set', bolt_down: null },
  leech: { smg_out: 'rl_vial_out', smg_in: 'rl_vial_in' },
  rime: { vent: 'rl_ice_out', cool: 'rl_ice_in' },
  origin: { ar_out: 'rl_cell_out', ar_in: 'rl_cell_in' },
  hyeon: { smg_out: 'rl_hyeon_out', smg_in: 'rl_hyeon_in' },
  arcade: { mag_out: 'rl_coin_out', mag_in: 'rl_coin_in' },
  shard: { mag_out: 'rl_glass_out', mag_in: 'rl_glass_in' },
  tome: { mag_out: 'rl_page_out', mag_in: 'rl_page_in', slide: 'rl_page_shut' },
  tesla: { vent: 'rl_coil_out', cool: 'rl_coil_in' },
  dragon: { box_out: 'rl_fuel_out', box_in: 'rl_fuel_in', belt: null },
  void: { bolt_up: null, bolt_back: 'rl_void_a', clip: null, shell_in: null, bolt_fwd: 'rl_void_b', bolt_down: null },
};

export class GunCtl {
  def: GunDef;
  hold: Hold;
  lvl: number;
  ammo: number;
  reloading = false;
  rt = 0;
  rdur = 1;
  shellsToLoad = 0;
  cd = 0;
  kick = 0;
  kickV = 0;
  climb = 0;
  climbV = 0;
  yaw = 0;
  yawV = 0;
  cycle = -1;
  flourish = -1;
  idle = 0;
  charge = 0;
  barrel = 0;
  barrelV = 0;
  aim = 0;
  hasTarget = false;
  critShots = 0;
  /** world-space hand position and muzzle */
  hx = 0;
  hy = 0;
  fy = 1;
  sideK = 1;
  /** a long gun that has lost its rear hand to the blade (set by the owner every frame) */
  oneHand = false;
  /** a teammate's gun drawn on this screen: it shows its shots, but its hits belong to the other player */
  puppet = false;
  /** the rear hand is reaching back to draw or sheathe: the gun is lowered and holds fire */
  reaching = false;
  /** smoothed: how one-handed the grip is, and how far the gun is lowered */
  ohK = 0;
  lowK = 0;
  drawAng = 0;
  private prevU = 0;
  /** true while firing (minigun slows the player) */
  firing = 0;
  pose: GunPose = blankPose();
  targetX = 0;
  targetY = 0;
  private burstLeft = 0;
  private burstT = 0;
  /** musket: flint has struck, the charge goes off when this runs out */
  private delayT = -1;
  /** musket hammer state and launcher drum position persist between shots */
  hammer = 1;
  pan = 0;
  drum = 0;
  private drumTo = 0;

  /** 현성현성건: seconds the two helpers stay (and the magazine stops counting) after a PERFECT */
  duo = 0;

  /** > 0: neither fires nor reloads (an awakened shot is being lined up) */
  steady = 0;

  /** a mutated hand that cannot pull a trigger (mutate.ts), and one that shakes */
  numb = false;
  sway = 0;
  /** a second gun of the same make in a second hand: where it is held, from this one */
  twin: [number, number] | null = null;
  constructor(def: GunDef, lvl: number, private run: Run) {
    def = this.def = gunAt(def, lvl);
    this.hold = HOLD[def.kind];
    this.lvl = lvl;
    this.ammo = this.magSize();
  }

  magSize() {
    return Math.max(1, Math.round(this.def.mag * this.run.mods.mag));
  }
  dmg() {
    return this.def.dmg * this.run.mods.gunDmg * levelMul(this.lvl);
  }

  startReload() {
    if (this.reloading || this.ammo >= this.magSize()) return;
    this.reloading = true;
    this.rt = 0;
    this.prevU = 0;
    this.flourish = -1;
    this.charge = 0;
    const spd = this.run.mods.reloadSpd;
    if (PER_SHELL[this.def.kind]) {
      this.shellsToLoad = this.magSize() - this.ammo;
      this.rdur = (0.18 + this.shellsToLoad * this.def.reload + 0.3) / spd;
    } else this.rdur = this.def.reload / spd;
  }

  finishReloadNow() {
    this.reloading = false;
    this.ammo = this.magSize();
    this.cycle = -1;
  }

  update(dt: number, px: number, py: number, moveAng: number) {
    const run = this.run;
    const def = this.def;
    // ---- target ----
    const t = run.nearestEnemy(px, py, def.range * 0.95);
    this.hasTarget = !!t;
    let want = this.aim;
    if (t) {
      want = Math.atan2(t.y - py, t.x - px);
      this.targetX = t.x;
      this.targetY = t.y;
      this.idle = 0;
    } else {
      this.idle += dt;
      if (!Number.isNaN(moveAng)) want = moveAng;
    }
    const turn = def.kind === 'minigun' ? 9 : def.kind === 'sniper' || def.kind === 'railgun' ? 14 : 26;
    this.aim += angDiff(this.aim, want + this.sway) * Math.min(1, dt * turn);

    // ---- one hand off the gun ----
    this.ohK += ((this.oneHand ? 1 : 0) - this.ohK) * Math.min(1, dt * 10);
    const lowTo = this.reaching ? 1 : this.oneHand ? (this.firing > 0 ? 0.1 : 0.3) : 0;
    this.lowK += (lowTo - this.lowK) * Math.min(1, dt * 14);

    // ---- springs ----
    const ret = this.hold.ret;
    [this.kick, this.kickV] = spring(this.kick, this.kickV, 700 * ret * ret, 30 * ret, dt);
    [this.climb, this.climbV] = spring(this.climb, this.climbV, 260 * ret * ret, 17 * ret, dt);
    [this.yaw, this.yawV] = spring(this.yaw, this.yawV, 500, 22, dt);

    // ---- minigun barrel spin ----
    if (def.kind === 'minigun') {
      const wantSpin = t && !this.reloading ? 1 : 0;
      this.barrelV += (wantSpin - this.barrelV) * Math.min(1, dt * (wantSpin ? 1.6 : 0.9));
      this.barrel += this.barrelV * dt * 45;
    }
    this.firing = Math.max(0, this.firing - dt);
    this.duo = Math.max(0, this.duo - dt);
    this.pan = Math.max(0, this.pan - dt * 6);
    this.drum += (this.drumTo - this.drum) * Math.min(1, dt * 18);
    // the blaster cools down whenever it isn't firing
    if (def.heat && !this.reloading && this.firing <= 0.05) this.ammo = Math.min(this.magSize(), this.ammo + dt * 9);
    if (this.burstLeft > 0 && !this.reloading) {
      this.burstT -= dt;
      if (this.burstT <= 0 && this.ammo >= 1) {
        this.fireRound();
        this.burstLeft--;
        this.burstT = 0.065;
      } else if (this.ammo < 1) this.burstLeft = 0;
    }
    if (this.delayT >= 0) {
      this.delayT -= dt;
      if (this.delayT < 0) this.fireRound();
    }

    if (this.cycle >= 0) {
      const dur = CYCLE[def.kind] ?? 0.3;
      const c0 = this.cycle;
      this.cycle += dt / dur;
      this.cycleEvents(c0, this.cycle);
      if (this.cycle >= 1) this.cycle = -1;
    }
    if (this.flourish >= 0) {
      const f0 = this.flourish;
      this.flourish += dt / FLOURISH;
      this.flourishEvents(f0, this.flourish);
      if (this.flourish >= 1) this.flourish = -1;
    }

    this.cd -= dt;
    if (this.reloading) {
      this.rt += dt;
      const u = clamp(this.rt / this.rdur, 0, 1);
      this.reloadEvents(this.prevU, u);
      this.prevU = u;
      if (u >= 1) {
        this.reloading = false;
        this.ammo = this.magSize();
      }
    } else if (this.steady > 0) {
      this.steady -= dt; // held on target: a special shot is on its way
    } else if (this.ammo < 1 && this.burstLeft <= 0 && this.delayT < 0) {
      this.startReload();
    } else if (t && this.cycle < 0 && this.burstLeft <= 0 && this.delayT < 0 && !run.noGun && !this.numb) {
      this.flourish = -1;
      // no shot while the rear hand is off reaching for the blade
      const aligned = Math.abs(angDiff(this.aim, want)) < 0.35 && !this.reaching;
      if (def.kind === 'railgun') {
        if (this.cd <= 0 && aligned) {
          if (this.charge === 0) sfx.charge(gunLook(def));
          this.charge += dt / 0.34;
          if (this.charge >= 1) {
            this.charge = 0;
            this.fire();
          }
        }
      } else if (def.kind === 'minigun') {
        if (this.cd <= 0 && this.barrelV > 0.3 && !this.reaching) this.fire();
      } else if (this.cd <= 0 && aligned) this.fire();
    } else if (!t) {
      this.charge = Math.max(0, this.charge - dt * 3);
      // tactical reload or show-off when nothing is around
      if (this.idle > 1.2 && this.ammo < this.magSize() && !def.heat) this.startReload();
      else if (this.idle > 2.6 && this.flourish < 0 && this.cycle < 0) {
        this.flourish = 0;
        this.idle = 0.6;
      }
    }

    // ---- placement ----
    // flip the gun over only once it clearly points the other way, then slide the grip across
    const ca = Math.cos(this.aim);
    if ((this.fy > 0 && ca < -0.18) || (this.fy < 0 && ca > 0.18)) this.fy = -this.fy;
    const ks = dt / 0.12;
    this.sideK += Math.max(-ks, Math.min(ks, this.fy - this.sideK));
    const h = this.hold;
    const cs = Math.cos(this.aim), sn = Math.sin(this.aim);
    this.hx = px + cs * h.d - sn * h.side * this.sideK;
    this.hy = py + sn * h.d + cs * h.side * this.sideK;
  }

  rate() {
    // one hand on a long gun: slower, it has to be hauled back on target after every shot
    const r = this.def.rate * this.run.mods.fireRate * (1 - 0.3 * this.ohK) * (this.duo > 0 ? 1.25 : 1);
    return this.def.kind === 'minigun' ? r * (0.25 + 0.75 * this.barrelV) : r;
  }

  muzzle(): [number, number] {
    const [mu, mv] = MUZZLE[gunLook(this.def)];
    const x = new Xf(null as unknown as Gfx, this.hx, this.hy, this.aim, this.fy);
    return x.pt(mu + (this.def.awake ? AW_BARREL[this.def.id] ?? 0 : 0) - this.kick, mv);
  }

  /** the gun jumps without a round leaving it the usual way */
  buck(k: number) {
    this.kick = this.hold.kick * k;
    this.climb = this.hold.climb * k;
    this.kickV = this.climbV = 0;
    this.firing = 0.25;
  }

  /** pull the trigger: bursts and the flintlock's delay are handled here */
  fire() {
    const def = this.def;
    this.cd = 1 / this.rate();
    if (def.kind === 'musket') {
      // flint strikes, the pan flashes, then the charge goes off
      this.hammer = 0;
      this.pan = 1;
      this.delayT = 0.09;
      sfx.foley('flint', 0.9);
      const X = new Xf(null as unknown as Gfx, this.hx, this.hy, this.aim, this.fy);
      const [fx, fy] = X.pt(0.5, -5.8);
      this.run.fx.sparks(fx, fy, this.aim - (Math.PI / 2) * this.fy, 1.2, 5, 60, 0xffb060, 0xffffff, 0.2);
      this.run.fx.smoke(fx, fy, 1, 0x8a8478, 1.5, 0.5);
      return;
    }
    this.fireRound();
    if (def.burst && def.burst > 1) {
      this.burstLeft = def.burst - 1;
      this.burstT = 0.065;
    }
  }

  fireRound() {
    const run = this.run;
    const def = this.def;
    if (this.duo <= 0) this.ammo = Math.max(0, this.ammo - 1);
    this.firing = 0.25;
    const [mx, my] = this.muzzle();
    const pellets = def.pellets + run.mods.extra * (def.pellets > 1 ? 2 : 1);
    const pierce = def.pierce + run.mods.pierce;
    let anyKill = false;
    for (let i = 0; i < pellets; i++) {
      let a = this.aim;
      if (pellets > 1) {
        // even fan with jitter so shotgun spreads read clean
        a += (i / (pellets - 1) - 0.5) * def.spread + rand(-0.04, 0.04);
      } else a += rand(-def.spread / 2, def.spread / 2) * (this.def.kind === 'minigun' ? 1 - this.barrelV * 0.3 : 1);
      const crit = this.critShots > 0 || Math.random() < def.crit + run.mods.crit;
      // a bullet keeps going to the edge of the screen; only shells (splash) burst at their set range
      const reach = def.splash ? def.range : Math.max(def.range, this.screenReach(mx, my, a));
      for (const [bx, by] of this.twin ? [[mx, my], [mx + this.twin[0], my + this.twin[1]]] : [[mx, my]]) {
        if (run.arms.fire(this, bx, by, a, crit, run.mods.ricochet)) continue;
        if (def.awake && run.awake.fire(this, bx, by, a, crit)) continue;
        if (this.ray(bx, by, a, reach, pierce, crit, run.mods.ricochet + (def.bounce ?? 0), def.tracer)) anyKill = true;
      }
    }
    if (this.twin) {
      run.fx.flare(mx + this.twin[0], my + this.twin[1], 4.5, def.tracer, 0.05);
      run.fx.light(mx + this.twin[0], my + this.twin[1], 30, 0xffc46a, 0.5, 0.08);
    }
    if (this.critShots > 0) this.critShots--;
    // muzzle
    if (def.look === 'dragon')
      for (let i = 0; i < 3; i++) {
        const b = this.aim + rand(-0.16, 0.16), v = rand(110, 210);
        run.fx.flame(mx, my, Math.cos(b) * v, Math.sin(b) * v, rand(0.14, 0.26), rand(2.6, 4.2), Fuel.Fire, { heat: 1.4, drag: 4 });
      }
    run.fx.flare(mx + Math.cos(this.aim) * 2, my + Math.sin(this.aim) * 2, def.kind === 'railgun' ? 9 : def.kind === 'shotgun' || def.kind === 'sniper' ? 7 : 4.5, def.tracer, def.kind === 'railgun' ? 0.12 : 0.05);
    run.fx.light(mx, my, def.kind === 'railgun' ? 60 : 34, 0xffc46a, def.kind === 'railgun' ? 1.1 : 0.65, 0.08);
    const k = def.kind;
    if (k === 'shotgun' || k === 'sniper' || k === 'railgun' || k === 'dbarrel' || k === 'cannon' || k === 'launcher') run.fx.smoke(mx, my, k === 'railgun' ? 5 : 3, 0x4a4458, 2.5, 0.6);
    if (k === 'musket') {
      // black powder: a big white cloud rolling forward
      for (let i = 0; i < 9; i++) {
        const sp = rand(10, 55);
        const aa = this.aim + rand(-0.5, 0.5);
        run.fx.spawn(PK.Smoke, mx, my, Math.cos(aa) * sp, Math.sin(aa) * sp - 8, rand(0.9, 1.6), 0xb8b4ac, { s: rand(2.5, 4.5), drag: 2.5 });
      }
      run.fx.flare(mx + Math.cos(this.aim) * 3, my + Math.sin(this.aim) * 3, 10, 0xffd08a, 0.1);
      if (!this.puppet) run.hitstop(0.035);
    }
    if (k === 'laser') run.fx.ring(mx, my, 1, 6, 0.12, def.tracer, 1);
    run.fx.sparks(mx, my, this.aim, 0.5, def.kind === 'shotgun' ? 6 : 2, 160, 0xffb84a, 0xffffff, 0.12);
    // recoil: the gun snaps back and flips up at once, then springs home
    const h = this.hold;
    // held in one hand the same gun bucks a lot harder
    const oh = 1 + 0.8 * this.ohK;
    this.kick = Math.min(h.kick * 1.6 * oh, this.kick + h.kick * oh);
    this.kickV = 0;
    this.climb = Math.min(h.climb * 1.5 * oh, this.climb + h.climb * oh * rand(0.85, 1.15));
    this.climbV = 0;
    this.yawV += rand(-1, 1) * ((h.yaw ?? 0) + 0.05 * this.ohK) * 40;
    // ...and the shooter and the camera take the shove too
    if (!this.puppet) {
      run.player.recoil(this.aim, h.push * (1 + 0.3 * this.ohK), (h.kick / 6) * oh);
      run.camKick(this.aim, h.cam);
      if (h.stop) run.hitstop(h.stop);
      run.shake(def.shake * 0.5);
      if (def.kind === 'railgun') run.hitstop(0.04);
      if (anyKill) run.hitstop(def.stop);
    }
    sfx.shot(gunLook(def));
    // casings for guns that eject on fire
    if (k === 'pistol' || k === 'smg' || k === 'minigun' || k === 'rifle') this.ejectCasing();
    if (k === 'cannon') this.ejectCasing(0xe8b64a, 3, 1.4);
    if (k === 'launcher') this.drumTo += 1;
    const cyc = CYCLE[def.kind];
    if (cyc) this.cycle = 0;
  }

  private ejectCasing(c = 0xe8b64a, w = 2, h = 1) {
    // bows, harpoons, coils, nail strips and star cannons leave no brass behind
    if (NO_BRASS[gunLook(this.def)]) return;
    const [pu, pv] = PORT[gunLook(this.def)];
    const x = new Xf(null as unknown as Gfx, this.hx, this.hy, this.aim, this.fy);
    const [ex, ey] = x.pt(pu, pv);
    this.run.fx.casing(ex, ey, this.aim + (Math.PI / 2 + 0.6) * -this.fy, c, w, h);
  }

  /** how far a ray from (x, y) at angle a travels before it leaves the screen, plus a little overshoot */
  private screenReach(x: number, y: number, a: number) {
    const run = this.run;
    const hw = run.g.w / 2 + 24, hh = run.g.h / 2 + 24;
    const l = run.camX - hw, r = run.camX + hw, t = run.camY - hh, b = run.camY + hh;
    const dx = Math.cos(a), dy = Math.sin(a);
    const tx = dx > 1e-6 ? (r - x) / dx : dx < -1e-6 ? (l - x) / dx : Infinity;
    const ty = dy > 1e-6 ? (b - y) / dy : dy < -1e-6 ? (t - y) / dy : Infinity;
    return Math.max(0, Math.min(tx, ty));
  }

  /** hitscan: returns true if something died */
  ray(x: number, y: number, a: number, range: number, pierce: number, crit: boolean, bounces: number, color: number, skip?: Enemy): boolean {
    const run = this.run;
    const dx = Math.cos(a), dy = Math.sin(a);
    const hits: { e: Enemy; t: number }[] = [];
    for (const e of run.enemies) {
      if (e.dead || e === skip) continue;
      if (Math.abs(e.x - x) > range + 20 || Math.abs(e.y - y) > range + 20) continue;
      const t = rayCircle(x, y, dx, dy, e.x, e.y, e.r + 1);
      if (t >= 0 && t <= range) hits.push({ e, t });
    }
    hits.sort((p, q) => p.t - q.t);
    if (this.def.splash) {
      const t0 = hits.length ? hits[0].t : range;
      const ex = x + dx * t0, ey = y + dy * t0;
      run.fx.tracer(x, y, ex, ey, color, 2, 0.1);
      return this.explode(ex, ey, this.def.splash, crit);
    }
    const n = Math.min(hits.length, pierce + 1);
    let killed = false;
    let endT = range;
    const dmg = this.dmg() * (crit ? 2 : 1);
    for (let i = 0; i < n; i++) {
      const { e, t } = hits[i];
      const hx = x + dx * t, hy = y + dy * t;
      if (!this.puppet && run.damageEnemy(e, dmg, dx * this.def.knock, dy * this.def.knock, crit, 'gun')) killed = true;
      if (this.def.awake) run.awake.landed(this, e, hx, hy);
      run.fx.sparks(hx, hy, a + Math.PI, 0.9, crit ? 6 : 3, 120, crit ? 0xffe04a : 0xffa040, 0xffffff, 0.18);
      run.fx.light(hx, hy, 14, 0xffa050, 0.5, 0.06);
      if (i === n - 1) endT = t;
      if (bounces > 0 && i === 0) {
        const nxt = run.nearestEnemy(hx, hy, 90, e);
        if (nxt) {
          const na = Math.atan2(nxt.y - hy, nxt.x - hx);
          if (this.ray(hx, hy, na, 90, 0, crit, bounces - 1, 0x9ff0ff, e)) killed = true;
        }
      }
    }
    if (n === 0 || n === pierce + 1) {
      /* ends at last hit or at range */
    }
    const ex = x + dx * endT, ey = y + dy * endT;
    const w = this.def.kind === 'railgun' ? 4 : this.def.kind === 'sniper' ? 2 : 1;
    run.fx.tracer(x, y, ex, ey, color, w, this.def.kind === 'railgun' ? 0.22 : this.def.kind === 'sniper' ? 0.12 : 0.06);
    if (this.def.kind === 'railgun') {
      // sparks along the beam
      for (let i = 0; i < 14; i++) {
        const k = Math.random() * endT;
        run.fx.spawn(PK.Mote, x + dx * k, y + dy * k, rand(-30, 30), rand(-30, 30), rand(0.2, 0.5), 0x63f0ff, { c2: 0xffffff, drag: 4 });
      }
      run.fx.light(ex, ey, 30, 0x63f0ff, 0.8, 0.15);
    }
    return killed;
  }

  /** a grenade bursts: falloff damage, knockback and a lot of fire */
  explode(x: number, y: number, R: number, crit: boolean): boolean {
    const run = this.run;
    const fx = run.fx;
    let killed = false;
    const base = this.dmg() * (crit ? 1.6 : 1);
    for (const e of run.enemies) {
      if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
      if (d - e.r > R) continue;
      const k = 1 - 0.55 * Math.min(1, d / R);
      const nx = dx / (d || 1), ny = dy / (d || 1);
      if (!this.puppet && run.damageEnemy(e, base * k, nx * this.def.knock * k, ny * this.def.knock * k, crit, 'gun')) killed = true;
    }
    fx.flare(x, y, 12, 0xffe0a0, 0.12);
    fx.ring(x, y, 2, R, 0.3, 0xffb050, 3);
    fx.ring(x, y, 2, R * 0.6, 0.18, 0xffffff, 2);
    fx.sparks(x, y, 0, Math.PI, 22, 220, 0xffa040, 0xffffff, 0.45);
    fx.shards(x, y, 8, 0x5a4a40, 0x2a2420, 1.1);
    fx.fireball(x, y, R * 0.8, fuelOf(this.def.tracer), 0.8);
    for (let i = 0; i < 8; i++) fx.spawn(PK.Ember, x + rand(-6, 6), y + rand(-6, 6), rand(-50, 50), rand(-70, -10), rand(0.5, 1), 0xff8a2a, { c2: 0xffe080 });
    fx.smoke(x, y - 4, 8, 0x2c2628, 5, 1.4);
    fx.light(x, y, R * 2.6, 0xffa050, 1.3, 0.3);
    if (!this.puppet) {
      run.shake(6);
      run.hitstop(0.05);
    }
    if (this.def.awake) run.awake.burst(this, x, y);
    if (gunLook(this.def) === 'meteor') run.arms.meteors(x, y, this.dmg() * 0.4, this.puppet);
    sfx.explode(gunLook(this.def));
    return killed;
  }

  /** reload foley; guns that are not really guns have parts of their own */
  private fo(n: SfxName, vol = 0.8, rate = 1) {
    const own = PARTS[gunLook(this.def)]?.[n];
    if (own === undefined) sfx.foley(n, vol, rate);
    else if (own) sfx.cue(own, vol / 0.8);
  }

  // ---------------- choreography ----------------
  private reloadEvents(u0: number, u1: number) {
    const at = (k: number) => u0 < k && u1 >= k;
    const fx = this.run.fx;
    const X = new Xf(null as unknown as Gfx, this.hx, this.hy, this.aim, this.fy);
    switch (this.def.kind) {
      case 'pistol':
        if (gunLook(this.def) === 'shard') {
          if (at(0.06)) this.fo('mag_out');
          if (at(0.7)) this.fo('mag_in');
          if (at(0.76)) {
            const [x, y] = X.pt(6, -4);
            fx.flare(x, y, 9, 0xffe8b0, 0.08);
            fx.sparks(x, y, 0, Math.PI, 7, 120, 0xffd070, 0xffffff, 0.22);
            this.kickV += 20;
          }
          break;
        }
        if (at(0.18)) {
          const [x, y] = X.pt(-0.5, 4);
          fx.chunk(x, y, Math.cos(this.aim) * -20, 25, 0x7d8299, 3, 1.5);
          this.fo('mag_out');
        }
        if (at(0.56)) this.fo('mag_in');
        if (at(0.78)) this.fo('slide');
        break;
      case 'revolver':
        if (at(0.05)) this.fo('cyl_open');
        if (at(0.2)) {
          for (let i = 0; i < 6; i++) this.ejectCasing(0xe8b64a, 2, 1);
        }
        for (const k of [0.3, 0.36, 0.42, 0.48]) if (at(k)) this.fo('shell_in', 0.7, 1 + Math.random() * 0.1);
        if (at(0.53)) this.fo('cyl_close');
        if (at(0.56)) this.fo('cyl_spin', 0.6, 1.2);
        if (at(0.6) || at(0.78)) sfx.spin();
        if (at(0.97)) {
          this.kickV += 25;
          sfx.click(1.4);
        }
        break;
      case 'smg':
        if (at(0.16)) {
          const [x, y] = X.pt(4, 5);
          fx.chunk(x, y, Math.cos(this.aim) * -15, 30, 0x2a2a38, 2, 6);
          this.fo('smg_out');
        }
        if (at(0.58)) this.fo('smg_in');
        if (at(0.8)) this.fo('smg_bolt');
        break;
      case 'shotgun': {
        const T = this.rdur * this.run.mods.reloadSpd;
        const per = this.def.reload;
        for (let i = 0; i < this.shellsToLoad; i++) {
          const k = (0.18 + per * (i + 0.6)) / T;
          if (at(k)) {
            this.ammo = Math.min(this.magSize(), this.ammo + 1);
            this.kickV -= 18;
            this.fo('shell_load', 0.8, 1 + Math.random() * 0.08);
          }
        }
        const pumpAt = (0.18 + this.shellsToLoad * per + 0.06) / T;
        const pumpAt2 = (0.18 + this.shellsToLoad * per + 0.18) / T;
        if (at(pumpAt)) this.fo('pump_back');
        if (at(pumpAt2)) this.fo('pump_fwd');
        break;
      }
      case 'sniper':
        if (at(0.03)) this.fo('bolt_up');
        if (at(0.1)) this.fo('bolt_back');
        if (at(0.3)) this.fo('clip');
        for (const k of [0.4, 0.48, 0.56]) if (at(k)) this.fo('shell_in', 0.6, 1.1);
        if (at(0.72)) this.fo('bolt_fwd');
        if (at(0.83)) this.fo('bolt_down');
        break;
      case 'minigun':
        if (at(0.2)) {
          const [x, y] = X.pt(-4, 4);
          fx.chunk(x, y, Math.cos(this.aim) * -10, 20, 0x56603a, 6, 4, 2.2);
          this.fo('box_out');
          sfx.cue('weapon_thud', 0.5, 1.2);
        }
        if (at(0.6)) this.fo('box_in');
        if (at(0.7)) this.fo('belt');
        if (at(0.8)) sfx.spin();
        break;
      case 'railgun':
        if (at(0.1)) this.fo('smg_out', 0.8, 0.8);
        if (at(0.18)) {
          const [x, y] = X.pt(-7, 1);
          fx.chunk(x, y, Math.cos(this.aim) * -15, 25, 0x63f0ff, 3, 2);
          fx.smoke(x, y, 4, 0x8a96aa, 3, 1);
          sfx.foley('vent', 0.5, 0.8);
        }
        if (u1 > 0.2 && u1 < 0.5 && Math.random() < 0.35) {
          const [x, y] = X.pt(rand(0, 16), -4);
          fx.smoke(x, y, 1, 0x9aa6ba, 2, 0.8);
        }
        if (at(0.6)) this.fo('mag_in', 0.8, 0.85);
        if (at(0.68)) sfx.charge(gunLook(this.def), 0.6);
        if (at(0.95)) this.fo('smg_bolt', 0.7, 0.8);
        break;
      case 'derringer':
        if (at(0.08)) this.fo('break_open', 0.8, 1.3);
        if (at(0.18)) {
          for (let i = 0; i < 2; i++) this.ejectCasing(0xe8b64a, 1.5, 1);
        }
        if (at(0.42) || at(0.62)) this.fo('breech', 0.7, 1.2);
        if (at(0.86)) this.fo('break_shut', 0.9, 1.3);
        break;
      case 'lever':
      case 'launcher': {
        const T = this.rdur * this.run.mods.reloadSpd;
        const per = this.def.reload;
        if (at(0.05)) this.fo(this.def.kind === 'lever' ? 'hammer' : 'cyl_open', 0.7, this.def.kind === 'launcher' ? 0.7 : 1);
        for (let i = 0; i < this.shellsToLoad; i++) {
          const k = (0.18 + per * (i + 0.6)) / T;
          if (at(k)) {
            this.ammo = Math.min(this.magSize(), this.ammo + 1);
            this.kickV -= 15;
            if (this.def.kind === 'launcher') this.drumTo += 1;
            this.fo(this.def.kind === 'lever' ? 'gate' : 'shell_load', 0.8, this.def.kind === 'launcher' ? 0.8 : 1 + Math.random() * 0.08);
          }
        }
        const endAt = (0.18 + this.shellsToLoad * per + 0.1) / T;
        if (at(endAt)) this.fo(this.def.kind === 'lever' ? 'lever' : 'cyl_close', 0.85, this.def.kind === 'launcher' ? 0.7 : 1);
        break;
      }
      case 'rifle':
        if (at(0.15)) {
          const [x, y] = X.pt(3, 5);
          fx.chunk(x, y, Math.cos(this.aim) * -15, 30, 0x1a1a24, 2, 5);
          this.fo('ar_out');
        }
        if (at(0.55)) this.fo('ar_in');
        if (at(0.64)) {
          // palm slap on the bottom of the magazine
          this.kickV -= 22;
          this.fo('mag_in', 0.5, 1.3);
        }
        if (at(0.8)) this.fo('ar_bolt');
        break;
      case 'laser':
        if (at(0.04)) this.fo('vent', 0.8);
        if (u1 > 0.08 && u1 < 0.8 && Math.random() < 0.55) {
          const [x, y] = X.pt(rand(-1, 6), -7);
          fx.spawn(PK.Smoke, x, y, rand(-8, 8), rand(-40, -20), rand(0.4, 0.8), 0xe8eaf4, { s: rand(1.2, 2.4), drag: 3 });
        }
        if (at(0.45)) this.fo('cool', 0.7);
        if (at(0.9)) sfx.click(1.4);
        break;
      case 'dbarrel':
        if (at(0.05)) this.fo('break_open');
        if (at(0.14)) {
          // spent shells fly up and out over the shoulder
          for (let i = 0; i < 2; i++) {
            const [ex, ey] = X.pt(2, -2);
            fx.casing(ex, ey, this.aim + Math.PI + rand(-0.4, 0.4), 0xd0403a, 3, 1.6);
          }
        }
        if (at(0.45) || at(0.62)) this.fo('shell_breech', 0.8, 1 + Math.random() * 0.06);
        if (at(0.84)) this.fo('break_shut', 1);
        break;
      case 'cannon':
        if (gunLook(this.def) === 'tome') {
          if (at(0.12)) this.fo('mag_out');
          for (const k of [0.3, 0.44, 0.58]) if (at(k)) this.fo('mag_in', 0.8, 1);
          if (at(0.8)) {
            this.fo('slide');
            const [x, y] = X.pt(2, -9);
            fx.sparks(x, y, -Math.PI / 2, 0.9, 6, 90, 0xd8a0ff, 0xffffff, 0.3);
          }
          break;
        }
        if (at(0.2)) {
          const [x, y] = X.pt(-1, 5);
          fx.chunk(x, y, Math.cos(this.aim) * -25, 30, 0x7d8299, 3.4, 1.6);
          this.fo('mag_out', 0.9, 0.85);
        }
        if (at(0.58)) this.fo('mag_in', 1, 0.85);
        if (at(0.8)) {
          this.fo('slide', 1, 0.8);
          this.kickV += 30;
        }
        break;
      case 'musket':
        if (gunLook(this.def) === 'harpoon') {
          if (at(0.1)) this.fo('belt', 0.6, 0.8);
          if (at(0.3)) this.fo('breech', 0.8, 0.75);
          if (at(0.42) || at(0.54)) this.fo('sheathe', 0.55, 0.65);
          if (at(0.66)) this.fo('click', 0.6, 0.6);
          if (at(0.86)) {
            this.hammer = 1;
            this.fo('lever', 0.9, 0.8);
            this.kickV += 22;
          }
          break;
        }
        if (gunLook(this.def) === 'blunder') {
          if (at(0.16)) {
            const [x, y] = X.pt(20, -3.4);
            for (let i = 0; i < 6; i++) fx.spawn(PK.Dust, x, y, rand(-10, 10), rand(-10, 5), rand(0.3, 0.6), 0x3a3430, { s: rand(1, 2), drag: 5 });
            this.fo('sheathe', 0.3, 0.7);
          }
          // shot rattles into the bell a few pellets at a time
          for (const k of [0.4, 0.46, 0.52]) {
            if (at(k)) {
              const [x, y] = X.pt(21, -3.4);
              for (let i = 0; i < 4; i++) fx.spawn(PK.Spark, x, y, rand(-12, 12), rand(-6, 8), rand(0.15, 0.3), 0x9a9aa8, { s: 1 });
              this.fo('casing1', 0.45, 1.3 + Math.random() * 0.2);
            }
          }
          if (at(0.66) || at(0.75)) this.fo('click', 0.5, 0.75);
          if (at(0.9)) {
            this.hammer = 1;
            this.fo('hammer', 0.9);
          }
          break;
        }
        if (at(0.12)) {
          // powder poured down the muzzle
          const [x, y] = X.pt(27, -3);
          for (let i = 0; i < 6; i++) fx.spawn(PK.Dust, x, y, rand(-10, 10), rand(-10, 5), rand(0.3, 0.6), 0x3a3430, { s: rand(1, 2), drag: 5 });
          this.fo('sheathe', 0.3, 0.7);
        }
        if (at(0.26)) this.fo('sheathe', 0.6, 1.1);
        for (const k of [0.4, 0.5, 0.6]) if (at(k)) this.fo('click', 0.45, 0.7);
        if (at(0.72)) this.fo('sheathe', 0.5, 1.3);
        if (at(0.88)) {
          this.hammer = 1;
          this.fo('hammer', 0.9);
        }
        break;
    }
  }

  private cycleEvents(c0: number, c1: number) {
    const at = (k: number) => c0 < k && c1 >= k;
    if (this.def.kind === 'shotgun') {
      if (at(0.12)) this.fo('pump_back');
      if (at(0.45)) this.ejectCasing(0xd0403a, 3, 1.6);
      if (at(0.62)) this.fo('pump_fwd');
    } else if (this.def.kind === 'sniper') {
      if (at(0.02)) this.fo('bolt_up', 0.7);
      if (at(0.22)) this.fo('bolt_back', 0.7);
      if (at(0.45)) this.ejectCasing(0xe8b64a, 3, 1);
      if (at(0.5)) this.fo('bolt_fwd', 0.7);
      if (at(0.8)) this.fo('bolt_down', 0.7);
    } else if (this.def.kind === 'lever') {
      if (at(0.35)) this.fo('lever', 0.8);
      if (at(0.5)) this.ejectCasing(0xe8b64a, 2.4, 1);
    } else if (this.def.kind === 'launcher') {
      if (at(0.4)) sfx.click(0.6);
    }
  }

  private flourishEvents(f0: number, f1: number) {
    const at = (k: number) => f0 < k && f1 >= k;
    const kind = this.def.kind;
    if (at(0.02) && (kind === 'pistol' || kind === 'revolver' || kind === 'shotgun')) sfx.spin();
    if (kind === 'revolver' && at(0.4)) sfx.spin();
    if (kind === 'shotgun' && at(0.74)) sfx.foley('pump_back', 0.6);
    if (kind === 'shotgun' && at(0.88)) sfx.foley('pump_fwd', 0.6);
    if (kind === 'sniper' && at(0.2)) sfx.foley('bolt_up', 0.5);
    if (kind === 'sniper' && at(0.75)) sfx.foley('bolt_down', 0.5);
    if (kind === 'smg' && at(0.4)) sfx.foley('smg_in', 0.4, 1.1);
    if (kind === 'minigun' && at(0.05)) sfx.spin();
    if (kind === 'revolver' && at(0.92)) sfx.click(1.4);
    if ((kind === 'derringer' || kind === 'dbarrel' || kind === 'cannon' || kind === 'laser' || kind === 'lever') && at(0.02)) sfx.spin();
    if (kind === 'lever' && at(0.6)) sfx.foley('lever', 0.6);
    if (kind === 'rifle' && at(0.3)) sfx.foley('ar_bolt', 0.4, 1.2);
    if (kind === 'launcher' && at(0.1)) sfx.foley('cyl_spin', 0.5, 0.7);
    if (kind === 'musket' && at(0.5)) sfx.foley('hammer', 0.5);
  }

  /** compute the animated pose: local rotation, offsets, spin about a pivot, parts */
  computePose(handC: number, swordUsingOffhand: boolean) {
    const p = this.pose;
    Object.assign(p, blankPose());
    p.handC = handC;
    const kind = this.def.kind;
    const h = this.hold;
    let rot = -this.climb + this.yaw; // negative = muzzle up
    // lowered toward the hip while the rear hand is away
    rot += this.lowK * 0.4;
    let du = -this.kick - this.lowK * 2.5, dv = this.lowK * 1.5;
    let spin = 0;
    let drumSpin = 0;
    let pivot: [number, number] = [1, 0];
    let hand2: [number, number] | null = h.two && !swordUsingOffhand ? [...h.fore] : null;

    if (this.cycle >= 0) {
      const c = this.cycle;
      const bump = Math.sin(Math.min(1, c) * Math.PI);
      if (kind === 'shotgun') {
        p.pump = bump;
        rot += -0.12 * bump;
        if (hand2) hand2 = [h.fore[0] - bump * 4, h.fore[1]];
      } else if (kind === 'sniper') {
        p.boltUp = c < 0.2 ? ease.outCubic(c / 0.2) : c > 0.8 ? 1 - ease.inOutCubic((c - 0.8) / 0.2) : 1;
        p.bolt = c < 0.2 ? 0 : c < 0.45 ? ease.outCubic((c - 0.2) / 0.25) : c < 0.75 ? 1 - ease.inOutCubic((c - 0.45) / 0.3) : 0;
        rot += 0.1 * bump;
        hand2 = [-1 - p.bolt * 3, 0 - p.boltUp * 3];
      } else if (kind === 'lever') {
        // spin-cock: the whole carbine whips round the lever loop
        spin = ease.inOutCubic(Math.min(1, c)) * TAU;
        pivot = [1, -1];
        p.lever = Math.sin(seg(c, 0.2, 0.7) * Math.PI);
      }
    }

    if (this.reloading) {
      const u = clamp(this.rt / this.rdur, 0, 1);
      const sm = (a: number, b: number) => ease.inOutCubic(seg(u, a, b));
      switch (kind) {
        case 'pistol': {
          if (gunLook(this.def) === 'shard') {
            // the light lets go, the pieces float up and turn, and all of them snap back at once
            p.gap = ease.outCubic(seg(u, 0, 0.3)) * (1 - ease.inCubic(seg(u, 0.56, 0.74)));
            rot += -0.55 * sm(0, 0.2) * (1 - sm(0.72, 0.92)) + 0.1 * Math.sin(u * 14) * p.gap;
            dv -= 2.5 * p.gap;
            break;
          }
          const tilt = sm(0, 0.14) * (1 - sm(0.66, 0.82));
          rot += -0.75 * tilt;
          du -= 2 * tilt;
          p.mag = u < 0.18 ? 0 : u < 0.42 ? -1 : (1 - ease.outBack(seg(u, 0.42, 0.58))) * 7;
          if (u > 0.36 && u < 0.62) hand2 = [-0.5, 5 + p.mag * 0.8];
          p.slide = u < 0.72 ? 0 : u < 0.79 ? ease.outCubic(seg(u, 0.72, 0.79)) : 1 - ease.outExpo(seg(u, 0.79, 0.84));
          if (u > 0.68 && u < 0.86) hand2 = [-1 - p.slide * 3, -4];
          break;
        }
        case 'revolver': {
          p.cyl = u < 0.53 ? ease.outBack(seg(u, 0, 0.08)) : 1 - ease.outExpo(seg(u, 0.53, 0.56));
          const flick = sm(0.1, 0.18) * (1 - sm(0.24, 0.32));
          rot += -1.2 * flick + 0.25 * sm(0.0, 0.08) * (1 - sm(0.1, 0.16));
          if (u > 0.26 && u < 0.52) hand2 = [1 + Math.sin(u * 60) * 0.5, 1.5];
          // the twirl: two full turns around the trigger finger, fast in, eased out
          if (u > 0.56) spin = ease.outCubic(seg(u, 0.56, 0.98)) * TAU * 2;
          pivot = [1, -1];
          break;
        }
        case 'smg': {
          const cant = sm(0, 0.12) * (1 - sm(0.86, 1));
          rot += 1.0 * cant;
          du -= 3 * cant;
          dv -= 1 * cant;
          p.mag = u < 0.16 ? 0 : u < 0.42 ? -1 : (1 - ease.outBack(seg(u, 0.42, 0.6))) * 9;
          if (u > 0.38 && u < 0.64) hand2 = [4, 6 + p.mag * 0.8];
          p.handle = u < 0.72 ? 0 : u < 0.82 ? ease.outCubic(seg(u, 0.72, 0.82)) : 1 - ease.outExpo(seg(u, 0.82, 0.87));
          if (u > 0.68 && u < 0.9) hand2 = [5 - p.handle * 3, -5];
          break;
        }
        case 'shotgun': {
          const T = this.rdur * this.run.mods.reloadSpd;
          const tt = this.rt * this.run.mods.reloadSpd;
          const per = this.def.reload;
          const loadEnd = 0.18 + this.shellsToLoad * per;
          const tilt = ease.inOutCubic(clamp(tt / 0.18, 0, 1)) * (1 - ease.inOutCubic(clamp((tt - loadEnd) / 0.12, 0, 1)));
          rot += -0.45 * tilt;
          dv -= 1.5 * tilt;
          if (tt > 0.18 && tt < loadEnd) {
            const ph = ((tt - 0.18) % per) / per;
            // hand dips to the belt, comes up and thumbs the shell into the port
            const push = ph < 0.5 ? ease.outCubic(ph / 0.5) : 1 - ease.inCubic((ph - 0.5) / 0.5) * 0.2;
            hand2 = [1 - push * 1.5, 6 - push * 5];
          } else if (tt >= loadEnd) {
            const pk = clamp((tt - loadEnd) / Math.max(0.01, T - loadEnd), 0, 1);
            p.pump = Math.sin(pk * Math.PI);
            hand2 = [h.fore[0] - p.pump * 4, h.fore[1]];
          }
          break;
        }
        case 'sniper': {
          const tilt = sm(0, 0.1) * (1 - sm(0.86, 1));
          rot += 0.35 * tilt;
          p.boltUp = u < 0.08 ? ease.outCubic(seg(u, 0, 0.08)) : u > 0.82 ? 1 - ease.inOutCubic(seg(u, 0.82, 0.88)) : 1;
          p.bolt = u < 0.08 ? 0 : u < 0.18 ? ease.outCubic(seg(u, 0.08, 0.18)) : u < 0.7 ? 1 : 1 - ease.inOutCubic(seg(u, 0.7, 0.8));
          if (u < 0.2 || u > 0.66) hand2 = [-1 - p.bolt * 3, -p.boltUp * 3];
          else {
            const ph = ((u - 0.2) / 0.46) * 5;
            const k = ph - Math.floor(ph);
            hand2 = [-2, -6 + Math.sin(k * Math.PI) * 2];
          }
          break;
        }
        case 'minigun': {
          const tilt = sm(0, 0.15) * (1 - sm(0.8, 0.95));
          rot += 0.3 * tilt;
          du -= 2 * tilt;
          p.box = u < 0.2 ? 0 : u < 0.45 ? -1 : (1 - ease.outBack(seg(u, 0.45, 0.62))) * 10;
          if (u > 0.4 && u < 0.66) hand2 = [-3.5, 6 + p.box];
          if (u > 0.78) this.barrel += 0.6;
          break;
        }
        case 'railgun': {
          const tilt = sm(0, 0.1) * (1 - sm(0.92, 1));
          rot += -0.3 * tilt;
          p.gap = sm(0.02, 0.12) * (1 - sm(0.92, 0.98));
          p.cell = u < 0.18 ? 0 : u < 0.48 ? -1 : (1 - ease.outBack(seg(u, 0.48, 0.62))) * 6;
          p.cells = u < 0.15 ? 4 * (1 - seg(u, 0, 0.15)) : u < 0.68 ? 0 : 4 * seg(u, 0.68, 0.94);
          if (u > 0.44 && u < 0.66) hand2 = [-6.5, 1 + p.cell];
          break;
        }
        case 'derringer': {
          const tilt = sm(0, 0.12) * (1 - sm(0.84, 0.94));
          rot += 0.55 * tilt;
          p.tip = tilt;
          if (u > 0.28 && u < 0.76) hand2 = [1.5, -5 + Math.sin(((u - 0.28) / 0.24) * Math.PI) * 1.2];
          break;
        }
        case 'lever':
        case 'launcher': {
          const T = this.rdur * this.run.mods.reloadSpd;
          const tt = this.rt * this.run.mods.reloadSpd;
          const per = this.def.reload;
          const loadEnd = 0.18 + this.shellsToLoad * per;
          const tilt = ease.inOutCubic(clamp(tt / 0.18, 0, 1)) * (1 - ease.inOutCubic(clamp((tt - loadEnd) / 0.14, 0, 1)));
          if (kind === 'lever') {
            rot += -0.35 * tilt;
            if (tt > 0.18 && tt < loadEnd) {
              const ph = ((tt - 0.18) % per) / per;
              const push = ph < 0.5 ? ease.outCubic(ph / 0.5) : 1 - ease.inCubic((ph - 0.5) / 0.5) * 0.3;
              hand2 = [-0.5, 3 - push * 5];
            } else if (tt >= loadEnd) p.lever = Math.sin(clamp((tt - loadEnd) / Math.max(0.01, T - loadEnd), 0, 1) * Math.PI);
          } else {
            rot += 0.3 * tilt;
            p.drumOut = tilt;
            if (tt > 0.18 && tt < loadEnd) {
              const ph = ((tt - 0.18) % per) / per;
              const push = ph < 0.5 ? ease.outCubic(ph / 0.5) : 1 - ease.inCubic((ph - 0.5) / 0.5) * 0.3;
              hand2 = [4, 4 - push * 3];
            }
          }
          break;
        }
        case 'rifle': {
          const cant = sm(0, 0.12) * (1 - sm(0.86, 1));
          rot += 0.7 * cant;
          du -= 2 * cant;
          p.mag = u < 0.15 ? 0 : u < 0.4 ? -1 : (1 - ease.outBack(seg(u, 0.4, 0.56))) * 8;
          if (u > 0.36 && u < 0.58) hand2 = [3, 6 + p.mag * 0.8];
          if (u > 0.58 && u < 0.7) hand2 = [3.5, 6.5 - Math.sin(seg(u, 0.6, 0.68) * Math.PI) * 2];
          p.handle = u < 0.74 ? 0 : u < 0.8 ? ease.outCubic(seg(u, 0.74, 0.8)) : 1 - ease.outExpo(seg(u, 0.8, 0.85));
          if (u > 0.72 && u < 0.88) hand2 = [-2 - p.handle * 3, -5.4];
          break;
        }
        case 'laser': {
          const tilt = sm(0, 0.1) * (1 - sm(0.88, 1));
          rot += -0.6 * tilt;
          p.fins = sm(0.02, 0.12) * (1 - sm(0.86, 0.95));
          p.heat = 1 - seg(u, 0.1, 0.85);
          break;
        }
        case 'dbarrel': {
          p.brk = sm(0, 0.1) * (1 - sm(0.8, 0.86));
          const flick = Math.sin(seg(u, 0.76, 0.92) * Math.PI);
          rot += 0.35 * p.brk - 0.75 * flick;
          if (u > 0.3 && u < 0.7) hand2 = [2.5, -1 + Math.sin(((u - 0.3) / 0.2) * Math.PI) * 1.5];
          break;
        }
        case 'cannon': {
          if (gunLook(this.def) === 'tome') {
            // held up to be read: the free hand turns the leaves, then claps the covers and lays them open again
            const up = sm(0, 0.14) * (1 - sm(0.84, 0.96));
            rot += -0.4 * up;
            du -= 2 * up;
            p.box = u > 0.14 && u < 0.7 ? seg(u, 0.14, 0.7) * 0.86 + 0.02 : 0;
            p.brk = Math.sin(seg(u, 0.7, 0.88) * Math.PI);
            if (u > 0.1 && u < 0.7) {
              const f = (p.box * 7) % 1;
              hand2 = [8 - ease.inOutCubic(f) * 12, -10.5 - Math.sin(f * Math.PI) * 5];
            } else if (u >= 0.7 && u < 0.86) hand2 = [7 - 3.5 * p.brk, -12 - 4 * p.brk];
            break;
          }
          const tilt = sm(0, 0.14) * (1 - sm(0.66, 0.82));
          rot += -0.85 * tilt;
          du -= 2 * tilt;
          p.mag = u < 0.2 ? 0 : u < 0.42 ? -1 : (1 - ease.outBack(seg(u, 0.42, 0.58))) * 8;
          if (u > 0.36 && u < 0.62) hand2 = [-1, 6 + p.mag * 0.8];
          p.slide = u < 0.72 ? 0 : u < 0.79 ? ease.outCubic(seg(u, 0.72, 0.79)) : 1 - ease.outExpo(seg(u, 0.79, 0.84));
          if (u > 0.68 && u < 0.86) hand2 = [-1.5 - p.slide * 3.5, -5];
          break;
        }
        case 'musket': {
          const look = gunLook(this.def);
          if (look === 'harpoon') {
            // dipped a little, the rear hand fetches a harpoon from the hip, feeds it shaft-first into the
            // muzzle until only the head shows, ties the line on, and hauls the cocking lever back
            const dip = sm(0, 0.1) * (1 - sm(0.86, 0.96));
            rot += 0.22 * dip;
            du -= 1.5 * dip;
            if (u < 0.3) {
              p.rod = 2; // empty
              if (u > 0.08) {
                const k = sm(0.08, 0.3);
                hand2 = [lerp(-6, 34, k), lerp(1.5, -3.3, k) - Math.sin(k * Math.PI) * 4];
              }
            } else if (u < 0.62) {
              p.rod = 0.75 * sm(0.3, 0.62);
              const out = (1 - p.rod) * 16;
              hand2 = [19 + out - 1, -3.3];
            } else {
              p.rod = 0.75;
              if (u < 0.72) hand2 = [lerp(22, -5, sm(0.62, 0.7)), lerp(-3.3, 1, sm(0.62, 0.7))];
              else if (u < 0.92) hand2 = [-2.5 - sm(0.74, 0.86) * 2.5, -6];
            }
            break;
          }
          if (look === 'blunder') {
            // muzzle up; powder, then a handful of shot poured into the bell, two short tamps, lower, cock
            const up = sm(0, 0.12) * (1 - sm(0.8, 0.9));
            rot += -1.2 * up;
            du -= 2.5 * up;
            if (u > 0.12 && u < 0.6) {
              const shake = Math.sin(u * 90) * 0.6;
              hand2 = [22 + shake, u < 0.38 ? -5.5 : -6.5];
            } else if (u >= 0.6 && u < 0.8) {
              const depth = 0.25 + 0.45 * Math.abs(Math.sin(((u - 0.6) / 0.2) * Math.PI * 2));
              p.rod = depth;
              hand2 = [35 - depth * 14 + 0.5, -3.6];
            }
            break;
          }
          // muzzle up, powder, ramrod out, three strokes, ramrod home, lower, cock
          const up = sm(0, 0.1) * (1 - sm(0.76, 0.86));
          rot += -1.15 * up;
          du -= 3 * up;
          if (u >= 0.24 && u < 0.74) {
            const depth = u < 0.34 ? 0.15 : u < 0.66 ? 0.35 + 0.6 * Math.abs(Math.sin(((u - 0.34) / 0.32) * Math.PI * 3)) : 0.6 * (1 - seg(u, 0.66, 0.74));
            p.rod = depth;
            hand2 = [27 - depth * 18 + 19.5, -3.6];
          } else if (u > 0.1 && u < 0.24) hand2 = [26, -5];
          break;
        }
      }
    }

    if (this.flourish >= 0) {
      const f = this.flourish;
      switch (kind) {
        case 'pistol':
          spin = ease.outCubic(f) * TAU;
          pivot = [1, -1];
          break;
        case 'revolver': {
          // forward two turns, then a reverse half turn back into the hand
          spin = f < 0.65 ? ease.outCubic(f / 0.65) * TAU * 2 : TAU * 2 - ease.inOutCubic((f - 0.65) / 0.35) * TAU;
          pivot = [1, -1];
          break;
        }
        case 'smg':
          rot += 1.0 * Math.sin(f * Math.PI);
          p.mag = Math.max(0, Math.sin(seg(f, 0.3, 0.6) * Math.PI) * 2);
          if (f > 0.25 && f < 0.7) hand2 = [4, 5 + p.mag];
          break;
        case 'shotgun':
          // spin-cock: the whole gun flips around the pump hand, racks at the bottom
          spin = ease.inOutCubic(seg(f, 0, 0.75)) * TAU;
          pivot = [8, -1];
          p.pump = Math.sin(seg(f, 0.72, 0.95) * Math.PI);
          hand2 = null;
          break;
        case 'sniper':
          p.boltUp = Math.sin(seg(f, 0.1, 0.9) * Math.PI) > 0 ? Math.min(1, Math.sin(seg(f, 0.1, 0.9) * Math.PI) * 2) : 0;
          p.bolt = Math.sin(seg(f, 0.3, 0.7) * Math.PI);
          rot += 0.15 * Math.sin(f * Math.PI);
          hand2 = [-1 - p.bolt * 3, -p.boltUp * 3];
          break;
        case 'minigun':
          this.barrel += 0.5 * Math.sin(f * Math.PI);
          rot += -0.08 * Math.sin(f * Math.PI * 2);
          break;
        case 'railgun':
          p.cells = 4 * (0.6 + 0.4 * Math.cos(f * TAU * 2));
          p.gap = 0.4 * Math.sin(f * Math.PI);
          break;
        case 'derringer':
          // palm flip: tucked away and back out
          spin = ease.inOutCubic(seg(f, 0, 0.45)) * Math.PI - ease.inOutCubic(seg(f, 0.55, 1)) * Math.PI;
          pivot = [0, 0.5];
          break;
        case 'lever':
          spin = ease.outCubic(f) * TAU * 2;
          pivot = [1, -1];
          p.lever = Math.sin(seg(f, 0.5, 0.8) * Math.PI);
          break;
        case 'rifle':
          rot += 0.5 * Math.sin(f * Math.PI);
          p.handle = Math.sin(seg(f, 0.3, 0.6) * Math.PI) * 0.6;
          if (f > 0.25 && f < 0.65) hand2 = [-2 - p.handle * 3, -5.4];
          break;
        case 'laser':
        case 'cannon':
          spin = ease.outCubic(f) * TAU;
          pivot = [1, -1.2];
          break;
        case 'dbarrel':
          spin = ease.inOutCubic(f) * TAU;
          pivot = [0.5, 0];
          break;
        case 'musket':
          rot += -0.9 * Math.sin(f * Math.PI);
          du -= 2 * Math.sin(f * Math.PI);
          break;
        case 'launcher':
          drumSpin = ease.outCubic(f) * 4;
          break;
      }
    }
    if (this.def.look === 'tome') p.cell = this.run.arms.leafOf(this);
    if (kind === 'railgun') p.charge = this.charge;
    if (kind === 'launcher') p.drum = this.drum + drumSpin;
    if (kind === 'musket') {
      p.hammer = this.hammer;
      p.pan = this.pan;
    }
    if (this.def.heat && !this.reloading) p.heat = 1 - this.ammo / this.magSize();
    p.barrel = this.barrel;
    // two hands, never three: while the rear hand holds the blade the gun is worked one-handed
    if (swordUsingOffhand) hand2 = null;
    p.hand2 = hand2;
    // while twirling, the hand stays at the pivot (trigger finger / pump grip)
    const grip: [number, number] = spin !== 0 ? pivot : [0, 0.5];
    return { rot, du, dv, spin, pivot, grip };
  }

  /** part: 'all', or the gun alone / the hands alone so the body can sit between them */
  draw(g: Gfx, handC: number, swordUsingOffhand: boolean, time: number, part: 'all' | 'gun' | 'hands' = 'all') {
    const { rot, du, dv, spin, pivot, grip } = this.computePose(handC, swordUsingOffhand);
    const fy = this.fy;
    const base = this.aim + rot * fy;
    // spin about a pivot in local space: origin' = P + R(spin)(-P)
    const cs = Math.cos(spin), sn = Math.sin(spin);
    const ou = pivot[0] + (-pivot[0] * cs + pivot[1] * sn) + du;
    const ov = pivot[1] + (-pivot[0] * sn - pivot[1] * cs) + dv;
    const bx = new Xf(g, this.hx, this.hy, base, fy);
    const [wx, wy] = bx.pt(ou, ov);
    const X = new Xf(g, wx, wy, base + spin * fy, fy);
    this.drawAng = base + spin * fy;
    const h2 = this.pose.hand2;
    if (part !== 'hands') {
      if (part === 'gun') this.pose.hand2 = null;
      drawGunOf(X, this.def, this.pose, time);
      this.pose.hand2 = h2;
    }
    if (part !== 'gun') {
      if (part === 'hands' && h2) hand(X, h2[0], h2[1], handC);
      hand(X, grip[0], grip[1], handC);
      if (gunLook(this.def) === 'hyeon') {
        if (h2) gripHand(X, h2[0], h2[1], handC);
        gripHand(X, grip[0], grip[1], handC);
      }
    }
  }
}

// =====================================================================
// Sword
// =====================================================================
type SState = 'rest' | 'windup' | 'swing' | 'hold' | 'recover' | 'ready' | 'deflect';

interface TrailPt { tx: number; ty: number; mx: number; my: number; age: number }

type Motion = 'arc' | 'thrust' | 'jabs' | 'double' | 'handspin' | 'whip';
/**
 * One technique in a sword's combo.
 * dir: which way the blade travels on screen. 'up' = rising cut (from below to above),
 * 'down' = overhead cut, 'alt' = opposite of the previous cut, 'rest' = starting from where the blade rests.
 */
interface Move {
  m: Motion;
  dir: 'up' | 'down' | 'alt' | 'rest';
  /** radians swept (arc / double); over 2*PI is a spinning cut */
  span: number;
  /** starts further back on the starting side */
  bias?: number;
  /** wind-up pull-back past the start */
  cock?: number;
  /** hand distance at start / end, and an outward bulge mid-swing (elliptical path) */
  rIn?: number;
  rOut?: number;
  bulge?: number;
  /** timing multipliers on the sword's windup / swing / hold / recover */
  tw?: number;
  ts?: number;
  th?: number;
  tr?: number;
  dmg?: number;
  reach?: number;
  lunge?: number;
  /** blade twirls in the hand during recovery (turns) */
  twirl?: number;
  /** the whole body spins with the cut */
  body?: boolean;
  /** jump into the cut (rising) / crouch into it (overhead) */
  hop?: number;
  /** thrusts: the spear-style full twirl on the way in */
  twirlIn?: boolean;
  /** finisher: bigger hit-stop and shake */
  fin?: boolean;
  /** the cut ends in the ground on the target: it stops dead and kicks back instead of gliding on */
  slam?: boolean;
  /** share of the damage dealt by the turns before the last one */
  pre?: number;
}
const S = Math.PI;
/** a turn and a half that starts overhead and comes down on the target */
const WHIRL = { span: S * 2 + 2.1, bias: S + 0.6 };
/** each sword's combo; quick follow-ups walk through it, a pause starts over */
/**
 * Weapons with their own combo, overriding the one their kind shares. Heavy heads (hammer, axe) are
 * not swung round from behind like a blade: they go up overhead and come down on the target.
 */
const MOVES_LOOK: Partial<Record<SwordLook, Move[]>> = {
  hammer: [
    // hoisted overhead, and all of it comes down on the target
    { m: 'arc', dir: 'down', span: 2.5, bias: 0.55, cock: 0.35, rIn: 3, rOut: 12, bulge: 2, lunge: 1.1, slam: true },
    // swung back up out of the ground, head first
    { m: 'arc', dir: 'up', span: 3.2, bias: 0, cock: 0.55, rIn: 5, rOut: 11, bulge: 3, lunge: 0.9, ts: 1.05 },
    // the head drags the whole body round once, then lands
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.4, rIn: 7, rOut: 12, tw: 1.3, ts: 3.4, dmg: 1.8, pre: 0.2, lunge: 1.7, body: true, slam: true, fin: true },
  ],
  // a square head on a short haft: two quick knocks, then a long run-up over the shoulder
  mace: [
    { m: 'arc', dir: 'down', span: 2.4, bias: 0.5, cock: 0.3, rIn: 4, rOut: 11, bulge: 2, tw: 0.4, ts: 0.9, lunge: 0.8, slam: true },
    { m: 'arc', dir: 'up', span: 2.9, bias: 0, cock: 0.25, rIn: 5, rOut: 10, bulge: 3, tw: 0.7, lunge: 0.6 },
    { m: 'arc', dir: 'down', span: 3.3, bias: 0.95, cock: 0.55, rIn: 2, rOut: 13, bulge: 2, tw: 1.4, ts: 1.4, dmg: 1.7, lunge: 2.2, slam: true, fin: true },
  ],
  // chop, back-cut, and a turn of the heel into a second chop
  axe: [
    { m: 'arc', dir: 'down', span: 2.4, bias: 0.5, cock: 0.35, rIn: 4, rOut: 11, bulge: 2, tw: 0.4, ts: 0.9, lunge: 0.9, slam: true },
    { m: 'arc', dir: 'up', span: 3.0, bias: 0.1, cock: 0.2, rIn: 5, rOut: 11, bulge: 3, tw: 0.7, lunge: 0.6 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.3, rIn: 6, rOut: 11, tw: 0.9, ts: 3.6, dmg: 1.6, pre: 0.2, lunge: 1.6, body: true, slam: true, fin: true },
  ],
  // a stab, a turned wrist, and two crossing cuts
  tanto: [
    { m: 'arc', dir: 'rest', span: 2.4, rIn: 6, rOut: 11, bulge: 3, lunge: 0.6 },
    { m: 'thrust', dir: 'rest', span: 0, ts: 0.9, reach: 1.15, lunge: 1.2 },
    { m: 'double', dir: 'alt', span: 2.8, rIn: 7, rOut: 11, bulge: 3, ts: 2.4, dmg: 0.65, lunge: 1.2, twirl: 1, fin: true },
  ],
  // short and close: stab, cut across, then shoulder in behind a chop
  gladius: [
    { m: 'thrust', dir: 'rest', span: 0, ts: 0.8, reach: 1.1, lunge: 1.1 },
    { m: 'arc', dir: 'alt', span: 2.8, bias: 0.1, rIn: 5, rOut: 10, bulge: 3, tw: 0.7 },
    { m: 'arc', dir: 'down', span: 2.8, bias: 0.6, cock: 0.4, rIn: 4, rOut: 12, bulge: 2, ts: 1.2, dmg: 1.4, lunge: 1.9, slam: true, fin: true },
  ],
  // long waves of fire, each one feeding the next
  flamberge: [
    { m: 'arc', dir: 'down', span: 3.4, bias: 0.25, cock: 0.4, rIn: 5, rOut: 11, bulge: 4, lunge: 0.7 },
    { m: 'arc', dir: 'up', span: 3.5, bias: 0.2, rIn: 6, rOut: 12, bulge: 4, lunge: 0.7 },
    { m: 'arc', dir: 'down', span: S * 2 + 0.8, cock: 0.4, rIn: 6, rOut: 10, bulge: 3, ts: 2.8, body: true, dmg: 1.4, lunge: 1.2, fin: true },
  ],
  // the motor does the work: rip through, rip back, then lean in with everything
  chainsword: [
    { m: 'double', dir: 'down', span: 2.9, rIn: 6, rOut: 11, bulge: 3, lunge: 0.8 },
    { m: 'arc', dir: 'up', span: 3.4, bias: 0.3, rIn: 5, rOut: 12, bulge: 3, ts: 0.8, lunge: 0.7 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.3, rIn: 6, rOut: 12, ts: 1.8, dmg: 1.5, pre: 0.2, lunge: 1.8, body: true, slam: true, fin: true },
  ],
  // a rising crescent, a turn, and the moon brought down
  glaive: [
    { m: 'arc', dir: 'up', span: 4.0, bias: 0.4, cock: 0.3, rIn: 4, rOut: 8, bulge: 4, ts: 0.6, lunge: 0.9 },
    { m: 'arc', dir: 'alt', span: S * 2 + 0.6, rIn: 4, rOut: 6, bulge: 3, body: true, lunge: 0.6 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.3, rIn: 5, rOut: 10, bulge: 2, ts: 1.4, dmg: 1.4, pre: 0.2, body: true, lunge: 1.8, slam: true, fin: true },
  ],
  // hook up, chop down, and the point driven through last
  halberd: [
    { m: 'arc', dir: 'up', span: 3.2, bias: 0.2, cock: 0.3, rIn: 3, rOut: 7, bulge: 4, tw: 0.4, ts: 1.7, reach: 0.95, lunge: 0.6 },
    { m: 'arc', dir: 'down', span: 2.8, bias: 0.6, cock: 0.35, rIn: 2, rOut: 9, bulge: 3, tw: 0.8, ts: 2, reach: 0.95, lunge: 1.1, slam: true },
    { m: 'thrust', dir: 'rest', span: 0, twirlIn: true, ts: 1.6, reach: 1.2, lunge: 2.4, dmg: 1.3, fin: true },
  ],
  // two quick stabs, a turn, and one long lance
  rimespear: [
    { m: 'thrust', dir: 'rest', span: 0, ts: 0.9 },
    { m: 'thrust', dir: 'rest', span: 0, tw: 0.6, ts: 0.9, reach: 1.1, lunge: 1.5 },
    { m: 'arc', dir: 'up', span: S * 2 + 0.6, rIn: 2, rOut: 4, bulge: 3, ts: 2.8, body: true, reach: 0.9 },
    { m: 'thrust', dir: 'rest', span: 0, twirlIn: true, ts: 1.6, reach: 1.25, lunge: 2.6, dmg: 1.4, fin: true },
  ],
  // blocks do not glide: up, down, and a full turn, each ending in the ground
  lordblade: [
    { m: 'arc', dir: 'up', span: 3.6, bias: 0.3, cock: 0.35, rIn: 5, rOut: 12, bulge: 3, lunge: 0.8 },
    { m: 'arc', dir: 'down', span: 2.9, bias: 0.7, cock: 0.45, rIn: 4, rOut: 12, bulge: 2, lunge: 1.3, slam: true },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.4, rIn: 6, rOut: 13, ts: 3.1, dmg: 1.5, pre: 0.2, lunge: 1.9, body: true, slam: true, fin: true },
  ],
  // one draw, then cuts that answer each other faster and faster, and a last one that carries the body past
  duskblade: [
    { m: 'arc', dir: 'up', span: 3.7, bias: 0.3, rIn: 6, rOut: 12, bulge: 4, lunge: 0.7, th: 0.5 },
    { m: 'arc', dir: 'alt', span: 3.3, rIn: 7, rOut: 11, bulge: 3, tw: 0.6, th: 0.3 },
    { m: 'double', dir: 'alt', span: 3.1, rIn: 7, rOut: 12, bulge: 3, ts: 2.2, tw: 0.6, th: 0.3, dmg: 0.6, lunge: 0.8 },
    { m: 'arc', dir: 'down', span: 4.4, bias: 0.5, cock: 0.5, rIn: 5, rOut: 13, bulge: 4, ts: 1.5, dmg: 1.75, lunge: 2.8, fin: true },
  ],
  // a line drawn down, a line drawn across, a line drawn up; then the whole page is turned
  // a stick is not swung in curves: down, forward, up, and the move
  arcadeblade: [
    { m: 'arc', dir: 'down', span: 3.0, bias: 0.4, cock: 0.35, rIn: 5, rOut: 12, bulge: 2, lunge: 0.7 },
    { m: 'thrust', dir: 'rest', span: 0, ts: 1.1, reach: 1.15, lunge: 1.4 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.3, rIn: 6, rOut: 13, ts: 2.6, dmg: 1.4, pre: 0.16, body: true, lunge: 1.8, slam: true, fin: true },
  ],
  // a wing's stroke is wide and never stops: out, back, a turn on the heel, and both come down
  wingblade: [
    { m: 'arc', dir: 'down', span: 3.5, bias: 0.25, cock: 0.4, rIn: 5, rOut: 12, bulge: 4, lunge: 0.8 },
    { m: 'arc', dir: 'up', span: 3.6, bias: 0.25, rIn: 6, rOut: 12, bulge: 4, tw: 0.7, lunge: 0.8 },
    { m: 'arc', dir: 'alt', span: S * 2 + 0.5, rIn: 5, rOut: 9, bulge: 4, ts: 1.6, body: true, lunge: 1 },
    { m: 'arc', dir: 'down', span: 3.4, bias: 0.8, cock: 0.6, rIn: 3, rOut: 13, bulge: 3, tw: 1.3, ts: 1.2, dmg: 1.4, lunge: 2, slam: true, fin: true },
  ],
  // what every hero learns first: down, up, across, and the spin
  heroblade: [
    { m: 'arc', dir: 'down', span: 3.0, bias: 0.45, cock: 0.4, rIn: 5, rOut: 12, bulge: 3, lunge: 0.9 },
    { m: 'arc', dir: 'up', span: 3.3, bias: 0.3, rIn: 5, rOut: 12, bulge: 4, tw: 0.7, lunge: 0.7 },
    { m: 'thrust', dir: 'rest', span: 0, ts: 1.1, reach: 1.25, lunge: 1.8 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.35, rIn: 6, rOut: 13, ts: 2.9, dmg: 1.4, pre: 0.2, body: true, lunge: 1.8, slam: true, fin: true },
  ],
  // one bar of a carol: down, up, a turn, and the bell
  carolblade: [
    { m: 'arc', dir: 'down', span: 3.1, bias: 0.4, cock: 0.35, rIn: 5, rOut: 12, bulge: 3, lunge: 0.8 },
    { m: 'arc', dir: 'up', span: 3.3, bias: 0.3, rIn: 5, rOut: 12, bulge: 3, lunge: 0.6, tw: 0.7 },
    { m: 'arc', dir: 'alt', span: S * 2 + 0.5, rIn: 5, rOut: 8, bulge: 3, body: true, lunge: 0.7, ts: 1.5 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.3, rIn: 6, rOut: 13, ts: 3, dmg: 1.4, pre: 0.2, body: true, lunge: 1.6, slam: true, fin: true },
  ],
  originblade: [
    { m: 'arc', dir: 'down', span: 3.0, bias: 0.4, cock: 0.35, rIn: 5, rOut: 12, bulge: 2, lunge: 0.7 },
    { m: 'arc', dir: 'alt', span: 3.2, bias: 0.1, rIn: 6, rOut: 12, bulge: 3, tw: 0.7 },
    { m: 'thrust', dir: 'rest', span: 0, ts: 1.2, reach: 1.25, lunge: 1.5 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.3, rIn: 6, rOut: 13, ts: 3.2, dmg: 1.4, pre: 0.2, body: true, lunge: 1.6, slam: true, fin: true },
  ],
  // light has no weight: long loops and a dart through the middle
  starblade: [
    { m: 'arc', dir: 'down', span: 3.6, bias: 0.2, rIn: 6, rOut: 11, bulge: 4, lunge: 0.6 },
    { m: 'arc', dir: 'up', span: 3.6, bias: 0.2, rIn: 6, rOut: 11, bulge: 4, lunge: 0.6 },
    { m: 'thrust', dir: 'rest', span: 0, ts: 1.2, reach: 1.25, lunge: 2.2 },
    { m: 'arc', dir: 'up', span: S * 3, rIn: 6, rOut: 9, bulge: 3, ts: 2.6, body: true, dmg: 1.5, twirl: 1, fin: true },
  ],
};

const MOVES: Record<SwordKind, Move[]> = {
  dagger: [
    { m: 'arc', dir: 'rest', span: 2.0, rIn: 7, rOut: 10, bulge: 2 },
    { m: 'arc', dir: 'alt', span: 2.2, rIn: 6, rOut: 10, bulge: 2, twirl: 1 },
    { m: 'arc', dir: 'up', span: S * 2 + 0.4, rIn: 5, rOut: 6, ts: 2.6, body: true, dmg: 1.3, twirl: 2, fin: true },
  ],
  longsword: [
    { m: 'arc', dir: 'down', span: 3.0, bias: 0.35, cock: 0.4, rIn: 5, rOut: 11, bulge: 3, hop: -1, lunge: 0.7 },
    { m: 'arc', dir: 'up', span: 3.2, bias: 0.3, rIn: 5, rOut: 12, bulge: 3, hop: 1, lunge: 0.6 },
    { m: 'thrust', dir: 'rest', span: 0, tw: 1.2, ts: 1.3, reach: 1.35, lunge: 2.4, dmg: 1.4, fin: true, twirl: 1 },
  ],
  rapier: [
    { m: 'thrust', dir: 'rest', span: 0 },
    { m: 'thrust', dir: 'rest', span: 0, ts: 0.85 },
    { m: 'arc', dir: 'up', span: 2.4, rIn: 6, rOut: 12, bulge: 4, dmg: 1.2, twirl: 1 },
    { m: 'thrust', dir: 'rest', span: 0, ts: 1.4, reach: 1.4, lunge: 2.2, dmg: 1.6, fin: true },
  ],
  katana: [
    { m: 'arc', dir: 'up', span: 3.6, bias: 0.3, rIn: 6, rOut: 12, bulge: 4, lunge: 0.8, th: 0.6 },
    { m: 'arc', dir: 'alt', span: 3.4, rIn: 7, rOut: 11, bulge: 3, tw: 0.6, th: 0.4, lunge: 0.6 },
    { m: 'arc', dir: 'down', span: S * 2 + 0.8, cock: 0.4, rIn: 6, rOut: 10, bulge: 3, ts: 3.2, body: true, dmg: 1.5, lunge: 2, fin: true },
  ],
  greatsword: [
    { m: 'arc', dir: 'down', span: 2.9, bias: 0.7, cock: 0.5, rIn: 4, rOut: 12, bulge: 3, hop: -1, lunge: 1.2, slam: true },
    { m: 'arc', dir: 'up', span: 3.8, bias: 0.2, cock: 0.3, rIn: 5, rOut: 12, bulge: 4, hop: 1, ts: 1.1, lunge: 0.9 },
    { m: 'arc', dir: 'down', ...WHIRL, cock: 0.4, rIn: 6, rOut: 12, ts: 3.4, body: true, dmg: 1.5, pre: 0.2, lunge: 1.8, slam: true, fin: true },
  ],
  scythe: [
    { m: 'arc', dir: 'down', span: S * 2 + 0.6, cock: 0.4, rIn: 4, rOut: 7, bulge: 3, body: true, lunge: 0.8 },
    { m: 'arc', dir: 'alt', span: S * 2 + 0.6, cock: 0.3, rIn: 4, rOut: 7, bulge: 3, body: true, lunge: 0.8 },
    { m: 'arc', dir: 'up', span: S * 4 + 0.6, cock: 0.5, rIn: 5, rOut: 9, bulge: 2, ts: 1.7, body: true, dmg: 1.4, pre: 0.3, lunge: 1.4, fin: true },
  ],
  saber: [
    { m: 'double', dir: 'down', span: 2.7, rIn: 7, rOut: 11, bulge: 3, lunge: 0.6 },
    { m: 'arc', dir: 'up', span: 3.3, bias: 0.3, rIn: 6, rOut: 12, bulge: 4, hop: 1, twirl: 1, ts: 0.8 },
    { m: 'thrust', dir: 'rest', span: 0, reach: 1.3, lunge: 2.6, dmg: 1.5, fin: true },
  ],
  cleaver: [
    { m: 'arc', dir: 'down', span: 2.3, bias: 0.5, cock: 0.4, rIn: 4, rOut: 11, bulge: 2, hop: -1, lunge: 0.9, slam: true },
    { m: 'arc', dir: 'down', span: 2.5, bias: 0.55, cock: 0.3, rIn: 4, rOut: 11, bulge: 2, tw: 0.7, lunge: 0.7, slam: true },
    { m: 'arc', dir: 'up', span: S * 2 + 0.8, rIn: 6, rOut: 9, bulge: 3, ts: 3, body: true, dmg: 1.6, lunge: 1.4, fin: true },
  ],
  katar: [
    { m: 'jabs', dir: 'rest', span: 0 },
    { m: 'jabs', dir: 'rest', span: 0, ts: 0.8 },
    { m: 'arc', dir: 'up', span: 2.2, rIn: 4, rOut: 11, bulge: 2, hop: 1, dmg: 1.5, fin: true },
  ],
  spear: [
    { m: 'thrust', dir: 'rest', span: 0, twirlIn: true, tw: 0.9, lunge: 1.6 },
    { m: 'arc', dir: 'alt', span: 3.4, rIn: 3, rOut: 7, bulge: 4, tw: 0.6, ts: 1.8, reach: 0.95, lunge: 0.7 },
    { m: 'arc', dir: 'down', span: S * 2 + 0.6, rIn: 2, rOut: 5, bulge: 3, tw: 0.6, ts: 3, body: true, reach: 0.95, dmg: 1.3, lunge: 1.2, fin: true },
  ],
  nodachi: [
    { m: 'arc', dir: 'down', span: 4.4, bias: 0.2, cock: 0.4, rIn: 5, rOut: 12, bulge: 4, lunge: 1 },
    { m: 'arc', dir: 'up', span: 4.2, bias: 0.2, cock: 0.3, rIn: 6, rOut: 12, bulge: 4, hop: 1, lunge: 0.9 },
    { m: 'arc', dir: 'down', span: S * 2 + 1.2, cock: 0.4, rIn: 6, rOut: 11, bulge: 3, ts: 2.9, body: true, dmg: 1.5, lunge: 2, fin: true },
  ],
  twinblade: [
    { m: 'handspin', dir: 'rest', span: 0 },
    { m: 'handspin', dir: 'alt', span: 0 },
    { m: 'arc', dir: 'up', span: S * 2 + 0.6, rIn: 3, rOut: 3, ts: 1.4, body: true, dmg: 1.4, fin: true },
  ],
  whip: [
    { m: 'whip', dir: 'down', span: 2.8, bias: 0.3, twirl: 1, lunge: 0.6 },
    { m: 'whip', dir: 'alt', span: 3, twirl: 1, lunge: 0.6 },
    { m: 'whip', dir: 'up', span: S * 2 + 0.6, ts: 1.6, body: true, dmg: 1.3, fin: true },
  ],
  plasma: [
    { m: 'arc', dir: 'up', span: 3.2, rIn: 6, rOut: 10, bulge: 3, hop: 1 },
    { m: 'arc', dir: 'alt', span: 3.2, rIn: 6, rOut: 10, bulge: 2 },
    { m: 'arc', dir: 'down', span: S * 3, rIn: 6, rOut: 7, ts: 2.2, body: true, dmg: 1.5, fin: true, twirl: 1 },
  ],
};
/** how much the resting weapon leans toward where you look */
const LEAN: Record<SwordKind, number> = {
  dagger: 0.3, longsword: 0.35, rapier: 1, katana: 0.15, greatsword: 0.2, scythe: 0.2,
  saber: 0.35, cleaver: 0.2, katar: 0.8, spear: 0.3, nodachi: 0.12, twinblade: 0, whip: 0.35, plasma: 0.15,
};
/** where the hand sits on the weapon (local x) */
const GRIP: Record<SwordLook, number> = {
  mace: -3.5, fang: -2.5, thunder: 0, lordblade: -3.5, duskblade: -3.5, rimespear: 0, originblade: -2.8, carolblade: -2.8, arcadeblade: -3, wingblade: -3.4, heroblade: -3.2,
  tanto: -2.5, gladius: -2.5, axe: -3.5, halberd: 0, hammer: -3, flamberge: -3, chainsword: -2.5, glaive: -2, voidblade: -3, starblade: -2,
  dagger: -2.5, longsword: -2.5, rapier: -2.5, katana: -3, greatsword: -3, scythe: -2,
  saber: -2.5, cleaver: -2.5, katar: -1, spear: 0, nodachi: -4, twinblade: 0, whip: -2.5, plasma: -2,
};
/** weapons that live in a scabbard at rest */
const SAYA: Partial<Record<SwordKind, number>> = { katana: 18, nodachi: 27 };
/**
 * Where each blade rides on the body when both hands are on a long gun (facing right).
 * back: hilt up behind the shoulder, blade across the back (drawn behind the body); hip: at the belt.
 */
export const STOW: Record<SwordKind, { ang: number; hand: number; dist: number; back: boolean }> = {
  dagger: { ang: 2.0, hand: 2.0, dist: 5.5, back: false },
  rapier: { ang: 2.55, hand: 2.1, dist: 5.5, back: false },
  katana: { ang: Math.PI - 0.55, hand: 1.75, dist: 6, back: false },
  katar: { ang: 1.7, hand: 2.0, dist: 5.5, back: false },
  whip: { ang: 1.9, hand: 2.1, dist: 5.5, back: false },
  plasma: { ang: 1.75, hand: 2.2, dist: 5, back: false },
  saber: { ang: 2.4, hand: 2.0, dist: 5.5, back: false },
  longsword: { ang: 2.05, hand: -1.15, dist: 6, back: true },
  cleaver: { ang: 1.95, hand: -1.25, dist: 5, back: true },
  // slung across the back: the hilt rises behind the shoulder, the blade runs down behind the body
  greatsword: { ang: 2.0, hand: -1.3, dist: 8, back: true },
  nodachi: { ang: 2.3, hand: -2.15, dist: 4, back: true },
  scythe: { ang: -2.25, hand: 0.9, dist: 2.5, back: true },
  spear: { ang: -2.0, hand: 0.6, dist: 3, back: true },
  twinblade: { ang: -2.3, hand: 0.7, dist: 2, back: true },
};

/** blades that ride in a sheath (the rest hang in a loop or a strap) */
const SHEATHED: Partial<Record<SwordKind, true>> = { dagger: true, rapier: true, saber: true, longsword: true, katar: true };
const PULL_T = 0.14;
const SHEATH_T = 0.34;

/** looks that eject nothing when cycled or reloaded */
const NO_BRASS: Partial<Record<GunLook, true>> = { crossbow: true, harpoon: true, tesla: true, nailgun: true, nova: true, flare: true, leech: true, meteor: true, lord: true, dusk: true, rime: true, origin: true, hyeon: true, gift: true, arcade: true, shard: true, tome: true };

const HEAVY: Partial<Record<SwordKind, true>> = { greatsword: true, scythe: true, cleaver: true, nodachi: true };
/** how much a weapon weighs, 0..1: a heavy one gathers speed late, leans the body more and leaves a longer smear */
const WEIGHT: Record<SwordKind, number> = {
  dagger: 0, katar: 0, rapier: 0.05, saber: 0.15, plasma: 0.1, longsword: 0.35, katana: 0.25, twinblade: 0.3, whip: 0.3,
  spear: 0.45, cleaver: 0.65, scythe: 0.7, nodachi: 0.75, greatsword: 1,
};
/** kinds that keep turning the same way to get back to the start of the next cut, instead of being lifted back */
const WHEEL: Partial<Record<SwordKind, true>> = { scythe: true, greatsword: true, nodachi: true, saber: true, plasma: true, spear: true };
/** heavy heads are always hoisted straight back up */
const HOIST: Partial<Record<SwordLook, true>> = { hammer: true };
/** how far along a cut is at time u: weight holds it back at first, then it whips through and glides out */
const whipIn = (u: number, w: number) => 1 - (1 - u ** (1.15 + w * 0.75)) ** 4;
const WHIP_N = 10;

export class SwordCtl {
  def: SwordDef;
  lvl: number;
  move: Move;
  state: SState = 'rest';
  t = 0;
  cd = 0;
  side = 1;
  aim = 0;
  restAim = 0;
  /** where the whole body faces (the gun's aim); the resting blade follows it, not the threat */
  bodyAim: number | null = null;
  /** both hands are on a long gun: the blade rides on the body (back, hip, belt) instead of in a hand */
  stowed = false;
  /** a teammate's blade drawn on this screen: it swings and sparks, but deals and parries nothing here */
  puppet = false;
  /** a second blade in a second hand, always on the other side (mutate.ts); a longer arm holds the first one further out */
  twin = false;
  stretch = 0;
  /** the blade is out of its carry spot (between cuts) */
  drawn = false;
  /** drawing the blade out of the sheath / strap: 0..1, -1 when idle */
  pull = -1;
  /** putting it back: 0..1, -1 when idle */
  sheath = -1;
  /** the pose a windup starts from when it is not the rest pose (after a pull, or a cancelled sheathe) */
  private fromPose: { ang: number; hand: number; dist: number } | null = null;
  /** 0..1 along the way from the end of one cut to the coil of the next */
  private flow = 0;
  private flowT = 0.3;
  /** which side the next cut will come from, once the blade has turned over on its way there */
  private nextSide = 1;
  private coiled = 0;
  private lastDouble = false;
  /** the pose the blade is coming home from after a combo, and how far it has come */
  private homeFrom: { ang: number; hand: number; dist: number } | null = null;
  private home = 1;
  /** the body winds up against the cut and goes with it */
  lean = 0;
  /** the body drops back while the blade is coiled and drives forward with the cut (px along the aim) */
  surge = 0;
  private flowFrom = { ang: 0, hand: 0, dist: 8 };
  private flowD = 0;
  private flowGoal = 0;
  /** how far the last cut's momentum carries the blade on before it gathers for the next */
  private flowGlide = 0;
  private flowWait = 0;
  /** damage share while a whirl still has a turn to go, and the arc its last turn will cover */
  private early: { k: number; lo: number; hi: number } | null = null;
  /** the last blade pose that left a trail, for filling the gap a fast cut leaves between two frames */
  private smear: { ang: number; hand: number; dist: number } | null = null;
  private lastHand = 0;
  private lastDist = 8;
  /** the blade is on the body right now */
  get carried() {
    return this.stowed && !this.drawn && !SAYA[this.def.kind];
  }
  /** which way the body faces (+1 right, -1 left) and the smoothed blend between the two */
  facing = 1;
  faceK = 1;
  private sinceFlip = 1;
  private sinceAttack = 9;
  private comboIdx = -1;
  /** sign used to mirror the blade art */
  artFy = 1;
  /** absolute blade angle and hand pos */
  ang = 0;
  hx = 0;
  hy = 0;
  parryT = 0;
  parryAge = 0;
  /** where the blade has actually been during this attack: direction from the body, and when */
  private hist: { t: number; a: number }[] = [];
  private clk = 0;
  private lastPerfect = false;
  hit = new Set<Enemy>();
  prevRel = 0;
  trail: TrailPt[] = [];
  trail2: TrailPt[] = [];
  twirl = -1;
  twirlTimer = 1.5;
  combo = 0;
  hitStopDone = false;
  /** body nudges for the owner (lunge, crouch / hop, spin) */
  lunge = 0;
  squash = 0;
  hop = 0;
  bodyRot = 0;
  sheathClick = false;
  /** 0..1: plasma blade ignition / whip extension */
  ext = 0;
  private step = -1;
  chain: { x: number; y: number }[] = [];
  /** parry reaction */
  private defAng = 0;
  private defGuard = 0;
  private defFrom = 0;
  private defSpin = 1;
  private defDur = 0.3;
  private defPerfect = false;
  /** owner centre, set by the player before drawing */
  hx0 = 0;
  hy0 = 0;

  constructor(def: SwordDef, lvl: number, private run: Run) {
    def = this.def = swordAt(def, lvl);
    this.lvl = lvl;
    this.move = MOVES[def.kind][0];
  }

  get busy() {
    return this.state !== 'rest';
  }
  /** in the middle of a cut (not just holding the blade ready for the next one) */
  get cutting() {
    return this.busy && this.state !== 'ready';
  }
  private get weight() {
    return WEIGHT[this.def.kind];
  }
  private get list() {
    return MOVES_LOOK[swordLook(this.def)] ?? MOVES[this.def.kind];
  }
  /** which side a cut starts from */
  private sideOf(mv: Move, a: number, prev: number) {
    const face = Math.abs(Math.cos(a)) > 0.2 ? (Math.cos(a) >= 0 ? 1 : -1) : this.facing;
    if (mv.dir === 'up') return face;
    if (mv.dir === 'down') return -face;
    if (mv.dir === 'alt') return -prev;
    return angDiff(a, this.restPose(0).ang) >= 0 ? 1 : -1;
  }
  /** the pose a cut is let go from, relative to nothing: absolute angles for aim a */
  private coil(mv: Move, side: number, a: number): { ang: number; hand: number; dist: number } {
    if (mv.m === 'thrust') return { ang: a, hand: a + 0.2 * side, dist: -2 - 2 * (mv.lunge ? 1 : 0) };
    if (mv.m === 'jabs') return { ang: a, hand: a + 0.3, dist: 3 };
    if (mv.m === 'handspin') return { ang: a + side * Math.PI * 0.5, hand: a, dist: 9 };
    const from = side * (mv.span * 0.5 + (mv.bias ?? 0) + (mv.span < 6 ? 0.15 : 0));
    const cock = from + side * (mv.cock ?? (HEAVY[this.def.kind] ? 0.6 : 0.35));
    return { ang: a + cock, hand: a + cock * (mv.span >= 6 ? 1 : 0.6), dist: mv.rIn ?? (this.def.kind === 'scythe' ? 4 : 8) };
  }
  reach() {
    return this.def.reach * this.run.mods.reach;
  }
  dmg() {
    return this.def.dmg * (this.def.waveKind === 'hero' ? FORM_MUL[formOf(this.run.level)] : 1) * this.run.mods.swordDmg * levelMul(this.lvl) + this.run.gift;
  }
  parryWindow() {
    return this.def.parry + this.run.mods.parryWin;
  }
  private dur(k: 'w' | 's' | 'h' | 'r') {
    const d = this.def, m = this.move;
    if (k === 'w') return Math.max(0.017, d.windup * (m.tw ?? 1) * (1 - 0.45 * this.coiled));
    if (k === 's') return d.swing * (m.ts ?? 1);
    if (k === 'h') return d.hold_ * (m.th ?? 1);
    return d.recover * (m.tr ?? 1);
  }

  /** start an attack toward angle a */
  attack(a: number) {
    const canCancel = this.state === 'rest' || this.state === 'recover' || this.state === 'ready' || (this.state === 'deflect' && this.t > 0.1);
    if (this.cd > 0 || !canCancel) return false;
    const list = this.list;
    // keep the combo going on quick follow-ups, start over after a pause
    const linked = this.state === 'recover' || this.state === 'ready';
    this.comboIdx = linked || this.sinceAttack < 0.75 ? (this.comboIdx + 1) % list.length : 0;
    const mv = list[this.comboIdx];
    // already coiled: the cut leaves at once
    this.coiled = linked ? clamp(this.flow, 0, 1) : 0;
    this.move = mv;
    this.aim = a;
    this.state = 'windup';
    this.t = 0;
    const fin = !!mv.fin;
    this.cd = this.def.cooldown * Math.max(0.35, this.run.mods.swordCd) * (fin ? 1.25 : 1);
    // which way the blade travels on screen
    this.side = this.sideOf(mv, a, this.lastDouble ? -this.side : this.side);
    this.lastDouble = mv.m === 'double';
    this.early = null;
    this.smear = null;
    this.sinceAttack = 0;
    this.combo++;
    this.hit.clear();
    this.hitStopDone = false;
    this.parryT = this.parryWindow();
    this.parryAge = 0;
    this.hist.length = 0;
    this.twirl = -1;
    this.trail.length = 0;
    this.trail2.length = 0;
    this.sheathClick = false;
    this.step = -1;
    const k = this.def.kind;
    // a cut always starts from where the blade is, never from where it ought to be
    this.fromPose = linked || this.home < 1 ? { ang: this.ang, hand: this.lastHand, dist: this.lastDist } : null;
    this.home = 1;
    if (this.carried) {
      // reach back and draw it out before the cut
      this.drawn = true;
      this.pull = 0;
      sfx.foley('blade', 0.45, HEAVY[k] ? 0.85 : 1.25);
    } else if (this.sheath >= 0) {
      // caught on the way back in: cut from wherever the blade is
      this.sheath = -1;
      this.fromPose = { ang: this.ang, hand: this.lastHand, dist: this.lastDist };
    }
    if ((HEAVY[k] || mv.hop === -1) && !linked) this.squash = 1;
    if (swordLook(this.def) === 'plasma' && this.ext < 0.5) sfx.foley('ignite', 0.5, 1.2);
    if (mv.twirlIn) sfx.spin();
    return true;
  }

  /** a successful parry: snap the blade across the blow, ride the recoil, twirl back to guard */
  deflect(threat: number, perfect: boolean, interrupt = true) {
    if (!interrupt && (this.state === 'swing' || this.state === 'windup')) return;
    if (this.motionIs('whip')) return; // the chain whip keeps its own motion
    this.state = 'deflect';
    this.t = 0;
    this.defAng = threat;
    this.defFrom = this.ang;
    // block with the blade crossways, on whichever side it already was
    const g = angDiff(threat, this.ang) >= 0 ? 1 : -1;
    this.defGuard = threat + g * Math.PI * 0.5;
    this.defSpin = g;
    this.defPerfect = perfect;
    this.defDur = perfect ? 0.5 : 0.36;
    this.trail.length = 0;
    this.trail2.length = 0;
    this.lunge = -0.6;
    if (this.def.kind === 'plasma') this.ext = 1;
  }

  private motionIs(m: Motion) {
    return this.move.m === m && this.state !== 'rest' && this.state !== 'deflect';
  }

  /** how long a direction stays guarded after the blade has passed through it */
  private linger() {
    return this.def.parry + this.run.mods.parryWin;
  }
  /** the blade has been out recently enough that a parry is possible at all */
  parryActive() {
    const n = this.hist.length;
    return n > 0 && this.clk - this.hist[n - 1].t <= this.linger();
  }
  /**
   * A parry only happens where the blade really is or has just been: `a` (angle from the owner to
   * the threat) must lie on the path the blade swept within the linger time. Meeting the threat as
   * the edge crosses it (within 0.05s) is PERFECT.
   */
  guards(a: number) {
    return this.crosses(a) || (this.twin && this.crosses(a + Math.PI));
  }
  private crosses(a: number) {
    this.lastPerfect = false;
    const H = this.hist;
    if (!H.length) return false;
    const mo = this.move.m;
    const tol = mo === 'thrust' || mo === 'jabs' ? 0.5 : mo === 'whip' ? 0.55 : 0.38;
    const keep = this.linger();
    for (let i = H.length - 1; i >= 0; i--) {
      const age = this.clk - H[i].t;
      if (age > keep) break;
      let hit = Math.abs(angDiff(H[i].a, a)) <= tol;
      if (!hit && i > 0) {
        // between two samples the blade swept the arc from one to the other
        const d = angDiff(H[i - 1].a, H[i].a);
        const da = angDiff(H[i - 1].a, a);
        hit = d >= 0 ? da >= -tol && da <= d + tol : da <= tol && da >= d - tol;
      }
      if (hit) {
        this.lastPerfect = age <= 0.05;
        return true;
      }
    }
    return false;
  }
  /** whether the last successful guards() call caught the blade right on its edge */
  perfect() {
    return this.lastPerfect;
  }

  /** swing path, in angles relative to aim */
  private path(): [number, number] {
    const mv = this.move;
    if (mv.m === 'thrust' || mv.m === 'jabs') return [0, 0];
    if (mv.m === 'handspin') return [this.side * Math.PI * 0.5, this.side * (Math.PI * 0.5 + Math.PI * 3)];
    const span = mv.m === 'whip' ? mv.span : mv.span;
    const from = this.side * (span * 0.5 + (mv.bias ?? 0) + (span < 6 ? 0.15 : 0));
    return [from, from - this.side * span];
  }
  /** where the blade ends up after the swing */
  private endRel(): number {
    const [from, to] = this.path();
    return this.move.m === 'double' ? from : to;
  }

  /** rest pose for a body facing right, given the aim folded into the right half */
  private restRight(aimR: number, time: number, spinDir: number): { ang: number; hand: number; dist: number } {
    const t = Math.max(-1.3, Math.min(1.3, angDiff(0, aimR))) * LEAN[this.def.kind];
    if (this.stowed && (this.forceStow || !this.drawn)) {
      // carried on the body while both hands hold the gun: across the back, or at the hip
      const st = STOW[this.def.kind];
      return { ang: st.ang + t * 0.15, hand: st.hand, dist: st.dist };
    }
    switch (this.def.kind) {
      case 'dagger': {
        let spin = 0;
        if (this.twirl >= 0) spin = ease.outCubic(this.twirl) * TAU * 2 * spinDir;
        return { ang: 2.15 + t + spin, hand: 2.3 + t * 0.3, dist: 8 };
      }
      case 'longsword':
        return { ang: 2.75 + t + Math.sin(time * 2) * 0.04, hand: 2.3 + t * 0.3, dist: 8 };
      case 'rapier':
        return { ang: 2.95 + t + Math.sin(time * 3.1) * 0.08, hand: 2.35 + t * 0.3, dist: 8.5 + Math.sin(time * 3.1 + 1) * 0.5 };
      case 'katana':
        return { ang: Math.PI - 0.55 + t, hand: 1.75 + t * 0.3, dist: 6 };
      case 'greatsword':
        return { ang: -Math.PI * 0.82 + t + Math.sin(time * 1.6) * 0.03, hand: -1.45 + t * 0.3, dist: 5 };
      case 'scythe':
        return { ang: -2.1 + t + Math.sin(time * 1.4) * 0.06, hand: 2.4 + t * 0.3, dist: 6.5 };
      case 'saber':
        return { ang: 2.45 + t + Math.sin(time * 2.2) * 0.05, hand: 2.3 + t * 0.3, dist: 8 };
      case 'cleaver':
        return { ang: 1.75 + t, hand: 2.2 + t * 0.3, dist: 7 };
      case 'katar':
        return { ang: 2.6 + t, hand: 2.3 + t * 0.3, dist: 7 + Math.sin(time * 4) * 0.4 };
      case 'spear':
        return { ang: -1.45 + t, hand: 2.4 + t * 0.3, dist: 7 };
      case 'nodachi':
        return { ang: 2.3 + t, hand: -2.15 + t * 0.3, dist: 4 };
      case 'twinblade':
        return { ang: time * 1.6 * spinDir, hand: 2.3, dist: 8 };
      case 'whip':
        return { ang: 2.0 + t + Math.sin(time * 2) * 0.05, hand: 2.3 + t * 0.3, dist: 8 };
      case 'plasma':
        return { ang: 2.6 + t, hand: 2.3 + t * 0.3, dist: 7.5 };
    }
  }

  private forceStow = false;
  /** where the blade sits when carried on the body */
  stowPose(time: number) {
    this.forceStow = true;
    const r = this.restPose(time);
    this.forceStow = false;
    return r;
  }
  /** the stow pose with the grip slid back out along the blade by k of its length (the sheath mouth) */
  private pulledPose(time: number, k: number) {
    const st = this.stowPose(time);
    const L = BLADE_LEN[swordLook(this.def)] * 0.85 * k;
    const gx = Math.cos(st.hand) * st.dist - Math.cos(st.ang) * L;
    const gy = Math.sin(st.hand) * st.dist - Math.sin(st.ang) * L;
    return { ang: st.ang, hand: Math.atan2(gy, gx), dist: Math.hypot(gx, gy) };
  }

  restPose(time: number): { ang: number; hand: number; dist: number } {
    const a = this.restAim;
    const right = this.restRight(a, time, 1);
    const l = this.restRight(Math.PI - a, time, -1);
    const left = { ang: Math.PI - l.ang, hand: Math.PI - l.hand, dist: l.dist };
    const u = ease.inOutCubic((this.faceK + 1) / 2);
    return {
      ang: left.ang + angDiff(left.ang, right.ang) * u,
      hand: left.hand + angDiff(left.hand, right.hand) * u,
      dist: left.dist + (right.dist - left.dist) * u,
    };
  }

  update(dt: number, px: number, py: number, wantAim: number, time: number) {
    this.cd -= dt;
    const faceAim = this.bodyAim ?? wantAim;
    this.restAim += angDiff(this.restAim, faceAim) * Math.min(1, dt * 12);
    this.sinceFlip += dt;
    this.sinceAttack += dt;
    const c = Math.cos(faceAim);
    if (!this.cutting && this.sinceFlip > 0.25 && ((this.facing > 0 && c < -0.3) || (this.facing < 0 && c > 0.3))) {
      this.facing = -this.facing;
      this.sinceFlip = 0;
    }
    const kstep = dt / 0.14;
    this.faceK += Math.max(-kstep, Math.min(kstep, this.facing - this.faceK));
    if (this.parryT > 0) {
      this.parryT -= dt;
      this.parryAge += dt;
    }
    this.squash = Math.max(0, this.squash - dt * 3);
    this.hop = Math.max(0, this.hop - dt * 4);
    this.lunge *= Math.exp(-dt * 10);

    if (this.def.kind === 'dagger' && this.state === 'rest') {
      if (this.twirl >= 0) {
        this.twirl += dt / 0.5;
        if (this.twirl >= 1) this.twirl = -1;
      } else if ((this.twirlTimer -= dt) <= 0) {
        this.twirl = 0;
        this.twirlTimer = rand(1.8, 3.2);
        sfx.spin();
      }
    }

    const def = this.def;
    const k = def.kind;
    const mv = this.move;
    const mo = mv.m;
    const st0 = this.state;
    const rest = this.restPose(time);
    const [from, to] = this.path();
    const end = this.endRel();
    let dist = rest.dist;
    let absAng = rest.ang, absHand = rest.hand;
    this.t += dt;
    const reach = this.reach() * (mv.reach ?? 1);
    const stabbing = mo === 'thrust' || mo === 'jabs';
    const thrustDist = 9 + reach * (k === 'spear' ? 0.25 : 0.35);
    const rIn = mv.rIn ?? (k === 'scythe' ? 4 : 8), rOut = mv.rOut ?? 9;
    const spinning = mv.span >= 6;

    const advance = (next: SState, dur: number) => {
      if (this.t >= dur) {
        this.t -= dur;
        this.state = next;
        return true;
      }
      return false;
    };

    switch (this.state) {
      case 'rest':
        this.ext = Math.max(0, this.ext - dt * 6);
        this.bodyRot += angDiff(this.bodyRot, 0) * Math.min(1, dt * 14);
        if (!this.stowed) this.drawn = false;
        if (this.home < 1 && this.homeFrom) {
          // the combo is over: back to guard, with weight, not a snap
          this.home = Math.min(1, this.home + dt / (0.24 + this.weight * 0.14));
          const e = ease.inOutCubic(this.home), h = this.homeFrom;
          absAng = lerpAng(h.ang, rest.ang, e);
          absHand = lerpAng(h.hand, rest.hand, e);
          dist = lerp(h.dist, rest.dist, e);
          if (SAYA[k] && this.home > 0.92 && !this.sheathClick) {
            this.sheathClick = true;
            sfx.sheathe();
            const [sx, sy] = this.sheathMouth(px, py);
            this.run.fx.flare(sx, sy, 3, 0xfff0c0, 0.06);
          }
          break;
        }
        if (this.drawn && this.sheath < 0 && this.sinceAttack > 1.1 && !SAYA[k]) this.sheath = 0;
        if (this.sheath >= 0) {
          this.sheath = Math.min(1, this.sheath + dt / SHEATH_T);
          // carry it to the mouth of the sheath, then slide it home
          const a = ease.inOutCubic(seg(this.sheath, 0, 0.6));
          const b = ease.inCubic(seg(this.sheath, 0.6, 1));
          const mouth = this.pulledPose(time, 1 - b);
          absAng = lerpAng(rest.ang, mouth.ang, a);
          absHand = lerpAng(rest.hand, mouth.hand, a);
          dist = lerp(rest.dist, mouth.dist, a);
          if (this.sheath >= 1) {
            this.sheath = -1;
            this.drawn = false;
            sfx.sheathe();
            const [mx, my] = [px + Math.cos(absHand) * dist, py + Math.sin(absHand) * dist];
            this.run.fx.flare(mx, my, 3, 0xfff0c0, 0.06);
          }
        }
        break;
      case 'windup': {
        if (this.pull >= 0) {
          this.pull = Math.min(1, this.pull + dt / PULL_T);
          this.t = 0;
          const q = ease.inOutCubic(this.pull);
          const p0 = this.pulledPose(time, q);
          absAng = p0.ang;
          absHand = p0.hand;
          dist = p0.dist;
          if (this.pull >= 1) {
            this.pull = -1;
            this.fromPose = p0;
            const [mx, my] = [px + Math.cos(p0.hand) * p0.dist, py + Math.sin(p0.hand) * p0.dist];
            this.run.fx.flare(mx, my, 3, 0xffffff, 0.05);
          }
          break;
        }
        if (this.fromPose) {
          rest.ang = this.fromPose.ang;
          rest.hand = this.fromPose.hand;
          rest.dist = this.fromPose.dist;
        }
        const W = this.dur('w');
        const u = ease.outCubic(clamp(this.t / W, 0, 1));
        // pull back past the start of the cut: the coil before the release
        const c = this.coil(mv, this.side, this.aim);
        const d = angDiff(rest.ang, c.ang);
        absAng = rest.ang + (mv.twirlIn && this.coiled < 0.5 ? d + this.side * TAU : d) * u;
        absHand = lerpAng(rest.hand, c.hand, u);
        dist = lerp(rest.dist, c.dist, u);
        if (k === 'plasma') this.ext = Math.max(this.ext, u);
        if (advance('swing', W)) {
          this.fromPose = null;
          sfx.swing(swordLook(def), !!mv.fin);
          this.prevRel = stabbing ? 0 : from;
          this.lunge = mv.lunge ?? (k === 'spear' ? 1.4 : k === 'rapier' ? 1.3 : mo === 'jabs' ? 0.9 : HEAVY[k] ? 0.8 : 0.5);
          if (mv.hop === 1) this.hop = 1;
          if (mo === 'whip') this.resetChain();
          if (this.run.player && !this.puppet) this.run.player.swingFeel(this.aim, this.side, !!HEAVY[k], !!mv.fin);
          if (def.awake) this.run.awake.cut(this, px, py, this.aim, this.side, this.dmg() * (mv.dmg ?? 1), !!mv.fin);
          const wk = def.waveKind;
          if (def.wave && wk && wk !== 'rift' && wk !== 'stars') this.run.arms.cut(wk, px, py, this.aim, this.dmg() * def.wave * (mv.dmg ?? 1), def.color, this.puppet, this, !!mv.fin);
          else if (def.wave && !this.puppet) {
            const wd = this.dmg() * def.wave * (mv.dmg ?? 1);
            if (def.waveKind === 'rift') this.run.rift(px, py, this.aim, wd, def.color);
            else if (def.waveKind === 'stars') this.run.starShards(px, py, this.aim, wd, def.color);
            else this.run.bladeWave(px, py, this.aim, wd, def.color);
          }
        }
        break;
      }
      case 'swing': {
        const SW = this.dur('s');
        const u = clamp(this.t / SW, 0, 1);
        if (mo === 'thrust') {
          const e = ease.outExpo(u);
          absAng = this.aim;
          absHand = this.aim + 0.2 * this.side * (1 - e);
          dist = lerp(this.coil(mv, this.side, this.aim).dist, thrustDist, e);
          this.sweepThrust(px, py, reach * (0.4 + 0.6 * e), this.aim);
        } else if (mo === 'jabs') {
          const j = Math.min(2, Math.floor(u * 3));
          if (j !== this.step) {
            this.step = j;
            this.hit.clear();
            if (j > 0) sfx.swing(swordLook(def));
          }
          const f = Math.min(1, u * 3 - j);
          const out = Math.sin(f * Math.PI);
          const off = [-0.2, 0.2, 0][j] * this.side;
          absAng = this.aim + off;
          absHand = this.aim + off * 0.5;
          dist = 4 + out * reach * 0.45;
          this.sweepThrust(px, py, 6 + out * reach, this.aim + off);
        } else if (mo === 'handspin') {
          const pass = Math.min(2, Math.floor(u * 3));
          if (pass !== this.step) {
            this.step = pass;
            this.hit.clear();
            if (pass > 0) sfx.swing(swordLook(def));
          }
          absAng = this.aim + lerp(from, to, u);
          absHand = this.aim;
          dist = 9;
          this.sweepAround(px + Math.cos(this.aim) * 9, py + Math.sin(this.aim) * 9, reach, px, py);
        } else {
          let rel: number;
          const w = this.weight;
          if (mo === 'double') {
            const back = u >= 0.5;
            const step = back ? 1 : 0;
            if (step !== this.step) {
              this.step = step;
              if (back) {
                this.hit.clear();
                this.prevRel = to;
                sfx.swing(swordLook(def));
              }
            }
            rel = back ? lerp(to, from, whipIn((u - 0.5) * 2, w)) : lerp(from, to, whipIn(u * 2, w));
          } else {
            // fast attack, long follow-through; spins carry an even speed so they read as one motion
            rel = lerp(from, to, spinning ? ease.inOutSine(u) * (0.35 + w * 0.3) + ease.outCubic(u) * (0.65 - w * 0.3) : whipIn(u, w));
            // a fresh cut every full turn of a spin
            if (spinning) {
              const turn = Math.floor(Math.abs(rel - from) / TAU), last = Math.floor((mv.span - 0.01) / TAU);
              const edge = from - this.side * last * TAU;
              this.early = mv.pre !== undefined && turn < last ? { k: mv.pre, lo: Math.min(edge, to) - 0.22, hi: Math.max(edge, to) + 0.22 } : null;
              if (turn !== this.step) {
                if (this.step >= 0) {
                  this.hit.clear();
                  this.run.player && !this.puppet && this.run.player.turnFeel();
                  sfx.swing(swordLook(def));
                }
                this.step = turn;
              }
            }
          }
          const handRel = mo === 'double' ? rel * 0.65 : spinning ? rel : lerp(from * 0.65, to * 0.65, lerp(ease.outCubic(u), whipIn(u, w), 0.5 + w * 0.5));
          absAng = this.aim + rel;
          absHand = this.aim + handRel;
          // elliptical hand path: in close at the start, out at the end, bulging mid-cut
          dist = lerp(rIn, rOut, ease.outCubic(u)) + (mv.bulge ?? 0) * Math.sin(u * Math.PI);
          if (spinning && mv.body) this.bodyRot = rel - from;
          if (mo === 'whip') this.ext = ease.outCubic(u);
          if (mo !== 'whip') this.sweepArc(px, py, reach, this.prevRel, rel);
          else if (this.parryActive() && !this.puppet) this.run.parryShots(px, py, reach * 0.7, this);
          this.prevRel = rel;
        }
        if (k === 'plasma') this.ext = 1;
        if (advance('hold', SW)) this.onSwingEnd(px, py);
        break;
      }
      case 'hold': {
        if (stabbing) {
          absAng = this.aim;
          absHand = this.aim + 0.2 * this.side;
          dist = mo === 'jabs' ? 5 : thrustDist;
        } else if (mo === 'handspin') {
          absAng = this.aim + end;
          absHand = this.aim;
          dist = 9;
        } else {
          const H = this.dur('h');
          // a slam stops dead and kicks back out of the ground; anything else is still gliding on
          const way = mo === 'double' ? 1 : -1;
          const go = mv.slam ? this.side * 0.2 * Math.abs(Math.sin(this.t * 34)) * Math.exp(-this.t * 16) : way * this.side * (0.12 + this.weight * 0.3) * ease.outCubic(clamp(this.t / Math.max(0.001, H), 0, 1));
          absAng = this.aim + end + go;
          absHand = this.aim + (spinning ? end : end * 0.65) + go * 0.5;
          dist = rOut;
        }
        if (advance('recover', this.dur('h'))) this.startFlow({ ang: absAng, hand: absHand, dist }, wantAim);
        break;
      }
      case 'recover':
      case 'ready': {
        // no going back to guard between cuts: the blade runs on into the coil of the next one
        const R = this.dur('r'), next = this.list[(this.comboIdx + 1) % this.list.length];
        const c = this.coil(next, this.nextSide, wantAim);
        this.flow += dt / this.flowT;
        this.flowD += angDiff(this.flowGoal, c.ang);
        this.flowGoal = c.ang;
        // a slam sits in the ground for a beat, then is torn out of it
        const f = clamp((this.flow - this.flowWait) / (1 - this.flowWait), 0, 1), e = ease.outQuad(f) * 0.35 + ease.inOutSine(f) * 0.65, F = this.flowFrom;
        // held a moment longer, it only winds up tighter
        const tight = next.m === 'arc' || next.m === 'double' || next.m === 'whip' ? this.nextSide * 0.14 * ease.outQuad(clamp((this.flow - 1) * this.flowT * 5, 0, 1)) : 0;
        const glide = this.flowGlide * Math.sin(Math.PI * f ** 0.65);
        absAng = F.ang + this.flowD * e + tight + glide;
        absHand = lerpAng(F.hand, c.hand, e) + glide * 0.55;
        dist = lerp(F.dist, c.dist, e) - Math.sin(e * Math.PI) * 1.5;
        this.bodyRot += angDiff(this.bodyRot, 0) * Math.min(1, dt * 16);
        if (k === 'plasma') this.ext = 1;
        // the whip is drawn half in and swung overhead while it waits
        if (mo === 'whip') this.ext = Math.max(1 - ease.inOutCubic(seg(f, 0, 0.45)), 0.42 * Math.sin(Math.PI * Math.min(1, f + 0.12)));
        if (this.state === 'recover') advance('ready', R);
        else if ((this.flow - 1) * this.flowT > 0.16) {
          this.state = 'rest';
          this.t = 0;
          this.homeFrom = { ang: absAng, hand: absHand, dist };
          this.home = 0;
        }
        break;
      }
      case 'deflect': {
        // 0-50ms: snap crossways onto the blow; then the recoil; then a twirl back to guard
        const T = this.t, D = this.defDur;
        const snap = ease.outExpo(clamp(T / 0.05, 0, 1));
        const toward = this.defAng;
        if (T < 0.14) {
          absAng = lerpAng(this.defFrom, this.defGuard, snap);
          absHand = toward;
          const recoil = Math.sin(clamp((T - 0.04) / 0.1, 0, 1) * Math.PI);
          dist = 8 - recoil * 3.5;
        } else {
          const f = clamp((T - 0.14) / (D - 0.14), 0, 1);
          const spin = ease.outCubic(f) * TAU * (this.defPerfect ? 2 : 1) * this.defSpin;
          const back = ease.inOutCubic(seg(f, 0.45, 1));
          absAng = lerpAng(this.defGuard + spin, rest.ang, back);
          absHand = lerpAng(toward, rest.hand, back);
          dist = lerp(8, rest.dist, back);
        }
        this.bodyRot += angDiff(this.bodyRot, 0) * Math.min(1, dt * 16);
        if (k === 'plasma') this.ext = 1 - seg(T / D, 0.7, 1);
        if (T >= D) {
          this.state = 'rest';
          this.home = 1;
          this.t = 0;
        }
        break;
      }
    }

    this.bodyWork(dt, mv, wantAim);
    this.ang = absAng;
    this.lastHand = absHand;
    this.lastDist = dist;
    // log where the blade is: the direction of its middle as seen from the body
    this.clk += dt;
    const live = this.state === 'windup' || this.state === 'swing' || this.state === 'hold' || this.state === 'deflect' || (this.state === 'recover' && this.t < 0.06);
    if (live && this.pull < 0) {
      const L = BLADE_LEN[swordLook(this.def)] * (this.move.m === 'whip' ? 1.6 : 0.55);
      const mx = Math.cos(absHand) * dist + Math.cos(absAng) * L, my = Math.sin(absHand) * dist + Math.sin(absAng) * L;
      this.hist.push({ t: this.clk, a: Math.atan2(my, mx) });
      if (this.hist.length > 120) this.hist.shift();
    }
    // (a longer arm holds it further out, as long as a hand holds it at all)
    const out = dist + (this.busy || this.drawn || !this.stowed ? this.stretch * (this.busy ? 1 : 0.35) : 0);
    this.hx = px + Math.cos(absHand) * out;
    this.hy = py + Math.sin(absHand) * out;
    if (mo === 'whip' && this.state !== 'deflect') this.updateChain(dt);
    if (mo === 'whip' && (this.state === 'swing' || (this.state === 'hold' && this.t < 0.04))) this.sweepChain(px, py, mv.dmg ?? 1);

    for (const tr of [this.trail, this.trail2]) {
      for (const p of tr) p.age += dt;
      while (tr.length && tr[0].age > this.trailLife) tr.shift();
    }
    const moving =
      this.state === 'swing' ||
      (this.state === 'hold' && this.t < 0.03) ||
      ((this.state === 'recover' || this.state === 'ready') && this.flow < 0.6 && ((mv.twirl ?? 0) > 0 || k === 'dagger')) ||
      (this.state === 'deflect' && this.t > 0.14 && this.t < this.defDur * 0.8);
    // the frame it is let go: the curve starts at the coil
    if (st0 === 'windup' && this.state === 'swing') this.smear = { ang: this.coil(mv, this.side, this.aim).ang, hand: absHand, dist };
    else if (moving) {
      const ca = Math.cos(this.ang), sa = Math.sin(this.ang);
      if (mo === 'whip' && this.chain.length && this.state !== 'deflect') {
        const tip = this.chain[WHIP_N - 1], mid = this.chain[WHIP_N - 4];
        this.trail.push({ tx: tip.x, ty: tip.y, mx: mid.x, my: mid.y, age: 0 });
      } else {
        const L = BLADE_LEN[swordLook(this.def)] * (k === 'scythe' ? 1.1 : 1);
        const tip = k === 'scythe' ? L + 2 : L;
        // a fast cut covers a quarter turn between two frames: fill in the curve it took
        const p0 = this.smear, n = p0 ? Math.min(16, Math.floor(Math.abs(absAng - p0.ang) / 0.16)) : 0;
        for (let i = 1; i < n && p0; i++) {
          const q = i / n, a2 = lerp(p0.ang, absAng, q), h2 = lerpAng(p0.hand, absHand, q), d2 = lerp(p0.dist, dist, q), c2 = Math.cos(a2), s2 = Math.sin(a2), hx = px + Math.cos(h2) * d2, hy = py + Math.sin(h2) * d2, age = dt * (1 - q);
          this.trail.push({ tx: hx + c2 * tip, ty: hy + s2 * tip, mx: hx + c2 * L * 0.45, my: hy + s2 * L * 0.45, age });
          if (k === 'twinblade') this.trail2.push({ tx: hx - c2 * tip, ty: hy - s2 * tip, mx: hx - c2 * L * 0.45, my: hy - s2 * L * 0.45, age });
        }
        this.smear = { ang: absAng, hand: absHand, dist };
        this.trail.push({ tx: this.hx + ca * tip, ty: this.hy + sa * tip, mx: this.hx + ca * L * 0.45, my: this.hy + sa * L * 0.45, age: 0 });
        if (k === 'twinblade') this.trail2.push({ tx: this.hx - ca * tip, ty: this.hy - sa * tip, mx: this.hx - ca * L * 0.45, my: this.hy - sa * L * 0.45, age: 0 });
      }
    }
  }

  /** the cut is spent: set out for the start of the next one */
  private startFlow(from: { ang: number; hand: number; dist: number }, aim: number) {
    const k = this.def.kind, look = swordLook(this.def), mv = this.move, next = this.list[(this.comboIdx + 1) % this.list.length];
    const dbl = mv.m === 'double', way = dbl ? this.side : -this.side;
    this.nextSide = this.sideOf(next, aim, dbl ? -this.side : this.side);
    const c = this.coil(next, this.nextSide, aim);
    let d = angDiff(from.ang, c.ang);
    // blades with some run in them come round the long way, still turning as they were
    if (WHEEL[k] && !HOIST[look] && mv.m !== 'thrust' && Math.abs(d) > 1.2 && Math.sign(d) !== way) d += way * TAU;
    d += way * TAU * (mv.twirl ?? (k === 'dagger' ? 1 : 0));
    if (next.twirlIn) d += (Math.sign(d) || way) * TAU;
    this.flowFrom = from;
    this.flowGlide = mv.slam || mv.m === 'thrust' || mv.m === 'jabs' ? -way * 0.25 : way * (0.6 + this.weight * 0.45) * clamp(1.3 - Math.abs(d) / 3, 0.15, 1);
    this.flowD = d;
    this.flowGoal = c.ang;
    this.flowWait = mv.slam ? 0.1 + this.weight * 0.12 : 0;
    this.flow = 0;
    // arrive just as the next cut may be made
    this.flowT = clamp(this.cd - 0.02, Math.max(0.09, this.dur('r') * 0.6), 0.7);
  }

  /** the body behind the blade: it winds up against the cut, then goes with it */
  private bodyWork(dt: number, mv: Move, wantAim: number) {
    const w = 0.55 + this.weight * 0.75, stab = mv.m === 'thrust' || mv.m === 'jabs', face = Math.cos(this.aim) >= 0 ? 1 : -1;
    let lean = 0, surge = 0, rate = 14;
    if (this.state === 'windup') {
      lean = stab ? -face * 0.14 * w : this.side * 0.24 * w;
      surge = -1.6 * w;
      rate = 30;
    } else if (this.state === 'swing' || this.state === 'hold') {
      lean = stab ? face * 0.2 * w : -this.side * 0.26 * w;
      surge = (mv.fin ? 3.6 : 2.4) * w;
      rate = 34;
    } else if (this.state === 'recover' || this.state === 'ready') {
      const next = this.list[(this.comboIdx + 1) % this.list.length], q = ease.inOutSine(clamp(this.flow, 0, 1));
      const f2 = Math.cos(wantAim) >= 0 ? 1 : -1, coil = next.m === 'thrust' || next.m === 'jabs' ? -f2 * 0.1 * w : this.nextSide * 0.17 * w;
      lean = coil * q;
      surge = -1.2 * w * q;
    }
    if (mv.body && this.state === 'swing') lean = 0;
    this.lean += (lean - this.lean) * Math.min(1, dt * rate);
    this.surge += (surge - this.surge) * Math.min(1, dt * rate);
  }

  private get trailLife() {
    return 0.1 + this.weight * 0.06;
  }

  // ---------------- whip chain ----------------
  private resetChain() {
    this.chain = [];
    for (let i = 0; i < WHIP_N; i++) this.chain.push({ x: this.hx, y: this.hy });
  }
  private updateChain(dt: number) {
    if (this.chain.length !== WHIP_N) this.resetChain();
    const L = BLADE_LEN.whip + (this.reach() - BLADE_LEN.whip) * this.ext;
    const seg = L / WHIP_N;
    const ca = Math.cos(this.ang), sa = Math.sin(this.ang);
    let prevX = this.hx, prevY = this.hy;
    for (let i = 0; i < WHIP_N; i++) {
      const p = this.chain[i];
      const tx = this.hx + ca * seg * (i + 1), ty = this.hy + sa * seg * (i + 1);
      const k = Math.min(1, dt * (70 / (1 + i * 0.55)));
      p.x += (tx - p.x) * k;
      p.y += (ty - p.y) * k;
      const dx = p.x - prevX, dy = p.y - prevY, d = Math.hypot(dx, dy) || 1;
      p.x = prevX + (dx / d) * seg;
      p.y = prevY + (dy / d) * seg;
      prevX = p.x;
      prevY = p.y;
    }
  }
  private sweepChain(px: number, py: number, mul: number) {
    for (const e of this.run.enemies) {
      if (e.dead || this.hit.has(e)) continue;
      let px0 = this.hx, py0 = this.hy;
      for (const p of this.chain) {
        if (segDist(e.x, e.y, px0, py0, p.x, p.y) < e.r + 2.5) {
          const dx = e.x - px, dy = e.y - py, d = Math.hypot(dx, dy) || 1;
          this.strike(e, dx / d, dy / d, mul);
          break;
        }
        px0 = p.x;
        py0 = p.y;
      }
    }
  }

  private onSwingEnd(px: number, py: number) {
    const def = this.def;
    const fx = this.run.fx;
    const k = def.kind;
    const mv = this.move;
    if (mv.slam) {
      const w = this.weight, big = !!mv.fin;
      const a = this.aim + this.endRel(), r = this.reach() * (mv.reach ?? 1) * 0.85;
      const x = px + Math.cos(a) * r, y = py + Math.sin(a) * r, R = (12 + w * 10) * (big ? 1.6 : 1);
      fx.dust(x, y, Math.round((4 + w * 6) * (big ? 1.5 : 1)));
      fx.ring(x, y, 3, R, big ? 0.36 : 0.26, 0xc8b8a0, big ? 3 : 2, 0.6);
      if (big) fx.ring(x, y, 2, R * 0.6, 0.22, 0xffffff, 2, 0.6);
      fx.shards(x, y, Math.round((3 + w * 4) * (big ? 1.5 : 1)), 0x6a6278, 0x3a3448, big ? 1.1 : 0.8);
      if (!this.puppet) {
        this.run.shake((1.5 + w * 2) * (big ? 1.7 : 1));
        this.run.camKick(a, (1 + w) * (big ? 1.8 : 1));
      }
      if (big && swordLook(def) === 'hammer') sfx.cue('weapon_quake');
      else sfx.cue('weapon_thud', 0.55 + w * 0.45, (1.25 - w * 0.35) * (big ? 0.88 : 1));
    }
    if ((k === 'katana' || k === 'nodachi' || k === 'plasma') && mv.span < 6) {
      const [from, to] = this.path();
      fx.crescent(px, py, this.reach() * 0.8, this.aim + from, this.aim + to, k === 'nodachi' ? 4 : 3, k === 'plasma' || def.look === 'duskblade' ? def.color : 0xbfe4ff, 0.28);
    }
    // spinning finishers leave a ring of wind behind
    if (mv.span >= 6 && mv.m !== 'whip') fx.ring(px, py, this.reach() * 0.5, this.reach() * (mv.reach ?? 1) * 1.05, 0.28, def.color, 2);
    if (mv.fin && mv.m === 'thrust') {
      const x = px + Math.cos(this.aim) * this.reach() * (mv.reach ?? 1), y = py + Math.sin(this.aim) * this.reach() * (mv.reach ?? 1);
      fx.ring(x, y, 1, 10, 0.18, 0xffffff, 1.5);
      fx.sparks(x, y, this.aim, 0.4, 5, 160, def.color, 0xffffff, 0.18);
    }
  }

  sheathMouth(px: number, py: number): [number, number] {
    const rest = this.restPose(0);
    const hx = px + Math.cos(rest.hand) * rest.dist, hy = py + Math.sin(rest.hand) * rest.dist;
    return [hx + Math.cos(rest.ang) * 1, hy + Math.sin(rest.ang) * 1];
  }

  private sweepArc(px: number, py: number, reach: number, r0: number, r1: number) {
    const lo = Math.min(r0, r1) - 0.22, hi = Math.max(r0, r1) + 0.22;
    const mul = this.move.dmg ?? 1;
    for (const e of this.run.enemies) {
      if (e.dead || this.hit.has(e)) continue;
      const dx = e.x - px, dy = e.y - py;
      const d = Math.hypot(dx, dy);
      if (d - e.r > reach) continue;
      const rel = angDiff(this.aim, Math.atan2(dy, dx));
      let inside = false;
      for (let off = -3; off <= 3; off++) if (rel + off * TAU >= lo && rel + off * TAU <= hi) inside = true;
      if (d < e.r + 6) inside = true;
      // the other blade goes the same way round, half a turn on
      let far = false;
      if (!inside && this.twin) { const back = angDiff(this.aim + Math.PI, Math.atan2(dy, dx)); for (let off = -3; off <= 3; off++) if (back + off * TAU >= lo && back + off * TAU <= hi) far = inside = true; }
      // someone the last turn will reach anyway only gets brushed by the ones before it
      let k = mul;
      if (inside && this.early) for (let off = -3; off <= 3; off++) if (rel + off * TAU >= this.early.lo && rel + off * TAU <= this.early.hi) k = mul * this.early.k;
      if (inside) this.strike(e, dx / (d || 1), dy / (d || 1), far ? k * 0.8 : k);
    }
    if (this.parryActive() && !this.puppet) this.run.parryShots(px, py, reach + 4, this);
  }

  private sweepThrust(px: number, py: number, len: number, a: number) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const ex = px + ca * len, ey = py + sa * len;
    const mul = this.move.dmg ?? 1;
    for (const e of this.run.enemies) {
      if (e.dead || this.hit.has(e)) continue;
      if (segDist(e.x, e.y, px, py, ex, ey) < e.r + 4) this.strike(e, ca, sa, mul);
      else if (this.twin && segDist(e.x, e.y, px, py, px * 2 - ex, py * 2 - ey) < e.r + 4) this.strike(e, -ca, -sa, mul * 0.8);
    }
    if (this.parryActive() && !this.puppet) this.run.parryShots(px, py, len + 6, this);
  }

  private sweepAround(cx: number, cy: number, reach: number, px: number, py: number) {
    const mul = this.move.dmg ?? 1;
    for (const e of this.run.enemies) {
      if (e.dead || this.hit.has(e)) continue;
      const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
      if (d - e.r > reach) continue;
      const ox = e.x - px, oy = e.y - py, od = Math.hypot(ox, oy) || 1;
      this.strike(e, ox / od, oy / od, mul);
    }
    if (this.parryActive() && !this.puppet) this.run.parryShots(px, py, reach + 12, this);
  }

  private strike(e: Enemy, nx: number, ny: number, mul = 1) {
    this.hit.add(e);
    const def = this.def;
    const k = def.kind;
    const fin = !!this.move.fin;
    const critP = k === 'rapier' || k === 'cleaver' ? 0.3 : k === 'katar' ? 0.15 : 0.1;
    const crit = Math.random() < critP + (fin ? 0.15 : 0);
    const dmg = this.dmg() * mul * (crit ? 1.8 : 1) * (e.stun > 0 ? 1.5 : 1);
    if (!this.puppet) this.run.damageEnemy(e, dmg, nx * def.knock * (fin ? 1.4 : 1), ny * def.knock * (fin ? 1.4 : 1), crit, 'sword');
    const fx = this.run.fx;
    const hx = e.x - nx * e.r, hy = e.y - ny * e.r;
    const heavy = !!HEAVY[k] || fin;
    fx.flare(hx, hy, heavy ? 8 : 5, def.color, 0.07);
    fx.sparks(hx, hy, Math.atan2(ny, nx), 0.7, heavy ? 10 : 5, 170, k === 'plasma' ? def.color : 0xffffff, 0xffffff, 0.22);
    fx.light(hx, hy, 24, def.color, 0.6, 0.1);
    sfx.slashHit(swordLook(def), heavy);
    if (this.puppet) return;
    if (!this.hitStopDone) {
      this.hitStopDone = true;
      this.run.player?.slashImpact(Math.atan2(ny, nx), heavy);
      this.run.hitstop(def.stop * (fin ? 1.5 : 1));
      this.run.shake(heavy ? 5 : 2.5);
    } else this.run.hitstop(0.008);
  }

  // ---------------- draw ----------------
  private drawTrail(g: Gfx, tr: TrailPt[]) {
    const c0 = this.def.color;
    for (let i = 1; i < tr.length; i++) {
      const a = tr[i - 1], b = tr[i];
      const k = clamp(1 - b.age / this.trailLife, 0, 1), k0 = clamp(1 - a.age / this.trailLife, 0, 1);
      const c = mix(c0, 0xffffff, k * k);
      // the ribbon narrows toward the edge as it dies
      const ax = lerp(a.tx, a.mx, k0), ay = lerp(a.ty, a.my, k0), bx = lerp(b.tx, b.mx, k), by = lerp(b.ty, b.my, k);
      const alpha = 0.15 + k * 0.6;
      g.tri(ax, ay, a.tx, a.ty, b.tx, b.ty, c, alpha, true);
      g.tri(ax, ay, b.tx, b.ty, bx, by, c, alpha, true);
      g.line(a.tx, a.ty, b.tx, b.ty, k > 0.5 ? 0xffffff : c, Math.min(1, k * 1.6));
      g.glowLine(a.tx, a.ty, b.tx, b.ty, 5, c0, 0.14 * k);
    }
  }

  /** the other blade: this one, half a turn round its owner */
  drawTwin(g: Gfx, handC: number, time: number): [number, number] {
    const { hx, hy, ang, trail, trail2, faceK } = this, cx = this.hx0 * 2, cy = this.hy0 * 2, flip = (t: TrailPt[]) => t.map((q) => ({ ...q, tx: cx - q.tx, ty: cy - q.ty, mx: cx - q.mx, my: cy - q.my }));
    this.hx = cx - hx; this.hy = cy - hy; this.ang = ang + Math.PI; this.trail = flip(trail); this.trail2 = flip(trail2);
    const at: [number, number] = [this.hx, this.hy];
    this.bareSaya = true;
    this.draw(g, handC, time, true);
    this.bareSaya = false;
    Object.assign(this, { hx, hy, ang, trail, trail2, faceK });
    return at;
  }
  private bareSaya = false;
  draw(g: Gfx, handC: number, time: number, showHand: boolean) {
    if (this.def.waveKind === 'hero') asForm(formOf(this.run.level), () => this.drawIt(g, handC, time, showHand));
    else this.drawIt(g, handC, time, showHand);
  }
  private drawIt(g: Gfx, handC: number, time: number, showHand: boolean) {
    const def = this.def;
    const k = def.kind;
    this.drawTrail(g, this.trail);
    if (this.trail2.length) this.drawTrail(g, this.trail2);
    const gap = this.state === 'recover' || this.state === 'ready', homing = this.state === 'rest' && this.home < 0.5;
    // the edge turns over halfway to the next cut
    const fy = this.state === 'rest' && !homing ? (this.faceK >= 0 ? 1 : -1) : this.state === 'deflect' ? this.defSpin : homing || (gap && this.flow > 0.45) ? -this.nextSide : -this.side;
    this.artFy = fy;
    const saya = SAYA[k];
    if (saya && !this.bareSaya) {
      const rest = this.restPose(time);
      const sx = this.hx0 + Math.cos(rest.hand) * rest.dist, sy = this.hy0 + Math.sin(rest.hand) * rest.dist;
      const Sx = new Xf(g, sx, sy, rest.ang, this.faceK >= 0 ? 1 : -1);
      if (this.state === 'rest' && this.home >= 1) {
        drawSwordOf(Sx, def, time, true);
        if (showHand) hand(Sx, GRIP[swordLook(this.def)], 0, handC);
        return;
      }
      Sx.q(1, -1.6, saya, 3.2, 0x3a1020);
      Sx.q(1, -1.6, saya, 1, 0x7a2438);
      Sx.q(saya, -1.6, 1.5, 3.2, 0xe0b24a);
    }
    const X = new Xf(g, this.hx, this.hy, this.ang, fy);
    const extended = this.move.m === 'whip' && this.ext > 0.05 && this.chain.length === WHIP_N && this.state !== 'deflect';
    drawSwordOf(X, def, time, false, extended ? 0 : this.ext, extended);
    if (extended) this.drawChain(g);
    if (showHand) hand(X, GRIP[swordLook(this.def)], 0, handC);
    // a cold glint along the edge while guarding or in the perfect window
    if (this.state === 'swing' || (this.state === 'deflect' && this.t < 0.14)) {
      const L = BLADE_LEN[swordLook(this.def)];
      const [tx, ty] = X.pt(L * 0.7, 0);
      g.glow(tx, ty, 10, 0xffffff, this.state === 'deflect' ? 0.4 : 0.25);
    }
  }

  /** the empty sheath or the strap the blade rides in while a long gun has both hands */
  drawCarry(g: Gfx, time: number) {
    if (!this.stowed || SAYA[this.def.kind]) return;
    const k = this.def.kind;
    const st = this.stowPose(time);
    const fy = this.faceK >= 0 ? 1 : -1;
    const gx = this.hx0 + Math.cos(st.hand) * st.dist, gy = this.hy0 + Math.sin(st.hand) * st.dist;
    const X = new Xf(g, gx, gy, st.ang, fy);
    if (SHEATHED[k]) {
      const L = BLADE_LEN[swordLook(this.def)];
      const w = k === 'longsword' || k === 'saber' ? 3.6 : 3.2;
      X.q(1, -w / 2 - 0.5, L - 0.5, w + 1, 0x0c0a14);
      X.q(1.5, -w / 2, L - 1.5, w, 0x3a2418);
      X.q(1.5, -w / 2, L - 1.5, 1, 0x6a4430);
      X.q(1, -w / 2 - 0.5, 1.6, w + 1, 0xc8a050); // throat
      X.q(L - 1.5, -w / 2, 1.5, w, 0xc8a050); // chape
    } else {
      // a leather loop with a buckle where it hangs
      X.q(1.5, -2.6, 2.2, 5.2, 0x0c0a14);
      X.q(2, -2.2, 1.4, 4.4, 0x5a3420);
      X.q(2.2, -0.6, 1, 1.2, 0xc8a050);
    }
  }

  private drawChain(g: Gfx) {
    const c = this.def.color;
    const lo = mix(c, 0x202030, 0.45), hi = mix(c, 0xffffff, 0.6);
    let x0 = this.hx + Math.cos(this.ang) * 1.5, y0 = this.hy + Math.sin(this.ang) * 1.5;
    for (let i = 0; i < WHIP_N; i++) {
      const p = this.chain[i];
      const a = Math.atan2(p.y - y0, p.x - x0);
      const len = Math.hypot(p.x - x0, p.y - y0);
      const w = 3.4 - i * 0.14;
      g.line(x0, y0, p.x, p.y, 0x8a9aa0);
      g.quad(x0, y0, a, len * 0.1, -w / 2, len * 0.85, w, lo);
      g.quad(x0, y0, a, len * 0.1, -w / 2, len * 0.85, w * 0.45, c);
      g.quad(x0, y0, a, len * 0.3, -w / 2, len * 0.5, 0.8, hi);
      g.glowLine(x0, y0, p.x, p.y, 4, c, 0.2);
      x0 = p.x;
      y0 = p.y;
    }
    const tip = this.chain[WHIP_N - 1], pre = this.chain[WHIP_N - 2];
    const a = Math.atan2(tip.y - pre.y, tip.x - pre.x);
    g.tri(tip.x + Math.cos(a) * 3, tip.y + Math.sin(a) * 3, tip.x - Math.sin(a) * 1.3, tip.y + Math.cos(a) * 1.3, tip.x + Math.sin(a) * 1.3, tip.y - Math.cos(a) * 1.3, hi);
    g.glow(tip.x, tip.y, 6, c, 0.3);
  }
}

function lerpAng(a: number, b: number, t: number) {
  return a + angDiff(a, b) * t;
}
