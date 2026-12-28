import { Arsenal } from './arsenal';
import { Awakening } from './awakenFx';
import { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, hash2, mix, rand, randi } from '../engine/math';
import { drawAir, drawGround, floorOf } from './floor/draw';
import { sfx } from '../engine/audio';
import type { Drill } from './drill';
import type { Input } from '../engine/input';
import { FX, PK } from './fx';
import { Fuel, fuelOf } from './fire';
import { setXmas } from './costume';
import { Enemy, drawSaw, type EType } from './enemies';
import { EVENT_ON, EVENT_WORLD, candyOf, isOpen } from './xmas';
import { yuleShow } from './yule';
import { arcadeShow, isArcade } from './arcade';
import { isMazer, mazeShow } from './mazers';
import { isPinball, pinShow } from './pinballers';
import { heavenShow, isHeaven } from './heavens';
import { drawCane } from './yuleArt';
import { crowdCap, oneOnOne, bossInfo, fallen, pickFoe, raised, swarmOf, thin, worldById, type WorldDef } from './worlds';
import { Finale } from './finale';
import { Halls } from './halls';
import { Castle } from './castle';
import { Climb } from './climb';
import { Core } from './core';
import { Meltdown } from './meltdown';
import { isDuelist, isLast } from './last';
import { Overtime } from './overtime';
import { BROKEN_T, OPENED } from './kings';
import { drawZones, updateZones, type Zone } from './zones';
import { ballComing } from './tricks';
import { countFacing } from './counts';
import { carolFacing } from './carols';
import { bloomFacing } from './blooms';
import { hymnFacing } from './hymns';
import { bladeFacing } from './blades';
import { brawlFacing } from './brawls';
import { wildFacing } from './wilds';
import { forgeFacing } from './forges';
import { reignFacing } from './reigns';
import { strainFacing } from './strains';
import { floodFacing } from './floods';
import { surgeryFacing } from './surgery';
import { fissionFacing } from './fission';
import { view as duelView } from './blades';
import { WhiteDuel } from './whiteDuel';
import { setWay } from './hymnsArt';
import { graceFacing } from './graces';
import type { Tutorial } from './tutorial';
import type { CoopDriver } from './coop';
import { SEAT_COLORS } from '../net/coop/protocol';
import { JobCtl } from './jobs';
import { Mutation } from './mutate';
import { drawPools } from './mutateArt';
import { Player } from './player';
import { growInto, type Grown } from './tree';
import { UPGRADES, baseMods, gunLook, type GunDef, type JobDef, type Mods, type SkinDef, type SwordDef, type Upgrade } from './data';
import type { SwordCtl } from './weapons';

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  life: number;
  friendly: boolean;
  c: number;
  pierce: number;
  hit: Set<Enemy> | null;
  px: number;
  py: number;
  /** co-op: the room's id for this shot */
  sid?: number;
  /** co-op: a teammate's reflected shot, shown here but dealing nothing */
  puppet?: boolean;
  /** how it is drawn */
  kind?: 'crescent' | 'blade' | 'saw' | 'star';
  /** the enemy that fired it: a parried shot is sent back to it */
  owner?: Enemy;
  /** a parried shot steers into this enemy */
  home?: Enemy;
  /** a boomerang: flies out, brakes, and homes back to the enemy that threw it */
  boom?: { owner: Enemy; back: boolean; spin: number };
  /** lobbed shells fly over everything and burst where they land */
  lob?: { sx: number; sy: number; tx: number; ty: number; t: number; dur: number; n: number; z: number };
}

/** a tear in space: a thin crack first, then it rips open and cuts everything along it */
interface Rift {
  x: number;
  y: number;
  a: number;
  len: number;
  dmg: number;
  c: number;
  t: number;
  done: boolean;
}

/** an expanding shockwave ring; parried by facing it, or dashed through */
interface Wave {
  x: number;
  y: number;
  r: number;
  v: number;
  max: number;
  dmg: number;
  c: number;
  hit: boolean;
  cut: number;
}

/** how much strength a ring still has: 1, and over the last stretch down to 0 */
const waveK = (w: Wave) => Math.max(0, Math.min(1, (w.max - w.r) / Math.min(52, w.max * 0.42)));

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'xp' | 'gold' | 'heal' | 'candy';
  v: number;
  t: number;
  pull: boolean;
}

export interface Loadout {
  gun: GunDef;
  gunLvl: number;
  sword: SwordDef;
  swordLvl: number;
  skin: SkinDef;
  job?: JobDef;
  /** mastery level of that job */
  jobLv?: number;
  world?: number;
  /** the skill tree (tree.ts) */
  tree?: Grown;
}

export interface RunResult {
  won: boolean;
  time: number;
  kills: number;
  level: number;
  gold: number;
  parries: number;
  perfects: number;
  world: number;
  /** the event's world: at which difficulty */
  tier?: number;
  /** Christmas candy picked up */
  candy: number;
}

export interface Hooks {
  levelUp(choices: Upgrade[]): void;
  over(r: RunResult): void;
  banner(text: string, sub?: string, color?: string): void;
}

/** turning a boss's own blow back on it is worth more than another cut */
const PARRY_BOSS = 2.5;

export class Run {
  fx = new FX();
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  waves: Wave[] = [];
  zones: Zone[] = [];
  rifts: Rift[] = [];
  /** the last world's staging on this screen */
  finale: Finale | Overtime | WhiteDuel | Castle | Meltdown | null = null;
  /** World Arcade's last stage runs by its machines instead of the clock */
  halls: Halls | null = null;
  /** World Legacy's last stage goes by its gates */
  climb: Climb | Core | null = null;
  /** co-op: the room drives the enemies and this screen drives its own cube */
  coop: CoopDriver | null = null;
  /** a scripted lesson in place of the normal run */
  tutorial: Tutorial | null = null;
  /** boss practice (drill.ts) */
  drill: Drill | null = null;
  /** the gun holds fire (tutorial: blade-only steps) */
  noGun = false;
  /** shockwaves passed through with a dash */
  dashDodges = 0;
  /** hits the player took (tutorial hints) */
  hitsTaken = 0;
  /** the enemy whose update is running: anything it fires is marked as its own */
  private shooter: Enemy | null = null;
  drops: Drop[] = [];
  world: WorldDef;
  mods: Mods = baseMods();
  upLv: Record<string, number> = {};
  player: Player;
  time = 0;
  clock = 0;
  kills = 0;
  gold = 0;
  candy = 0;
  level = 1;
  xp = 0;
  xpNeed = 6;
  pending = 0;
  /** upgrades taken automatically, newest first, for the HUD to announce */
  taken: { u: Upgrade; lv: number; at: number }[] = [];
  choosing = false;
  freeze = 0;
  /** set while a skill lands a heavy blow: its number is written large */
  weighty = false;
  slow = 0;
  slowScale = 0.3;
  shakeAmp = 0;
  shakeX = 0;
  shakeY = 0;
  /** directional camera kick from gunfire, springs back */
  kickX = 0;
  kickY = 0;
  camX = 0;
  camY = 0;
  over = false;
  overT = 0;
  won = false;
  boss: Enemy | null = null;
  bossDone: boolean[];
  /** what the weapons of the last world let loose */
  arms = new Arsenal(this);
  awake = new Awakening(this);
  /** how much health weapons that drain may still give back right now; refills by 5 a second */
  private drainLeft = 4;
  private mendAt = 0;
  private bossRest = 0;
  spawnAcc = 0;
  eliteT = 55;
  swarms: number[];
  parries = 0;
  perfects = 0;
  private parriedAt = -9;
  demoT = 0;
  demoShotT = 1.5;
  lastParryText = 0;
  resultSent = false;

  /** seconds left of stopped time (chronomancer) */
  timeStop = 0;
  private bossStunAt = 0;

  constructor(
    public g: Gfx,
    public load: Loadout,
    public input: Input | null,
    public hooks: Hooks | null,
    public demo: boolean,
    public mouseWorld: () => [number, number],
  ) {
    this.world = worldById(load.world ?? 1);
    this.bossDone = this.world.bosses.map(() => false);
    this.swarms = this.world.swarms.slice();
    if (this.world.halls && !demo) this.halls = new Halls(this.world, () => this.bossDone);
    if (this.world.climb && !demo) this.climb = this.world.mutant ? new Core(this.world, () => this.bossDone) : new Climb(this.world, () => this.bossDone);
    if (this.world.toTheEnd && !demo) this.finale = this.world.climb ? this.world.mutant ? new Meltdown(this) : new Castle(this) : this.world.id > 20 ? new WhiteDuel(this) : this.world.id > 10 ? new Overtime(this) : new Finale(this);
    if (load.job) JobCtl.mods(load.job, this.mods, load.jobLv);
    if (load.tree && !demo) growInto(load.tree, this.mods);
    this.player = new Player(this, load.gun, load.gunLvl, load.sword, load.swordLvl, load.skin, load.job);
    if (this.world.mutant && !demo) this.player.mut = new Mutation(this, this.player, 0, Math.floor(Math.random() * 1e9), true);
    if (demo) this.setupDemo();
  }

  /** the gun is gone and only swords count (whiteDuel.ts) */
  get bladeOnly() {
    return this.finale instanceof WhiteDuel && this.finale.gunless;
  }
  /** what the lost gun adds to every cut */
  get gift() {
    return this.finale instanceof WhiteDuel && this.finale.gunless ? this.finale.gift : 0;
  }

  // ---------------- juice ----------------
  /** how used the eye has become to shaking, to beats of stillness and to shoves of the view (each in its own unit) */
  private worn = { shake: 0, stop: 0, kick: 0 };
  /** the first jolt lands in full; the same one over and over fades to a tremble, while a much bigger one still shows */
  private fresh(k: 'shake' | 'stop' | 'kick', a: number) {
    const w = this.worn[k];
    if (a <= 0) return 0;
    if (a > w) this.worn[k] += (a - w) * 0.5;
    return a * (1 - 0.95 * Math.min(1, w / a) ** 1.5);
  }
  /** `sure`: a parry, a wound, a boss: felt in full however much is going off around it */
  hitstop(t: number, sure = false) {
    if (!sure) t = this.fresh('stop', t);
    // in co-op the others' world runs on meanwhile: the further behind this screen is, the shorter the beat
    if (this.coop) t *= this.coop.leisure();
    this.freeze = Math.min(0.28, Math.max(this.freeze, t));
  }
  shake(a: number, sure = false) {
    if (!sure) a = this.fresh('shake', a);
    this.shakeAmp = Math.min(12, Math.max(this.shakeAmp, a));
  }
  /** the view is shoved away from the line of fire */
  camKick(aim: number, amt: number) {
    if (this.demo) return;
    amt = this.fresh('kick', amt);
    this.kickX = Math.max(-10, Math.min(10, this.kickX - Math.cos(aim) * amt));
    this.kickY = Math.max(-10, Math.min(10, this.kickY - Math.sin(aim) * amt));
  }
  flash(a: number, c = 0xffffff) {
    if (this.fx.lamp < 1) a *= 0.4;
    this.g.flash = Math.max(this.g.flash, a);
    this.g.flashColor = c;
  }
  slowmo(t: number, scale: number) {
    if (this.coop) t *= this.coop.leisure();
    this.slow = Math.max(this.slow, t);
    this.slowScale = scale;
  }

