import { trailOf } from './skinArt';
import { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, lerp, rand, spring } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Input } from '../engine/input';
import { drawCube, handColor } from './art';
import { JOBS, type GunDef, type JobDef, type SkinDef, type SwordDef } from './data';
import { pace } from './counts';
import { JobCtl } from './jobs';
import type { Mutation } from './mutate';
import { drawArm, drawClaw, drawMutBack, drawMutFront } from './mutateArt';
import { GunCtl, STOW, SwordCtl } from './weapons';
import type { Run } from './run';

interface Ghost { x: number; y: number; ang: number; life: number; c: number }

/** how long before the blade is free a press still counts */
const SLASH_WAIT = 0.24;
export class Player {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  hp: number;
  inv = 0;
  dashT = 0;
  dashCd = 0;
  dashX = 1;
  dashY = 0;
  tilt = 0;
  sx = 1;
  sy = 1;
  walk = 0;
  gun: GunCtl;
  sword: SwordCtl;
  slashWait = 0;
  skin: SkinDef;
  job: JobCtl;
  /** height above the floor while a skill carries the cube through the air */
  lift = 0;
  moveAng = 0;
  /** steps left in which something else moves it and no body stands in its way */
  hopping = 0;
  /** presses of the slash so far, whatever came of them */
  taps = 0;
  /** when the last cut that met nothing began, and whether the one now under way followed it too soon to be a guard (blades.ts) */
  swungAt = -9;
  rash = false;
  /** steps left in which the sword lies elsewhere, and in which it is locked with another */
  bare = 0;
  gripped = 0;
  /** World Apocalypse: what this body is turning into */
  mut: Mutation | null = null;
  ghosts: Ghost[] = [];
  swordAim = 0;
  hurtFlash = 0;
  dead = false;
  size = 11;
  /** sprung body reactions to blade work: a twist and a squash along kSqA */
  kRot = 0;
  kRotV = 0;
  kSq = 0;
  kSqV = 0;
  kSqA = 0;
  /** where the hands carry the weapons, relative to the body: they trail motion and bob with the step */
  carryX = 0;
  carryY = 0;

  constructor(private run: Run, gun: GunDef, gunLvl: number, sword: SwordDef, swordLvl: number, skin: SkinDef, job: JobDef = JOBS[0]) {
    this.gun = new GunCtl(gun, gunLvl, run);
    this.sword = new SwordCtl(sword, swordLvl, run);
    this.skin = skin;
    this.job = new JobCtl(run, this, job);
    this.hp = run.mods.maxHp;
  }

  get speed() {
    let s = 92 * this.run.mods.speed;
    if (this.gun.def.kind === 'minigun' && this.gun.firing > 0) s *= 0.8;
    const sk = this.sword.def.kind;
    if ((sk === 'greatsword' || sk === 'nodachi') && this.sword.cutting) s *= 0.8;
    if (this.gun.def.kind === 'musket' && this.gun.reloading) s *= 0.75;
    return s;
  }

  update(dt: number, input: Input | null, time: number) {
    const run = this.run;
    let mx = 0, my = 0;
    if (input && !this.dead) [mx, my] = input.move();
    if (this.mut) {
      this.mut.update(dt);
      [mx, my] = this.mut.steer(mx, my);
    }
    if (mx || my) this.moveAng = Math.atan2(my, mx);

    // ---- dash ----
    this.dashCd -= dt;
    if (input && input.take('dash') && this.dashCd <= 0 && !this.dead) {
      const a = mx || my ? Math.atan2(my, mx) : this.moveAng;
      this.dashX = Math.cos(a);
      this.dashY = Math.sin(a);
      this.dashT = 0.16;
      this.dashCd = 1.1 * Math.max(0.3, run.mods.dashCd);
      this.inv = Math.max(this.inv, 0.22);
      sfx.cue(this.job.def.id === 'j_ninja' ? 'dash_shade' : 'dash_air');
      this.job.onDash();
      run.fx.dust(this.x, this.y + 5, 6, a + Math.PI, 0.8);
    }
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = this.dashX * 330;
      this.vy = this.dashY * 330;
      if (Math.random() < 0.9) this.ghosts.push({ x: this.x, y: this.y, ang: this.tilt, life: 0.18, c: this.skin.a });
    } else {
      const sp = this.speed;
      const acc = mx || my ? 14 : 18;
      this.vx += (mx * sp - this.vx) * Math.min(1, dt * acc);
      this.vy += (my * sp - this.vy) * Math.min(1, dt * acc);
    }
    // sword lunge nudges the body along the cut
    const lunge = this.sword.lunge;
    const la = this.sword.aim;
    this.x += (this.vx + Math.cos(la) * lunge * 70) * dt;
    this.y += (this.vy + Math.sin(la) * lunge * 70) * dt;

