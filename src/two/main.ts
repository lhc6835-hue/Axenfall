// Parry Cube II: a small try-out of one idea. Bat a blow away and its weapon is yours.
import { Input } from '../engine/input';
import { clamp } from '../engine/math';
import { prewarm } from '../game/floor/draw';
import { ARMS, nameOf } from './arms';
import { Auto } from './auto';
import { hud, icon } from './hud';
import { Sound } from './sound';
import { GAUGE } from './team';
import { View } from './view';
import { HARD, World, type Ctl, type Keep } from './world';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage'), canvas = $<HTMLCanvasElement>('world'), over = $<HTMLCanvasElement>('hud'), ui = $('ui'), touch = $('touch');
const ctx = canvas.getContext('2d', { alpha: false })!, octx = over.getContext('2d')!;
const phone = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
const input = new Input(), sound = new Sound(), view = new View(phone);
input.bindStage(stage); input.bindTouch();

// ---------------- what stays ----------------
interface Save { best: number; keep: Keep[]; learned: boolean; from: number }
const load = (): Save => { try { const s = JSON.parse(localStorage.getItem('pc2.save') ?? ''); return { from: s.from || 1, best: s.best | 0, keep: (s.keep as Keep[]).filter((k) => ARMS[k.kind]).slice(0, 4), learned: !!s.learned }; } catch { return { best: 0, keep: [], learned: false, from: 1 }; } };
const save = load(), store = () => localStorage.setItem('pc2.save', JSON.stringify(save));

let mode: 'title' | 'play' | 'over' = 'title', world = demo(), paused = false, auto = new Auto(0.92), k = 3, dead = 0;
function demo() {
  const w = new World([{ kind: 'axe', g: 2, lv: 2 }, { kind: 'gun', g: 2, lv: 2 }, { kind: 'cannon', g: 1, lv: 2 }, { kind: 'twin', g: 1, lv: 2 }, { kind: 'spear', g: 1, lv: 2 }]);
  w.floor = 3; w.need = 999; w.tipT = 0; w.banner = 0; for (const t of ['fuse', 'lost', 'bare', 'mate', 'robot', 'boss']) w.tips.add(t);
  w.team.join(); w.banner = 0; w.sounds = [];
  return w;
}

/** whoever has been high up may skip the first storeys */
function floors() {
  const row = $('from'), list = [1];
  for (let f = 6; f <= save.best - 3; f += 5) list.push(f);
  if (!list.includes(save.from)) save.from = 1;
  if (list.length < 2) return;
  row.innerHTML = '<span>시작할 층</span>';
  for (const f of list.slice(-6)) { const b = document.createElement('button'); b.className = 'pickf' + (f === save.from ? ' on' : ''); b.textContent = `${f}층`; b.onclick = () => { save.from = f; store(); for (const o of Array.from(row.querySelectorAll('button'))) o.classList.toggle('on', o === b); }; row.append(b); }
}
const stars = (g: number) => (g > 1 ? '★'.repeat(g - 1) : '');
function card(b: Keep, cls = '') {
  const c = document.createElement(cls ? 'div' : 'button');
  c.className = 'card ' + cls;
  c.append(icon(b.kind, b.g));
  const n = document.createElement('span'), s = document.createElement('i');
  n.textContent = nameOf(b.kind, b.g); s.textContent = ARMS[b.kind].boss ? '보스 무기' : stars(b.g); c.append(n); if (s.textContent) c.append(s);
  return c;
}
const html = (s: string, open = false) => { ui.innerHTML = s; ui.classList.add('on'); ui.classList.toggle('open', open); document.body.classList.add('menu'); touch.classList.remove('on'); };

function title() {
  mode = 'title'; world = demo(); view.cx = view.cy = 0;
  const keys = phone ? '<span>왼쪽을 밀어 이동</span><span>쳐내기 버튼</span><span>대시 버튼</span>' : '<span><kbd>WASD</kbd> 이동</span><span><kbd>클릭</kbd> 쳐내기</span><span><kbd>Shift</kbd> 대시</span>';
  html(`<div class="box"><div class="top"><h1>PARRY CUBE <em>II</em></h1><p class="sub">적의 공격을 쳐내서 무기를 빼앗고, 내 몸에 붙이세요!</p></div><div class="low"><div class="row" id="kept"></div><div class="row from" id="from"></div><button class="go" id="go">시작</button><div class="keys">${keys}${save.best ? `<span>최고 기록 ${save.best}층</span>` : ''}</div></div></div>`, true);
  for (const b of save.keep) $('kept').append(card(b, 'small'));
  floors(); $('go').onclick = start;
  sound.music('lobby');
}
function start() {
  sound.wake(); sound.play('ui_go', 0.6);
  mode = 'play'; paused = false; dead = 0; world = new World(save.keep, save.learned, save.learned ? save.from : 1); view.cx = view.cy = 0; view.h = 200;
  ui.classList.remove('on'); document.body.classList.remove('menu'); touch.classList.toggle('on', phone);
  input.clearPresses(); sound.music('battle_blocks');
}
function finish() {
  mode = 'over';
  const w = world, record = w.floor > save.best;
  save.best = Math.max(save.best, w.floor); save.learned = true; store();
  // only what is new or better than what I already keep
  const offer = w.best.filter((b) => !save.keep.some((o) => o.kind === b.kind && o.lv >= b.lv)).slice(0, 3);
  html(`<div class="box"><h2>${w.floor}층까지 올라갔습니다!</h2><p class="sub">${record ? '최고 기록입니다! · ' : `최고 기록 ${save.best}층 · `}빼앗은 무기 ${w.steals}개</p>${offer.length ? '<p>하나를 고르면 다음 판부터 계속 가지고 시작합니다</p>' : ''}<div class="row" id="pick"></div><div class="row from" id="from"></div><button class="go" id="go">${offer.length ? '고르지 않고 다시 하기' : '다시 하기'}</button></div>`);
  floors();
  let mine: Keep | null = null;
  const go = $('go');
  for (const b of offer) {
    const c = card(b);
    c.onclick = () => { mine = b; for (const o of Array.from($('pick').children)) o.classList.toggle('on', o === c); go.textContent = `${nameOf(b.kind, b.g)}${ARMS[b.kind].eul} 가지고 다시 하기`; sound.play('eq_gun', 0.5); };
    $('pick').append(c);
  }
  go.onclick = () => {
    if (mine) {
      const same = save.keep.findIndex((o) => o.kind === mine!.kind);
      if (same >= 0) save.keep.splice(same, 1); else if (save.keep.length >= 4) save.keep.sort((a, b) => a.lv - b.lv).shift();
      save.keep.push({ kind: mine.kind, g: mine.g, lv: mine.lv }); store(); sound.play('buy_rare', 0.5);
    }
    start();
  };
}