  // ---------------- queries ----------------
  nearestEnemy(x: number, y: number, range: number, skip?: Enemy): Enemy | null {
    // measured to its edge: a boss at arm's length is nearer than the small fry beside it
    let best: Enemy | null = null, bd = range;
    for (const e of this.enemies) {
      if (e.dead || e === skip || e.spawnT > 0.2 || e.z > 20 || e.untouchable() || e.hidden) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  /** where the sword should face when there is no mouse: the most urgent threat */
  threatAngle(x: number, y: number, fallback: number) {
    let best = -1, ang = fallback;
    // a ball in play comes before everything else
    for (const z of this.zones) {
      const a = ballComing(z, x, y) ?? countFacing(z, this, x, y) ?? carolFacing(z, x, y) ?? graceFacing(z, x, y) ?? bloomFacing(z, x, y) ?? hymnFacing(z, x, y) ?? bladeFacing(z, this, x, y) ?? brawlFacing(z, x, y) ?? wildFacing(z, x, y) ?? forgeFacing(z, x, y) ?? reignFacing(z, x, y) ?? strainFacing(z, x, y) ?? floodFacing(z, x, y) ?? surgeryFacing(z, x, y) ?? fissionFacing(z, x, y);
      if (a !== null) return a;
    }
    for (const s of this.shots) {
      if (s.friendly) continue;
      const dx = s.x - x, dy = s.y - y, d = Math.hypot(dx, dy);
      if (d > 70) continue;
      const closing = -(dx * s.vx + dy * s.vy) / (d || 1);
      if (closing <= 0) continue;
      const score = 200 - d + closing * 0.2;
      if (score > best) {
        best = score;
        ang = Math.atan2(dy, dx);
      }
    }
    for (const e of this.enemies) {
      if (e.dead || e.hidden) continue;
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
      if (d > 90) continue;
      const score = (e.telegraph || e.state === 'strike' ? 260 : 120) - d;
      if (score > best) {
        best = score;
        ang = Math.atan2(dy, dx);
      }
    }
    return ang;
  }

  // ---------------- combat ----------------
  damageEnemy(e: Enemy, dmg: number, kx: number, ky: number, crit: boolean, src: 'gun' | 'sword' | 'parry' | 'shot' | 'skill', stun = 0): boolean {
    if (e.dead) return false;
    if (e.z > 20 || e.untouchable() || (e.hidden && src !== 'parry')) return false;
    const duel = isDuelist(e.type);
    // the last duel is won with the sword or not at all
    if (e.type === 'seraph' && src !== 'sword' && src !== 'parry') return false;
    if (duel) stun = 0;
    if (src === 'gun' || src === 'shot') {
      const p = this.player;
      const from = src === 'shot' ? Math.atan2(-ky, -kx) : Math.atan2(p.y - e.y, p.x - e.x);
      if (e.guarding()) {
        this.guardBlock(e, from);
        return false;
      }
      if (e.blocks(from)) {
        // the shield turns most of it
        dmg *= 0.15;
        kx *= 0.3;
        ky *= 0.3;
        if (e.guardCd <= 0) {
          e.guardCd = 0.22;
          const bx = e.x + Math.cos(from) * (e.r + 3), by = e.y + Math.sin(from) * (e.r + 3);
          this.fx.sparks(bx, by, from, 0.9, 4, 130, 0xdfe8ff, 0xffffff, 0.15);
          this.fx.pop(e.x, e.y - e.r - 4, '막음', '#bcd0ee', 0.8);
          sfx.cue('guard_tink');
        }
      }
    }
    const job = this.player.job;
    dmg = job.modDmg(e, dmg);
    // weapons made for kings, and weapons that drink
    const arm = src === 'gun' ? this.player.gun.def : src === 'skill' ? null : this.player.sword.def;
    if (arm?.boss && e.boss) dmg *= arm.boss;
    if (arm?.drain && this.drainLeft > 0 && e.type !== 'dummy') this.drink(Math.min(this.drainLeft, dmg * arm.drain), e.x, e.y);
    // a broken stance is the time to hit a king
    if (e.opened) dmg *= OPENED;
    const coated = e.coated && src !== 'parry';
    if (coated) dmg = e.coat(dmg, src === 'sword');
    if (coated && duel && src === 'sword') {
      // he turns the blow aside, all of it: only what is won from him in an exchange opens him
      if (e.guardCd > 0) return false;
      e.guardCd = 0.25;
      const a = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      duelView.block = this.clock;
      duelView.blockA = a;
      duelView.blockS = -duelView.blockS;
      const bx = e.x + Math.cos(a) * 18, by = e.y + Math.sin(a) * 18;
      this.fx.sparks(bx, by, a, 0.9, 9, 190, 0xffffff, 0xbcd4ff, 0.22);
      this.fx.flare(bx, by, 7, 0xffffff, 0.07);
      this.fx.pop(e.x, e.y - 30, '막힘', '#c8d8ff', 1);
      sfx.cue('dl_block');
      this.player.vx += Math.cos(a) * 170;
      this.player.vy += Math.sin(a) * 170;
      return false;
    }
    let stunned = 0;
    // bosses shrug most of a stun off, and only fall for it now and then
    if (stun > 0 && !coated && e.z <= 0 && e.type !== 'dummy' && (!e.boss || this.clock > this.bossStunAt)) {
      if (e.boss) this.bossStunAt = this.clock + (e.stanced ? 9 : 5);
      stunned = e.boss ? Math.min(0.9, stun * 0.35) : stun;
      e.stun = Math.max(e.stun, stunned);
      e.state = 'stun';
      e.t = 0;
    }
    if (src === 'sword' && e.guarding()) {
      // a blade breaks the guard wide open
      stunned = 2.4;
      e.stun = 2.4;
      e.state = 'stun';
      e.t = 0;
      dmg *= 2.5;
      crit = true;
      this.fx.pop(e.x, e.y - e.r - 8, '가드 브레이크!', '#ffe46a', 1.6, true);
      this.fx.ring(e.x, e.y, 4, 40, 0.35, 0xd8c8ff, 3);
      this.fx.sparks(e.x, e.y, 0, Math.PI, 20, 220, 0xd8c8ff, 0xffffff, 0.35);
      this.hitstop(0.14, true);
      this.flash(0.3, 0xe8dcff);
      this.shake(6, true);
      sfx.cue('guard_break');
    }
    e.lose(dmg);
    e.flash = src === 'gun' || (src === 'skill' && !this.weighty) ? 0.05 : 0.1;
    const m = Math.sqrt(e.spec.mass);
    e.kx += kx / m;
    e.ky += ky / m;
    const n = Math.round(dmg);
    // plain gun hits get small quick numbers; crits, blades and parries get the big ones
    const minor = (src === 'gun' || src === 'skill') && !crit && !this.weighty;
    if (!minor || Math.random() < 0.5) this.fx.pop(e.x, e.y - e.r - 3, String(n), crit ? '#ffe04a' : minor ? '#d8c8b8' : '#ffffff', crit ? 1.3 : minor ? 0.7 : 1.1);
    if (src === 'gun') sfx.land(gunLook(this.player.gun.def));
    else if (src !== 'skill') sfx.body(e.type, src === 'sword');
    job.dealt(e, dmg, src);
    if (this.coop) {
      // the room keeps the score; this screen shows the hit at once
      this.coop.hit(e, dmg, kx, ky, stunned, coated && src === 'sword');
      if (e.hp <= 0) {
        this.coop.predictKill(e, kx, ky);
        return true;
      }
      return false;
    }
    if (e.hp <= 0) {
      this.kill(e, kx, ky);
      return true;
    }
    return false;
  }

  /** the duelist cuts a bullet out of the air and sends one back */
  /** health comes back to the player, with a drop flying home now and then */
  private drink(v: number, x: number, y: number) {
    const p = this.player;
    if (p.dead || p.hp >= this.mods.maxHp) return;
    this.drainLeft -= v;
    p.hp = Math.min(this.mods.maxHp, p.hp + v);
    if (Math.random() < 0.3) this.fx.spawn(PK.Mote, x, y, (p.x - x) * 3, (p.y - y) * 3, 0.32, 0xff3a54, { c2: 0xffa0b0, drag: 0.2 });
  }

  guardBlock(e: Enemy, from: number) {
    const bx = e.x + Math.cos(from) * (e.r + 5), by = e.y + Math.sin(from) * (e.r + 5);
    this.fx.sparks(bx, by, from, 0.8, 3, 140, 0xd8c8ff, 0xffffff, 0.15);
    if (e.guardCd > 0) return;
    e.guardCd = 0.3;
    e.flash = 0.04;
    this.fx.flare(bx, by, 6, 0xe8dcff, 0.07);
    this.fx.pop(e.x, e.y - e.r - 6, '튕겨냄', '#d8c8ff', 0.9);
    sfx.cue('guard_tink', 1.2);
    // in co-op the room owns every hostile shot: the guard only turns the bullet aside here
    if (this.coop) return;
    const p = this.player;
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    const prev = this.shooter;
    this.shooter = e;
    this.enemyShot(bx, by, Math.cos(a) * 165, Math.sin(a) * 165, e.dmg * 0.45, 2.5, 0xd8c8ff);
    this.shooter = prev;
  }

  kill(e: Enemy, kx: number, ky: number) {
    e.dead = true;
    if (e.type === 'dummy') {
      e.dead = false;
      e.hp = e.max;
      return;
    }
    this.kills++;
    const fx = this.fx;
    const c = e.spec.color;
    const a = Math.atan2(ky, kx);
    fx.shards(e.x, e.y, e.boss ? 40 : e.type === 'brute' ? 14 : 7, mix(c, 0xffffff, 0.2), mix(c, 0x000000, 0.45), e.boss ? 2 : 1, a, 1.2);
    fx.sparks(e.x, e.y, a, 1.4, e.boss ? 40 : 6, 180, c, 0xffffff, 0.3);
    fx.light(e.x, e.y, e.boss ? 120 : 26, c, e.boss ? 1.4 : 0.55, e.boss ? 0.6 : 0.15);
    fx.smoke(e.x, e.y, e.boss ? 14 : 2, 0x3a3448, e.boss ? 6 : 3, 0.8);
    if (e.boss || e.type === 'brute') fx.ring(e.x, e.y, e.r, e.r * 3, 0.35, c, 3);
    sfx.kill(e.type, e.boss);
    this.player.job.onKill(e);
    if (e.boss) this.finale?.fell(e);
    if (isOpen() && this.world.id !== EVENT_WORLD && !this.demo && !this.tutorial) {
      const n = candyOf(e.elite, e.boss);
      for (let i = 0; i < Math.min(n, 5); i++) this.drop(e.x, e.y, 'candy', n / Math.min(n, 5));
    }
    if (this.coop) {
      // drops, shards and boss results are the room's business
      if (e.boss) {
        this.hitstop(0.28, true);
        this.slowmo(1.2, 0.25);
        this.flash(0.7);
        this.shake(12, true);
      }
      return;
    }
    if (e.type === 'splitter') {
      // splits into quick little shards
      const n = (e.elite ? 3 : 2) + (e.risen ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const sa = a + Math.PI / 2 + (i / n) * TAU;
        const sh = new Enemy('shard', e.x + Math.cos(sa) * 4, e.y + Math.sin(sa) * 4, this.scale() * this.world.hp, false, raised(this.world, 'shard'));
        sh.spawnT = 0;
        sh.kx = Math.cos(sa) * 120;
        sh.ky = Math.sin(sa) * 120;
        sh.cd = rand(0.6, 1.0);
        this.enemies.push(sh);
      }
    }
    if (e.type === 'mitote') {
      // a cell that dies divides
      for (const s of [-1, 1]) {
        const b = new Enemy('bud', e.x + s * 6, e.y, this.scale() * this.world.hp, false, raised(this.world, 'bud'));
        b.spawnT = 0;
        b.kx = s * 130 + e.kx * 0.4;
        b.ky = rand(-60, 60);
        b.cd = rand(0.7, 1.2);
        this.enemies.push(b);
      }
    }
    // drops
    // fewer, meaner enemies: each one is worth more
    const bounty = e.boss ? 1 : 2;
    const xp = e.spec.xp * (e.elite ? 5 : 1) * bounty;
    // the tutorial hands out experience only in its level-up lesson
    const drops = !this.tutorial || this.tutorial.idx === 7;
    if (xp > 0 && drops) this.drop(e.x, e.y, 'xp', xp);
    const gc = e.spec.gold * (e.elite ? 12 : 1) * bounty * this.world.gold;
    let goldN = Math.floor(gc) + (Math.random() < gc % 1 ? 1 : 0);
    if (goldN > 0 && drops) {
      const pieces = Math.min(goldN, e.boss ? 30 : 6);
      for (let i = 0; i < pieces; i++) this.drop(e.x, e.y, 'gold', Math.round(goldN / pieces));
    }
    if (e.elite || (Math.random() < 0.006 && !this.demo)) this.drop(e.x, e.y, 'heal', 25);
    if (e.boss) {
      this.hitstop(0.28, true);
      this.slowmo(1.2, 0.25);
      this.flash(0.7);
      this.shake(12, true);
      this.boss = null;
      const W = this.world, i = W.bosses.findIndex((b) => b.type === e.type), B = W.bosses[i];
      this.waves = [];
      this.zones = [];
      if (!B) return;
      this.bossDone[i] = true;
      this.bossRest = W.rest ?? 0;
      if (this.drill && !isLast(B.type)) {
        this.hooks?.banner(`${B.name} 격파`, '보스 연습', B.color);
        this.endRun(true);
        this.overT = 2.2;
        return;
      }
      if (this.finale instanceof WhiteDuel) {
        if (i === W.bosses.length - 1) {
          this.won = true;
          this.endRun(true);
        }
      } else if (i < W.bosses.length - 1) this.hooks?.banner(`${B.name} 격파`, this.finale ? W.climb ? W.mutant ? '노심이 잠시 식습니다' : '위층으로 가는 문이 열립니다' : `${W.halls ? '코인' : '봉인'} ${fallen(this.bossDone)} / ${W.bosses.length - 1}` : '보상 골드 획득', B.color);
      else {
        this.won = true;
        if (!this.finale) this.hooks?.banner(`${B.name} 격파`, '승리', '#ffd25a');
        this.endRun(true);
      }
    }
  }

  drop(x: number, y: number, kind: Drop['kind'], v: number) {
    const a = rand(0, TAU), s = rand(20, 70);
    this.drops.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, kind, v, t: 0, pull: false });
  }