    // ---- body feel: tilt toward motion, squash on start/stop ----
    const spd = Math.hypot(this.vx, this.vy);
    const wantTilt = clamp(this.vx / 400, -0.25, 0.25);
    this.tilt += (wantTilt - this.tilt) * Math.min(1, dt * 12);
    this.walk += spd * dt * 0.12;
    const bounce = spd > 10 ? Math.abs(Math.sin(this.walk)) * 0.08 : 0;
    const dashS = this.dashT > 0 ? 0.25 : 0;
    const crouch = this.sword.squash * 0.1;
    this.sx = lerp(this.sx, 1 + bounce * 0.5 + dashS + crouch, Math.min(1, dt * 20));
    // the weapons have weight: they lag behind a change of pace and ride the step
    const lagX = clamp(-this.vx * 0.012, -2.5, 2.5), lagY = clamp(-this.vy * 0.012, -2.5, 2.5);
    const bob = spd > 10 ? bounce * 14 : Math.sin(time * 2.4) * 0.4;
    this.carryX += (lagX - this.carryX) * Math.min(1, dt * 9);
    this.carryY += (lagY + bob - this.carryY) * Math.min(1, dt * 14);
    this.sy = lerp(this.sy, 1 - bounce - dashS * 0.6 - crouch, Math.min(1, dt * 20));

    // critically damped: the body snaps over and settles back without wobbling
    [this.kRot, this.kRotV] = spring(this.kRot, this.kRotV, 170, 26, dt);
    [this.kSq, this.kSqV] = spring(this.kSq, this.kSqV, 400, 40, dt);
    this.inv -= dt;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    for (const gh of this.ghosts) gh.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
    const trail = spd > 20 && Math.random() < dt * 30 ? trailOf(this.skin, time) : null;
    if (trail !== null) this.ghosts.push({ x: this.x, y: this.y, ang: this.tilt, life: 0.25, c: trail });

    // regen
    if (!this.dead) this.hp = Math.min(run.mods.maxHp, this.hp + run.mods.regen * dt);

    // ---- sword aim ----
    let aim = this.swordAim;
    if (input && input.mouseAiming()) {
      const [wx, wy] = run.mouseWorld();
      aim = Math.atan2(wy - this.y, wx - this.x);
    } else {
      aim = run.threatAngle(this.x, this.y, this.gun.aim);
    }
    this.swordAim = aim;
    // pressed a touch early, a slash waits for the blade instead of being lost
    this.slashWait -= dt;
    if (this.bare > 0) this.bare--;
    if (this.gripped > 0) this.gripped--;
    if (input && input.take('slash')) {
      this.taps++;
      if (!this.bare && !this.gripped) this.slashWait = SLASH_WAIT;
    }
    if (this.slashWait > 0 && !this.dead && !this.bare && !this.gripped && this.sword.attack(aim)) {
      this.slashWait = 0;
      this.rash = run.clock - this.swungAt < Math.max(0.5, Math.min(1, pace(run) * 1.12));
      this.swungAt = run.clock;
      this.afterAttackStart();
      this.run.coop?.atk(aim);
    }
    if (input && input.take('reload') && !run.bladeOnly) this.gun.startReload();
    for (let i = 0; i < 2; i++)
      if (input && input.take(i ? 'skill2' : 'skill1') && !this.dead && !run.over) {
        if (run.bladeOnly) {
          // it is a duel: nothing but the sword
          run.fx.pop(this.x, this.y - 18, '검으로만 겨룹니다', '#dfe9ff', 1.1, true);
          sfx.deny();
        } else if (this.job.ready(i)) {
          this.job.cast(i, aim, undefined, input.mouseAiming());
          run.coop?.skill(i, this.job.facing.a, this.job.mark);
        } else sfx.deny();
      }
    this.job.update(dt);

