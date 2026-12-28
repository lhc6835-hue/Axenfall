// Sample-based audio. Sound effects are decoded once into AudioBuffers and played
// through Web Audio; background music streams through <audio> elements so it can
// start before the whole file has downloaded. Credits: public/audio/CREDITS.md.

import { bodyCue, CLIPS, CUES, cutCue, dieCue, GROUP_MAX, gunCue, landCue, swingCue, takesOf, YIELD, type Cue, type Group } from './sounds';

export type SfxName = (typeof CLIPS)[number];
/** menus and the opening moments first, the rest behind them */
const FIRST = ['ui', 'door', 'eq', 'shop', 'start'];
const FILES = [
  ...(Object.keys(CUES) as Cue[]).filter((c) => FIRST.includes(c.split('_')[0])).flatMap(takesOf),
  ...CLIPS,
  ...(Object.keys(CUES) as Cue[]).filter((c) => !FIRST.includes(c.split('_')[0])).flatMap(takesOf),
];
/** more than this at once is noise, not sound */
const VOICES = 22;

export type Track = 'lobby' | 'battle_ruins' | 'boss_goliath' | 'boss_matron' | 'battle_tunnels' | 'boss_karka' | 'boss_moray' | 'battle_ward' | 'boss_serum' | 'boss_omega' | 'battle_core' | 'boss_corium' | 'boss_manus' | 'boss_kardia' | 'battle_meadow' | 'battle_woods' | 'boss_uga' | 'boss_warg' | 'battle_fort' | 'battle_castle' | 'boss_mortis' | 'boss_izak' | 'boss_valzer' | 'boss_durgan' | 'boss_krom' | 'boss_grab' | 'boss_hero' | 'lobby_town' | 'battle_carol' | 'carol_nave' | 'carol_oven' | 'carol_rink' | 'carol_throne' | `carol_${'warden' | 'overlord' | 'golem' | 'duelist' | 'crystal' | 'crown' | 'origin'}` | 'boss_box' | 'boss_bell' | 'boss_tree' | 'battle' | 'boss1' | 'boss2' | 'battle2' | 'boss3' | 'boss4' | 'battle3' | 'boss5' | 'boss6' | 'battle4' | 'boss7' | 'battle_blocks' | 'boss_press' | 'boss_tetra' | 'battle_maze' | 'boss_lock' | 'boss_laby' | 'battle_palace' | 'boss_chrome' | 'boss_jackpot' | 'battle_heaven' | 'boss_porta' | 'boss_aureola' | 'battle_garden' | 'boss_flora' | 'boss_selene' | 'battle_choir' | 'boss_prisma' | 'boss_cantor' | 'battle_duel' | 'boss_rival' | 'boss_seraph' | 'battle_over' | 'boss_zero';

interface PlayOpts {
  vol?: number;
  rate?: number;
  /** random +/- spread applied to rate */
  jitter?: number;
  delay?: number;
  /** minimum ms between two plays of this name */
  gate?: number;
  /** maximum simultaneous voices of this name */
  max?: number;
}

const BASE = 'audio/';

class Sfx {
  ctx: AudioContext | null = null;
  master!: GainNode;
  bufs = new Map<string, AudioBuffer>();
  enabled = true;
  musicOn = true;
  volume = 0.8;
  musicVolume = 0.45;
  private last = new Map<string, number>();
  private voices = new Map<string, number>();
  private loading = false;
  private total = 0;
  private groups = new Map<Group, number>();
  private lastTake = new Map<string, number>();