  /** an enemy's melee blow arrives at (hx,hy) */
  meleeStrike(e: Enemy, dmg: number, hx: number, hy: number) {
    const p = this.player;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    // the crystal comes down on top of the player: no side to face, so any cut in time turns it
    if (p.sword.guards(a) || (e.type === 'crystal' && p.sword.guards(p.sword.aim))) {
      this.parry(e, hx, hy);
      return;
    }
    this.hurtPlayer(dmg, a);
  }

  parry(e: Enemy, hx: number, hy: number) {
    const p = this.player, s = p.sword;
    const perfect = s.perfect();
    this.parries++;
    if (perfect) this.perfects++;
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    const d = Math.min(s.reach() * 0.55, Math.hypot(e.x - p.x, e.y - p.y));
    const cx = p.x + Math.cos(a) * d, cy = p.y + Math.sin(a) * d;
    void hx; void hy;
    const dmg = s.dmg() * (perfect ? 3 : 1.6) * (e.boss ? PARRY_BOSS : 1);
    // a risen king keeps its feet until its stance is broken; a perfect parry counts twice
    const king = e.stanced, holds = king && (e.poise -= (perfect ? 2 : 1) + (s.def.poise ?? 0)) > 0;
    if (this.coop) {
      // the room stuns and damages it; show it reel here straight away
      if (!holds) {
        e.state = 'stun';
        e.t = 0;
      }
      this.coop.parry(e, perfect, dmg, a, s.def.poise ?? 0);
      this.fx.pop(e.x, e.y - e.r - 3, String(Math.round(dmg)), perfect ? '#ffe04a' : '#ffffff', perfect ? 1.3 : 1.1);
    } else if (holds) this.damageEnemy(e, dmg, Math.cos(a) * 160, Math.sin(a) * 160, perfect, 'parry');
    else {
      // the enemy is thrown off balance
      e.stun = king ? BROKEN_T : (e.boss ? 1.6 : 1.8) * (perfect ? 1.5 : 1);
      e.state = 'stun';
      e.t = 0;
      e.z = 0;
      const kb = e.boss ? 120 : 260;
      e.kx += Math.cos(a) * kb;
      e.ky += Math.sin(a) * kb;
      this.damageEnemy(e, dmg, 0, 0, perfect, 'parry');
    }
    this.parryFx(cx, cy, a, perfect);
    s.deflect(a, perfect);
    p.parryJolt(a, perfect, e.boss ? 1.3 : e.type === 'brute' ? 1.15 : 1);
    this.afterParry(perfect, p.x, p.y);
  }

  parryFx(x: number, y: number, a: number, perfect: boolean) {
    const fx = this.fx, duel = fx.lamp < 1;
    // one after another: the first is the big one, those right behind it run on without blinding anybody
    const w = clamp((this.clock - this.parriedAt) / 2.2, 0, 1), k = this.boss ? 0.3 + 0.35 * w : 0.55 + 0.45 * w;
    this.parriedAt = this.clock;
    if (duel) {
      // steel on steel: a hard short spark, and the exchange runs on
      fx.flare(x, y, perfect ? 13 : 9, 0xfff0b0, 0.09);
      fx.ring(x, y, 2, perfect ? 26 : 17, 0.2, perfect ? 0xffe46a : 0xffffff, 2);
      fx.sparks(x, y, a + Math.PI / 2, 0.5, perfect ? 9 : 5, 260, 0xffd04a, 0xffffff, 0.3);
      fx.sparks(x, y, a - Math.PI / 2, 0.5, perfect ? 9 : 5, 260, 0xffd04a, 0xffffff, 0.3);
      this.hitstop(perfect ? 0.075 : 0.055, true);
      if (perfect) this.slowmo(0.12, 0.45);
      this.shake(perfect ? 5 : 3.5, true);
      this.camKick(a + Math.PI, 2.5);
      sfx.parry(perfect);
    } else {
      fx.flare(x, y, perfect ? 14 : 9, 0xfff0b0, perfect ? 0.14 : 0.09);
      fx.ring(x, y, 2, perfect ? 34 : 22, perfect ? 0.35 : 0.25, perfect ? 0xffe46a : 0xffffff, 3);
      if (perfect) fx.ring(x, y, 2, 60, 0.5, 0xffb03a, 2);
      fx.sparks(x, y, a, 1.0, perfect ? 30 : 16, perfect ? 300 : 220, 0xffd04a, 0xffffff, perfect ? 0.45 : 0.3);
      fx.sparks(x, y, a + Math.PI, 0.6, perfect ? 10 : 5, 120, 0xffffff, 0xffffff, 0.2);
      for (let i = 0; i < (perfect ? 8 : 4); i++)
        fx.spawn(PK.Star, x + rand(-10, 10), y + rand(-10, 10), rand(-20, 20), rand(-30, 0), rand(0.3, 0.6), 0xffe46a, { s: rand(1, 3) });
      fx.light(x, y, perfect ? 110 : 70, 0xffe0a0, (perfect ? 1.5 : 1) * k, perfect ? 0.35 : 0.22);
      this.hitstop((perfect ? 0.2 : 0.12) * (0.45 + 0.55 * k), true);
      this.slowmo((perfect ? 0.5 : 0.28) * k, perfect ? 0.3 : 0.5);
      this.flash((perfect ? 0.55 : 0.3) * k * k, perfect ? 0xfff4d0 : 0xffffff);
      this.shake(perfect ? 8 : 5, true);
      this.g.mono = (perfect ? 0.6 : 0.3) * k;
      sfx.parry(perfect);
    }
    if (this.clock - this.lastParryText > 0.15) {
      this.lastParryText = this.clock;
      this.fx.pop(x, y - 10, perfect ? 'PERFECT!' : 'PARRY!', perfect ? '#ffe46a' : '#ffffff', perfect ? 1.9 : 1.4, true);
    }
  }