    const sg = this.sword.surge, ax = this.x + this.carryX + Math.cos(this.sword.aim) * sg, ay = this.y + this.carryY - this.lift + Math.sin(this.sword.aim) * sg;
    this.gun.sway = this.mut?.sway(time) ?? 0;
    if (run.bladeOnly) this.gun.aim = aim;
    this.sword.bodyAim = this.dead ? null : this.gun.aim;
    // a long gun takes both hands: the blade rides on the body until it is drawn to cut
    this.sword.stowed = this.gun.hold.two && !run.bladeOnly;
    this.sword.hx0 = ax;
    this.sword.hy0 = ay;
    this.sword.update(dt, ax, ay, aim, time);
    if (this.sword.parryActive()) run.parryShots(this.x, this.y, this.sword.reach() + 4, this.sword);

    // the rear hand belongs to the blade while it is out: a long gun is then fired one-handed,
    // and lowered with its fire held while that hand reaches back to draw or sheathe
    const sw = this.sword;
    const two = this.gun.hold.two && sw.stowed;
    this.gun.oneHand = two && (sw.busy || sw.drawn);
    this.gun.reaching = two && (sw.pull >= 0 || (sw.sheath >= 0 && sw.sheath < 1));
    const far = this.growth();
    if (!run.bladeOnly) this.gun.update(dt, ax + Math.cos(this.gun.aim) * far, ay + Math.sin(this.gun.aim) * far, spd > 10 ? Math.atan2(this.vy, this.vx) : NaN);
  }

  /** what a changed body does to the way it holds things; how far out a bigger one holds its gun */
  private growth() {
    const m = this.mut;
    if (!m) return 0;
    const four = m.is('four');
    this.sword.twin = four;
    this.sword.stretch = m.is('reach') ? 9 * m.k : 0;
    // the second pair of hands: across the body and a little lower
    const g = this.gun, s = g.hold.side * g.sideK, q = Math.max(0, 9 - Math.abs(s)) * (s >= 0 ? 1 : -1) + s;
    g.twin = four && m.k > 0.5 ? [Math.sin(g.aim) * (q + s) - Math.cos(g.aim) * 3, -Math.cos(g.aim) * (q + s) - Math.sin(g.aim) * 3 + 2] : null;
    return Math.max(0, (this.size * m.size - 11) / 2);
  }

  /**
   * A teammate's cube, moved by the network: body animation, blade and gun run as usual (both
   * flagged as puppets so they show their work but deal nothing on this screen).
   */
  puppetStep(dt: number, time: number, swordAim: number) {
    this.mut?.update(dt);
    const far = this.growth();
    const spd = Math.hypot(this.vx, this.vy);
    const wantTilt = clamp(this.vx / 400, -0.25, 0.25);
    this.tilt += (wantTilt - this.tilt) * Math.min(1, dt * 12);
    this.walk += spd * dt * 0.12;
    const bounce = spd > 10 ? Math.abs(Math.sin(this.walk)) * 0.08 : 0;
    this.sx = lerp(this.sx, 1 + bounce * 0.5, Math.min(1, dt * 20));
    this.sy = lerp(this.sy, 1 - bounce, Math.min(1, dt * 20));
    [this.kRot, this.kRotV] = spring(this.kRot, this.kRotV, 170, 26, dt);
    [this.kSq, this.kSqV] = spring(this.kSq, this.kSqV, 400, 40, dt);
    for (const gh of this.ghosts) gh.life -= dt;
    this.ghosts = this.ghosts.filter((g) => g.life > 0);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.inv -= dt;
    this.job.update(dt);
    const only = this.run.bladeOnly;
    if (only) this.gun.aim = swordAim;
    this.sword.bodyAim = this.dead ? null : this.gun.aim;
    this.sword.stowed = this.gun.hold.two && !only;
    this.sword.hx0 = this.x;
    this.sword.hy0 = this.y - this.lift;
    this.swordAim = swordAim;
    this.sword.update(dt, this.x, this.y - this.lift, swordAim, time);
    const sw = this.sword;
    const two = this.gun.hold.two && sw.stowed;
    this.gun.oneHand = two && (sw.busy || sw.drawn);
    this.gun.reaching = two && (sw.pull >= 0 || (sw.sheath >= 0 && sw.sheath < 1));
    if (!this.dead && !only) this.gun.update(dt, this.x + Math.cos(this.gun.aim) * far, this.y - this.lift + Math.sin(this.gun.aim) * far, spd > 10 ? Math.atan2(this.vy, this.vx) : NaN);
  }

  /** in the lobby the cube attacks by itself */
  autoAttack(a: number) {
    if (!this.sword.attack(a)) return false;
    this.afterAttackStart();
    return true;
  }

  private afterAttackStart() {
    const s = this.sword;
    // greatsword leans back into the wind-up, katana flashes out of the saya
    if (s.def.kind === 'katana') this.run.fx.flare(...s.sheathMouth(this.x, this.y), 3, 0xcfe8ff, 0.05);
  }

  /** until when (on the run's clock) he is nowhere to be seen */
  goneT = -1;
  draw(g: Gfx, time: number) {
    if (time < this.goneT) return;
    const skin = this.skin;
    const hc = handColor(skin);
    // dash / prism after-images
    for (const gh of this.ghosts) {
      const k = gh.life / 0.18;
      g.quad(gh.x, gh.y, gh.ang, -5, -5, 10, 10, gh.c, Math.min(1, k) * 0.45, 1, true);
    }
    // shadow
    g.ellipse(this.x, this.y + 7, 6.5, 2.2, 0x000000, 0.35, true);

    const blink = this.inv > 0 && !this.dead && Math.sin(time * 50) > 0 && this.hurtFlash > 0;
    // long guns ride along the body's side: the stock tucks behind it, the hands stay in front
    const gunBehind = Math.sin(this.gun.aim) < -0.35 || (this.gun.hold.two && Math.sin(this.gun.aim) < 0.55);
    const sw = this.sword;
    const resting = sw.state === 'rest';
    const onBack = sw.stowed && STOW[sw.def.kind].back;
    // a blade on the back sits behind the body, also for the last part of being slid home
    const swordBehind =
      (resting && (Math.sin(sw.ang) < -0.2 || (onBack && (sw.carried || sw.sheath > 0.6)))) ||
      // drawn up out of a back sheath: it clears the body only near the end of the pull
      (onBack && sw.pull >= 0 && sw.pull < 0.7);
    // a carried blade rests without a hand while the gun has both; drawn, it takes the rear hand
    const swordHand = sw.busy || !sw.stowed || sw.drawn, gun = !this.run.bladeOnly;

    // the sprung squash: compress along kSqA, bulge across it
    const q = clamp(this.kSq, -0.4, 0.4);
    const ca = Math.abs(Math.cos(this.kSqA)), sa = Math.abs(Math.sin(this.kSqA));
    const sx = clamp(this.sx * (1 - q * ca + q * 0.6 * sa), 0.55, 1.5);
    const sy = clamp(this.sy * (1 - q * sa + q * 0.6 * ca), 0.55, 1.5);
    const rot = this.tilt + this.sword.bodyRot + this.kRot + sw.lean, bx = this.x + Math.cos(sw.aim) * sw.surge, by = this.y + Math.sin(sw.aim) * sw.surge;
    this.job.drawWorn(g, bx, by - 1 - this.lift, time, true, rot, sx, sy);
    const mu = this.mut, grown = mu?.size ?? 1, cy = by - 1 - this.lift - Math.max(0, grown - 1) * 4 - (mu?.is('spring') ? 6.5 * mu.k : 0), claw = !!mu?.is('claw'), four = !!mu?.is('four') && mu.k > 0.3;
    const g2 = this.gun.twin, second = (back: boolean) => {
      if (!four || !g2 || (Math.sin(this.gun.aim) < 0) !== back) return;
      const G = this.gun, x = G.hx, y = G.hy;
      drawArm(g, mu!, this, [bx - Math.sin(G.aim) * 3 * (g2[0] > 0 ? 1 : -1), cy + 2], [x + g2[0], y + g2[1]], 2.5);
      G.hx += g2[0]; G.hy += g2[1];
      G.draw(g, hc, true, time);
      G.hx = x; G.hy = y;
    };
    if (mu) {
      drawMutBack(g, mu, this, bx, cy, rot, time);
      second(true);
      if (four && !this.bare) drawArm(g, mu, this, [bx, cy + 2], sw.drawTwin(g, hc, time), 3);
    }
    if (swordBehind && !this.bare) sw.draw(g, hc, time, swordHand);
    if (onBack) sw.drawCarry(g, time);
    // one body, two hands: a blade in hand leaves the gun only one
    if (gunBehind && gun && !claw) this.gun.draw(g, hc, swordHand, time, 'gun');
    if (!blink) {
      const flashW = this.hurtFlash > 0.15 ? 1 : 0;
      // rising cuts no longer hop the body: the weight goes into the twist instead
      const wob = mu?.is('jelly') ? Math.sin(time * 7) * 0.09 * mu.k : 0;
      drawCube(g, skin, bx, cy, this.size * grown, rot, time, sx + wob, sy - wob, flashW);
      if (mu) drawMutFront(g, mu, this, bx, cy, rot, time);
    }
    this.job.drawWorn(g, bx, by - 1 - this.lift, time, false, rot, sx, sy);
    if (gun && !claw) this.gun.draw(g, hc, swordHand, time, gunBehind ? 'hands' : 'all');
    if (claw) drawClaw(g, mu!, this, bx, cy, this.gun.aim, time);
    second(false);
    if (sw.stretch > 0.5 && swordHand && !this.bare) drawArm(g, mu!, this, [bx, cy + 1], [sw.hx, sw.hy], 4 * (sw.artFy < 0 ? -1 : 1), 3);
    if (!swordBehind && !this.bare) sw.draw(g, hc, time, swordHand);
    if (sw.stowed && !onBack) sw.drawCarry(g, time);
  }

  /** a shot's recoil: shoved back along the line of fire, squashed against it, rocked back */
  recoil(aim: number, push: number, squash: number) {
    if (this.dead) return;
    const ca = Math.cos(aim), sa = Math.sin(aim);
    if (this.dashT <= 0) {
      this.vx -= ca * push;
      this.vy -= sa * push;
    }
    const k = Math.min(1, squash);
    this.sx = Math.max(0.6, this.sx - 0.22 * k * Math.abs(ca));
    this.sy = Math.max(0.6, this.sy - 0.22 * k * Math.abs(sa));
    this.tilt -= 0.28 * k * (ca >= 0 ? 1 : -1);
  }

  /** an after-image of the cube where it stands, for fast committed moves */
  private afterimage(life = 0.12) {
    this.ghosts.push({ x: this.x, y: this.y, ang: this.tilt + this.sword.bodyRot + this.kRot + this.sword.lean, life, c: this.skin.a });
  }

  /** a whirl comes round again */
  turnFeel() {
    this.afterimage(0.14);
    this.run.fx.dust(this.x, this.y + 5, 2);
  }

  /** the cut leaves: the body snaps into it, all weight behind the blade */
  swingFeel(a: number, _side: number, heavy: boolean, fin: boolean) {
    if (this.dead) return;
    // a rising cut drives up through the whole body
    const rising = this.sword.hop > 0.9;
    const k = (heavy ? 1.35 : 1) * (fin ? 1.25 : 1) * (rising ? 1.35 : 1);
    this.afterimage();
    this.run.camKick(a + Math.PI, 1.1 * k);
    if (heavy || fin) this.run.fx.dust(this.x, this.y + 5, heavy ? 4 : 2, a + Math.PI, 0.6);
  }

  /** the blade bites: a short hard jolt back from the contact */
  slashImpact(a: number, heavy: boolean) {
    if (this.dead) return;
    const push = heavy ? 60 : 32;
    if (this.dashT <= 0) {
      this.vx -= Math.cos(a) * push;
      this.vy -= Math.sin(a) * push;
    }
    this.run.camKick(a + Math.PI, heavy ? 1.8 : 0.9);
  }

  /** a blow is turned aside: the cube is driven back and skids, braced against it */
  parryJolt(threat: number, perfect: boolean, force: number) {
    if (this.dead) return;
    // a perfect parry is clean: less of the blow gets through
    const push = (perfect ? 100 : 160) * force;
    if (this.dashT <= 0) {
      this.vx -= Math.cos(threat) * push;
      this.vy -= Math.sin(threat) * push;
    }
    const f = Math.min(1.3, force);
    this.afterimage(0.16);
    // braced: a hard set against the blow, no rebound
    this.kSqA = threat;
    this.kSq = (perfect ? 0.1 : 0.14) * f;
    this.kSqV = 0;
    this.kRot = clamp(this.kRot - (Math.cos(threat) >= 0 ? 1 : -1) * (perfect ? 0.2 : 0.3) * f, -0.5, 0.5);
    this.kRotV = 0;
    // heels skid away from the hit
    if (force >= 0.6) this.run.fx.dust(this.x, this.y + 5, Math.round(5 * f), threat + Math.PI, 0.5);
    this.run.camKick(threat, (perfect ? 2.8 : 3.8) * force);
  }

  /** aim helper used by the lobby demo */
  faceToward(a: number, dt: number) {
    this.swordAim += angDiff(this.swordAim, a) * Math.min(1, dt * 8);
  }
}

export { TAU, rand };
