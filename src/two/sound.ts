// The clips are the first game's; only the few that are needed are fetched.
const FILE: Record<string, string> = { swish: 'sw_spear1', pick: 'eq_gun', hurt: 'hurt' };
const LIST = ['sw_spear1', 'eq_gun', 'hurt', 'parry', 'parry_perfect', 'clip', 'fin_join', 'fin_break', 'break_open', 'awaken_rise', 'awaken_done', 'boom_nova', 'boom_shell2', 'door_open', 'dl_dash', 'dl_slam', 'dl_break', 'dl_rise', 'dl_disarm', 'dl_charge', 'ch_glint', 'cut_heavy1', 'cut_chop1', 'cut_light1', 'gun_pistol', 'gun_smg1', 'gun_cannon', 'gun_laser1', 'die_cube1', 'die_cube2', 'die_cube3', 'levelup', 'start_1', 'defeat', 'victory', 'ui_go', 'ui_tap', 'buy_rare'];
/** clips with a long tail are faded out after this many seconds */
const CUT: Record<string, number> = { fin_join: 1.5, clip: 0.5, dl_break: 1.8, awaken_rise: 1, levelup: 1.4, start_1: 2.2 };

export class Sound {
  on = localStorage.getItem('pc2.mute') !== '1';
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private bufs = new Map<string, AudioBuffer>();
  private song: HTMLAudioElement | null = null;
  private want = '';
  private live = 0;
  /** browsers let sound start only after a press */
  wake() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const lim = this.ctx.createDynamicsCompressor();
      lim.threshold.value = -12; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.12;
      this.out = this.ctx.createGain(); this.out.gain.value = this.on ? 0.75 : 0;
      this.out.connect(lim); lim.connect(this.ctx.destination);
      for (const f of LIST) fetch(`../audio/sfx/${f}.mp3`).then((r) => r.arrayBuffer()).then((b) => this.ctx!.decodeAudioData(b)).then((b) => this.bufs.set(f, b)).catch(() => {});
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.want) this.music(this.want, true);
  }
  play(name: string, v = 1) {
    const f = FILE[name] ?? name, b = this.bufs.get(f), c = this.ctx;
    if (!b || !c || !this.on || c.state !== 'running' || this.live > 26) return;
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime, cut = CUT[f];
    s.buffer = b; s.playbackRate.value = /^(gun|cut|sw|die|ch|clip|eq)/.test(f) ? 0.93 + Math.random() * 0.14 : 1;
    g.gain.value = v; s.connect(g); g.connect(this.out);
    this.live++; s.onended = () => { this.live--; };
    s.start();
    if (cut) { g.gain.setValueAtTime(v, t + cut * 0.6); g.gain.linearRampToValueAtTime(0, t + cut); s.stop(t + cut + 0.02); }
  }
  music(name: string, force = false) {
    if (name === this.want && !force && this.song) return;
    this.want = name;
    if (!this.ctx) return;
    if (this.song?.dataset.n === name) { if (this.song.paused && this.on) void this.song.play().catch(() => {}); return; }
    this.song?.pause();
    const a = new Audio(`../audio/bgm/${name}.mp3`);
    a.loop = true; a.volume = 0.32; a.dataset.n = name; this.song = a;
    if (this.on) void a.play().catch(() => {});
  }
  toggle() {
    this.on = !this.on;
    localStorage.setItem('pc2.mute', this.on ? '0' : '1');
    if (this.ctx) this.out.gain.value = this.on ? 0.75 : 0;
    if (this.on) { this.wake(); void this.song?.play().catch(() => {}); } else this.song?.pause();
  }
  hush(yes: boolean) { if (yes) this.song?.pause(); else if (this.on) void this.song?.play().catch(() => {}); }
}