  afterParry(perfect: boolean, x: number, y: number) {
    const p = this.player;
    const mend = (p.sword.def.mend ?? 0) + (perfect ? this.mods.balm : 0);
    // a storm of parries mends once, not a dozen times over
    if (mend && !p.dead && p.hp < this.mods.maxHp && this.clock > this.mendAt) {
      this.mendAt = this.clock + 0.6;
      p.hp = Math.min(this.mods.maxHp, p.hp + mend);
      this.fx.pop(p.x, p.y - 12, '+' + mend, '#6aff9a', 1);
    }
    // riposte: the sword is ready again immediately
    p.sword.cd = 0;
    p.swungAt = -9;
    p.rash = false;
    p.job.onParry(perfect);
    if (this.mods.parryWave > 0) {
      const R = 40 + this.mods.parryWave * 14;
      this.fx.ring(x, y, 6, R, 0.35, 0x9ff0ff, 3);
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < R + e.r) this.damageEnemy(e, p.sword.dmg() * 0.6 * this.mods.parryWave, ((e.x - x) / (d || 1)) * 200, ((e.y - y) / (d || 1)) * 200, false, 'parry');
      }
    }
    if (this.mods.parryReload > 0) {
      p.gun.finishReloadNow();
      p.gun.critShots = 3;
    }
    if (perfect) {
      p.inv = Math.max(p.inv, 0.25);
      if (gunLook(p.gun.def) === 'hyeon') this.arms.callDuo(p.gun);
    }
  }

  /** reflect hostile bullets the blade meets during the parry window */
  parryShots(px: number, py: number, radius: number, sword: SwordCtl) {
    for (const s of this.shots) {
      if (s.friendly || s.lob) continue;
      const dx = s.x - px, dy = s.y - py;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (!sword.guards(Math.atan2(dy, dx))) continue;
      this.reflect(s, sword.perfect());
    }
  }

  reflect(s: Shot, perfect: boolean) {
    if (this.coop && s.sid) this.coop.reflect(s.sid, perfect);
    if (s.boom) s.boom.owner.sawOut = 0;
    s.friendly = true;
    s.hit = new Set();
    s.pierce = perfect ? 4 : 2;
    s.dmg = Math.max(18, s.dmg * 3) * this.mods.swordDmg * (perfect ? 2 : 1) * (this.player.mut?.bite ?? 1);
    s.c = perfect ? 0xffe46a : 0x8ff3ff;
    s.r = 3;
    // straight back to whoever fired it; if it is gone, to the nearest enemy
    const t = s.owner && !s.owner.dead ? s.owner : this.nearestEnemy(s.x, s.y, 220);
    s.home = t ?? undefined;
    s.life = t ? 2.5 : 1.6;
    const a = t ? Math.atan2(t.y - s.y, t.x - s.x) : Math.atan2(-s.vy, -s.vx);
    const sp = 300;
    s.vx = Math.cos(a) * sp;
    s.vy = Math.sin(a) * sp;
    this.parries++;
    if (perfect) this.perfects++;
    // bullets only pull the blade into a guard when it isn't mid-cut
    const from = Math.atan2(s.y - this.player.y, s.x - this.player.x);
    this.player.sword.deflect(from, perfect, false);
    // a bullet is light: just a nudge
    this.player.parryJolt(from, perfect, 0.35);
    const fx = this.fx;
    fx.flare(s.x, s.y, perfect ? 9 : 6, s.c, 0.08);
    fx.sparks(s.x, s.y, a, 0.8, perfect ? 12 : 7, 200, s.c, 0xffffff, 0.25);
    fx.ring(s.x, s.y, 1, perfect ? 18 : 12, 0.2, s.c, 2);
    fx.light(s.x, s.y, 40, s.c, 0.8, 0.15);
    this.hitstop(perfect ? 0.1 : 0.05, true);
    this.shake(perfect ? 4 : 2, true);
    sfx.reflect();
    if (perfect) {
      sfx.parry(true, true);
      this.flash(0.25, 0xfff4d0);
      this.g.mono = 0.4;
      this.afterParry(true, this.player.x, this.player.y);
      if (this.clock - this.lastParryText > 0.15) {
        this.lastParryText = this.clock;
        fx.pop(s.x, s.y - 8, 'PERFECT!', '#ffe46a', 1.6, true);
      }
    } else {
      sfx.parry(false, true);
      if (this.clock - this.lastParryText > 0.25) {
        this.lastParryText = this.clock;
        fx.pop(s.x, s.y - 8, '반사!', '#8ff3ff', 1.1, true);
      }
    }
  }

  hostileShots() {
    let n = 0;
    for (const s of this.shots) if (!s.friendly) n++;
    return n;
  }
  /** how many enemy bullets may be in the air at once */
  shotCap() {
    return (this.boss ? 30 : 8 + Math.floor(this.time / 60)) + (this.world.toTheEnd ? 14 : this.world.busy ? 10 : 0);
  }
  /** enemies currently winding up or striking: limits the pile-on so every attack is readable */
  attackers() {
    let n = 0;
    for (const e of this.enemies) if (!e.dead && !e.boss && (e.state === 'windup' || e.state === 'strike')) n++;
    return n;
  }
  attackCap() {
    return 2 + Math.floor(this.time / 150) + (this.world.toTheEnd ? 2 : this.world.busy ?? 0);
  }

  enemyShot(x: number, y: number, vx: number, vy: number, dmg: number, r: number, c: number, kind?: Shot['kind'], force = false) {
    if (!force && this.hostileShots() >= this.shotCap()) return;
    this.shots.push({ x, y, vx, vy, r, dmg, life: 4.5, friendly: false, c, pierce: 0, hit: null, px: x, py: y, kind, owner: this.shooter ?? undefined });
  }

  /** a shell lobbed at (tx,ty): it lands after dur seconds and bursts into n bullets */
  lobShot(sx: number, sy: number, tx: number, ty: number, dmg: number, dur: number, c: number, n: number) {
    if (this.hostileShots() >= this.shotCap() + 4) return;
    this.shots.push({
      x: sx, y: sy, vx: 0, vy: 0, r: 3, dmg, life: dur + 1, friendly: false, c, pierce: 0, hit: null, px: sx, py: sy,
      lob: { sx, sy, tx, ty, t: 0, dur, n, z: 0 }, owner: this.shooter ?? undefined,
    });
  }

  /** the void blade: a crack opens ahead, across the line of the cut, and tears a beat later */
  rift(px: number, py: number, a: number, dmg: number, c: number) {
    const d = 44;
    this.rifts.push({ x: px + Math.cos(a) * d, y: py + Math.sin(a) * d, a: a + Math.PI / 2, len: 56, dmg, c, t: 0, done: false });
  }

  /** the star blade: three shards burst out in a fan, hang, then each hunts its own enemy */
  starShards(px: number, py: number, a: number, dmg: number, c: number) {
    const taken = new Set<Enemy>();
    for (let i = 0; i < 3; i++) {
      const sa = a + (i - 1) * 0.7;
      const x = px + Math.cos(sa) * 8, y = py + Math.sin(sa) * 8;
      // pick the nearest enemy not already hunted by a sibling
      let best: Enemy | undefined, bd = 260 * 260;
      for (const e of this.enemies) {
        if (e.dead || taken.has(e) || e.spawnT > 0.2) continue;
        const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
        if (d2 < bd) {
          bd = d2;
          best = e;
        }
      }
      if (best) taken.add(best);
      const sp = 150;
      this.shots.push({
        x, y, vx: Math.cos(sa) * sp, vy: Math.sin(sa) * sp, r: 3, dmg, life: 1.4, friendly: true, c, pierce: 0,
        hit: new Set(), px: x, py: y, kind: 'star', home: best, owner: undefined,
      });
    }
    this.fx.flare(px + Math.cos(a) * 8, py + Math.sin(a) * 8, 7, 0xffffff, 0.07);
  }

  private updateRifts(dt: number) {
    for (const r of this.rifts) {
      r.t += dt;
      if (!r.done && r.t >= 0.16) {
        r.done = true;
        const ca = Math.cos(r.a), sa = Math.sin(r.a);
        const x0 = r.x - ca * r.len / 2, y0 = r.y - sa * r.len / 2;
        for (const e of this.enemies) {
          if (e.dead) continue;
          // distance from the enemy to the tear
          const ux = e.x - x0, uy = e.y - y0;
          const k = Math.max(0, Math.min(r.len, ux * ca + uy * sa));
          const d = Math.hypot(e.x - (x0 + ca * k), e.y - (y0 + sa * k));
          if (d < e.r + 5) this.damageEnemy(e, r.dmg, -sa * 90, ca * 90, false, 'sword');
        }
        for (let i = 0; i < 10; i++) {
          const k = (i / 9 - 0.5) * r.len;
          this.fx.sparks(r.x + ca * k, r.y + sa * k, r.a + Math.PI / 2 * (i % 2 ? 1 : -1), 0.6, 2, 120, r.c, 0xffffff, 0.25);
        }
        this.fx.light(r.x, r.y, 70, r.c, 1.1, 0.2);
        this.shake(3);
        sfx.cue('rift_tear');
      }
    }
    this.rifts = this.rifts.filter((r) => r.t < 0.42);
  }

  /** a flying crescent thrown off a cut */
  bladeWave(px: number, py: number, a: number, dmg: number, c: number) {
    const x = px + Math.cos(a) * 10, y = py + Math.sin(a) * 10;
    const sp = 270;
    this.shots.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 5, dmg, life: 0.55, friendly: true, c, pierce: 3,
      hit: new Set(), px: x, py: y, kind: 'crescent',
    });
    this.fx.flare(x, y, 6, c, 0.06);
  }

  sawShot(e: Enemy, a: number) {
    if (this.hostileShots() >= this.shotCap()) return;
    const sp = 200;
    const x = e.x + Math.cos(a) * (e.r + 3), y = e.y + Math.sin(a) * (e.r + 3);
    this.shots.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4, dmg: e.dmg, life: 4, friendly: false, c: e.spec.color,
      pierce: 0, hit: null, px: x, py: y, kind: 'saw', boom: { owner: e, back: false, spin: 0 }, owner: e,
    });
  }

  wave(x: number, y: number, r0: number, v: number, max: number, dmg: number, c: number) {
    this.waves.push({ x, y, r: r0, v, max, dmg, c, hit: false, cut: NaN });
  }

  private burst(s: Shot) {
    const L = s.lob!;
    const fx = this.fx;
    fx.flare(L.tx, L.ty, 8, 0xffe0a0, 0.08);
    fx.ring(L.tx, L.ty, 2, 16, 0.25, s.c, 2);
    fx.sparks(L.tx, L.ty, 0, Math.PI, 10, 150, s.c, 0xffffff, 0.3);
    fx.dust(L.tx, L.ty, 6);
    if (fuelOf(s.c) === Fuel.Fire) fx.fireball(L.tx, L.ty, 15, Fuel.Fire, 0.6);
    fx.light(L.tx, L.ty, 40, s.c, 0.9, 0.18);
    this.shake(2);
    sfx.cue(fuelOf(s.c) === Fuel.Fire ? 'foe_mortar_hit' : 'die_ice');
    const off = rand(0, TAU);
    this.shooter = s.owner ?? null;
    for (let i = 0; i < L.n; i++) {
      const a = off + (i / L.n) * TAU;
      this.enemyShot(L.tx, L.ty, Math.cos(a) * 72, Math.sin(a) * 72, s.dmg, 2.5, s.c, undefined, true);
    }
    this.shooter = null;
  }

  hurtPlayer(dmg: number, fromAng: number) {
    const p = this.player;
    if (this.demo || p.inv > 0 || p.dead || this.over) return;
    this.hitsTaken++;
    dmg = p.job.onHurt(dmg * (1 - this.mods.armor));
    if (dmg <= 0) return;
    // nobody dies in the tutorial
    if (this.tutorial) dmg = Math.min(dmg, Math.max(0, p.hp - 1));
    if (this.drill) {
      this.drill.lost += dmg;
      if (this.drill.safe) dmg = 0;
    }
    p.hp -= dmg;
    p.inv = 0.75;
    p.hurtFlash = 0.3;
    p.vx -= Math.cos(fromAng) * 160;
    p.vy -= Math.sin(fromAng) * 160;
    this.hitstop(0.07, true);
    this.shake(6, true);
    this.g.hurt = 0.8;
    sfx.hurt();
    this.fx.pop(p.x, p.y - 12, dmg ? '-' + Math.round(dmg) : '무적', dmg ? '#ff5a6a' : '#8ff3ff', 1.3);
    this.fx.sparks(p.x, p.y, fromAng + Math.PI, 1, 8, 150, 0xff5a6a, 0xffffff, 0.25);
    if (p.hp <= 0 && this.mods.grit > 0) {
      this.mods.grit--;
      p.hp = Math.round(this.mods.maxHp * 0.3);
      p.inv = 1.8;
      this.slowmo(0.5, 0.3);
      this.flash(0.4, 0xffe0a0);
      this.fx.ring(p.x, p.y, 6, 54, 0.45, 0xffd86a, 3);
      this.fx.sparks(p.x, p.y, -Math.PI / 2, Math.PI, 26, 210, 0xffb03a, 0xffffff, 0.45);
      this.fx.light(p.x, p.y, 110, 0xffc85a, 1.4, 0.4);
      this.fx.pop(p.x, p.y - 22, '불굴!', '#ffd86a', 1.6);
      sfx.heal();
    }
    if (p.hp <= 0) {
      p.hp = 0;
      p.dead = true;
      this.slowmo(1.5, 0.25);
      this.flash(0.6, 0xff4050);
      this.fx.shards(p.x, p.y, 24, p.skin.a, p.skin.b, 1.4);
      // in co-op a fallen cube waits for its teammate
      if (this.coop) this.coop.down();
      else this.endRun(false);
    }
  }

  endRun(won: boolean) {
    if (this.over) return;
    this.over = true;
    this.won = won;
    this.overT = !won ? 1.6 : this.finale ? 5.4 : 2.2;
  }

  // ---------------- progression ----------------
  gainXp(v: number) {
    if (this.drill) return;
    this.xp += v;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level++;
      this.xpNeed = Math.round(6 + this.level * 4.2 + Math.pow(this.level, 1.55));
      this.pending++;
      this.player.job.onLevel();
    }
  }

  rollUpgrades(): Upgrade[] {
    const pool = UPGRADES.filter((u) => (this.upLv[u.id] ?? 0) < u.max);
    const out: Upgrade[] = [];
    while (out.length < 3 && pool.length) {
      const i = Math.floor(Math.random() * pool.length);
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  applyUpgrade(u: Upgrade) {
    this.upLv[u.id] = (this.upLv[u.id] ?? 0) + 1;
    const before = this.mods.maxHp;
    if (this.player.mut) this.player.mut.aside(() => u.apply(this.mods));
    else u.apply(this.mods);
    if (this.mods.maxHp > before) this.player.hp = Math.min(this.mods.maxHp, this.player.hp + (this.mods.maxHp - before) + 15);
    if (u.id === 'mg') this.player.gun.ammo = this.player.gun.magSize();
    this.choosing = false;
    this.pending--;
  }

  /** the player's own list chose this one */
  autoUpgrade(u: Upgrade) {
    this.applyUpgrade(u);
    this.taken.unshift({ u, lv: this.upLv[u.id], at: this.clock });
    this.taken.length = Math.min(this.taken.length, 3);
    sfx.cue('pick_up');
  }

  // ---------------- spawning ----------------
  private spawnPos(): [number, number] {
    const a = rand(0, TAU);
    const R = Math.hypot(this.g.w / 2, this.g.h / 2) + 18;
    return [this.player.x + Math.cos(a) * R, this.player.y + Math.sin(a) * R];
  }

  scale() {
    const t = this.time;
    return 1 + t / 95 + Math.max(0, t - 300) / 70;
  }

  spawn(type: EType, elite = false, x?: number, y?: number) {
    const [sx, sy] = x === undefined ? this.spawnPos() : [x, y!];
    const e = new Enemy(type, sx, sy, this.scale() * this.world.hp, elite, raised(this.world, type));
    this.enemies.push(e);
    return e;
  }

  /** a boss enters */
  private bring(B: WorldDef['bosses'][number], last: boolean, hp: number, dmg?: number) {
    if (isDuelist(B.type)) {
      // the ground is cleared for the two of them
      for (const o of this.enemies) if (!o.boss) { o.dead = true; this.fx.sparks(o.x, o.y, 0, Math.PI, 5, 90, 0xffffff, 0xbcd4ff, 0.3); }
      this.clearSky();
    }
    const e = (this.boss = isLast(B.type) ? this.spawn(B.type, false, this.player.x, this.player.y - (B.type === 'origin' ? 58 : 74)) : isDuelist(B.type) ? this.spawn(B.type, false, this.player.x, this.player.y - 62) : this.spawn(B.type));
    e.hp = e.max = hp * (1 + this.level * 0.03);
    if (dmg) e.dmg = dmg;
    if (this.drill) {
      this.drill.since = this.time;
      if (this.drill.half) e.hp *= 0.5;
    }
    if (isLast(B.type)) this.finale?.open(e);
    else {
      this.hooks?.banner(last ? '최종 보스' : '보스 출현', B.name, B.color);
      sfx.bossAppear(B.type);
    }
  }
  /** fourteen at once, from every side */
  private surround(kinds: EType[]) {
    const m = 14, R = 150;
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU;
      this.spawn(kinds[i % 3 === 0 ? 1 : 0], false, this.player.x + Math.cos(a) * R, this.player.y + Math.sin(a) * R);
    }
    this.hooks?.banner('포위', '사방에서 몰려옵니다', '#ff8a5a');
  }

  private director(dt: number) {
    const t = this.time;
    const W = this.world;
    if (this.halls) {
      const alone = !!this.drill?.alone;
      if (this.boss?.scene()) return;
      this.halls.step(dt, {
        cubes: [this.player],
        boss: this.boss,
        foes: alone ? 1e9 : this.enemies.length,
        cap: crowdCap(W, t, this.boss?.type),
        rate: (0.75 + t / 50) * thin(W, this.boss?.type),
        spawn: (k, elite) => void (!alone && this.spawn(k, elite)),
        surround: (k) => void (!alone && this.surround(k)),
        bring: (i, hp, dmg) => this.bring(W.bosses[i], i === 3, hp, dmg),
        clear: () => {
          for (const e of this.enemies) if (!e.boss) e.dead = true;
          this.clearSky();
        },
      });
      return;
    }
    if (this.climb) {
      const alone = !!this.drill?.alone;
      if (this.boss?.scene()) return;
      this.climb.step(dt, {
        cubes: [this.player],
        boss: this.boss,
        foes: alone ? 1e9 : this.enemies.length,
        cap: crowdCap(W, t, this.boss?.type),
        rate: (0.75 + t / 50) * thin(W, this.boss?.type),
        kills: this.kills,
        surround: (k) => void (!alone && this.surround(k)),
        spawn: (k, elite, x, y) => this.spawn(k, elite, x, y),
        bring: (i, hp, dmg) => this.bring(W.bosses[i], i === W.bosses.length - 1, hp, dmg),
        clear: () => {
          for (const e of this.enemies) if (!e.boss) e.dead = true;
          this.clearSky();
        },
      });
      return;
    }
    const n = fallen(this.bossDone), B = W.bosses[n];
    this.bossRest -= dt;
    if (!this.boss && B && t >= B.at && this.bossRest <= 0) {
      const last = n === W.bosses.length - 1;
      // the last one is born a little ahead of the player, out of the seal
      this.bring(B, last, B.hp, B.dmg);
    }
    if (this.boss?.scene() || this.drill?.alone) return;
    if (oneOnOne(W, this.boss?.type)) return;
    if (isLast(this.boss?.type)) this.swarms = [];
    if (this.swarms.length && t >= this.swarms[0]) {
      this.swarms.shift();
      this.surround(swarmOf(W, n));
    }
    this.eliteT -= dt;
    if (this.eliteT <= 0 && !isLast(this.boss?.type)) {
      this.eliteT = W.toTheEnd || W.busy ? rand(26, 36) : rand(50, 70);
      const types: EType[] = W.elites(t, n);
      this.spawn(types[Math.floor(Math.random() * types.length)], true);
    }
    const alive = this.enemies.length;
    const cap = isLast(this.boss?.type) ? 16 : crowdCap(W, t, this.boss?.type);
    if (alive > cap) return;
    const rate = (0.75 + t / 50) * thin(W, this.boss?.type);
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      this.spawn(pickFoe(W, t, n));
    }
  }

  // ---------------- lobby demo ----------------
  private setupDemo() {
    // targets stand to the cube's left and right, in the band between the logo and the menu
    for (const [x, y] of [[-74, -10], [74, -10], [-118, 6], [118, 6]]) this.spawn('dummy', false, x, y);
    for (const e of this.enemies) e.spawnT = 0;
  }

  private demoUpdate(dt: number) {
    const p = this.player;
    this.demoT -= dt;
    this.demoShotT -= dt;
    p.x = 0;
    p.y = 0;
    p.vx = p.vy = 0;
    // a stray bullet comes in every so often so the parry can be shown off
    if (this.demoShotT <= 0) {
      this.demoShotT = rand(2.2, 3.4);
      const a = rand(0, TAU);
      const R = 150;
      const sp = 110;
      this.enemyShot(Math.cos(a) * R, Math.sin(a) * R, -Math.cos(a) * sp, -Math.sin(a) * sp, 8, 2.5, 0xb36cff);
    }
    // the gun keeps firing on its own; the blade is yours: Space / click slashes toward the mouse
    // (or the incoming bullet when the mouse is idle), so the parry has to be timed by hand
    p.slashWait -= dt;
    if (this.input?.take('slash')) p.slashWait = 0.24;
    if (this.input && p.slashWait > 0) {
      let a = p.gun.aim;
      if (this.input.mouseAiming()) {
        const [wx, wy] = this.mouseWorld();
        a = Math.atan2(wy - p.y, wx - p.x);
      } else a = this.threatAngle(p.x, p.y, p.gun.aim);
      p.swordAim = a;
      if (p.autoAttack(a)) p.slashWait = 0;
    }
    // skills can be tried on the lobby dummies too, on a short leash
    for (let i = 0; i < 2; i++) if (this.input?.take(i ? 'skill2' : 'skill1')) this.demoCast(i);
  }

  demoCast(i: number) {
    const j = this.player.job;
    if (!j.ready(0) || !j.ready(1)) return;
    if (!j.souls) j.souls = 8;
    j.cast(i, this.player.gun.aim);
    j.cds = [1.6, 1.6];
  }

  // ---------------- main update ----------------
  update(realDt: number) {
    this.clock += realDt;
    // flashes and tints always fade in real time
    this.g.flash = Math.max(0, this.g.flash - realDt * 3.5);
    this.g.hurt = Math.max(0, this.g.hurt - realDt * 2.2);
    this.g.mono = Math.max(0, this.g.mono - realDt * 2.5);
    const rest = Math.exp(-realDt * 0.6);
    this.worn.shake *= rest;
    this.worn.stop *= rest;
    this.worn.kick *= rest;
    this.shakeAmp *= Math.exp(-realDt * 9);
    const sa = this.shakeAmp;
    this.shakeX = (Math.random() * 2 - 1) * sa;
    this.shakeY = (Math.random() * 2 - 1) * sa;
    const kd = Math.exp(-realDt * 16);
    this.kickX *= kd;
    this.kickY *= kd;
    // a co-op level-up does not pause a world that the other player is still in
    if (this.choosing && !this.coop) return;
    if (this.freeze > 0) {
      // hit-stop: the whole world holds still for a beat
      this.freeze -= realDt;
      return;
    }
    let dt = Math.min(realDt, 1 / 30);
    if (this.slow > 0) {
      this.slow -= realDt;
      dt *= this.slowScale;
    }
    // fixed substeps keep collisions honest at low frame rates
    const steps = Math.ceil(dt / (1 / 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.step(h);
      if (this.freeze > 0 || (this.choosing && !this.coop)) break;
    }
    if (this.over) {
      this.overT -= realDt;
      if (this.overT <= 0 && !this.resultSent) {
        this.resultSent = true;
        this.hooks?.over({ won: this.won, time: this.time, kills: this.kills, level: this.level, gold: this.gold, parries: this.parries, perfects: this.perfects, world: this.world.id, tier: this.world.tier, candy: this.candy });
      }
    }
  }

  private step(dt: number) {
    const p = this.player;
    if (!this.over) this.time += dt;
    if (this.demo) this.demoUpdate(dt);
    else if (this.coop) this.coop.step(dt);
    else if (this.tutorial) this.tutorial.update(dt);
    else if (!this.over && this.timeStop <= 0) this.director(dt);
    this.timeStop -= dt;
    const held = this.timeStop > 0;
    // the staging of the last world: while it holds the stage nobody moves and nobody is hurt
    this.finale?.update(dt);
    if (this.world.id === EVENT_WORLD) for (const e of this.enemies) if (!e.dead) yuleShow(this, e);
    if (this.world.id > 10) for (const e of this.enemies) if (!e.dead) isArcade(e.type) ? arcadeShow(this, e) : isMazer(e.type) ? mazeShow(this, e) : isPinball(e.type) ? pinShow(this, e) : isHeaven(e.type) && heavenShow(this, e);
    const still = this.finale?.holding() ?? false;
    if (this.finale?.scene()) p.inv = Math.max(p.inv, 0.3);
    if (still) this.input?.clearPresses();
    p.update(dt, this.demo || still ? null : this.input, this.clock);

    // enemies (in co-op they are puppets of the room's: only their looks are animated here)
    if (this.coop) {
      for (const e of this.enemies) if (!e.dead) e.puppetTick(dt);
    } else {
      for (const e of this.enemies)
        if (!e.dead && !held) {
          this.shooter = e;
          e.update(this, dt);
        }
      this.shooter = null;
      if (held) for (const e of this.enemies) e.flash -= dt;
      this.separate();
      this.enemies = this.enemies.filter((e) => !e.dead && (e.boss || Math.hypot(e.x - p.x, e.y - p.y) < 700));
    }

    // shots
    for (const s of this.shots) {
      // stopped time holds everything hostile where it is
      if (held && !s.friendly) continue;
      if (s.lob) {
        const L = s.lob;
        L.t += dt;
        const k = Math.min(1, L.t / L.dur);
        s.x = L.sx + (L.tx - L.sx) * k;
        s.y = L.sy + (L.ty - L.sy) * k;
        L.z = Math.sin(k * Math.PI) * 60;
        if (fuelOf(s.c) === Fuel.Fire && Math.random() < 0.5) this.fx.flame(s.x, s.y - L.z, rand(-6, 6), rand(-6, 6), rand(0.25, 0.4), rand(3, 4.4), Fuel.Fire, { heat: 1.2 });
        if (Math.random() < 0.4) this.fx.spawn(PK.Ember, s.x, s.y - L.z, rand(-8, 8), rand(-8, 8), 0.3, s.c, { c2: 0xffe080 });
        if (k >= 1) {
          s.life = 0;
          this.burst(s);
        }
        continue;
      }
      if (s.kind === 'star') {
        // the burst brakes first, then the shard turns on its quarry
        const age = 1.4 - s.life;
        if (age < 0.16) {
          s.vx *= Math.exp(-dt * 9);
          s.vy *= Math.exp(-dt * 9);
        } else if (s.home && !s.home.dead) {
          const dx = s.home.x - s.x, dy = s.home.y - s.y, d = Math.hypot(dx, dy) || 1;
          s.vx += ((dx / d) * 260 - s.vx) * Math.min(1, dt * 7);
          s.vy += ((dy / d) * 260 - s.vy) * Math.min(1, dt * 7);
        }
        if (Math.random() < 0.6) this.fx.spawn(PK.Star, s.x, s.y, rand(-10, 10), rand(-10, 10), rand(0.15, 0.3), s.c, { s: rand(1, 2) });
      } else if (s.friendly && s.home) {
        const h = s.home;
        if (h.dead) s.home = undefined;
        else {
          const dx = h.x - s.x, dy = h.y - s.y, d = Math.hypot(dx, dy) || 1;
          const sp = Math.hypot(s.vx, s.vy) || 300;
          s.vx += ((dx / d) * sp - s.vx) * Math.min(1, dt * 9);
          s.vy += ((dy / d) * sp - s.vy) * Math.min(1, dt * 9);
        }
      }
      if (s.boom) {
        const B = s.boom;
        B.spin += dt * 24;
        if (!s.friendly) {
          if (!B.back) {
            // braking on the way out
            const sp = Math.hypot(s.vx, s.vy);
            const ns = sp - 150 * dt;
            if (ns <= 15) B.back = true;
            else {
              s.vx *= ns / sp;
              s.vy *= ns / sp;
            }
          } else if (!B.owner.dead) {
            // homing back to the thrower
            const dx = B.owner.x - s.x, dy = B.owner.y - s.y, d = Math.hypot(dx, dy) || 1;
            s.vx += ((dx / d) * 185 - s.vx) * Math.min(1, dt * 4);
            s.vy += ((dy / d) * 185 - s.vy) * Math.min(1, dt * 4);
            if (d < B.owner.r + 4) {
              s.life = 0;
              B.owner.sawOut = 0;
              B.owner.cd = Math.max(B.owner.cd, rand(1.2, 2));
              this.fx.sparks(s.x, s.y, Math.atan2(s.vy, s.vx), 0.8, 4, 80, s.c, 0xffffff, 0.15);
              continue;
            }
          }
          if (Math.random() < 0.3) this.fx.spawn(PK.Ember, s.x, s.y, rand(-20, 20), rand(-20, 20), 0.2, 0xffd080, { c2: 0xffffff });
        }
      }
      s.px = s.x;
      s.py = s.y;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      // what a foe has sent off flies on until it is out of sight, however slow it is
      if (!s.friendly && s.life <= 0 && Math.abs(s.x - this.camX) < this.g.w / 2 + 14 && Math.abs(s.y - this.camY) < this.g.h / 2 + 14) s.life = 0.01;
      if (!s.friendly) {
        if (Math.hypot(s.x - p.x, s.y - p.y) < s.r + (p.mut?.girth ?? 5)) {
          const a = Math.atan2(s.y - p.y, s.x - p.x);
          if (p.sword.guards(a)) this.reflect(s, p.sword.perfect());
          else if (p.inv <= 0 && !p.dead) {
            if (this.demo) this.fx.sparks(s.x, s.y, a, 0.8, 5, 90, s.c, 0xffffff, 0.2);
            this.hurtPlayer(s.dmg, a);
            s.life = 0;
            if (this.coop && s.sid) this.coop.shotHit(s.sid);
          }
        }
      } else {
        for (const e of this.enemies) {
          if (e.dead || s.hit!.has(e)) continue;
          if (Math.hypot(e.x - s.x, e.y - s.y) < e.r + s.r + 1) {
            s.hit!.add(e);
            if (s.puppet) {
              // a teammate's reflected shot: their screen deals the damage
              this.fx.sparks(s.x, s.y, Math.atan2(s.vy, s.vx) + Math.PI, 0.8, 5, 140, s.c, 0xffffff, 0.2);
              s.life = 0;
              break;
            }
            this.damageEnemy(e, s.dmg, s.vx * 0.5, s.vy * 0.5, true, 'shot');
            this.fx.sparks(s.x, s.y, Math.atan2(s.vy, s.vx) + Math.PI, 0.8, 5, 140, s.c, 0xffffff, 0.2);
            if (s.pierce-- <= 0) {
              s.life = 0;
              break;
            }
          }
        }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
    if (!held) {
      this.updateWaves(dt);
      updateZones(this, dt);
    }
    this.updateRifts(dt);
    this.arms.update(dt);
    this.awake.update(dt);
    this.drainLeft = Math.min(4, this.drainLeft + dt * 5);

    // drops
    const mag = this.mods.magnet;
    for (const d of this.drops) {
      d.t += dt;
      const dx = p.x - d.x, dy = p.y - d.y, dist = Math.hypot(dx, dy);
      if (!d.pull && (dist < mag || (d.kind === 'candy' && d.t > 0.7) || (this.over && this.won))) d.pull = true;
      if (d.pull && d.t > 0.25) {
        const sp = 140 + d.t * 120;
        d.vx += ((dx / dist) * sp - d.vx) * Math.min(1, dt * 10);
        d.vy += ((dy / dist) * sp - d.vy) * Math.min(1, dt * 10);
      } else {
        d.vx *= Math.exp(-dt * 5);
        d.vy *= Math.exp(-dt * 5);
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (dist < 7 && d.t > 0.25) {
        d.t = -1;
        if (d.kind === 'xp') {
          this.gainXp(d.v);
          sfx.gem();
        } else if (d.kind === 'gold') {
          this.gold += Math.max(1, Math.round(d.v * this.mods.goldMul));
          sfx.coin();
        } else if (d.kind === 'candy') {
          this.candy += d.v;
          this.fx.pop(p.x, p.y - 14, `사탕 +${d.v}`, '#ff9a9a', 1);
          this.fx.sparks(p.x, p.y - 4, -Math.PI / 2, 1.2, 5, 90, 0xff5a5a, 0xffffff, 0.3);
          sfx.cue('candy');
        } else {
          p.hp = Math.min(this.mods.maxHp, p.hp + d.v);
          this.fx.pop(p.x, p.y - 12, '+' + d.v, '#6aff9a', 1.2);
          sfx.heal();
        }
      }
    }
    this.drops = this.drops.filter((d) => d.t >= 0);

    this.fx.update(dt);

    // camera follows with a little lead toward where the gun points
    const lead = 10;
    // in the tutorial the lesson card sits at the top: frame the player a little lower
    // the great mutants stand beside their games: lean towards them, so that they stay in the picture
    const huge = this.world.mutant && this.boss && !this.boss.dead && Math.hypot(this.boss.x - p.x, this.boss.y - p.y) < 300 ? this.boss : null;
    const tx = p.x + Math.cos(p.gun.aim) * lead + (huge ? clamp((huge.x - p.x) * 0.32, -46, 46) : 0), ty = p.y + Math.sin(p.gun.aim) * lead - (this.tutorial ? 16 : 0) + (huge ? clamp((huge.y - p.y) * 0.32, -26, 26) : 0);
    const look = this.finale?.look();
    this.camX += ((look?.x ?? tx) - this.camX) * Math.min(1, dt * (look ? 3.2 : 7));
    this.camY += ((look?.y ?? ty) - this.camY) * Math.min(1, dt * (look ? 3.2 : 7));
    if (this.demo) {
      this.camX = 0;
      this.camY = 13;
    }

    if (this.mods.head > 0 && this.clock > 1.4) {
      this.mods.head--;
      this.pending++;
    }
    if (this.pending > 0 && !this.choosing && !this.over && !this.demo && !this.finale?.scene()) {
      this.choosing = true;
      sfx.levelUp();
      this.hooks?.levelUp(this.rollUpgrades());
    }
  }

  private updateWaves(dt: number) {
    const p = this.player;
    for (const w of this.waves) {
      // it runs out of strength: slower and thinner towards the end, and harmless once it is only a haze
      w.r += w.v * dt * (0.22 + 0.78 * waveK(w));
      if (w.hit || p.dead || this.over || waveK(w) < 0.3) continue;
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (Math.abs(d - w.r) > 4) continue;
      w.hit = true;
      if (this.hazard(w.dmg, Math.atan2(w.y - p.y, w.x - p.x)) === 'parry') w.cut = Math.atan2(p.y - w.y, p.x - w.x);
    }
    this.waves = this.waves.filter((w) => w.r < w.max);
  }

  /** something that has no body reaches the player from direction `a`: dashed through, parried, or taken */
  hazard(dmg: number, a: number): 'dash' | 'parry' | 'hit' {
    const p = this.player;
    // dashing through it is safe
    if (p.inv > 0) {
      if (p.dashT > 0 || p.dashCd > 0.7) this.dashDodges++;
      return 'dash';
    }
    const s = p.sword;
    if (!s.guards(a)) {
      this.hurtPlayer(dmg, a);
      return 'hit';
    }
    const perfect = s.perfect();
    this.parries++;
    if (perfect) this.perfects++;
    this.parryFx(p.x + Math.cos(a) * 8, p.y + Math.sin(a) * 8, a, perfect);
    s.deflect(a, perfect);
    p.parryJolt(a, perfect, 1.2);
    this.afterParry(perfect, p.x, p.y);
    return 'parry';
  }

  // ---------------- what the last boss asks of its surroundings ----------------
  zone(z: Omit<Zone, 't' | 'hit' | 'cd'>, t = 0) {
    this.zones.push({ ...z, t, hit: false, cd: 0 });
  }
  /** a scene begins: nothing hostile is left in the air */
  clearSky() {
    this.shots = this.shots.filter((s) => s.friendly);
    this.waves = [];
    this.zones = [];
  }
  /** its last scene is over */
  bossFell(e: Enemy) {
    this.kill(e, 0, -1);
  }

  /** soft separation so the horde reads as a crowd, not a blob */
  private separate() {
    const cell = 16;
    const grid = new Map<number, Enemy[]>();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const k = (Math.floor(e.x / cell) & 0xffff) | ((Math.floor(e.y / cell) & 0xffff) << 16);
      let arr = grid.get(k);
      if (!arr) grid.set(k, (arr = []));
      arr.push(e);
    }
    const p = this.player;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const cx = Math.floor(e.x / cell), cy = Math.floor(e.y / cell);
      for (let ox = -1; ox <= 1; ox++)
        for (let oy = -1; oy <= 1; oy++) {
          const arr = grid.get(((cx + ox) & 0xffff) | (((cy + oy) & 0xffff) << 16));
          if (!arr) continue;
          for (const o of arr) {
            if (o.id <= e.id) continue;
            const dx = o.x - e.x, dy = o.y - e.y;
            const rr = e.r + o.r;
            const d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr || d2 === 0) continue;
            const d = Math.sqrt(d2), push = (rr - d) * 0.5;
            const nx = dx / d, ny = dy / d;
            const me = e.spec.mass, mo = o.spec.mass, tot = me + mo;
            e.x -= nx * push * (mo / tot);
            e.y -= ny * push * (mo / tot);
            o.x += nx * push * (me / tot);
            o.y += ny * push * (me / tot);
          }
        }
      // keep bodies off the player (no contact damage, only real attacks hurt)
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy), rr = e.r + 6;
      if (d < rr && d > 0 && e.z < 5 && !p.hopping && !e.strides && !(isDuelist(e.type) && (e.scene() || (e.state === 'strike' && e.pattern === 1)))) {
        const push = rr - d, give = e.anchored ? 0 : 0.7;
        e.x += (dx / d) * push * give;
        e.y += (dy / d) * push * give;
        if (!this.demo) {
          p.x -= (dx / d) * push * (1 - give);
          p.y -= (dy / d) * push * (1 - give);
        }
      }
    }
  }

  // ---------------- render ----------------
  render(ctx: CanvasRenderingContext2D) {
    const g = this.g;
    g.ox = Math.round(g.w / 2 - this.camX + this.shakeX + this.kickX);
    g.oy = Math.round(g.h / 2 - this.camY + this.shakeY + this.kickY);
    g.clear(this.world.id > 10 ? 0x0e1020 : this.world.id === EVENT_WORLD ? 0x1c2438 : this.world.id === 4 ? 0x08070d : this.world.id === 3 ? 0x0c111c : this.world.id === 2 ? 0x120d0b : 0x14121f);
    // from the event's hour on the foes of the other worlds dress up too (its own already are)
    setXmas(isOpen() && this.world.id < EVENT_WORLD);
    this.drawFloor();
    this.fx.drawBack(g);
    this.tutorial?.drawFloor(g, this.clock);
    this.finale?.drawFloor(g);
    // one's own wings, rings and light lie under the warnings, never over them
    this.arms.drawFloor(g);
    this.awake.drawFloor(g);
    drawZones(g, this.zones, this.clock, false, this.player.x, this.player.y);
    this.drawWaves();
    this.drawRifts();
    this.drawLobMarks();
    this.drawDrops();
    for (const m of [...(this.coop?.mates ?? []), this.player]) if (m?.mut) drawPools(g, m.mut, this.clock);
    for (const m of this.coop?.mates ?? []) m?.job.drawFloor(g);
    this.player.job.drawFloor(g);
    this.fx.drawFloorFire(g);
    for (const e of this.enemies) e.drawFloor(g, this.clock);
    const p = this.player;
    // draw back-to-front so overlaps read right; a risen king is so wide that everyone else stands on top of it
    const depth = (e: Enemy) => ((e.stanced || (e.boss && isDuelist(e.type))) && e.z < 12 ? -1e9 : e.y);
    const list = this.enemies.slice().sort((a, b) => depth(a) - depth(b));
    let drawnPlayer = false;
    for (const e of list) {
      if (!drawnPlayer && depth(e) > p.y) {
        if (!p.dead) p.draw(g, this.clock);
        drawnPlayer = true;
      }
      e.draw(g, this.clock);
    }
    if (!drawnPlayer && !p.dead) p.draw(g, this.clock);
    this.coop?.drawMates(g, this.clock);
    setWay(this.player.moveAng);
    drawZones(g, this.zones, this.clock, true, this.player.x, this.player.y);
    this.drawShots();
    this.arms.draw(g);
    this.awake.draw(g);
    for (const m of this.coop?.mates ?? []) m?.job.drawOver(g);
    this.player.job.drawOver(g);
    this.fx.draw(g);
    this.tutorial?.drawOver(g, this.clock);
    this.finale?.drawOver(g);
    this.drawMatePointers();
    this.drawBossPointer();
    g.present(ctx);
  }

  /** screen-edge spot (world coords) toward a world point that is out of view, or null when it's visible.
   *  `margin` counts as visible slack; pads keep the spot clear of the HUD; `bob` pulls it inward. */
  edgeSpot(wx: number, wy: number, margin: number, padX: number, padT: number, padB: number, bob = 0) {
    const g = this.g;
    const sx = wx + g.ox, sy = wy + g.oy;
    if (sx > -margin && sx < g.w + margin && sy > -margin && sy < g.h + margin) return null;
    const cx = g.w / 2, cy = g.h / 2;
    const a = Math.atan2(sy - cy, sx - cx);
    const ca = Math.cos(a), sa = Math.sin(a);
    const kx = (g.w / 2 - padX) / Math.max(1e-3, Math.abs(ca));
    const ky = (sa < 0 ? cy - padT : g.h - padB - cy) / Math.max(1e-3, Math.abs(sa));
    const k = Math.min(kx, ky) - bob;
    return { x: cx + ca * k - g.ox, y: cy + sa * k - g.oy, a, ca, sa };
  }

  /** where the HUD should write each off-screen teammate's name (world coords), filled every frame */
  matePointers: { x: number; y: number; ca: number; sa: number; s: number; down: boolean }[] = [];

  /** a small round badge with a nub on the screen edge for each teammate that is out of view */
  private drawMatePointers() {
    this.matePointers.length = 0;
    const co = this.coop;
    if (!co) return;
    const g = this.g, t = this.clock;
    for (let s = 0; s < co.mates.length; s++) {
      const m = co.mates[s], info = co.mateInfo[s];
      if (!m || !info) continue;
      const hit = this.edgeSpot(m.x, m.y, 4, 24, 34, 44, Math.sin(t * 5 + s) * 1.2);
      if (!hit) continue;
      const { x, y, ca, sa } = hit;
      const down = info.down || !info.online;
      const pulse = down ? 0.5 + 0.5 * Math.sin(t * 10) : 0;
      const col = down ? 0xff8a9a : SEAT_COLORS[s];
      // nub pointing at the teammate
      const nx = x + ca * 4, ny = y + sa * 4;
      const nub = (grow: number) => [
        nx + ca * (4 + grow), ny + sa * (4 + grow),
        nx - sa * (3 + grow), ny + ca * (3 + grow),
        nx + sa * (3 + grow), ny - ca * (3 + grow),
      ];
      g.glow(x, y, 11, col, 0.25 + pulse * 0.3);
      g.poly(nub(1), 0x0b1220);
      g.disc(x, y, 5.5, 0x0b1220);
      g.poly(nub(0), col);
      g.disc(x, y, 4.5, col);
      // a tiny cube in the middle, like the one they play
      g.disc(x, y, 2.2, down ? 0x5a2030 : 0xeaf8ff);
      this.matePointers.push({ x, y, ca, sa, s, down });
    }
  }

  /** a big pulsing arrow on the screen edge pointing at a boss that is out of view */
  private drawBossPointer() {
    const e = this.boss;
    if (!e || e.dead || this.demo || e.scene()) return;
    const g = this.g;
    const m = e.r * 0.6;
    const t = this.clock;
    const hit = this.edgeSpot(e.x, e.y, m, 18, 26, 34, Math.sin(t * 9) * 2.5);
    if (!hit) return;
    const { x: px, y: py, ca, sa } = hit;
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    const col = 0xff4a5a;
    g.glow(px, py, 22, col, 0.35 + pulse * 0.25);
    // outlined chevron, sized like a boss marker
    const chev = (x: number, y: number, sc: number, grow: number) => {
      const L = 11 * sc + grow, W = 8 * sc + grow, B = 5 * sc + grow * 0.6, N = 3 * sc;
      return [
        x + ca * L, y + sa * L,
        x - sa * W - ca * B, y + ca * W - sa * B,
        x - ca * (B - N), y - sa * (B - N),
        x + sa * W - ca * B, y - ca * W - sa * B,
      ];
    };
    // a smaller chevron trailing behind gives the arrow a sense of pull
    const tx = px - ca * 11, ty = py - sa * 11;
    g.poly(chev(tx, ty, 0.62, 1.5), 0x1a0b10);
    g.poly(chev(tx, ty, 0.62, 0), mix(col, 0x3a0a14, 0.45 - pulse * 0.25));
    g.poly(chev(px, py, 1, 1.5), 0x1a0b10);
    g.poly(chev(px, py, 1, 0), mix(col, 0xffffff, pulse * 0.35));
  }

  private drawWaves() {
    const g = this.g;
    for (const w of this.waves) {
      const fade = waveK(w);
      const gap = 0.32;
      const segs: [number, number][] = isNaN(w.cut) ? [[0, TAU]] : [[w.cut + gap, w.cut + TAU - gap]];
      for (const [a0, a1] of segs) {
        g.arc(w.x, w.y, w.r, 1 + 2 * fade, a0, a1, mix(w.c, 0x000000, 0.3), 0.55 * fade);
        g.arc(w.x, w.y, w.r + 1, 1, a0, a1, 0xffe0b0, 0.9 * fade);
        g.arc(w.x, w.y, w.r - 5, 1, a0, a1, w.c, 0.3 * fade);
      }
      // light along the crest
      const n = Math.max(8, Math.floor(w.r / 6));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        if (!isNaN(w.cut) && Math.abs(angDiff(a, w.cut)) < gap) continue;
        g.glow(w.x + Math.cos(a) * w.r, w.y + Math.sin(a) * w.r, 7, w.c, 0.18 * fade);
      }
    }
  }

  private drawRifts() {
    const g = this.g;
    for (const r of this.rifts) {
      const ca = Math.cos(r.a), sa = Math.sin(r.a);
      const h = r.len / 2;
      const x0 = r.x - ca * h, y0 = r.y - sa * h, x1 = r.x + ca * h, y1 = r.y + sa * h;
      if (!r.done) {
        // a hairline crack growing outward from the middle, flickering
        const k = Math.min(1, r.t / 0.16);
        const gx = ca * h * k, gy = sa * h * k;
        g.line(r.x - gx, r.y - gy, r.x + gx, r.y + gy, Math.sin(this.clock * 80) > 0 ? 0xffffff : r.c);
        g.glowLine(r.x - gx, r.y - gy, r.x + gx, r.y + gy, 3, r.c, 0.3 + k * 0.3);
      } else {
        // torn open: a dark gash with a bright rim that closes up again
        const f = 1 - (r.t - 0.16) / 0.26;
        const w = 4 * f;
        g.beam(x0, y0, x1, y1, w + 2, r.c, f);
        g.beam(x0, y0, x1, y1, Math.max(1, w), 0x0a0614, f);
        g.glowLine(x0, y0, x1, y1, 8, r.c, 0.6 * f);
      }
    }
  }

  private drawLobMarks() {
    const g = this.g;
    const blink = Math.sin(this.clock * 30) > 0;
    for (const s of this.shots) {
      if (!s.lob) continue;
      const L = s.lob;
      const k = Math.min(1, L.t / L.dur);
      // a scorched patch under the mark keeps it readable on any ground
      g.disc(L.tx, L.ty, 12, 0x0c0204, 0.62, true);
      g.disc(L.tx, L.ty, 9, 0xff2a20, 0.16 + k * 0.22, true);
      g.ring(L.tx, L.ty, 9 * (1 - k) + 2, 1, 0xffc890, 1);
      g.ring(L.tx, L.ty, 10, 1, k > 0.7 && blink ? 0xfff4dc : 0xff5a44, 1);
      g.ellipse(s.x, s.y + 2, 3 - L.z / 40, 1.2, 0x000000, 0.35, true);
    }
  }

  private drawFloor() {
    const g = this.g;
    // at the event's hour the ground itself turns; the lobby stands in the world that is picked, and in the event's square until then
    const open = isOpen(), id = this.demo && EVENT_ON && !open && this.world.id < 10 ? EVENT_WORLD : floorOf(this.finale instanceof Overtime || this.finale instanceof Castle ? this.finale.stage() : this.world.id), hot = id === 2;
    const ice = id === 3 || id >= EVENT_WORLD, gold = id === 4;
    drawGround(g, id, this.clock, open, this.finale?.mood);
    if (this.demo) {
      // a soft spotlight under the showcase cube
      g.glow(0, 4, 90, hot ? 0xff7a2a : gold ? 0xe0a840 : ice ? 0x5ad0ff : 0x6a5aff, 0.12);
      g.ellipse(0, 9, 34, 9, hot ? 0x4a2a1a : gold ? 0x3a2e1c : ice ? 0x1a3a50 : 0x2a2650, 0.35, true);
    }
    drawAir(g, id, this.clock, this.finale?.mood);
  }

  private drawDrops() {
    const g = this.g;
    for (const d of this.drops) {
      const bob = Math.sin(this.clock * 6 + d.x) * 1;
      if (d.kind === 'xp') {
        const big = d.v >= 5;
        const c = big ? 0x6affd0 : d.v >= 2 ? 0x5ac8ff : 0x7a9aff;
        const s = big ? 3 : 2;
        g.poly([d.x, d.y - s - bob, d.x + s, d.y - bob, d.x, d.y + s - bob, d.x - s, d.y - bob], c);
        g.px(d.x - 0.5, d.y - s * 0.5 - bob, 0xffffff);
        g.glow(d.x, d.y - bob, 6, c, 0.3);
      } else if (d.kind === 'gold') {
        const w = Math.abs(Math.cos(this.clock * 5 + d.x)) * 2 + 0.6;
        g.ellipse(d.x, d.y - bob, w, 2.2, 0xffc23a);
        g.px(d.x, d.y - bob - 1, 0xfff2b0);
        g.glow(d.x, d.y - bob, 6, 0xffc23a, 0.25);
      } else if (d.kind === 'candy') drawCane(g, d.x, d.y - bob, 1, Math.sin(this.clock * 2 + d.x) * 0.25);
      else {
        g.rect(d.x - 1, d.y - 3 - bob, 2, 6, 0xff5a7a);
        g.rect(d.x - 3, d.y - 1 - bob, 6, 2, 0xff5a7a);
        g.glow(d.x, d.y - bob, 9, 0xff5a7a, 0.4);
      }
    }
  }

  private drawShots() {
    const g = this.g;
    for (const s of this.shots) {
      if (s.lob) {
        const y = s.y - s.lob.z;
        g.disc(s.x, y, 3.2, 0x2a1a14);
        g.disc(s.x, y, 2.4, s.c);
        g.disc(s.x - 0.6, y - 0.6, 1, 0xffe0b0);
        g.glow(s.x, y, 10, s.c, 0.5);
        continue;
      }
      if (s.kind === 'crescent') {
        const a = Math.atan2(s.vy, s.vx);
        g.arc(s.x - Math.cos(a) * 4, s.y - Math.sin(a) * 4, 7, 2.5, a - 1.2, a + 1.2, s.c);
        g.arc(s.x - Math.cos(a) * 3, s.y - Math.sin(a) * 3, 7, 1, a - 0.9, a + 0.9, 0xffffff);
        g.glow(s.x, s.y, 16, s.c, 0.5);
        continue;
      }
      if (s.kind === 'star') {
        // a spinning four-point star
        const rot = this.clock * 14 + s.x * 0.1;
        for (let i = 0; i < 4; i++) {
          const a = rot + (i * Math.PI) / 2;
          g.tri(s.x + Math.cos(a) * 5, s.y + Math.sin(a) * 5, s.x + Math.cos(a + 0.8) * 1.6, s.y + Math.sin(a + 0.8) * 1.6, s.x + Math.cos(a - 0.8) * 1.6, s.y + Math.sin(a - 0.8) * 1.6, 0xffffff);
        }
        g.disc(s.x, s.y, 1.6, s.c);
        g.glow(s.x, s.y, 12, s.c, 0.55);
        continue;
      }
      if (s.kind === 'saw') {
        // a motion streak behind, then the toothed disc
        const sp = Math.hypot(s.vx, s.vy) || 1;
        g.line(s.x - (s.vx / sp) * 7, s.y - (s.vy / sp) * 7, s.x, s.y, s.c, 0.5);
        if (s.owner?.type === 'cane') drawCane(g, s.x, s.y, 0.95, s.boom ? s.boom.spin * 0.7 : this.clock * 16);
        else drawSaw(g, s.x, s.y, 4.4, s.boom ? s.boom.spin : this.clock * 24, s.friendly ? 0xffe46a : 0xd8dce4, s.c);
        g.glow(s.x, s.y, 9, s.c, 0.25);
        continue;
      }
      if (s.kind === 'blade') {
        const a = Math.atan2(s.vy, s.vx);
        const ca = Math.cos(a), sa = Math.sin(a);
        const col = s.friendly ? 0xffe46a : 0xf0ecff;
        g.poly([s.x + ca * 4, s.y + sa * 4, s.x - sa * 1.8 - ca * 2, s.y + ca * 1.8 - sa * 2, s.x - ca * 9, s.y - sa * 9, s.x + sa * 1.8 - ca * 2, s.y - ca * 1.8 - sa * 2], col);
        g.glow(s.x, s.y, 12, s.c, 0.5);
        continue;
      }
      const tx = s.x - s.vx * 0.04, ty = s.y - s.vy * 0.04;
      g.line(tx, ty, s.x, s.y, mix(s.c, 0x000000, 0.3));
      g.disc(s.x, s.y, s.r, s.c);
      g.disc(s.x - 0.5, s.y - 0.5, s.r * 0.5, 0xffffff);
      g.glow(s.x, s.y, s.r * 4, s.c, s.friendly ? 0.7 : 0.45);
    }
  }

  /** world -> css pixel position, used by the HUD overlay */
  toScreen(x: number, y: number): [number, number] {
    return [x + this.g.ox, y + this.g.oy];
  }
}

export { angDiff, clamp };