  // ---- music ----
  private decks: HTMLAudioElement[] = [];
  private live = 0;
  private track: Track | null = null;
  private duck = 1;
  private duckT = 0;
  private fade = 1;

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      this.kickMusic();
      return;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 4;
    comp.attack.value = 0.002;
    comp.release.value = 0.12;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    this.master.connect(comp).connect(this.ctx.destination);
    this.load();
    this.kickMusic();
  }

  private async load() {
    if (this.loading || !this.ctx) return;
    this.loading = true;
    const ctx = this.ctx;
    let next = 0;
    // a few at a time: phones choke on three hundred requests at once
    const worker = async () => {
      while (next < FILES.length) {
        const n = FILES[next++];
        try {
          const r = await fetch(`${BASE}sfx/${n}.mp3`);
          if (r.ok) this.bufs.set(n, await ctx.decodeAudioData(await r.arrayBuffer()));
        } catch {
          /* a missing clip just stays silent */
        }
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.enabled ? this.volume : 0;
  }
  setMusicVolume(v: number) {
    this.musicVolume = Math.max(0, Math.min(1, v));
  }
  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? this.volume : 0;
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    if (!on) for (const d of this.decks) d.pause();
    else this.kickMusic();
  }

  /** a take other than the one heard last */
  private take(key: string, n: number) {
    if (n < 2) return 0;
    const last = this.lastTake.get(key);
    let i = Math.floor(Math.random() * (last === undefined ? n : n - 1));
    if (last !== undefined && i >= last) i++;
    this.lastTake.set(key, i);
    return i;
  }

  private emit(file: string, key: string, group: Group, o: Required<PlayOpts>) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    if (o.gate && now - (this.last.get(key) ?? -1e9) < o.gate) return false;
    if ((this.voices.get(key) ?? 0) >= o.max) return false;
    const inGroup = this.groups.get(group) ?? 0;
    if (inGroup >= GROUP_MAX[group]) return false;
    // when it is crowded only what the player must hear still gets in
    if (this.total >= VOICES && YIELD[group] > 0) return false;
    const buf = this.bufs.get(file);
    if (!buf) return false;
    this.last.set(key, now);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = o.rate * (1 + (Math.random() * 2 - 1) * o.jitter);
    const g = this.ctx.createGain();
    g.gain.value = o.vol / (1 + YIELD[group] * this.total);
    src.connect(g).connect(this.master);
    this.voices.set(key, (this.voices.get(key) ?? 0) + 1);
    this.groups.set(group, inGroup + 1);
    this.total++;
    src.onended = () => {
      this.voices.set(key, Math.max(0, (this.voices.get(key) ?? 1) - 1));
      this.groups.set(group, Math.max(0, (this.groups.get(group) ?? 1) - 1));
      this.total = Math.max(0, this.total - 1);
    };
    src.start(this.ctx.currentTime + o.delay);
    return true;
  }

  /** play a sound by what it is; `vol` and `rate` scale what the table says */
  cue(c: Cue, vol = 1, rate = 1, delay = 0) {
    const [clip, n, group, v, gate, max, jitter] = CUES[c];
    const file = n === 1 ? clip : `${clip}${this.take(clip, n) + 1}`;
    if (this.emit(file, clip, group, { vol: v * vol, rate, jitter, delay, gate, max }) && import.meta.env.DEV) {
      const w = window as any;
      (w.__cues ??= {})[c] = (w.__cues[c] ?? 0) + 1;
    }
  }

  play(name: SfxName | readonly SfxName[], o: PlayOpts = {}, group: Group = 'foley') {
    const list = typeof name === 'string' ? [name] : name;
    this.emit(list[this.take(list[0], list.length)], list[0], group, { vol: 1, rate: 1, jitter: 0.04, delay: 0, gate: 0, max: 6, ...o });
  }

  // ---------------- music ----------------
  music(t: Track | null) {
    if (t === this.track) return;
    this.track = t;
    if (!this.decks.length) {
      for (let i = 0; i < 2; i++) {
        const a = new Audio();
        a.loop = true;
        a.preload = 'auto';
        a.volume = 0;
        this.decks.push(a);
      }
    }
    // crossfade: the old deck fades out in update(), the new one fades in
    this.live = 1 - this.live;
    const d = this.decks[this.live];
    d.pause();
    if (t) {
      d.src = `${BASE}bgm/${t}.mp3`;
      d.currentTime = 0;
      d.volume = 0;
      this.kickMusic();
    }
    this.fade = 0;
  }

  private kickMusic() {
    if (!this.musicOn || !this.track) return;
    const d = this.decks[this.live];
    if (d && d.paused) d.play().catch(() => undefined);
  }

  /** briefly pull the music down under a big hit */
  duckMusic(amount: number, time: number) {
    this.duck = Math.min(this.duck, 1 - amount);
    this.duckT = Math.max(this.duckT, time);
  }

  update(dt: number) {
    if (!this.decks.length) return;
    this.fade = Math.min(1, this.fade + dt / 0.9);
    if (this.duckT > 0) this.duckT -= dt;
    else this.duck = Math.min(1, this.duck + dt * 2.5);
    const v = this.musicOn ? this.musicVolume * this.duck : 0;
    const inD = this.decks[this.live], outD = this.decks[1 - this.live];
    inD.volume = Math.max(0, Math.min(1, v * this.fade));
    outD.volume = Math.max(0, Math.min(1, v * (1 - this.fade)));
    if (this.fade >= 1 && !outD.paused) outD.pause();
  }

  // ---------------- game sounds ----------------
  shot(look: string) {
    this.cue(gunCue(look));
  }
  charge(look: string, vol = 1) {
    this.cue(look === 'nova' ? 'charge_nova' : 'charge_rail', vol);
  }
  /** named reload / action foley */
  foley(n: SfxName, vol = 0.8, rate = 1) {
    this.play(n, { vol, rate, gate: 25, jitter: 0.03 });
  }
  click(pitch = 1) {
    this.play('click', { vol: 0.5, rate: pitch, gate: 25 });
  }
  clack() {
    this.play('slide', { vol: 0.7, gate: 25 });
  }
  shell() {
    this.play(['casing1', 'casing2'], { vol: 0.35, gate: 45, jitter: 0.15, max: 4 });
  }
  spin() {
    this.cue('twirl');
  }
  explode(look: string) {
    if (look === 'flare') this.cue('boom_flare');
    else if (look === 'nova') this.cue('boom_nova');
    else if (look === 'lord') this.cue('boom_lord');
    else if (look === 'origin') this.cue('boom_origin');
    else this.cue('boom_shell');
    this.duckMusic(0.3, 0.15);
  }
  /** `fin`: the last cut of a chain, fuller and a touch lower */
  swing(look: string, fin = false) {
    this.cue(swingCue(look), fin ? 1.2 : 1, fin ? 0.92 : 1);
  }
  sheathe() {
    this.play('sheathe', { vol: 0.32, rate: 1.25 });
    this.play('click', { vol: 0.6, rate: 1.3, delay: 0.06 });
  }
  /** a blade biting: by the blade, then by what it bit */
  slashHit(look: string, heavy = false) {
    this.cue(cutCue(look), heavy ? 1.15 : 1, heavy ? 0.92 : 1);
  }
  land(look: string) {
    this.cue(landCue(look));
  }
  /** what was struck: `cut` when a blade did it and is already heard */
  body(type: string, cut = false) {
    const c = bodyCue(type, cut);
    if (c) this.cue(c);
  }
  kill(type: string, boss: boolean) {
    this.cue(dieCue(type, boss));
    if (boss) this.duckMusic(0.7, 1.4);
  }
  /** `soft`: a reflected bullet, quieter so a volley of them doesn't pile up */
  parry(perfect: boolean, soft = false) {
    // clean blade ring, sat just above the gunshots; PERFECT rings longer rather than brighter
    const g = soft ? 0.6 : 1;
    if (perfect) this.play('parry_perfect', { vol: 0.75 * g, jitter: 0.015, gate: soft ? 110 : 60, max: 2 }, 'self');
    else this.play('parry', { vol: 0.66 * g, jitter: 0.03, gate: soft ? 110 : 60, max: 2 }, 'self');
    this.duckMusic(perfect ? 0.6 : 0.35, perfect ? 0.35 : 0.15);
  }
  reflect() {
    this.play('reflect', { vol: 0.45, gate: 50 });
  }
  hurt() {
    this.play('hurt', { vol: 0.9, gate: 80 }, 'self');
    this.duckMusic(0.3, 0.12);
  }
  gem() {
    this.play(['gem1', 'gem2'], { vol: 0.35, gate: 30, jitter: 0.12, max: 3 }, 'tick');
  }
  coin() {
    this.play('coin', { vol: 0.45, gate: 45, jitter: 0.1, max: 3 }, 'tick');
  }
  levelUp() {
    this.play('levelup', { vol: 0.7, jitter: 0 }, 'big');
  }
  heal() {
    this.play('heal', { vol: 0.6, jitter: 0 }, 'big');
  }
  bossAppear(type: string) {
    const c = `in_${type}` as Cue;
    this.cue(c in CUES ? c : 'in_warden');
    this.duckMusic(0.75, 2.4);
  }
  runStart(world: number) {
    this.cue(world === 44 ? 'start_44' : world === 43 ? 'start_43' : world === 42 ? 'start_42' : world === 41 ? 'start_41' : world === 34 ? 'start_34' : world === 33 ? 'start_33' : world === 32 ? 'start_32' : world === 31 ? 'start_31' : world === 24 ? 'start_24' : world === 23 ? 'start_23' : world === 22 ? 'start_22' : world === 21 ? 'start_21' : world === 14 ? 'start_14' : world === 13 ? 'start_13' : world === 12 ? 'start_12' : world > 10 ? 'start_11' : world === 5 ? 'start_5' : world === 4 ? 'start_4' : world === 3 ? 'start_3' : world === 2 ? 'start_2' : 'start_1');
  }
  ui() {
    this.cue('ui_tap');
  }
  buy() {
    this.play('buy', { vol: 0.7, jitter: 0 }, 'big');
  }
  deny() {
    this.play('deny', { vol: 0.6, jitter: 0, gate: 120 }, 'big');
  }
  victory() {
    this.play('victory', { vol: 0.8, jitter: 0 }, 'big');
  }
  defeat() {
    this.play('defeat', { vol: 0.8, jitter: 0 }, 'big');
  }
}

export const sfx = new Sfx();