function hold(yes: boolean) {
  if (yes === paused || mode !== 'play') return;
  paused = yes; sound.hush(yes);
  if (yes) { html('<div class="box"><h2>잠시 멈춤</h2><button class="go" id="go">계속하기</button><div class="row from"><button class="pickf" id="quit">처음으로</button></div></div>'); $('go').onclick = () => hold(false); $('quit').onclick = () => { paused = false; save.best = Math.max(save.best, world.floor); store(); title(); }; }
  else { ui.classList.remove('on'); document.body.classList.remove('menu'); touch.classList.toggle('on', phone); input.clearPresses(); }
}
$('pz').onclick = (e) => { (e.currentTarget as HTMLElement).blur(); hold(true); };
const label = () => { $('snd').textContent = sound.on ? '소리 켜짐' : '소리 꺼짐'; };
$('snd').onclick = (e) => { sound.toggle(); sound.wake(); label(); (e.currentTarget as HTMLElement).blur(); };
label();
for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => sound.wake(), { passive: true });
addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'KeyM') $('snd').click(); if ((e.code === 'Enter' || e.code === 'Space') && mode === 'title') start(); if (paused && (e.code === 'Escape' || e.code === 'KeyP')) { input.clearPresses(); hold(false); } });
// whoever looks away finds the game waiting
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play' && !world.dead) hold(true); if (!paused) sound.hush(document.hidden); });

// ---------------- the loop ----------------
function layout() {
  const vw = innerWidth, vh = innerHeight, g = view.g, s = Math.min(vw / g.w, vh / g.h), dpr = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== g.w || canvas.height !== g.h) { canvas.width = g.w; canvas.height = g.h; }
  const w = Math.round(g.w * s), h = Math.round(g.h * s), W = Math.round(w * dpr), H = Math.round(h * dpr);
  for (const c of [canvas, over]) if (c.style.width !== w + 'px' || c.style.height !== h + 'px') { c.style.width = w + 'px'; c.style.height = h + 'px'; }
  if (over.width !== W || over.height !== H) { over.width = W; over.height = H; }
  k = W / g.w;
}
let last = performance.now();
const cost = { step: 0, draw: 0 };
export function frame(real: number) {
  const w = world;
  let c: Ctl;
  if (mode === 'title') c = auto.ctl(w, real);
  else { const [x, y] = input.move(); c = { x, y, parry: input.take('slash'), dash: input.take('dash'), merge: input.take('skill2') || input.take('skill1') }; }
  const t0 = performance.now();
  if (mode === 'play' && !w.dead && input.take('pause')) hold(!paused);
  if (!paused) w.step(real, c);
  if (mode === 'title') { w.hearts = 3; w.tipT = 0; w.banner = 0; w.words = []; w.kills = 0; if (w.floor > 4) w.floor = 3; }
  for (const [n, v] of w.sounds) if (mode !== 'title') sound.play(n, v);
  w.sounds.length = 0;
  if (mode === 'play') { sound.music(w.boss ? 'boss_tetra' : 'battle_blocks'); touch.classList.toggle('merge', w.team.gauge >= GAUGE && !w.team.robot); if (w.lesson >= 2 && !save.learned) { save.learned = true; store(); } if (w.dead && (dead += real) > 2.1) finish(); }
  view.fit(w, innerWidth / Math.max(1, innerHeight), real);
  const t1 = performance.now();
  view.render(w, paused ? 0 : real);
  layout();
  view.g.present(ctx);
  if (mode === 'title') octx.clearRect(0, 0, over.width, over.height); else hud(octx, w, view, k, phone, save.best, view.time);
  const t2 = performance.now();
  cost.step += (t1 - t0 - cost.step) * 0.05; cost.draw += (t2 - t1 - cost.draw) * 0.05;
}
function loop(now: number) {
  requestAnimationFrame(loop);
  const real = clamp((now - last) / 1000, 0, 1 / 24);
  last = now;
  if (!(window as { __hold?: boolean }).__hold) frame(real);
}
prewarm(view.g, 21);
title();
requestAnimationFrame(loop);
if (import.meta.env.DEV) Object.assign(window, { two: { frame, view, sound, cost, Auto, World, HARD, get world() { return world; }, set world(w: World) { world = w; }, get mode() { return mode; }, set mode(m: 'title' | 'play' | 'over') { mode = m; }, start, finish, save, ui } });
