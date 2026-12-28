import { isTyping } from '../engine/input';
import { EVENT_ON, EVENT_WORLD, PRIZE, PRIZES, SWAP, TICKET, WRAP, hasWrap, TIERS, odds, clockText, isOpen, mayEnter, prizeStage, untilOpen, type Prize, type PrizeCat } from '../game/xmas';
import { drawPhotos } from '../game/hyeonGun';
import { mountLogo } from './logo';
import { isPicture } from '../game/skinArt';
import { Gfx, Xf } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { BLADE_LEN, MUZZLE, blankPose, drawCube } from '../game/art';
import { giftDesk, mayGift } from './gifts';
import { mountDrill } from './drill';
import { mountChatLine } from './plaza';
import type { DrillPlan } from '../game/drill';
import { ic } from './icons';
import { friends, isAccount, mountFriendLine, profile } from './friends';
import {
  ENHANCE_MAX, GUNS, JOBS, RARITY, RARITY_ORDER, SKINS, SWORDS, UNSOLD, UPGRADES,
  gunById, gunLook, jobById, skinById, swordById, swordLook, type GunDef, type JobDef, type SkinDef, type SwordDef, type Upgrade, type Edge,
} from '../game/data';
import { advance, awaken, buy, canAdvance, catalog, checkTimedRestock, growSkill, hasPath, masteryLv, myJob, persist, priceOf, purchasable, rerollCost, jobSureIn, weightOf, reroll, resetSave, RESTOCK_FIGHT, save, type ShopCat, type Slot, type Spoil, treeReady, regrow } from '../game/save';
import type { RunResult } from '../game/run';
import { drawWorn } from '../game/aura';
import { AWAKEN_COUNT, AWAKEN_LV, awakenCost, awakenOf, gunAt, levelMul, swordAt } from '../game/awaken';
import { drawGunOf, drawSwordOf } from '../game/awakenArt';
import { ADVANCES, jobAt, type Path } from '../game/advance';
import { BRANCHES, TREE, levelIn, lockOf, treeCost, treeSpent, type Branch, type TreeNode } from '../game/tree';
import { ADVANCE_LV, MASTERY_MAX, advanceCost, masteryBonus, masteryOf } from '../game/mastery';
import { hex } from '../engine/math';
import { GUEST_NAME, SEAT_COLORS } from '../net/coop/protocol';
import { LAST_WORLD, worldById } from '../game/worlds';
import { hasBeaten, hasMasterKey, isBuilt, REALMS, realmOf, realmOpen, stageLabel, stageNo, stageOpen, type Realm } from '../game/realms';
import { miniPlanet, mountPlanets, spotOf, type PlanetView } from './planet';
import type { TutView } from '../game/tutorial';
import { AUTO_PRESETS, autoPick, type AutoUp } from '../game/auto';
import { BUILD_MAX, NAME_MAX, type Build, activeBuild, copyBuild, freeName, missing, pathOf, sameBuild, suggest, wear, wornBuild } from '../game/builds';
import { canFullscreen, enterFullscreen, exitFullscreen } from './fullscreen';
import { cloud, errorText, fetchRanking, isFresh, rankingUsable, signIn, signOut, syncNow, type Board, type ConflictChoice, type RankRow, type ScoreResult, type Summary, type SwitchInfo } from '../net/cloud';

export interface AppApi {
  startRun(): void;
  startTutorial(): void;
  coopQuick(): void;
  coopCreate(): void;
  coopJoin(code: string, world?: number): void;
  /** the room being waited in, or '' */
  coopRoom(): string;
  /** ask a friend over, opening a room first if there is none */
  coopInvite(name: string): void;
  coopBot(): void;
  coopCancel(): void;
  coopStart(): void;
  skipTutorial(): void;
  /** straight to one boss; drilling: that is what the run is */
  startDrill(p: DrillPlan): void;
  drilling(): boolean;
  preview(o: { gun?: GunDef; sword?: SwordDef; skin?: SkinDef; job?: JobDef } | null): void;
  /** the showcase cube performs one of its job's skills */
  demoSkill(i: number): void;
  refreshDemo(): void;
  pickWorld(id: number): void;
  /** pay the candy that opens the event's world */
  eventOpen(): boolean;
  eventSwap(): boolean;
  eventWrap(): boolean;
  eventTier(i: number): void;
  setPanelSide(side: 'none' | 'right'): void;
  resume(): void;
  quitRun(): void;
  /** the launch welcome was waved off: don't ask again this session */
  playAsGuest(): void;
}

/** what the job in use took from a run */
export interface Learned { id: string; xp: number; before: ReturnType<typeof masteryOf>; after: ReturnType<typeof masteryOf> }

const root = () => document.getElementById('screens')!;
export const fmt = (n: number) => n.toLocaleString('ko-KR');

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

// ---------------- item previews ----------------
const PV_W = 46, PV_H = 22;
const pvG = new Gfx(PV_W, PV_H);
pvG.vignette = 0;
pvG.buildVignette();
// what a job wears reaches well past the cube, so its picture is bigger
const JOB_W = 48, JOB_H = 46;
const jobG = new Gfx(JOB_W, JOB_H);
jobG.vignette = 0;
jobG.buildVignette();
// an advanced class reaches further still
const ADV_W = 72, ADV_H = 69;
const advG = new Gfx(ADV_W, ADV_H);
advG.vignette = 0;
advG.buildVignette();

type Item = { cat: ShopCat; id: string; awake?: boolean; /** the class a job is shown as */ path?: 0 | Path; /** no card behind it */ bare?: boolean; /** the skin a job is shown in, if not the one worn */ skin?: string };
/** the level this player's copy of a weapon has */
const lvOf = (cat: ShopCat, id: string) => (cat === 'gun' ? save.guns[id] : cat === 'sword' ? save.swords[id] : undefined) ?? 0;
const animated: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; item: Item }[] = [];
// only cards that are actually on screen keep animating
const onScreen = new WeakSet<Element>();
const watcher =
  typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target))))
    : null;

/** the card canvas is written straight with putImageData (a CPU-side canvas, no GPU round trip per card) */
function cardCtx(c: HTMLCanvasElement) {
  return c.getContext('2d', { willReadFrequently: true })!;
}

const photoCtx = Object.assign(document.createElement('canvas'), { width: PV_W, height: PV_H }).getContext('2d')!;

function paintPreview(ctx: CanvasRenderingContext2D, item: Item, time: number) {
  const g = item.cat === 'job' ? (item.path ? advG : jobG) : pvG;
  g.ox = 0;
  g.oy = 0;
  g.clear(item.bare ? 0 : 0x15121f);
  if (!item.bare) for (let x = 0; x < g.w; x += 4) g.rect(x, g.h - 3, 2, 1, 0x1f1a2e);
  if (item.cat === 'gun') {
    const def = gunAt(gunById(item.id), item.awake ? AWAKEN_LV : 0);
    const look = gunLook(def);
    const L = MUZZLE[look][0] + (item.awake ? 2 : 0);
    const x = new Xf(g, PV_W / 2 - L / 2 + (look === 'hyeon' ? 4 : 3), PV_H / 2 + (look === 'hyeon' ? 7 : 3), 0, 1);
    drawGunOf(x, def, blankPose(), time);
  } else if (item.cat === 'sword') {
    const def = swordAt(swordById(item.id), item.awake ? AWAKEN_LV : 0);
    const k = swordLook(def);
    const L = BLADE_LEN[k];
    // long polearms sit diagonally so the whole weapon fits the card
    const diag = k === 'spear' || k === 'twinblade' || k === 'nodachi' || k === 'halberd' || k === 'flamberge' || k === 'hammer' || k === 'rimespear' || k === 'thunder' || k === 'lordblade';
    const ang = k === 'scythe' || k === 'glaive' ? 0.35 : diag ? -0.4 : -0.25;
    const cx =
      k === 'rimespear' ? PV_W / 2 - 7
      : k === 'thunder' ? PV_W / 2
      : k === 'lordblade' ? PV_W / 2 - 10
      : k === 'spear' || k === 'halberd' ? PV_W / 2 - 5
      : k === 'twinblade' ? PV_W / 2
      : k === 'nodachi' || k === 'flamberge' ? PV_W / 2 - 9
      : k === 'hammer' ? PV_W / 2 - 7
      : k === 'glaive' ? PV_W / 2 - 3
      : PV_W / 2 - L / 2 + 1;
    const x = new Xf(g, cx, PV_H / 2 + (diag ? 1 : 0), ang, 1);
    drawSwordOf(x, def, time);
  } else if (item.cat === 'job') {
    const def = jobAt(jobById(item.id), item.path ?? 0), x = g.w / 2, y = g.h / 2 + (item.path ? 4 : 1);
    g.glow(x, y, 30, def.a, 0.16);
    const ang = Math.sin(time * 1.5) * 0.06;
    const pose = { ang, sx: 1, sy: 1, face: 1, vx: 30, vy: 0, ph: time * 4, wing: 0.9, rage: 0.4 };
    drawWorn(g, def, x, y, time, true, pose, 3);
    drawCube(g, skinById(item.skin ?? save.eq.skin), x, y, 11, ang, time);
    drawWorn(g, def, x, y, time, false, pose);
  } else {
    const def = skinById(item.id);
    drawCube(g, def, PV_W / 2, PV_H / 2, isPicture(def.kind) ? 11 : 12, Math.sin(time * 1.5) * 0.12, time);
  }
  if (ctx.canvas.width > g.w) {
    // a gun with a photograph on it: the pixels are enlarged first, the photograph stays sharp
    const k = ctx.canvas.width / g.w;
    g.present(photoCtx);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(photoCtx.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
    drawPhotos(ctx, g, k);
    return;
  }
  g.present(ctx);
  if (item.bare) {
    // black is empty: what is lit stands alone on the page
    const im = ctx.getImageData(0, 0, g.w, g.h), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const m = Math.max(d[i], d[i + 1], d[i + 2]);
      d[i + 3] = m < 3 ? 0 : Math.min(255, m * 3.2);
    }
    ctx.putImageData(im, 0, 0);
  }
}

export function previewCanvas(item: Item) {
  const job = item.cat === 'job', c = el('canvas', job ? 'pv job' : 'pv');
  c.width = job ? (item.path ? ADV_W : JOB_W) : PV_W;
  c.height = job ? (item.path ? ADV_H : JOB_H) : PV_H;
  const sharp = item.cat === 'gun' && gunLook(gunById(item.id)) === 'hyeon';
  if (sharp) {
    c.width *= 6;
    c.height *= 6;
    c.style.imageRendering = 'auto';
  }
  const ctx = cardCtx(c);
  paintPreview(ctx, item, 0);
  if (item.cat !== 'gun' || item.awake || sharp) {
    animated.push({ canvas: c, ctx, item });
    if (watcher) watcher.observe(c);
    else onScreen.add(c);
  }
  return c;
}

let animT = 0;
let animAcc = 0;
/** card previews are little loops: 15 frames a second is plenty, and only for cards in view */
export function tickPreviews(dt: number) {
  animT += dt;
  animAcc += dt;
  if (animAcc < 1 / 15) return;
  animAcc = 0;
  for (let i = animated.length - 1; i >= 0; i--) {
    const a = animated[i];
    if (!a.canvas.isConnected) {
      watcher?.unobserve(a.canvas);
      animated.splice(i, 1);
    } else if (onScreen.has(a.canvas)) paintPreview(a.ctx, a.item, animT);
  }
}

// ---------------- stat lines ----------------
/** the lines only weapons for the last world have */
const edgeStats = (d: Edge & { poise?: number; mend?: number }) => [
  ...(d.boss ? [['보스', `×${d.boss}`]] : []),
  ...(d.drain ? [['흡혈', `${d.drain * 100}%`]] : []),
  ...(d.mend ? [['패리 회복', `${d.mend}`]] : []),
  ...(d.poise ? [['자세 파괴', `+${d.poise}`]] : []),
];
const WAVE_NAME: Record<string, string> = { rift: '균열', stars: '별 조각', bolt: '벼락', blocks: '블록', moons: '참격', spikes: '얼음 가시', line: '줄 지우기' };
const WAVE_N: Record<string, string> = { stars: '×3', bolt: '×3', moons: '×2' };
function gunStats(d: GunDef, lvl = 0) {
  const dmg = d.dmg * levelMul(lvl);
  return [
    ['피해', d.pellets > 1 ? `${dmg.toFixed(0)}×${d.pellets}` : dmg.toFixed(0)],
    ['연사', `${d.rate}/초`],
    ['탄창', `${d.mag}`],
    ['사거리', `${d.range}`],
    d.pierce > 0 ? ['관통', d.pierce > 100 ? '무한' : `${d.pierce}`] : ['치명', `${Math.round(d.crit * 100)}%`],
    ...(d.splash ? [['폭발', `${d.splash}`]] : []),
    ...(d.bounce ? [['연쇄', `${d.bounce}회`]] : []),
    ...edgeStats(d),
  ];
}
function swordStats(d: SwordDef, lvl = 0) {
  return [
    ['피해', (d.dmg * levelMul(lvl)).toFixed(0)],
    ['사거리', `${d.reach}`],
    ['쿨타임', `${d.cooldown}초`],
    ['패리', `${d.parry.toFixed(2)}초`],
    ...(d.wave ? [[WAVE_NAME[d.waveKind ?? ''] ?? '검기', `${Math.round(d.wave * 100)}%${WAVE_N[d.waveKind ?? ''] ?? ''}`]] : []),
    ...edgeStats(d),
  ];
}
const statHtml = (rows: string[][]) => `<div class="stats">${rows.map(([k, v]) => `<span><i>${k}</i>${v}</span>`).join('')}</div>`;

/** a job's trait and its two skills; the skills are buttons that make the showcase cube perform them */
const jobHtml = (d: JobDef, m = 1) => `<div class="jobinfo" style="--jc:${hex(d.a)}">
  <p class="trait"><b>특성 · ${d.trait.name}</b>${d.trait.desc}</p>
  ${d.skills.map((s, i) => `<button class="sk" data-s="${i}"><i>${s.icon}</i><span><b>${s.name}</b><em>${Math.round(s.cd * m * 10) / 10}초</em><small>${s.desc}</small></span></button>`).join('')}
</div>`;

/** how far along a job is: its level, the bar to the next one, and what the levels have given so far */
function masteryHtml(id: string) {
  const m = masteryOf(save.mastery[id]), b = masteryBonus(m.lv), max = m.lv >= MASTERY_MAX;
  const gains = [b.dmg ? `스킬 피해 +${Math.round(b.dmg * 100)}%` : '', b.cd ? `스킬 쿨타임 -${Math.round(b.cd * 100)}%` : '', b.hp ? `체력 +${b.hp}` : ''].filter(Boolean).join(' · ');
  const n = 20, full = max ? n : Math.floor((m.into / m.need) * n);
  return `<div class="mastery"><b>숙련도 ${m.lv}</b><span class="mbar">${Array.from({ length: n }, (_, i) => `<i${i < full ? ' class="on"' : ''}></i>`).join('')}</span><em>${max ? '최고 단계' : `${fmt(Math.floor(m.into))} / ${fmt(m.need)}`}</em><small>${gains || '전투에 데려가면 오릅니다'}${ADVANCES[id] ? '' : ' · 전직은 준비 중'}</small></div>`;
}

/** who holds a relic: a king of the last world */
const kingName = (i: number) => worldById(LAST_WORLD).bosses[i]?.name ?? '';

function defOf(cat: ShopCat, id: string): GunDef | SwordDef | SkinDef | JobDef {
  return cat === 'job' ? jobById(id) : cat === 'gun' ? gunById(id) : cat === 'sword' ? swordById(id) : skinById(id);
}

/** a window's title bar; `close` puts the way out in the corner, where it can't scroll away */
export const head = (title: string, close = '') => `<header class="wh"><h2>${title}</h2>${close ? `<button class="xbtn" type="button" data-a="${close}" aria-label="닫기">${ic('close')}</button>` : ''}</header>`;

/** the switches and sliders shared by the settings and the pause window */
const soundRows = (more = '') => {
  const one = (k: 'snd' | 'bgm', v: 'sfx' | 'music', icon: string, name: string, on: boolean, vol: number) => `<div class="set">${ic(icon)}<span>${name}</span>
    <button type="button" class="sw${on ? ' on' : ''}" data-a="${k}" aria-label="${name}">${on ? '켜짐' : '꺼짐'}</button>
    <label class="vol"><input type="range" min="0" max="100" step="5" data-v="${v}" value="${vol}" style="--v:${vol}%" aria-label="${name} 크기"><b>${vol}</b></label></div>`;
  return `<div class="set-grid" style="display:grid;gap:8px">${one('snd', 'sfx', 'sound', '효과음', save.sound, Math.round(save.sfxVol * 100))}${one('bgm', 'music', 'music', '배경음', save.music, Math.round(save.musicVol * 100))}</div>
    <div class="set-grid" style="display:grid;gap:8px">${canFullscreen() ? `<div class="set">${ic('full')}<span>전체화면</span><button type="button" class="sw${save.fullscreen ? ' on' : ''}" data-a="fs" aria-label="전체화면">${save.fullscreen ? '자동' : '끔'}</button></div>` : ''}${more}</div>`;
};
/** the four kinds of gear, the same row in the shop and the loadout */
const tabBar = (on: ShopCat) => `<div class="tabs">${([['gun', '총'], ['sword', '검'], ['job', '직업'], ['skin', '스킨']] as const).map(([k, n]) => `<button data-t="${k}" class="${on === k ? 'on' : ''}">${ic(k)}${n}</button>`).join('')}</div>`;

function bindSound(m: HTMLElement) {
  const sw = (a: string, flip: () => boolean, on: string, off: string) => {
    const b = m.querySelector<HTMLElement>(`[data-a=${a}]`);
    if (!b) return;
    b.onclick = () => {
      const v = flip();
      persist();
      b.classList.toggle('on', v);
      b.textContent = v ? on : off;
    };
  };
  sw('snd', () => {
    save.sound = !save.sound;
    sfx.setEnabled(save.sound);
    sfx.cue('ui_toggle');
    return save.sound;
  }, '켜짐', '꺼짐');
  sw('bgm', () => {
    save.music = !save.music;
    sfx.setMusic(save.music);
    sfx.cue('ui_toggle');
    return save.music;
  }, '켜짐', '꺼짐');
  sw('fs', () => {
    save.fullscreen = !save.fullscreen;
    sfx.cue('ui_toggle');
    if (save.fullscreen) enterFullscreen();
    else exitFullscreen();
    return save.fullscreen;
  }, '자동', '끔');
  bindVolume(m);
}

function bindVolume(m: HTMLElement) {
  m.querySelectorAll<HTMLInputElement>('input[data-v]').forEach((inp) => {
    const out = inp.parentElement!.querySelector('b')!;
    inp.oninput = () => {
      const v = Number(inp.value) / 100;
      out.textContent = inp.value;
      inp.style.setProperty('--v', `${inp.value}%`);
      if (inp.dataset.v === 'sfx') {
        save.sfxVol = v;
        sfx.setVolume(v);
      } else {
        save.musicVol = v;
        sfx.setMusicVolume(v);
      }
    };
    // play a sample parry at the new level so the change can be heard
    inp.onchange = () => {
      persist();
      if (inp.dataset.v === 'sfx') sfx.parry(false);
    };
  });
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// =====================================================================
const XC = ['#ff4a4a', '#ffd04a', '#5ae07a', '#5ab8ff', '#ff8ad8'];
/** a string of lamps hung along the top edge, sagging between its nails */
function garland() {
  const N = 48;
  return Array.from({ length: N }, (_, i) => {
    const f = ((i + 0.5) % 8) / 8, sag = Math.round(4 * f * (1 - f) * 7) * 2;
    return `<i style="left:${(((i + 0.5) / N) * 100).toFixed(2)}%;top:${sag}px;--c:${XC[i % 5]};--n:${i % 4}"></i>`;
  }).join('');
}

/** the marks of the stages on their planets, in the colours of their cards */
const PIN: Record<Realm['key'], number[]> = { classic: [0xb8a8ff, 0xff9a50, 0x7fe0ff, 0xffd070], arcade: [0x5ae8ff, 0x7a9aff, 0xff7ac0, 0xff6a6a], heaven: [0xffd890, 0x9ad0ff, 0xffa8c8, 0xffffff], legacy: [0xffe070, 0xb8f070, 0xff9a50, 0xff5a78], ruin: [0xff8aa8, 0x7ae0d8, 0xd8f07a, 0xffb060] };
const stageName = (id: number) => realmOf(id).stages[stageNo(id) - 1].name;
/** the four stages of a world as cards */
function stageCards(r: Realm, at: number) {
  return r.stages.map((s, i) => {
    const built = isBuilt(s.id), open = stageOpen(save, s.id), done = hasBeaten(save, s.id);
    const why = !built ? '곧 열립니다' : done ? '클리어' : open ? worldById(s.id).sub : !realmOpen(save, r) ? '월드 잠김' : `${i}스테이지 클리어 시 해금`;
    return `<button class="world w${s.id}${s.id === at ? ' sel' : ''}${open ? '' : ' locked'}" data-w="${s.id}"${open ? '' : ' disabled'}><i class="wn">STAGE ${i + 1}${built ? `<em class="pay" title="골드 ${worldById(s.id).gold}배"><b class="coin"></b>×${worldById(s.id).gold}</em>` : ' · 준비 중'}</i><b>${s.name}</b><small>${why}</small>${!open ? (built ? ic('lock') : '') : done ? ic('check') : ''}</button>`;
  }).join('');
}
function onStage(box: HTMLElement, pick: (id: number) => void) {
  box.querySelectorAll<HTMLButtonElement>('[data-w]').forEach((b) => { b.onclick = () => pick(Number(b.dataset.w)); });
}

export class UI {
  shopTab: ShopCat = 'gun';
  levelKeys: ((e: KeyboardEvent) => void) | null = null;
  private restockTimer = 0;
  current: 'lobby' | 'shop' | 'loadout' | 'chars' | 'none' | 'result' | 'coop' | 'coop-wait' | 'coop-result' = 'none';

  constructor(readonly app: AppApi) {
    // Esc steps back: the window on top first, then the side panel. (In a run Esc is the pause key.)
    addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' || e.repeat) return;
      const top = [...document.querySelectorAll<HTMLElement>('#screens .modal')].pop();
      const out = top ? top.querySelector<HTMLElement>('.xbtn') : document.querySelector<HTMLElement>('.panel [data-a=back]');
      out?.click();
    });
    // so does a click on the shade around a window that can be closed
    root().addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.classList.contains('modal')) t.querySelector<HTMLElement>('.xbtn')?.click();
    });
  }

  clear() {
    root().innerHTML = '';
    if (this.levelKeys) removeEventListener('keydown', this.levelKeys);
    this.levelKeys = null;
    clearInterval(this.restockTimer);
    clearInterval(this.eventTimer);
  }

  goldChip() {
    return `<div class="gold"><b class="coin"></b>${fmt(save.gold)}</div>`;
  }

  // ---------------- lobby ----------------
  lobby() {
    this.clear();
    this.current = 'lobby';
    this.app.preview(null);
    this.app.setPanelSide('none');
    const eq = save.eq;
    const w = el('div', 'lobby');
    const newbie = !save.tutorial && save.runs === 0, worn = activeBuild();
    const tag = (icon: string, c: string, name: string) => `<span class="tag" style="--tc:${c}">${ic(icon)}<span>${name}</span></span>`;
    const dock = (a: string, icon: string, name: string, cls = '') => `<button data-a="${a}"${cls ? ` class="${cls}"` : ''}>${ic(icon)}<span>${name}</span></button>`;
    w.innerHTML = `
      <div class="who">
      <button class="eqline" data-a="loadout2" aria-label="장비 바꾸기">
        ${tag('job', hex(myJob(eq.job).a), myJob(eq.job).name)}
        ${tag('gun', 'var(--gun)', gunAt(gunById(eq.gun), lvOf('gun', eq.gun)).name)}
        ${tag('sword', 'var(--sword)', swordAt(swordById(eq.sword), lvOf('sword', eq.sword)).name)}
        ${tag('skin', 'var(--body)', skinById(eq.skin).name)}
      </button>
      <button class="chline" data-a="chars">${ic('chars')}<span>${worn ? escapeHtml(worn.name) : '내 캐릭터'}</span><em>${save.builds.length ? '바꾸기' : '저장'}</em></button>
      <button class="chline frline" data-a="friends"></button>
      <button data-a="realms"></button>
      <button class="chline" data-a="drill" style="display:none">${ic('sword')}<span>보스 연습</span><em>개발자</em></button>
      </div>
      ${EVENT_ON ? `<div class="xlights" aria-hidden="true">${garland()}</div>` : ''}
      <div class="topbar"><span class="acct-slot"></span>${this.goldChip()}</div>
      <div class="east">${EVENT_ON ? '<button class="xcard" data-a="xmas"></button>' : ''}<button class="chline talkline" data-a="talk"></button></div>
      <div class="title logo">
        <h1 aria-label="PARRY CUBE"></h1>
      </div>
      <div class="deck">
        ${newbie ? '<p class="tut-nudge">처음이라면 <b>튜토리얼</b>부터 해 보세요. 3분이면 패리까지 익힙니다 · 완료 보상 <b class="coin"></b> 300</p>' : ''}
        <div class="worlds"></div>
        <div class="menu">
          <button class="btn primary go-btn" data-a="go">출격</button>
          <button class="btn cyan coop-btn" data-a="coop">${ic('coop')}협동 2~4인</button>
          <nav class="dock">
            ${dock('shop', 'shop', '상점')}${dock('loadout', 'sword', '장비')}${dock('tree', 't_tree', '스킬트리', treeReady() ? 'can' : '')}${dock('auto', 'up', '자동업글', save.auto.on ? 'on' : '')}${dock('rank', 'rank', '랭킹')}${dock('tut', 'help', '튜토리얼', newbie ? 'fresh' : '')}${dock('opt', 'opt', '설정')}
          </nav>
        </div>
        <div class="deck-foot">
          <div class="best">
            <span><i>최고 생존</i>${Math.floor(save.best.time / 60)}:${String(Math.floor(save.best.time % 60)).padStart(2, '0')}</span>
            <span><i>최다 처치</i>${fmt(save.best.kills)}</span>
            <span><i>출격</i>${fmt(save.runs)}회</span>
          </div>
          <div class="help"><span><kbd>WASD</kbd>이동</span><span><kbd>Space</kbd>베기·패리</span><span><kbd>Shift</kbd>대시</span><span><kbd>Q</kbd><kbd>E</kbd>스킬</span><span><kbd>R</kbd>장전</span><span><kbd>Esc</kbd>정지</span></div>
        </div>
      </div>`;
    w.querySelector<HTMLElement>('[data-a=loadout2]')!.onclick = () => { sfx.cue('ui_open'); this.loadout(); };
    w.querySelector<HTMLElement>('[data-a=chars]')!.onclick = () => { sfx.cue('ui_open'); this.characters(); };
    w.querySelector<HTMLElement>('[data-a=go]')!.onclick = () => { sfx.cue('ui_go'); this.app.startRun(); };
    w.querySelector<HTMLElement>('[data-a=tut]')!.onclick = () => { sfx.cue('ui_go'); this.app.startTutorial(); };
    w.querySelector<HTMLElement>('[data-a=coop]')!.onclick = () => { sfx.cue('ui_open'); this.coopMenu(); };
    w.querySelector<HTMLElement>('[data-a=rank]')!.onclick = () => { sfx.cue('ui_open'); this.ranking(this.realm().stages.some((x) => x.id === parseInt(this.rankBoard)) ? this.rankBoard : `${this.realm().stages[0].id}s`); };
    this.stageRow(w.querySelector<HTMLElement>('.worlds')!);
    this.realmLine(w.querySelector<HTMLElement>('[data-a=realms]')!);
    w.querySelector<HTMLElement>('[data-a=shop]')!.onclick = () => { sfx.cue('ui_open'); this.shop(); };
    w.querySelector<HTMLElement>('[data-a=tree]')!.onclick = () => { sfx.cue('ui_open'); this.skillTree(); };
    w.querySelector<HTMLElement>('[data-a=loadout]')!.onclick = () => { sfx.cue('ui_open'); this.loadout(); };
    w.querySelector<HTMLElement>('[data-a=auto]')!.onclick = () => {
      sfx.cue('ui_open');
      this.autoUp(() => {
        w.querySelector('[data-a=auto]')?.classList.toggle('on', save.auto.on);
        // a new list may make this another character, or none
        const b = activeBuild();
        w.querySelector('.chline span')!.textContent = b ? b.name : '내 캐릭터';
      });
    };
    w.querySelector<HTMLElement>('[data-a=opt]')!.onclick = () => { sfx.cue('ui_open'); this.options(); };
    root().appendChild(w);
    mountLogo(w.querySelector<HTMLElement>('.logo h1')!);
    this.mountAccount(w);
    mountDrill(w.querySelector<HTMLElement>('[data-a=drill]')!, this);
    mountChatLine(w.querySelector<HTMLElement>('[data-a=talk]')!, this);
    // the account is known a moment after the lobby stands: more gates may be open then
    let key = hasMasterKey();
    const off = cloud.subscribe(() => {
      if (!w.isConnected) return off();
      if (key === hasMasterKey()) return;
      key = hasMasterKey();
      this.app.pickWorld(save.world);
      this.stageRow(w.querySelector<HTMLElement>('.worlds')!);
      this.realmLine(w.querySelector<HTMLElement>('[data-a=realms]')!);
    });
    mountFriendLine(w.querySelector<HTMLElement>('.frline')!, this);
    const xc = w.querySelector<HTMLElement>('.xcard');
    if (xc) {
      xc.onclick = () => { sfx.cue('ui_open'); this.event(); };
      this.eventCard();
      this.eventTimer = window.setInterval(() => this.eventCard(), 250);
    }
  }

  /** the stage the next run is for; 0 while that is the event's map */
  private picked() {
    return save.world === EVENT_WORLD ? (mayEnter() ? 0 : 1) : stageOpen(save, save.world) ? save.world : 1;
  }
  /** the world whose lobby this is */
  private realm() {
    return realmOf(this.picked() || this.lastStage);
  }
  private lastStage = 1;
  /** the deck's row: the four stages of the world the player is in */
  private stageRow(box: HTMLElement) {
    const at = this.picked();
    if (at) this.lastStage = at;
    box.innerHTML = stageCards(this.realm(), at);
    onStage(box, (id) => {
      if (id === at) return;
      sfx.cue('ui_world');
      this.app.pickWorld(id);
      this.stageRow(box);
      this.eventCard();
    });
  }
  /** the planet this lobby stands on; a click leaves it for the others */
  private realmLine(b: HTMLElement) {
    const r = this.realm(), news = REALMS.some((x) => x !== r && isBuilt(x.stages[0].id) && realmOpen(save, x) && !x.stages.some((s) => hasBeaten(save, s.id)));
    b.className = `realm-btn r-${r.key}`;
    b.innerHTML = `<span class="rp"></span><span class="rt"><b>${r.name}</b><small>월드 선택 ${ic('right')}</small></span>${news ? '<em>NEW</em>' : ''}`;
    b.querySelector('.rp')!.appendChild(miniPlanet(r.key, 34));
    b.onclick = () => { sfx.cue('ui_open'); this.realms(); };
  }
  /** land on a world: its lobby, at the stage played there last or the furthest one open */
  private enter(r: Realm, stage = 0) {
    if (!stage && !r.stages.some((s) => s.id === this.picked())) stage = [...r.stages].reverse().find((s) => stageOpen(save, s.id))?.id ?? 0;
    if (stage && stage !== this.picked()) this.app.pickWorld(stage);
    this.lobby();
  }

  /** the worlds from outside: one planet at a time, or all of them in one list */
  realms(start: Realm = this.realm()) {
    document.querySelector('.modal.realms')?.remove();
    const m = el('div', 'modal realms');
    let i = REALMS.indexOf(start), landing = false;
    m.innerHTML = `<canvas class="sky"></canvas>
      <div class="rtop"><button class="btn back xbtn" data-a="close">${ic('left')}로비</button><h2>월드 선택</h2><button class="btn small" data-a="all">${ic('list')}전체 보기</button></div>
      <button class="rgo prev" data-a="prev" aria-label="이전 월드">${ic('left')}</button><button class="rgo next" data-a="next" aria-label="다음 월드">${ic('right')}</button>
      <div class="rbot"><div class="rname"></div><button class="btn primary" data-a="go"></button></div>`;
    root().appendChild(m);
    // the picture is an extra: names, buttons and the way back work without it
    let view: PlanetView | null = null;
    const noPicture = (e: unknown, what = '행성을 그리지 못했습니다. 월드는 그대로 고를 수 있습니다') => {
      view = null;
      if (m.isConnected && !m.querySelector('.rfail')) m.appendChild(el('p', 'rfail', `<span>${what}</span><small>${escapeHtml(String(e).slice(0, 120))}</small>`));
    };
    const go = m.querySelector<HTMLButtonElement>('[data-a=go]')!;
    const paint = () => {
      const r = REALMS[i], at = this.picked(), open = realmOpen(save, r), built = isBuilt(r.stages[0].id), n = r.stages.filter((s) => hasBeaten(save, s.id)).length;
      m.className = `modal realms r-${r.key}`;
      m.querySelector('.rname')!.innerHTML = `<h3>${open ? '' : ic('lock')}${r.name}</h3><p>${open ? r.sub : `${stageLabel(r.after!)} · ${stageName(r.after!)} 클리어 시 열립니다`}</p><span class="rdots">${REALMS.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span><small>스테이지 ${n} / ${r.stages.length} 클리어</small>`;
      go.disabled = !open || !built;
      go.textContent = !built ? '준비 중' : open ? '입장' : '잠김';
      view?.pins(r.stages.map((s, k) => ({ ...spotOf(k), color: PIN[r.key][k], state: s.id === at ? 'on' : hasBeaten(save, s.id) ? 'done' : stageOpen(save, s.id) ? 'open' : 'shut' })), r.stages.findIndex((s) => s.id === at));
    };
    const step = (way: number) => {
      if (landing) return;
      sfx.cue('ui_tab');
      i = (i + way + REALMS.length) % REALMS.length;
      view?.go(i, way);
      paint();
    };
    // down to the ground: the planet fills the screen, then the lobby stands there
    const land = (stage = 0) => {
      if (landing) return;
      landing = true;
      sfx.cue('ui_go');
      m.classList.add('landing');
      window.setTimeout(() => {
        if (!m.isConnected) return;
        try {
          this.enter(REALMS[i], stage);
        } catch (e) {
          // never leave the player on an empty sky
          landing = false;
          m.classList.remove('landing');
          if (!m.isConnected) root().appendChild(m);
          noPicture(e, '월드에 들어가지 못했습니다. 다시 눌러 보세요');
        }
      }, 520);
    };
    const on = (a: string, f: () => void) => { m.querySelector<HTMLElement>(`[data-a=${a}]`)!.onclick = f; };
    on('close', () => { sfx.cue('ui_close'); this.lobby(); });
    on('prev', () => step(-1));
    on('next', () => step(1));
    on('go', () => land());
    on('all', () => {
      sfx.cue('ui_open');
      this.allStages((r, stage) => {
        const to = REALMS.indexOf(r), way = to > i ? 1 : -1;
        if (to !== i) view?.go((i = to), way);
        paint();
        if (stage) land(stage);
      });
    });
    // arrow keys, and a swipe over the sky
    const key = (e: KeyboardEvent) => {
      if (!m.isConnected) return removeEventListener('keydown', key);
      if (document.querySelector('.modal.all-stages')) return;
      if (e.code === 'ArrowLeft') step(-1);
      if (e.code === 'ArrowRight') step(1);
      if (e.code === 'Enter' && !go.disabled && document.activeElement !== go) land();
    };
    addEventListener('keydown', key);
    let from: number | null = null;
    const sky = m.querySelector('canvas')!;
    sky.onpointerdown = (e) => { from = e.clientX; };
    sky.onpointerup = (e) => {
      if (from !== null && Math.abs(e.clientX - from) > 40) step(e.clientX < from ? 1 : -1);
      from = null;
    };
    paint();
    try {
      view = mountPlanets(sky, i, (n) => !realmOpen(save, REALMS[n]), noPicture);
      paint();
    } catch (e) {
      noPicture(e);
    }
  }

  /** every world with every stage, on one page: a world's name shows its planet, a stage goes straight there */
  private allStages(show: (r: Realm, stage: number) => void) {
    const m = el('div', 'modal all-stages');
    m.innerHTML = `<div class="box wide">${head('모든 월드', 'close')}<div class="rlist"></div></div>`;
    const list = m.querySelector('.rlist')!, at = this.picked();
    for (const r of REALMS) {
      const open = realmOpen(save, r), row = el('section', `rrow r-${r.key}`);
      row.innerHTML = `<button class="rhead"><span class="rp"></span><span><b>${r.name}</b><small>${open ? r.sub : `${stageLabel(r.after!)} 클리어 시 열립니다`}</small></span><em>${r.stages.filter((s) => hasBeaten(save, s.id)).length} / ${r.stages.length}</em></button><div class="worlds">${stageCards(r, at)}</div>`;
      row.querySelector('.rp')!.appendChild(miniPlanet(r.key, 40, open ? 0 : 0.7));
      row.querySelector<HTMLElement>('.rhead')!.onclick = () => { sfx.cue('ui_tab'); m.remove(); show(r, 0); };
      onStage(row, (id) => { m.remove(); show(r, id); });
      list.appendChild(row);
    }
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => { sfx.cue('ui_close'); m.remove(); };
    root().appendChild(m);
  }

  options() {
    const m = el('div', 'modal');
    m.innerHTML = `<div class="box small set-box">
      ${head('설정', 'close')}
      ${soundRows()}
      <button class="btn small danger" data-a="reset">저장 데이터 초기화</button>
      <p class="credits">음악 Komiku, Loyalty Freak Music, TRG Banks, Mystery Mammal, FreePD (CC0) · 총기 녹음 Free Firearm Sound Library (CC0) · 효과음 Kenney, artisticdude, Ben Burnes, Wyzowl, Karoryfer 외 (CC0),
      "Oculus Audio Pack 01" by Oculus VR, LLC (CC BY 4.0)</p>
    </div>`;
    bindSound(m);
    m.querySelector<HTMLElement>('[data-a=reset]')!.onclick = () => {
      sfx.cue('ui_open');
      this.ask('초기화', '골드, 무기, 스킨, 직업, 캐릭터, 기록이 모두 사라지고 되돌릴 수 없습니다. 정말 지울까요?', '모두 지우기', () => {
        resetSave();
        this.app.refreshDemo();
        this.lobby();
      });
    };
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => { sfx.cue('ui_close'); m.remove(); };
    root().appendChild(m);
  }

  /** a yes-or-no question before something that can't be undone */
  private ask(title: string, text: string, yes: string, run: () => void) {
    const m = el('div', 'modal');
    m.innerHTML = `<div class="box small">${head(title, 'close')}<p class="warn-big">${text}</p><div class="btnrow"><button class="btn ghost" data-a="no">취소</button><button class="btn danger" data-a="yes">${yes}</button></div></div>`;
    const shut = () => { sfx.cue('ui_close'); m.remove(); };
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = shut;
    m.querySelector<HTMLElement>('[data-a=no]')!.onclick = shut;
    m.querySelector<HTMLElement>('[data-a=yes]')!.onclick = () => { shut(); run(); };
    root().appendChild(m);
  }

  // ---------------- shop ----------------
  shop(tab: ShopCat = this.shopTab) {
    checkTimedRestock();
    const prev = this.current === 'shop' ? document.querySelector<HTMLElement>('.panel') : null;
    const keepScroll = prev && tab === this.shopTab ? prev.scrollTop : 0;
    const again = this.current === 'shop' && !!document.querySelector('.panel');
    this.clear();
    this.current = 'shop';
    this.shopTab = tab;
    this.app.setPanelSide('right');
    const w = el('div', 'panel-wrap');
    const p = el('div', 'panel');
    const odds = RARITY_ORDER.filter((r) => RARITY[r].weight > 0).map((r) => `<span style="color:${RARITY[r].color}">${RARITY[r].name} ${weightOf(tab, r)}%</span>`).join('');
    const sure = tab === 'job' ? jobSureIn() : 0;
    p.innerHTML = `
      <div class="ptop">
        <div class="phead"><button class="btn back" data-a="back">${ic('left')}로비</button><h2>상점</h2>${this.goldChip()}</div>
        ${tabBar(tab)}
      </div>
      <div class="pfoot">
        <div class="restock"></div>
        <button class="btn small" data-a="reroll">새로고침 <b class="coin"></b>${fmt(rerollCost())}</button>
      </div>
      <div class="grid"></div>
      <div class="odds"><span>입고 확률</span>${odds}</div>
      ${sure ? `<div class="sure">${sure === 1 ? '<b>다음 입고</b>에 새로운 신화나 초월 직업이 반드시 나옵니다' : `<b>${sure}번</b> 안에 새로운 신화나 초월 직업이 반드시 나옵니다`}</div>` : ''}
      <div class="hint">${tab === 'job' ? '카드나 스킬을 누르면 큐브가 직접 보여 줍니다 · 아직 없는 직업이 먼저 들어옵니다' : `카드를 누르면 큐브가 직접 보여 줍니다 · 가진 무기를 또 사면 강화됩니다 (단계마다 피해 +${Math.round(levelMul(1) * 100 - 100)}%, 최대 +${ENHANCE_MAX})`}</div>`;
    const grid = p.querySelector('.grid')!;
    grid.classList.toggle('jobs', tab === 'job');
    const slots: Slot[] = save.shop[tab];
    slots.forEach((slot) => grid.appendChild(this.shopCard(tab, slot)));
    p.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => (b.onclick = () => { sfx.cue('ui_tab'); this.shop(b.dataset.t as ShopCat); }));
    p.querySelector<HTMLElement>('[data-a=back]')!.onclick = () => { sfx.cue('ui_close'); this.lobby(); };
    p.querySelector<HTMLElement>('[data-a=reroll]')!.onclick = () => {
      if (reroll()) {
        sfx.cue('shop_restock');
        this.shop(tab);
      } else {
        sfx.deny();
        this.toast('골드 부족');
      }
    };
    const rs = p.querySelector<HTMLElement>('.restock')!;
    const upd = () => {
      if (checkTimedRestock()) {
        this.shop(this.shopTab);
        return;
      }
      const ms = Math.max(0, save.shop.restockAt - Date.now());
      const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
      const f = Math.ceil(RESTOCK_FIGHT - save.shop.fought);
      rs.innerHTML = `다음 입고까지 <b>${m}:${String(s).padStart(2, '0')}</b> · 전투로는 <b>${Math.floor(f / 60)}:${String(f % 60).padStart(2, '0')}</b>`;
    };
    upd();
    this.restockTimer = window.setInterval(upd, 1000);
    w.appendChild(p);
    root().appendChild(w);
    // redrawn in place (a tab, a purchase, a reroll): no slide-in, and the same tab keeps its scroll
    if (again) p.style.animation = 'none';
    p.scrollTop = keepScroll;
  }

  shopCard(cat: ShopCat, slot: Slot) {
    const def = defOf(cat, slot.id);
    const r = RARITY[def.rarity];
    const card = el('div', `card r-${def.rarity}`);
    card.style.setProperty('--rc', r.color);
    const soldOut = slot.stock <= 0;
    const canBuy = purchasable(cat, slot.id);
    let owned = '';
    if (cat === 'skin' || cat === 'job') owned = (cat === 'job' ? save.jobs : save.skins).includes(slot.id) ? '보유 중' : '';
    else {
      const lv = (cat === 'sword' ? save.swords : save.guns)[slot.id];
      if (lv !== undefined) owned = lv >= AWAKEN_LV ? '각성 완료' : lv >= ENHANCE_MAX ? (awakenOf(slot.id) ? '최대 강화 · 장비에서 각성' : '최대 강화') : `보유 · 강화 +${lv}`;
    }
    if (soldOut) card.classList.add('soldout');
    const hold = cat === 'skin' || cat === 'job' ? (def as SkinDef | JobDef).desc : (def as GunDef | SwordDef).hold;
    const stats = cat === 'gun' ? statHtml(gunStats(def as GunDef)) : cat === 'sword' ? statHtml(swordStats(def as SwordDef)) : cat === 'job' ? jobHtml(def as JobDef) : '';
    card.innerHTML = `
      <div class="rar">${r.name}</div>
      <div class="pvbox"></div>
      <div class="nm">${def.name}</div>
      <div class="hold">${hold}</div>
      ${stats}
      <div class="meta">
        <span class="stock ${soldOut ? 'none' : ''}">${soldOut ? '재고 없음' : `재고 ${slot.stock}/${slot.max}`}</span>
        <span class="own">${owned}</span>
      </div>
      <button class="buy" ${soldOut || !canBuy ? 'disabled' : ''}>${soldOut ? '재고 없음' : !canBuy ? owned.split(' · ')[0] : `<b class="coin"></b>${fmt(priceOf(cat, slot.id))}${owned && cat !== 'skin' && cat !== 'job' ? ' · 강화' : ''}`}</button>
      ${soldOut ? '<div class="stamp">재고 없음</div>' : ''}`;
    card.querySelector('.pvbox')!.appendChild(previewCanvas({ cat, id: slot.id }));
    card.onclick = (e) => {
      if ((e.target as HTMLElement).closest('.buy')) return;
      const sk = (e.target as HTMLElement).closest<HTMLElement>('[data-s]');
      sfx.ui();
      document.querySelectorAll('.card.sel').forEach((c) => c.classList.remove('sel'));
      card.classList.add('sel');
      this.app.preview(cat === 'gun' ? { gun: def as GunDef } : cat === 'sword' ? { sword: def as SwordDef } : cat === 'job' ? { job: def as JobDef } : { skin: def as SkinDef });
      if (cat === 'job') this.app.demoSkill(Number(sk?.dataset.s ?? 0));
    };
    card.querySelector<HTMLButtonElement>('.buy')!.onclick = () => {
      const res = buy(cat, slot);
      if (res === 'ok') {
        if (['legendary', 'mythic', 'transcendent'].includes(def.rarity)) sfx.cue('buy_rare');
        else sfx.buy();
        // first copy gets equipped right away, which is what people expect
        if (cat === 'gun' && save.guns[slot.id] === 0) save.eq.gun = slot.id;
        if (cat === 'sword' && save.swords[slot.id] === 0) save.eq.sword = slot.id;
        if (cat === 'skin') save.eq.skin = slot.id;
        if (cat === 'job') save.eq.job = slot.id;
        persist();
        this.toast(`${def.name} 구매 완료`);
        this.app.preview(null);
        this.app.refreshDemo();
        this.shop(cat);
      } else {
        sfx.deny();
        this.toast(res === 'gold' ? '골드가 모자랍니다' : res === 'stock' ? '재고가 없습니다' : '지금은 살 수 없습니다');
      }
    };
    return card;
  }

  // ---------------- loadout ----------------
  /** the loadout's open tab, and where each tab's list was scrolled */
  private loTab: ShopCat = 'gun';
  loadout(tab: ShopCat = this.loTab, scroll = 0) {
    const again = this.current === 'loadout' && !!document.querySelector('.panel');
    this.clear();
    this.current = 'loadout';
    this.loTab = tab;
    this.app.preview(null);
    this.app.setPanelSide('right');
    const w = el('div', 'panel-wrap');
    const p = el('div', 'panel');
    p.innerHTML = `
      <div class="ptop">
        <div class="phead"><button class="btn back" data-a="back">${ic('left')}로비</button><h2>장비</h2>${this.goldChip()}</div>
        ${tabBar(tab)}
      </div>
      ${tab === 'gun' || tab === 'sword' ? `<div class="aw-hint"><b>무기 각성</b><span>+5까지 강화하면 새 모습과 힘을 얻습니다. ${AWAKEN_COUNT}종 모두 다릅니다</span></div>` : ''}
      ${tab === 'job' ? `<div class="aw-hint"><b>직업 숙련도</b><span>전투에 데려간 직업이 자랍니다. 숙련도 ${ADVANCE_LV}에 두 갈래 중 하나로 전직합니다</span></div>` : ''}
      <div class="count"><span>보유 <b data-n="${tab}"></b></span><button class="tochar" data-a="tochar">${ic('chars')}캐릭터로 저장</button></div>
      <div class="list" data-c="${tab}"></div><div class="locked-strip" data-l="${tab}"></div>
      <div class="hint">아직 없는 장비는 상점에 입고될 때 살 수 있습니다</div>`;
    p.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => (b.onclick = () => {
      if (b.dataset.t === tab) return;
      sfx.cue('ui_tab');
      this.loadout(b.dataset.t as ShopCat);
    }));
    const fill = (cat: ShopCat) => {
      const list = p.querySelector(`[data-c=${cat}]`)!;
      const ownedIds = cat === 'skin' ? save.skins : cat === 'job' ? save.jobs : Object.keys(cat === 'gun' ? save.guns : save.swords);
      // an admin piece is no secret kept from its owner, and no blank in anyone else's collection
      const all = (cat === 'gun' ? GUNS : cat === 'sword' ? SWORDS : cat === 'job' ? JOBS : SKINS).filter((d) => (d.rarity !== 'admin' && d.rarity !== 'limited') || ownedIds.includes(d.id));
      const eqId = cat === 'gun' ? save.eq.gun : cat === 'sword' ? save.eq.sword : cat === 'job' ? save.eq.job : save.eq.skin;
      const missing = all.filter((d) => !ownedIds.includes(d.id) && !UNSOLD(d.rarity));
      const relics = all.filter((d) => d.rarity === 'relic' && !ownedIds.includes(d.id)) as (GunDef | SwordDef | JobDef)[];
      p.querySelector(`[data-n=${cat}]`)!.textContent = `${all.length - missing.length - relics.length} / ${all.length}`;
      // what isn't owned yet: one small tile each, coloured by rarity
      const strip = p.querySelector<HTMLElement>(`[data-l=${cat}]`)!;
      if (missing.length) {
        const order = [...missing].sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
        strip.innerHTML = `<span class="ls-label">미보유 ${missing.length}</span>${order
          .map((d) => `<i title="${RARITY[d.rarity].name}" style="--rc:${RARITY[d.rarity].color}"></i>`)
          .join('')}`;
      } else strip.remove();
      // relics aren't sold: say who holds each one
      const kings = relics.filter((d) => !d.stage), cabinet = relics.filter((d) => d.stage);
      if (cabinet.length) list.after(el('div', 'relic-strip', `<b>월드 유물</b><small>상점에 없습니다. 월드의 마지막 스테이지를 클리어하면 그 월드의 총, 검, 직업 중 없는 것부터 하나씩 얻습니다</small>${cabinet.map((d) => `<span>${d.name}<em>${stageLabel(d.stage!)}</em></span>`).join('')}`));
      if (kings.length) {
        const box = el('div', 'relic-strip', `<b>유물</b><small>상점에 없습니다. ${stageLabel(LAST_WORLD)} ${worldById(LAST_WORLD).name}의 왕을 쓰러뜨리면 하나씩 얻습니다</small>${kings.map((d) => `<span>${d.name}<em>${kingName((d as GunDef).king!)}</em></span>`).join('')}`);
        list.after(box);
      }
      // the event's three: where they come from, until they are here
      if (EVENT_ON && cat !== 'skin') {
        const st = prizeStage(cat as PrizeCat);
        if (!st) list.after(el('div', 'relic-strip xstrip', `<b>한정</b><small>크리스마스 맵 '성탄 전야' ${cat === 'job' ? '모든 난이도' : cat === 'sword' ? '보통과 어려움' : '어려움'}에서 확률로 얻습니다</small><span>${(cat === 'gun' ? gunById : cat === 'sword' ? swordById : jobById)(PRIZE[cat as PrizeCat]).name}<em>크리스마스</em></span>`));
      }
      if (EVENT_ON && cat === 'skin' && !hasWrap()) list.after(el('div', 'relic-strip xstrip', `<b>한정</b><small>크리스마스 이벤트 창에서 사탕 ${WRAP.candy}개로 바꿉니다</small><span>${skinById(WRAP.id).name}<em>크리스마스</em></span>`));
      for (const d of all) {
        const has = ownedIds.includes(d.id);
        if (!has) continue;
        const lv = cat === 'gun' ? save.guns[d.id] : cat === 'sword' ? save.swords[d.id] : undefined;
        const aw = lv !== undefined && lv >= AWAKEN_LV ? awakenOf(d.id) : undefined, ready = lv === ENHANCE_MAX && !!awakenOf(d.id) && d.rarity !== 'limited';
        const row = el('div', `row r-${d.rarity} ${d.id === eqId ? 'eq' : ''} ${has ? '' : 'locked'}${aw ? ' aw' : ''}`);
        if (aw) row.style.setProperty('--ac', hex(aw.c));
        const jd = cat === 'job' ? myJob(d.id) : null, path = jd?.adv ?? 0;
        if (jd && path) {
          row.classList.add('aw');
          row.style.setProperty('--ac', hex(jd.a));
        }
        const adv = jd && ADVANCES[d.id]?.length === 2 ? `<button class="awbtn${canAdvance(d.id) && !path ? '' : ' calm'}" data-aw>${path ? '갈래' : '전직'}</button>` : '';
        row.innerHTML = `<div class="pvbox"></div><div class="rinfo"><div class="nm"><span class="rr" style="color:${RARITY[d.rarity].color}">${RARITY[d.rarity].name}</span>${aw ? aw.name : jd ? jd.name : d.name}${aw ? ' <em class="awk">각성</em>' : path ? ` <em class="awk">${d.name} 전직</em>` : lv ? ` <em>+${lv}</em>` : ''}</div>
          <div class="hold">${jd ? masteryHtml(d.id) + jobHtml(jd) : cat === 'skin' ? (d as SkinDef).desc : aw ? `<b class="awp">${aw.power}</b> ${aw.desc}` : (d as GunDef | SwordDef).hold}</div></div>
          ${adv || (ready ? '<button class="awbtn" data-aw>각성</button>' : '')}
          <div class="eqmark">${d.id === eqId ? '장착 중' : has ? '장착' : ''}</div>`;
        if (has) row.querySelector('.pvbox')!.appendChild(previewCanvas({ cat, id: d.id, awake: !!aw, path }));
        else row.querySelector('.pvbox')!.innerHTML = '<div class="lockbox">?</div>';
        if (has)
          row.onclick = (e) => {
            if ((e.target as HTMLElement).closest('[data-aw]')) {
              this.loScroll = p.scrollTop;
              sfx.cue('ui_open');
              return cat === 'job' ? this.classView(d.id) : this.awakenView(cat as 'gun' | 'sword', d.id);
            }
            sfx.cue(`eq_${cat}`);
            const sk = (e.target as HTMLElement).closest<HTMLElement>('[data-s]');
            if (cat === 'gun') save.eq.gun = d.id;
            else if (cat === 'sword') save.eq.sword = d.id;
            else if (cat === 'job') save.eq.job = d.id;
            else save.eq.skin = d.id;
            persist();
            this.app.refreshDemo();
            if (cat === 'job') this.app.demoSkill(Number(sk?.dataset.s ?? 0));
            // mark the new pick in place: the list stays where it was scrolled
            list.querySelectorAll<HTMLElement>('.row.eq').forEach((r) => {
              r.classList.remove('eq');
              r.querySelector('.eqmark')!.textContent = '장착';
            });
            row.classList.add('eq');
            row.querySelector('.eqmark')!.textContent = '장착 중';
          };
        list.appendChild(row);
      }
    };
    fill(tab);
    p.querySelector<HTMLElement>('[data-a=back]')!.onclick = () => { sfx.cue('ui_close'); this.lobby(); };
    p.querySelector<HTMLElement>('[data-a=tochar]')!.onclick = () => {
      if (save.builds.length >= BUILD_MAX) {
        sfx.deny();
        return this.toast(`${BUILD_MAX}칸이 모두 찼습니다`);
      }
      sfx.cue('ui_open');
      this.charEdit(wornBuild(freeName()), -1);
    };
    w.appendChild(p);
    root().appendChild(w);
    if (again) p.style.animation = 'none';
    p.scrollTop = scroll;
    // a list opened from the top starts at what is worn, when that lies further down
    const worn = scroll ? null : p.querySelector<HTMLElement>('.row.eq'), head = p.querySelector<HTMLElement>('.ptop');
    if (worn && worn.offsetTop + worn.offsetHeight > p.clientHeight) p.scrollTop = worn.offsetTop - (head?.offsetHeight ?? 0) - 12;
  }

  // ---------------- saved characters ----------------
  private levelTag(cat: 'gun' | 'sword', id: string) {
    const lv = lvOf(cat, id);
    return lv >= AWAKEN_LV ? ' <em>각성</em>' : lv ? ` <em>+${lv}</em>` : '';
  }
  private autoText(a: AutoUp) {
    if (!a.on || !a.list.length) return '자동업글 꺼짐';
    const names = a.list.map((id) => UPGRADES.find((u) => u.id === id)?.name).filter(Boolean);
    return `${names.slice(0, 3).join(' → ')}${names.length > 3 ? ` 외 ${names.length - 3}` : ''}`;
  }

  /** every saved character: put one on, or go in to change it */
  characters(scroll = 0) {
    const again = this.current === 'chars' && !!document.querySelector('.panel');
    this.clear();
    this.current = 'chars';
    this.app.preview(null);
    this.app.setPanelSide('right');
    const w = el('div', 'panel-wrap'), p = el('div', 'panel chars'), now = wornBuild(), full = save.builds.length >= BUILD_MAX;
    p.innerHTML = `
      <div class="ptop"><div class="phead"><button class="btn back" data-a="back">${ic('left')}로비</button><h2>내 캐릭터</h2><span class="ch-n"><b>${save.builds.length}</b> / ${BUILD_MAX}</span></div></div>
      <button class="btn primary ch-new" data-a="new"${full ? ' disabled' : ''}>${full ? `${BUILD_MAX}칸이 모두 찼습니다` : '지금 장비로 새 캐릭터 만들기'}</button>
      <div class="list"></div>
      ${save.builds.length ? '' : '<div class="ch-empty"><b>아직 저장한 캐릭터가 없습니다</b><p>총, 검, 직업, 스킨, 자동 업그레이드를 한 묶음으로 저장해 두고 한 번에 갈아입을 수 있습니다</p></div>'}`;
    const list = p.querySelector('.list')!;
    let marked = false;
    save.builds.forEach((b, i) => {
      const on = !marked && sameBuild(b, now), no = missing(b), jd = jobAt(jobById(b.job), pathOf(b));
      marked ||= on;
      const c = el('div', `ch${on ? ' on' : ''}`);
      c.style.setProperty('--ac', hex(jd.a));
      const line = (k: 'gun' | 'sword' | 'skin', text: string) => `<span class="tag${no.includes(k) ? ' no' : ''}" style="--tc:var(--${k === 'skin' ? 'body' : k})">${ic(k)}<span>${text}${no.includes(k) ? ' <em>없음</em>' : ''}</span></span>`;
      c.innerHTML = `<div class="pvbox"></div>
        <div class="ch-info"><h3>${escapeHtml(b.name)}</h3><small>${jd.name}${no.includes('job') ? ' · 없음' : ''}</small>
          ${line('gun', gunAt(gunById(b.gun), lvOf('gun', b.gun)).name + this.levelTag('gun', b.gun))}
          ${line('sword', swordAt(swordById(b.sword), lvOf('sword', b.sword)).name + this.levelTag('sword', b.sword))}
          ${line('skin', skinById(b.skin).name)}
          <span class="tag" style="--tc:${b.auto.on ? '#6affa8' : 'var(--faint)'}">${ic('up')}<span>${this.autoText(b.auto)}</span></span></div>
        <div class="ch-act"><button class="btn ${on ? '' : 'primary'}" data-a="wear"${on ? ' disabled' : ''}>${on ? '사용 중' : '꺼내기'}</button><button class="btn small ghost" data-a="edit">고치기</button></div>`;
      c.querySelector('.pvbox')!.appendChild(previewCanvas({ cat: 'job', id: b.job, path: pathOf(b), skin: b.skin }));
      c.querySelector<HTMLElement>('[data-a=wear]')!.onclick = () => this.wearBuild(b, () => this.characters(p.scrollTop));
      c.querySelector<HTMLElement>('[data-a=edit]')!.onclick = () => { sfx.cue('ui_open'); this.charEdit(copyBuild(b), i); };
      list.appendChild(c);
    });
    p.querySelector<HTMLElement>('[data-a=new]')!.onclick = () => { sfx.cue('ui_open'); this.charEdit(wornBuild(freeName()), -1); };
    p.querySelector<HTMLElement>('[data-a=back]')!.onclick = () => { sfx.cue('ui_close'); this.lobby(); };
    w.appendChild(p);
    root().appendChild(w);
    if (again) p.style.animation = 'none';
    p.scrollTop = scroll;
  }

  private wearBuild(b: Build, then: () => void) {
    const no = wear(b);
    sfx.cue('eq_job');
    this.app.refreshDemo();
    then();
    this.toast(no.length ? '없는 장비는 빼고 갈아입었습니다' : `${escapeHtml(b.name)} 준비 완료`);
  }

  /** make a character or change one (at: its place, -1 for a new one). Nothing is kept until it is saved */
  private charEdit(b: Build, at: number) {
    const was = JSON.stringify(b);
    this.clear();
    this.current = 'chars';
    this.app.setPanelSide('right');
    const w = el('div', 'panel-wrap'), p = el('div', 'panel chars edit');
    p.innerHTML = `
      <div class="ptop"><div class="phead"><button class="btn back" data-a="back">${ic('left')}목록</button><h2>${at < 0 ? '새 캐릭터' : '캐릭터 고치기'}</h2>${at < 0 ? '' : '<button class="btn small danger" data-a="del">삭제</button>'}</div></div>
      <label class="ch-name"><span>이름</span><input maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" value="${escapeHtml(b.name)}"></label>
      <div class="ch-kinds"><span>추천으로 채우기</span><button class="btn small" data-k="attack">공격형</button><button class="btn small" data-k="guard">방어형</button><button class="btn small ghost" data-k="worn">지금 장비</button></div>
      <div class="list slots"></div>
      <div class="aw-foot btnrow"><button class="btn" data-a="save">저장</button><button class="btn primary" data-a="use">저장하고 꺼내기</button></div>`;
    const name = p.querySelector('input')!, slots = p.querySelector('.slots')!;
    // a name the player typed is theirs; one we gave may follow the kind of character
    let typed = at >= 0;
    name.oninput = () => {
      typed = true;
      b.name = name.value;
    };
    name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };
    const show = () => {
      this.app.preview({ gun: gunAt(gunById(b.gun), lvOf('gun', b.gun)), sword: swordAt(swordById(b.sword), lvOf('sword', b.sword)), skin: skinById(b.skin), job: jobAt(jobById(b.job), pathOf(b)) });
      slots.innerHTML = '';
      const jd = jobAt(jobById(b.job), pathOf(b)), no = missing(b);
      const row = (cat: ShopCat, label: string, id: string, title: string, sub: string) => {
        const r = el('button', 'row slot', `<div class="pvbox"></div><div class="rinfo"><i>${label}</i><div class="nm">${title}</div><div class="hold">${no.includes(cat) ? '지금은 갖고 있지 않습니다' : sub}</div></div><div class="eqmark">바꾸기</div>`);
        r.querySelector('.pvbox')!.appendChild(previewCanvas({ cat, id, awake: lvOf(cat, id) >= AWAKEN_LV, path: cat === 'job' ? pathOf(b) : 0, skin: b.skin }));
        r.onclick = () => { sfx.cue('ui_open'); this.pickPart(cat, b, show); };
        slots.appendChild(r);
      };
      const g = gunAt(gunById(b.gun), lvOf('gun', b.gun)), s = swordAt(swordById(b.sword), lvOf('sword', b.sword)), few = (rows: string[][]) => rows.slice(0, 4).map(([k, v]) => `${k} ${v}`).join(' · ');
      row('gun', '총', b.gun, g.name + this.levelTag('gun', b.gun), few(gunStats(g, lvOf('gun', b.gun))));
      row('sword', '검', b.sword, s.name + this.levelTag('sword', b.sword), few(swordStats(s, lvOf('sword', b.sword))));
      row('job', '직업', b.job, jd.name, jd.skills.map((k) => k.name).join(' · '));
      row('skin', '스킨', b.skin, skinById(b.skin).name, skinById(b.skin).desc);
      const a = el('button', `row slot au-row${b.auto.on ? ' on' : ''}`, `<div class="pvbox">${ic('up')}</div><div class="rinfo"><i>자동 업그레이드</i><div class="nm">${b.auto.on ? '켜짐' : '꺼짐'}</div><div class="hold">${b.auto.on ? this.autoText(b.auto) : '레벨이 오르면 직접 고릅니다'}</div></div><div class="eqmark">바꾸기</div>`);
      a.onclick = () => { sfx.cue('ui_open'); this.autoUp(show, b); };
      slots.appendChild(a);
    };
    p.querySelectorAll<HTMLElement>('[data-k]').forEach((k) => (k.onclick = () => {
      const kind = k.dataset.k as 'attack' | 'guard' | 'worn';
      sfx.cue('ui_toggle');
      Object.assign(b, kind === 'worn' ? wornBuild(b.name) : suggest(kind, b));
      if (!typed) name.value = b.name = freeName(kind === 'attack' ? '공격형' : kind === 'guard' ? '방어형' : '캐릭터');
      show();
    }));
    const keep = () => {
      b.name = b.name.trim().slice(0, NAME_MAX) || freeName();
      if (at < 0) save.builds.push(b);
      else save.builds[at] = b;
      persist();
    };
    const back = () => {
      this.app.refreshDemo();
      this.characters();
    };
    p.querySelector<HTMLElement>('[data-a=save]')!.onclick = () => {
      keep();
      sfx.cue('ui_toggle');
      back();
      this.toast(`${escapeHtml(b.name)} 저장 완료`);
    };
    p.querySelector<HTMLElement>('[data-a=use]')!.onclick = () => {
      keep();
      this.wearBuild(b, back);
    };
    p.querySelector<HTMLElement>('[data-a=del]')?.addEventListener('click', () => {
      sfx.cue('ui_open');
      this.ask('캐릭터 삭제', `'${escapeHtml(save.builds[at].name)}' 캐릭터를 지울까요? 무기와 스킨, 직업은 그대로 남습니다.`, '삭제', () => {
        save.builds.splice(at, 1);
        persist();
        back();
      });
    });
    p.querySelector<HTMLElement>('[data-a=back]')!.onclick = () => {
      sfx.cue('ui_close');
      if (JSON.stringify(b) === was) return back();
      this.ask('저장하지 않음', '바꾼 내용을 저장하지 않고 나갈까요?', '나가기', back);
    };
    show();
    w.appendChild(p);
    root().appendChild(w);
  }

  /** choose one part of a character from what is owned */
  private pickPart(cat: ShopCat, b: Build, done: () => void) {
    const m = el('div', 'modal parts');
    m.innerHTML = `<div class="box wide">${head({ gun: '총 고르기', sword: '검 고르기', job: '직업 고르기', skin: '스킨 고르기' }[cat], 'close')}<div class="pk-list"></div></div>`;
    const list = m.querySelector('.pk-list')!, shut = () => { sfx.cue('ui_close'); m.remove(); };
    const tile = (id: string, name: string, rarity: GunDef['rarity'], on: boolean, item: Item, set: () => void) => {
      const t = el('button', `pk${on ? ' on' : ''}`, `<div class="pvbox"></div><b>${name}</b>`);
      t.style.setProperty('--rc', RARITY[rarity].color);
      t.dataset.id = id;
      t.querySelector('.pvbox')!.appendChild(previewCanvas(item));
      t.onclick = () => {
        set();
        sfx.cue(`eq_${cat}`);
        m.remove();
        done();
      };
      list.appendChild(t);
    };
    // the best first
    const sorted = <T extends { rarity: GunDef['rarity'] }>(l: T[]) => [...l].sort((x, y) => RARITY_ORDER.indexOf(y.rarity) - RARITY_ORDER.indexOf(x.rarity));
    if (cat === 'gun' || cat === 'sword') {
      const own = cat === 'gun' ? save.guns : save.swords, all: (GunDef | SwordDef)[] = cat === 'gun' ? GUNS : SWORDS;
      for (const d of sorted(all.filter((q) => own[q.id] !== undefined))) {
        const lv = own[d.id], aw = lv >= AWAKEN_LV;
        tile(d.id, (aw ? awakenOf(d.id)!.name : d.name) + this.levelTag(cat, d.id), d.rarity, b[cat] === d.id, { cat, id: d.id, awake: aw }, () => (b[cat] = d.id));
      }
    } else if (cat === 'skin') for (const d of sorted(SKINS.filter((q) => save.skins.includes(q.id)))) tile(d.id, d.name, d.rarity, b.skin === d.id, { cat, id: d.id }, () => (b.skin = d.id));
    else
      for (const d of sorted(JOBS.filter((q) => save.jobs.includes(q.id)))) {
        const own = ([1, 2] as Path[]).filter((q) => hasPath(d.id, q));
        for (const q of own.length ? own : ([0] as const)) tile(d.id, jobAt(d, q).name, d.rarity, b.job === d.id && pathOf(b) === q, { cat, id: d.id, path: q, skin: b.skin }, () => { b.job = d.id; b.path = q; });
      }
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = shut;
    root().appendChild(m);
    list.querySelector('.on')?.scrollIntoView({ block: 'center' });
  }

  // ---------------- awakening ----------------
  /** where the loadout list was before stepping into the awakening of one weapon */
  private loScroll = 0;

  /** the weapon as it is and as it could be; the showcase cube already swings the awakened one */
  private awakenView(cat: 'gun' | 'sword', id: string) {
    const base = cat === 'gun' ? gunById(id) : swordById(id), aw = awakenOf(id)!;
    const next = cat === 'gun' ? gunAt(base as GunDef, AWAKEN_LV) : swordAt(base as SwordDef, AWAKEN_LV);
    const cost = awakenCost(base.rarity), poor = save.gold < cost;
    this.clear();
    this.current = 'loadout';
    this.app.setPanelSide('right');
    this.app.preview(cat === 'gun' ? { gun: next as GunDef } : { sword: next as SwordDef });
    const was = cat === 'gun' ? gunStats(base as GunDef, ENHANCE_MAX) : swordStats(base as SwordDef, ENHANCE_MAX);
    const now = cat === 'gun' ? gunStats(next as GunDef, AWAKEN_LV) : swordStats(next as SwordDef, AWAKEN_LV);
    const rows = now.map(([k, v]) => {
      const o = was.find((r) => r[0] === k)?.[1];
      return `<tr class="${o === v ? 'same' : ''}"><th>${k}</th><td>${o ?? '-'}</td><td class="ar">${ic('right')}</td><td class="to">${v}</td></tr>`;
    });
    const w = el('div', 'panel-wrap'), p = el('div', 'panel awaken');
    p.style.setProperty('--ac', hex(aw.c));
    p.innerHTML = `
      <div class="ptop"><div class="phead"><button class="btn back" data-a="back">${ic('left')}장비</button><h2>무기 각성</h2>${this.goldChip()}</div></div>
      <div class="aw-pair">
        <figure><div class="pvbox" data-p="0"></div><figcaption>${base.name} <em>+${ENHANCE_MAX}</em></figcaption></figure>
        <span class="aw-ar">${ic('go')}</span>
        <figure class="to"><div class="pvbox" data-p="1"></div><figcaption>${aw.name}</figcaption></figure>
      </div>
      <div class="aw-power"><small>각성 능력</small><b>${aw.power}</b><p>${aw.desc}</p></div>
      <table class="aw-stats">${rows.join('')}</table>
      <div class="aw-foot"><button class="btn primary aw-go" data-a="go" ${poor ? 'disabled' : ''}><b class="coin"></b>${fmt(cost)} · ${poor ? '골드 부족' : '각성'}</button></div>
      <div class="hint">각성하면 원래 모습으로 되돌릴 수 없습니다. 왼쪽 큐브가 각성한 무기를 미리 보여 주고 있습니다</div>`;
    p.querySelector('[data-p="0"]')!.appendChild(previewCanvas({ cat, id }));
    p.querySelector('[data-p="1"]')!.appendChild(previewCanvas({ cat, id, awake: true }));
    p.querySelector<HTMLElement>('[data-a=back]')!.onclick = () => {
      sfx.cue('ui_close');
      this.app.refreshDemo();
      this.loadout(cat, this.loScroll);
    };
    const go = p.querySelector<HTMLButtonElement>('[data-a=go]')!;
    go.onclick = () => {
      go.disabled = true;
      if (awaken(cat, id) !== 'ok') return void sfx.deny();
      if (cat === 'gun') save.eq.gun = id;
      else save.eq.sword = id;
      persist();
      this.awakenShow(cat, id);
    };
    w.appendChild(p);
    root().appendChild(w);
  }

  /** the old shape shakes, gathers light and breaks open into the new one */
  private awakenShow(cat: 'gun' | 'sword', id: string) {
    const aw = awakenOf(id)!, m = el('div', 'aw-show');
    m.style.setProperty('--ac', hex(aw.c));
    m.innerHTML = `<div class="aw-stage"><span class="aw-rays"></span><span class="aw-ring"></span><span class="aw-ring b"></span><div class="aw-old"></div><div class="aw-new"></div></div>
      <div class="aw-name"><small>각성</small><b>${aw.name}</b><p>${aw.power}</p></div><div class="aw-tap">화면을 누르면 계속</div>`;
    m.querySelector('.aw-old')!.appendChild(previewCanvas({ cat, id, bare: true }));
    m.querySelector('.aw-new')!.appendChild(previewCanvas({ cat, id, awake: true, bare: true }));
    this.revealing(m, 'awaken_done', () => {
      this.app.refreshDemo();
      this.loadout(cat, this.loScroll);
    });
  }

  /** blocks fly in, the page opens in light, and a touch afterwards goes on */
  private revealing(m: HTMLElement, cue: 'awaken_done' | 'job_adv', then: () => void) {
    const st = m.querySelector<HTMLElement>('.aw-stage')!;
    for (let i = 0; i < 22; i++) {
      const b = el('i', 'aw-bit'), a = (i / 22) * Math.PI * 2 + (i % 3) * 0.2, r = 120 + (i % 5) * 34;
      b.style.cssText = `--x:${(Math.cos(a) * r).toFixed(0)}px;--y:${(Math.sin(a) * r * 0.7).toFixed(0)}px;--d:${((i % 7) * 0.07).toFixed(2)}s;--s:${4 + (i % 3) * 3}px`;
      st.appendChild(b);
    }
    document.querySelector('.panel-wrap')?.after(m);
    sfx.cue('awaken_rise');
    let done = false;
    setTimeout(() => {
      if (!m.isConnected) return;
      m.classList.add('open');
      sfx.cue(cue);
      setTimeout(() => (done = true), 500);
    }, 1250);
    m.onclick = () => {
      if (!done) return;
      sfx.cue('ui_close');
      then();
    };
  }

  // ---------------- advancement ----------------
  /** the fork in the road: both classes a job can become, side by side, each performing its skills on request */
  private classView(id: string, show?: Path) {
    const base = jobById(id), lv = masteryLv(id), cost = advanceCost(base.rarity), cur = save.adv[id]?.on ?? 0;
    let seen: Path = show ?? (cur || 1);
    this.clear();
    this.current = 'loadout';
    this.app.setPanelSide('right');
    this.app.preview({ job: jobAt(base, seen) });
    const w = el('div', 'panel-wrap'), p = el('div', 'panel fork');
    const state = (q: Path) =>
      cur === q ? '<button class="btn" disabled>지금 이 길</button>'
      : hasPath(id, q) ? '<button class="btn primary" data-go>이 길로 바꾸기</button>'
      : lv < ADVANCE_LV ? `<button class="btn" disabled>숙련도 ${ADVANCE_LV} 필요</button>`
      : `<button class="btn primary" data-go ${save.gold < cost ? 'disabled' : ''}><b class="coin"></b>${fmt(cost)} · ${save.gold < cost ? '골드 부족' : '전직'}</button>`;
    p.innerHTML = `
      <div class="ptop"><div class="phead"><button class="btn back" data-a="back">${ic('left')}장비</button><h2>${base.name} 전직</h2>${this.goldChip()}</div></div>
      ${masteryHtml(id)}
      <div class="fork-row">${([1, 2] as Path[]).map((q) => {
        const d = jobAt(base, q);
        return `<section class="way${q === seen ? ' sel' : ''}" data-q="${q}" style="--ac:${hex(d.a)}">
          <div class="pvbox"></div><h3>${d.name}</h3><p class="role">${ADVANCES[id][q - 1].role}</p><p class="say">${d.desc}</p>
          ${jobHtml(d)}${state(q)}</section>`;
      }).join('')}</div>
      <div class="hint">카드를 누르면 왼쪽 큐브가 그 길을 보여 줍니다. 한 길을 연 뒤에도 다른 길을 따로 열 수 있고, 연 길끼리는 언제든 무료로 바꿉니다</div>`;
    p.querySelectorAll<HTMLElement>('.way').forEach((c) => {
      const q = Number(c.dataset.q) as Path;
      c.querySelector('.pvbox')!.appendChild(previewCanvas({ cat: 'job', id, path: q }));
      c.onclick = (e) => {
        const t = e.target as HTMLElement;
        if (t.closest('[data-go]')) {
          const fresh = !hasPath(id, q);
          if (advance(id, q) !== 'ok') return void sfx.deny();
          save.eq.job = id;
          persist();
          if (fresh) return this.classShow(id, q);
          sfx.cue('eq_job');
          this.app.refreshDemo();
          return this.classView(id, q);
        }
        if (t.closest('button[disabled]')) return;
        const sk = t.closest<HTMLElement>('[data-s]');
        if (q !== seen) {
          seen = q;
          sfx.cue('ui_tab');
          p.querySelectorAll('.way').forEach((o) => o.classList.toggle('sel', o === c));
          this.app.preview({ job: jobAt(base, q) });
        }
        this.app.demoSkill(Number(sk?.dataset.s ?? 0));
      };
    });
    p.querySelector<HTMLElement>('[data-a=back]')!.onclick = () => {
      sfx.cue('ui_close');
      this.app.refreshDemo();
      this.loadout('job', this.loScroll);
    };
    w.appendChild(p);
    root().appendChild(w);
  }

  /** the job gathers itself and steps out as something greater */
  private classShow(id: string, path: Path) {
    const d = jobAt(jobById(id), path), m = el('div', 'aw-show job');
    m.style.setProperty('--ac', hex(d.a));
    m.innerHTML = `<div class="aw-stage"><span class="aw-rays"></span><span class="aw-ring"></span><span class="aw-ring b"></span><div class="aw-old"></div><div class="aw-new"></div></div>
      <div class="aw-name"><small>${jobById(id).name} 전직</small><b>${d.name}</b><p>${d.desc}</p></div><div class="aw-tap">화면을 누르면 계속</div>`;
    m.querySelector('.aw-old')!.appendChild(previewCanvas({ cat: 'job', id, bare: true }));
    m.querySelector('.aw-new')!.appendChild(previewCanvas({ cat: 'job', id, path, bare: true }));
    this.revealing(m, 'job_adv', () => {
      this.app.refreshDemo();
      this.classView(id, path);
      this.app.demoSkill(1);
    });
  }

  // ---------------- in-run overlays ----------------
  levelUp(choices: Upgrade[], upLv: Record<string, number>, pick: (u: Upgrade, byList?: boolean) => void, live = false, auto = false) {
    this.clear();
    this.current = 'none';
    // in co-op the world keeps going: the choice sits low on the screen and lets the game through
    const m = el('div', `modal lv${live ? ' live' : ''}`);
    m.innerHTML = `<div class="box wide"><h2 class="headline win">레벨 업!</h2><p class="sub">${live ? '게임은 계속됩니다 · ' : ''}강화를 하나 고르세요${matchMedia('(pointer: coarse)').matches ? '' : ' (1 · 2 · 3)'}${auto ? '<button type="button" class="lv-auto" data-a="auto">자동으로 고르기</button>' : ''}</p><div class="choices"></div></div>`;
    const box = m.querySelector('.choices')!;
    const choose = (u: Upgrade) => {
      sfx.cue('pick_up');
      this.clear();
      pick(u);
    };
    choices.forEach((u, i) => {
      const lv = upLv[u.id] ?? 0;
      const c = el('button', `choice t-${u.tag === '총' ? 'gun' : u.tag === '검' ? 'sword' : u.tag === '술' ? 'job' : 'body'}`);
      const dots = Array.from({ length: u.max }, (_, k) => `<i class="${k < lv ? 'on' : k === lv ? 'next' : ''}"></i>`).join('');
      c.innerHTML = `<div class="key">${i + 1}</div><div class="tg">${u.tag}</div><div class="nm">${u.name}</div><div class="ds">${u.desc}</div><div class="dots">${dots}</div>`;
      c.onclick = () => choose(u);
      box.appendChild(c);
    });
    // set up the list here and now; it takes over from this very choice
    m.querySelector<HTMLElement>('[data-a=auto]')?.addEventListener('click', () => {
      sfx.cue('ui_open');
      this.autoUp(() => {
        const u = m.isConnected ? autoPick(choices) : null;
        if (!u) return;
        this.clear();
        pick(u, true);
      });
    });
    // brief input lock so a held slash key doesn't pick by accident
    m.style.pointerEvents = 'none';
    if (!live) setTimeout(() => (m.style.pointerEvents = ''), 250);
    const keys = (e: KeyboardEvent) => {
      if (isTyping(e)) return;
      const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (n >= 0 && choices[n] && !document.querySelector('.modal.auto')) choose(choices[n]);
    };
    setTimeout(() => {
      if (m.isConnected) {
        this.levelKeys = keys;
        addEventListener('keydown', keys);
      }
    }, 250);
    root().appendChild(m);
  }

  /** rank the upgrades to be taken automatically; opens over whatever is there and leaves it as it was. `own`: for a saved character rather than for now */
  /** permanent growth: four branches that climb from the bottom up */
  skillTree() {
    document.querySelector('.modal.tree')?.remove();
    const m = el('div', 'modal tree'), at = (b: Branch, s: number) => TREE.find((n) => n.branch === b && n.spot === s)!;
    const nd = (n: TreeNode) => `<button type="button" class="tn s${n.spot}" data-n="${n.id}">${ic(n.icon)}<b>${n.name}</b><em></em></button>`;
    const link = (cls: string, a: string, b: string) => `<div class="tl ${cls}"><i data-l="${a}"></i><i data-l="${b}"></i></div>`;
    m.innerHTML = `<div class="box wide tree-box">
      <header class="wh"><h2>스킬트리</h2><span class="tree-gold"></span><button class="xbtn" type="button" data-a="close" aria-label="닫기">${ic('close')}</button></header>
      <div class="tree-grid">${BRANCHES.map(({ id, name }) => {
        const [a, b, c, d, e] = [0, 1, 2, 3, 4].map((s) => at(id, s));
        return `<section class="tb t-${id}">${nd(e)}${link('up', e.id, e.id)}${nd(d)}${link('join', d.id, d.id)}<div class="tw">${nd(b)}${nd(c)}</div>${link('fork', b.id, c.id)}${nd(a)}<h3>${name}</h3></section>`;
      }).join('')}</div>
      <div class="tree-foot"><div class="tree-info" aria-live="polite"></div><button type="button" class="btn small ghost" data-a="reset"></button><button type="button" class="btn primary" data-a="grow"></button></div>
    </div>`;
    const q = (a: string) => m.querySelector<HTMLButtonElement>(`[data-a=${a}]`)!;
    let sel = TREE.find((n) => levelIn(save.tree, n) < n.max && !lockOf(save.tree, n)) ?? TREE[0], sure = false;
    const paint = () => {
      const t = save.tree;
      for (const n of TREE) {
        const lv = levelIn(t, n), b = m.querySelector<HTMLElement>(`[data-n=${n.id}]`)!, lock = lockOf(t, n);
        b.classList.toggle('locked', !!lock);
        b.classList.toggle('own', lv > 0);
        b.classList.toggle('full', lv >= n.max);
        b.classList.toggle('can', !lock && lv < n.max && save.gold >= treeCost(n, lv));
        b.classList.toggle('sel', n === sel);
        b.setAttribute('aria-label', `${n.name} ${lv}/${n.max}단계`);
        b.querySelector('em')!.innerHTML = lock ? ic('lock') : lv >= n.max ? 'MAX' : `${lv}/${n.max}`;
        m.querySelectorAll(`[data-l=${n.id}]`).forEach((l) => l.classList.toggle('on', !lock));
      }
      const lv = levelIn(t, sel), lock = lockOf(t, sel), full = lv >= sel.max, cost = treeCost(sel, lv), spent = treeSpent(t);
      m.querySelector('.tree-gold')!.innerHTML = this.goldChip();
      m.querySelector('.tree-info')!.innerHTML = `<b>${sel.name}${sel.max > 1 ? ` <small>${lv}/${sel.max}단계</small>` : ''}</b><p>${full || !lv ? sel.text(full ? lv : 1) : `${sel.text(lv)} <i>→</i> <u>${sel.text(lv + 1).replace(/^[^+-]*(?=[+-])/, '')}</u>`}</p>`;
      const g = q('grow');
      g.disabled = full || !!lock || save.gold < cost;
      g.innerHTML = full ? '다 익혔습니다' : lock ? `<small>${lock}</small>` : `${lv ? '올리기' : '익히기'}<span class="cost"><b class="coin"></b>${fmt(cost)}</span>`;
      const r = q('reset');
      r.hidden = !spent;
      r.innerHTML = sure ? `<small>골드 ${fmt(spent)} 돌려받기</small>정말 되돌리기` : '<small>쓴 골드를 돌려받고</small>처음부터';
      r.classList.toggle('danger', sure);
    };
    m.querySelectorAll<HTMLElement>('.tn').forEach((b) => {
      b.onclick = () => {
        sel = TREE.find((n) => n.id === b.dataset.n)!;
        sure = false;
        sfx.cue('ui_toggle');
        paint();
      };
    });
    q('grow').onclick = () => {
      const open = TREE.filter((n) => !lockOf(save.tree, n)).length;
      sure = false;
      if (growSkill(sel.id) !== 'ok') return void sfx.deny();
      if (levelIn(save.tree, sel) >= sel.max || TREE.filter((n) => !lockOf(save.tree, n)).length > open) sfx.cue('mastery_up');
      else sfx.buy();
      const b = m.querySelector<HTMLElement>(`[data-n=${sel.id}]`)!;
      b.classList.remove('hit');
      void b.offsetWidth;
      b.classList.add('hit');
      paint();
    };
    q('reset').onclick = () => {
      if (!sure) {
        sure = true;
        sfx.cue('ui_toggle');
        return paint();
      }
      sure = false;
      this.toast(`골드 ${fmt(regrow())}을 돌려받았습니다`);
      sfx.cue('ui_close');
      paint();
    };
    q('close').onclick = () => {
      sfx.cue('ui_close');
      m.remove();
      this.lobby();
    };
    paint();
    root().appendChild(m);
  }

  autoUp(done: () => void, own?: { auto: AutoUp }) {
    document.querySelector('.modal.auto')?.remove();
    const from = own?.auto ?? save.auto;
    let list = from.list.filter((id) => UPGRADES.some((u) => u.id === id)), rest = from.rest;
    const m = el('div', 'modal auto');
    const tags = [['총', 'gun'], ['검', 'sword'], ['몸', 'body'], ['술', 'job']] as const;
    m.innerHTML = `<div class="box wide auto-box">
      ${head('자동 업그레이드', 'close')}
      <p class="sub">원하는 순서대로 누르세요. 레벨이 오르면 나온 셋 중 순위가 가장 높은 것을 대신 고릅니다.</p>
      <div class="au-presets">${AUTO_PRESETS.map((p, i) => `<button type="button" class="btn small" data-p="${i}">${p.name}</button>`).join('')}<button type="button" class="btn small ghost" data-p="-1">비우기</button></div>
      <div class="au-list">${tags.map(([tag, cls]) => UPGRADES.filter((u) => u.tag === tag).map((u) => `<button type="button" class="au t-${cls}" data-u="${u.id}"><i></i><b>${u.name}</b><small>${u.desc}</small></button>`).join('')).join('')}</div>
      <div class="au-foot"><button type="button" class="btn small" data-a="rest"></button><button type="button" class="btn small ghost" data-a="off">자동 끄기</button><button type="button" class="btn primary" data-a="ok"></button></div>
    </div>`;
    const q = (a: string) => m.querySelector<HTMLButtonElement>(`[data-a=${a}]`)!;
    const paint = () => {
      m.querySelectorAll<HTMLElement>('.au').forEach((b) => {
        const n = list.indexOf(b.dataset.u!);
        b.classList.toggle('on', n >= 0);
        b.setAttribute('aria-pressed', String(n >= 0));
        b.querySelector('i')!.textContent = n >= 0 ? String(n + 1) : '';
      });
      q('rest').innerHTML = `<small>순위에 없는 것만 나오면</small>${rest === 'ask' ? '내가 고르기' : '비슷한 걸로 자동'}`;
      q('ok').disabled = !list.length;
      q('ok').textContent = list.length ? `설정 완료 · ${list.length}개` : '하나 이상 고르세요';
    };
    m.querySelectorAll<HTMLElement>('.au').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.u!;
        sfx.cue('ui_toggle');
        list = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
        paint();
      };
    });
    m.querySelectorAll<HTMLElement>('[data-p]').forEach((b) => {
      b.onclick = () => {
        sfx.cue('ui_toggle');
        list = [...(AUTO_PRESETS[Number(b.dataset.p)]?.list ?? [])];
        paint();
      };
    });
    q('rest').onclick = () => {
      sfx.cue('ui_toggle');
      rest = rest === 'ask' ? 'any' : 'ask';
      paint();
    };
    const end = (on: boolean | null) => {
      if (on !== null) {
        if (own) own.auto = { on, list, rest };
        else {
          save.auto = { on, list, rest };
          persist();
          this.toast(on ? '자동 업그레이드 켜짐' : '자동 업그레이드 꺼짐');
        }
      }
      sfx.cue('ui_close');
      m.remove();
      done();
    };
    q('ok').onclick = () => end(true);
    q('off').onclick = () => end(false);
    q('off').hidden = !from.on;
    q('close').onclick = () => end(null);
    paint();
    root().appendChild(m);
  }

  pause() {
    this.clear();
    const m = el('div', 'modal');
    m.innerHTML = `<div class="box small set-box">
      ${head('일시정지')}
      <button class="btn primary" data-a="resume">계속하기</button>
      ${soundRows(`<div class="set">${ic('up')}<span>자동 업그레이드</span><button type="button" class="btn small" data-a="auto">${save.auto.on ? '켜짐 · 바꾸기' : '설정'}</button></div>`)}
      <button class="btn small danger" data-a="quit">${this.app.drilling() ? '그만두고 보스 고르기' : '포기하고 로비로 (주운 골드는 남습니다)'}</button>
    </div>`;
    m.querySelector<HTMLElement>('[data-a=resume]')!.onclick = () => this.app.resume();
    bindSound(m);
    m.querySelector<HTMLElement>('[data-a=quit]')!.onclick = () => this.app.quitRun();
    const au = m.querySelector<HTMLElement>('[data-a=auto]')!;
    au.onclick = () => {
      sfx.cue('ui_open');
      this.autoUp(() => (au.textContent = save.auto.on ? '켜짐 · 바꾸기' : '설정'));
    };
    root().appendChild(m);
  }

  result(r: RunResult, bonus: number, note: string, spoils: Spoil[], prize: Prize | null, learned: Learned, restocked: boolean, onDone: () => void, more: { label: string; go: () => void } | null, coop?: { again: () => void; votes: () => boolean[]; seat: number; here: () => number; alone: () => boolean; mates: string[] }) {
    this.clear();
    const m = el('div', 'modal');
    this.current = coop ? 'coop-result' : 'result';
    const t = `${Math.floor(r.time / 60)}분 ${Math.floor(r.time % 60)}초`;
    m.innerHTML = `<div class="box result">
      <h2 class="headline ${r.won ? 'win' : 'lose'}">${r.won ? '승리' : '패배'}</h2>
      <div class="res">
        <div><i>생존 시간</i><b>${t}</b></div>
        <div><i>처치</i><b>${r.kills}</b></div>
        <div><i>레벨</i><b>${r.level}</b></div>
        <div><i>패리 / 퍼펙트</i><b>${r.parries} / ${r.perfects}</b></div>
        <div><i>주운 골드</i><b>${fmt(r.gold)}</b></div>
        <div><i>보너스</i><b>+${fmt(bonus)}</b></div>
      </div>
      <div class="total"><b class="coin"></b>+${fmt(r.gold + bonus)}<span>보유 ${fmt(save.gold)}</span></div>
      ${note ? `<p class="unlock">${note}</p>` : ''}
      ${spoils.length ? `<div class="spoils"><h3>${spoils[0].stage ? `${realmOf(spoils[0].stage).name} 유물` : '왕의 유물'}</h3><div class="sp-list"></div></div>` : ''}
      ${prize ? `<div class="spoils xprize"><h3>크리스마스 한정 보상</h3></div>` : ''}
      ${r.candy || r.world === EVENT_WORLD ? `<p class="got-candy">${ic('candy')}사탕 <b>+${r.candy}</b><span>보유 ${fmt(save.xmas.candy)}${save.xmas.open ? '' : ` / ${TICKET}`}</span></p>` : ''}
      <p class="rank-note"></p>
      <div class="learn" style="--jc:${hex(myJob(learned.id).a)}"><b>${myJob(learned.id).name}</b><span>숙련도 ${learned.before.lv}${learned.after.lv > learned.before.lv ? ` ${ic('right')} <em>${learned.after.lv}</em>` : ''}</span>
        <span class="mbar">${Array.from({ length: 20 }, (_, i) => {
          const at = (q: Learned['before']) => (q.need <= 1 ? 20 : Math.floor((q.into / q.need) * 20)), up = learned.after.lv > learned.before.lv, a = up ? 0 : at(learned.before), b = at(learned.after);
          return `<i class="${i < a ? 'on' : i < b ? 'on new' : ''}"></i>`;
        }).join('')}</span><span>+${fmt(learned.xp)}</span>${learned.before.lv < ADVANCE_LV && learned.after.lv >= ADVANCE_LV && ADVANCES[learned.id]?.length === 2 ? '<strong>전직할 수 있습니다 · 장비의 직업 탭으로</strong>' : ''}</div>
      ${restocked ? '<p class="sub">상점에 새 물품이 들어왔습니다</p>' : ''}
      ${coop?.mates.length ? `<p class="mates"><span>같이 싸운 동료</span>${coop.mates.map((n) => `<button type="button" class="btn small" data-u="${escapeHtml(n)}">${ic('user')}${escapeHtml(n)}</button>`).join('')}</p>` : ''}
      ${coop ? '<p class="votes"></p>' : ''}
      <div class="btnrow">${coop ? '<button class="btn primary" data-a="again">한 판 더</button>' : more ? `<button class="btn primary" data-a="more">${more.label}</button>` : ''}<button class="btn ${coop || more ? '' : 'primary'}" data-a="ok">로비로</button></div>
    </div>`;
    this.namesOpen(m);
    if (prize) m.querySelector('.xprize')!.appendChild(this.prizeRow(prize));
    const sp = m.querySelector('.sp-list');
    for (const s of spoils) {
      const d = s.id && s.cat ? (defOf(s.cat, s.id) as GunDef | SwordDef | JobDef) : null;
      const row = el('div', 'spoil', `<div class="pvbox"></div><div><b>${d ? d.name : `골드 ${fmt(s.gold)}`}</b><small>${s.stage ? `${stageLabel(s.stage)} · ${worldById(s.stage).name}` : kingName(s.king)} · ${!d ? '유물 모두 최대 강화' : s.lv ? `강화 +${s.lv}` : '새로 얻음'}</small></div>`);
      if (d) row.querySelector('.pvbox')!.appendChild(previewCanvas({ cat: s.cat!, id: s.id! }));
      else row.querySelector('.pvbox')!.innerHTML = '<b class="coin"></b>';
      sp!.appendChild(row);
    }
    m.querySelector<HTMLElement>('[data-a=ok]')!.onclick = () => {
      sfx.cue('ui_close');
      onDone();
    };
    const go = m.querySelector<HTMLElement>('[data-a=more]');
    if (go) go.onclick = () => {
      sfx.cue('ui_go');
      more!.go();
    };
    if (coop) {
      const btn = m.querySelector<HTMLButtonElement>('[data-a=again]')!;
      const votes = m.querySelector<HTMLElement>('.votes')!;
      btn.onclick = () => {
        sfx.cue('ui_go');
        coop.again();
        btn.disabled = true;
        btn.textContent = '동료를 기다리는 중';
      };
      this.coopVotes = () => {
        if (!m.isConnected) return;
        if (coop.alone()) {
          votes.textContent = '동료가 나갔습니다';
          btn.disabled = true;
          return;
        }
        const v = coop.votes();
        const n = v.filter(Boolean).length;
        votes.textContent = n ? `한 판 더 ${n} / ${coop.here()}${v[coop.seat] ? '' : ' · 동료가 원합니다'}` : '';
      };
      this.coopVotes();
    }
    root().appendChild(m);
  }
  coopVotes: (() => void) | null = null;

  // ---------------- co-op ----------------
  coopMenu(prefill = '') {
    this.clear();
    this.current = 'coop';
    const m = el('div', 'modal coop');
    m.innerHTML = `<div class="box">
      ${head('협동 2~4인', 'close')}
      <p class="sub">최대 넷이 같은 경기장에서 싸웁니다. 사람이 많을수록 적도 많아지고 단단해집니다. 쓰러진 동료 곁에 3초 서 있으면 일으킬 수 있습니다.</p>
      <div class="coop-opts">
        <button class="btn primary" data-a="quick"><b>빠른 매칭</b><small>2~4명이 모이면 출발</small></button>
        <button class="btn" data-a="create"><b>방 만들기</b><small>코드로 친구 초대</small></button>
        <button class="btn" data-a="bot"><b>봇과 연습</b><small>인터넷 없이 내 기기에서</small></button>
      </div>
      <form class="coop-join"><input name="code" maxlength="5" placeholder="방 코드" autocomplete="off" spellcheck="false" value="${escapeHtml(prefill)}"><button class="btn" type="submit">참가</button></form>
      <p class="coop-note">빠른 매칭은 클래식 1에서 합니다. 방을 만들면 지금 로비에서 고른 스테이지에서 싸웁니다. 둘이 모이면 방장이 시작할 수 있고, 넷이 차면 저절로 시작합니다.<br>서버는 미국 서부를 거쳐서 핑이 100ms를 넘습니다. 패리는 내 화면 기준으로 판정합니다.</p>
    </div>`;
    m.querySelector<HTMLElement>('[data-a=quick]')!.onclick = () => { sfx.cue('ui_go'); this.app.coopQuick(); };
    m.querySelector<HTMLElement>('[data-a=create]')!.onclick = () => { sfx.cue('ui_open'); this.app.coopCreate(); };
    m.querySelector<HTMLElement>('[data-a=bot]')!.onclick = () => { sfx.cue('ui_go'); this.app.coopBot(); };
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => { sfx.cue('ui_close'); this.lobby(); };
    const form = m.querySelector<HTMLFormElement>('.coop-join')!;
    form.onsubmit = (e) => {
      e.preventDefault();
      const code = String(new FormData(form).get('code') ?? '').trim().toUpperCase();
      if (!/^[A-Z2-9]{5}$/.test(code)) {
        sfx.deny();
        this.toast('방 코드는 다섯 글자입니다');
        return;
      }
      sfx.ui();
      this.app.coopJoin(code);
    };
    root().appendChild(m);
  }

  /** the waiting room: the code to share, who is in, and a way out */
  coopWait(v: { title: string; code: string; sub: string; seats: ({ name: string; me?: boolean; host?: boolean; off?: boolean } | null)[]; status: string; share: boolean; start?: number }) {
    let m = document.querySelector<HTMLElement>('.modal.coop-wait');
    if (!m || this.current !== 'coop-wait') {
      this.clear();
      this.current = 'coop-wait';
      m = el('div', 'modal coop-wait');
      root().appendChild(m);
    }
    // only the words changed: leave the buttons alone, so a press on one is not lost under a redraw
    const key = JSON.stringify([v.title, v.code, v.seats, v.share, v.start]);
    if (m.dataset.key === key) {
      m.querySelector('.sub')!.textContent = v.sub;
      m.querySelector('.coop-status')!.textContent = v.status;
      return;
    }
    m.dataset.key = key;
    const link = `${location.origin}${location.pathname}?room=${v.code}`;
    m.innerHTML = `<div class="box">
      ${head(v.title)}
      ${v.code ? `<div class="room-code">${v.code}</div>` : '<div class="spinner"></div>'}
      <p class="sub">${v.sub}</p>
      ${v.share ? `<div class="btnrow"><button class="btn small cyan" data-a="copy">${ic('copy')}초대 링크 복사</button><button class="btn small" data-a="copycode">${ic('copy')}코드 복사</button>${cloud.user ? `<button class="btn small primary" data-a="friends">${ic('user')}친구 초대</button>` : ''}</div>` : ''}
      <div class="seats ${v.seats.length < 3 ? 'two' : ''}">${v.seats.map((n, i) => `<div class="seat ${n ? 'in' : ''} ${n?.off ? 'off' : ''}"${n && !n.me && isAccount(n.name) ? ` data-u="${escapeHtml(n.name)}" role="button" tabindex="0"` : ''} style="--pc:${hex(SEAT_COLORS[i])}"><i>${i + 1}P${n?.host ? ' · 방장' : ''}${n?.me ? ' · 나' : ''}</i><b>${n ? (n.off ? '연결 끊김' : n.name === GUEST_NAME || n.name === `${i + 1}P` ? '게스트' : escapeHtml(n.name)) : '빈자리'}</b></div>`).join('')}</div>
      <p class="coop-status">${v.status}</p>
      <div class="btnrow">${v.start ? `<button class="btn primary" data-a="start" ${v.start < 2 ? 'disabled' : ''}>${v.start < 2 ? '둘부터 시작' : `${v.start}명이서 시작`}</button>` : ''}<button class="btn ghost" data-a="cancel">나가기</button></div>
    </div>`;
    m.querySelector<HTMLElement>('[data-a=start]')?.addEventListener('click', () => {
      sfx.cue('ui_go');
      this.app.coopStart();
    });
    const copy = (text: string, msg: string) => {
      navigator.clipboard?.writeText(text).then(() => this.toast(msg), () => this.toast(text));
    };
    m.querySelector<HTMLElement>('[data-a=friends]')?.addEventListener('click', () => {
      sfx.cue('ui_open');
      friends(this);
    });
    this.namesOpen(m);
    m.querySelector<HTMLElement>('[data-a=copy]')?.addEventListener('click', () => copy(link, '초대 링크를 복사했습니다'));
    m.querySelector<HTMLElement>('[data-a=copycode]')?.addEventListener('click', () => copy(v.code, '방 코드를 복사했습니다'));
    m.querySelector<HTMLElement>('[data-a=cancel]')!.onclick = () => {
      sfx.cue('ui_close');
      this.app.coopCancel();
    };
  }

  /** every element carrying an account's name opens that account's profile */
  private namesOpen(m: HTMLElement) {
    m.querySelectorAll<HTMLElement>('[data-u]').forEach((b) => {
      const go = () => {
        sfx.cue('ui_open');
        profile(this, b.dataset.u!);
      };
      b.onclick = go;
      b.onkeydown = (e) => e.key === 'Enter' && go();
    });
  }

  // ---------------- account ----------------
  private mountAccount(w: HTMLElement) {
    const slot = w.querySelector<HTMLElement>('.acct-slot');
    if (!slot) return;
    const paint = () => {
      if (!slot.isConnected) return unsub();
      const st = cloud.status;
      if (st === 'off' || st === 'checking') {
        slot.innerHTML = '';
        return;
      }
      const label = st === 'nodb' ? '서버 미연결' : cloud.user ? cloud.user : '로그인';
      const dot = st === 'syncing' ? 'sync' : st === 'error' || st === 'nodb' ? 'err' : cloud.user ? 'ok' : '';
      slot.innerHTML = `<button class="acct ${dot}"><i class="dot"></i>${escapeHtml(label)}</button>`;
      slot.querySelector<HTMLElement>('button')!.onclick = () => {
        sfx.cue('ui_open');
        if (cloud.user) this.accountPanel();
        else if (st !== 'nodb') this.loginPanel('login');
      };
    };
    const unsub = cloud.subscribe(paint);
    paint();
  }

  /** `first`: the welcome shown on launch to someone who isn't signed in; it can be waved off as a guest */
  loginPanel(mode: 'login' | 'signup', first = false) {
    document.querySelector('.modal.acct-modal')?.remove();
    const m = el('div', `modal acct-modal${first ? ' welcome' : ''}`);
    const signup = mode === 'signup';
    // nothing on this device to lose: no scary warning
    const fresh = isFresh(save);
    m.innerHTML = `<form class="box small acct-form" autocomplete="on">
      ${first ? '' : head('계정', 'close')}
      ${first ? `<div class="welcome-head"><b>PARRY CUBE</b><span>${signup ? '계정을 만들면 진행이 저장되고 랭킹에 이름이 오릅니다' : '로그인하면 진행이 저장되고 랭킹에 이름이 오릅니다'}</span></div>` : ''}
      <div class="tabs acct-tabs">
        <button type="button" data-m="login" class="${signup ? '' : 'on'}">로그인</button>
        <button type="button" data-m="signup" class="${signup ? 'on' : ''}">회원가입</button>
      </div>
      <label class="field"><span>아이디</span><input name="id" maxlength="16" autocomplete="username" spellcheck="false" autocapitalize="off" required></label>
      <label class="field"><span>비밀번호</span><input name="pw" type="password" maxlength="64" autocomplete="${signup ? 'new-password' : 'current-password'}" required></label>
      ${signup ? '<label class="field"><span>비밀번호 확인</span><input name="pw2" type="password" maxlength="64" autocomplete="new-password" required></label>' : ''}
      ${signup ? '<p class="form-note">아이디: 영문·숫자·밑줄 3~16자 (대소문자 구분 없음) · 비밀번호: 6자 이상</p>' : first ? '' : '<p class="form-note">로그인하면 진행 상황이 클라우드에 저장됩니다</p>'}
      ${fresh ? '' : `<p class="form-warn">${signup ? '새 계정은 <b>처음부터</b> 시작합니다. 이 기기에 쌓인 골드·무기·스킨·기록은 사라집니다.' : '로그인하면 이 기기의 진행이 <b>계정에 저장된 진행</b>으로 바뀝니다. 이 기기에만 있던 골드·무기·기록은 사라집니다.'}</p>`}
      <p class="form-err" role="alert"></p>
      <button class="btn primary" type="submit">${signup ? '가입하기' : '로그인'}</button>
      <p class="acct-switch">${signup ? '이미 계정이 있나요? <button type="button" data-m="login">로그인</button>' : '처음이신가요? <button type="button" data-m="signup">회원가입</button>'}</p>
      ${first ? '<button class="btn ghost" type="button" data-a="close">게스트로 시작</button>' : ''}
    </form>`;
    const form = m.querySelector('form')!;
    const err = m.querySelector<HTMLElement>('.form-err')!;
    m.querySelectorAll<HTMLElement>('[data-m]').forEach(
      (b) =>
        (b.onclick = () => {
          if (b.dataset.m === mode) return;
          sfx.cue('ui_tab');
          this.loginPanel(b.dataset.m as 'login' | 'signup', first);
        }),
    );
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => {
      sfx.cue('ui_close');
      if (first) this.app.playAsGuest();
      m.remove();
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const id = String(fd.get('id') ?? '').trim();
      const pw = String(fd.get('pw') ?? '');
      if (signup && pw !== String(fd.get('pw2') ?? '')) {
        err.textContent = '두 비밀번호가 서로 다릅니다';
        return;
      }
      const btn = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      btn.disabled = true;
      err.textContent = '';
      try {
        const how = await signIn(mode, id, pw, (info) => this.confirmSwitch(info));
        sfx.cue('login_ok');
        m.remove();
        this.toast(signup ? `${cloud.user}님, 환영합니다 · 처음부터 시작합니다` : how === 'loaded' ? `${cloud.user}님, 어서 오세요 · 저장된 진행을 불러왔습니다` : `${cloud.user}님, 어서 오세요 · 저장된 진행이 없어 처음부터 시작합니다`);
      } catch (x) {
        sfx.deny();
        err.textContent = errorText(x);
        btn.disabled = false;
      }
    };
    root().appendChild(m);
    m.querySelector<HTMLInputElement>('input[name=id]')!.focus();
  }

  // ---------------- ranking ----------------
  private rankBoard: Board = '1s';
  ranking(board: Board = this.rankBoard) {
    this.rankBoard = board;
    document.querySelector('.modal.rank-modal')?.remove();
    const m = el('div', 'modal rank-modal');
    const world = parseInt(board), coop = board.endsWith('c'), realm = realmOf(world);
    const tab = (b: Board, label: string, on: boolean) => `<button type="button" data-b="${b}" class="${on ? 'on' : ''}">${label}</button>`;
    m.innerHTML = `<div class="box rank-box">
      ${head('랭킹', 'close')}
      <div class="rank-tabs-wrap" style="display:grid;gap:4px">${REALMS.filter((x) => isBuilt(x.stages[0].id)).length > 1 ? `<div class="tabs rank-tabs realm">${REALMS.filter((x) => isBuilt(x.stages[0].id)).map((x) => tab(`${x === realm ? world : x.stages[0].id}${coop ? 'c' : 's'}`, x.name, x === realm)).join('')}</div>` : ''}
      <div class="tabs rank-tabs">${realm.stages.filter((s) => isBuilt(s.id)).map((s) => tab(`${s.id}${coop ? 'c' : 's'}`, s.name, s.id === world)).join('')}</div>
      <div class="tabs rank-tabs mode">${tab(`${world}s`, '혼자', !coop)}${tab(`${world}c`, '협동', coop)}</div></div>
      <div class="rank-list"><div class="spinner"></div></div>
      <div class="rank-me"></div>
      <p class="form-note rank-formula">점수 = 생존 초×10 + 처치×3 + 퍼펙트×20 + 레벨×15 + 클리어 5,000 · 계정마다 최고 기록 하나</p>
    </div>`;
    m.querySelectorAll<HTMLElement>('[data-b]').forEach((b) => {
      b.onclick = () => {
        if (b.classList.contains('on')) return;
        sfx.cue('ui_tab');
        this.ranking(b.dataset.b as Board);
      };
    });
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => { sfx.cue('ui_close'); m.remove(); };
    root().appendChild(m);
    const list = m.querySelector<HTMLElement>('.rank-list')!;
    const mine = m.querySelector<HTMLElement>('.rank-me')!;
    const guestNote = () => {
      if (cloud.user) return;
      mine.innerHTML = `<p class="rank-guest">로그인하면 내 기록이 랭킹에 오릅니다</p><button class="btn small" data-a="login">로그인 · 회원가입</button>`;
      mine.querySelector<HTMLElement>('[data-a=login]')!.onclick = () => { sfx.cue('ui_open'); m.remove(); this.loginPanel('login'); };
    };
    if (!rankingUsable()) {
      list.innerHTML = '<p class="rank-empty">랭킹 서버에 연결할 수 없습니다</p>';
      return;
    }
    fetchRanking(board).then(
      (r) => {
        if (!m.isConnected || this.rankBoard !== board) return;
        const meName = cloud.user.toLowerCase();
        list.innerHTML = r.top.length
          ? r.top.map((row) => this.rankRow(row, row.name.toLowerCase() === meName)).join('')
          : `<p class="rank-empty">아직 기록이 없습니다. 첫 번째 주인공이 되어 보세요</p>`;
        this.namesOpen(list);
        if (r.me && r.me.rank > r.top.length) mine.innerHTML = `<p class="rank-mine-h">내 순위 · 전체 ${fmt(r.total)}명 중</p>${this.rankRow(r.me, true)}`;
        else if (cloud.user && !r.me) mine.innerHTML = `<p class="rank-guest">${escapeHtml(cloud.user)} · 아직 이 랭킹에 기록이 없습니다</p>`;
        else if (r.me) mine.innerHTML = `<p class="rank-guest">전체 ${fmt(r.total)}명 중 <b>${r.me.rank}위</b></p>`;
        guestNote();
        list.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
      },
      (e) => {
        if (!m.isConnected) return;
        list.innerHTML = `<p class="rank-empty">${escapeHtml(errorText(e))}</p>`;
        guestNote();
      },
    );
  }

  private rankRow(r: RankRow, me: boolean) {
    const t = `${Math.floor(r.time / 60)}:${String(r.time % 60).padStart(2, '0')}`;
    const medal = r.rank <= 3 ? ` m${r.rank}` : '';
    const gun = GUNS.find((g) => g.id === r.gun)?.name ?? '';
    const sword = SWORDS.find((x) => x.id === r.sword)?.name ?? '';
    return `<div class="rank-row${me ? ' me' : ''}${medal}" data-u="${escapeHtml(r.name)}" role="button" tabindex="0">
      <i class="rk">${r.rank}</i>
      <div class="who"><b>${escapeHtml(r.name)}</b>${r.won ? '<em>클리어</em>' : ''}<small>${escapeHtml([gun, sword].filter(Boolean).join(' · '))}</small></div>
      <div class="stat"><b>${fmt(r.score)}</b><small>${t} · 처치 ${fmt(r.kills)} · 퍼펙트 ${r.perfects} · Lv ${r.level}</small></div>
    </div>`;
  }

  /** what the run did to the ranking, written under the result once the server answers */
  rankNote(r: ScoreResult | null, guest: boolean) {
    const n = document.querySelector<HTMLElement>('.modal .rank-note');
    if (!n) return;
    if (guest) {
      n.innerHTML = '로그인하면 이 기록이 랭킹에 오릅니다';
      n.className = 'rank-note dim';
      return;
    }
    if (!r) {
      n.textContent = '';
      return;
    }
    n.className = `rank-note${r.improved ? ' best' : ''}`;
    n.innerHTML = r.improved
      ? `신기록 <b>${fmt(r.score)}</b>점 · 랭킹 <b>${r.rank}위</b>`
      : `${fmt(r.score)}점 · 내 최고 ${fmt(r.best)}점 (랭킹 ${r.rank}위)`;
  }

  // ---------------- tutorial ----------------
  private tutKey = '';
  /** the lesson card at the top of the screen, refreshed only when its text changes */
  tutorial(v: TutView | null) {
    let card = document.querySelector<HTMLElement>('.tut');
    if (!v) {
      card?.remove();
      this.tutKey = '';
      return;
    }
    const key = `${v.idx}|${v.progress}|${v.hint}|${v.cleared}`;
    if (card && key === this.tutKey) return;
    this.tutKey = key;
    const fresh = !card || card.dataset.idx !== String(v.idx);
    if (!card) {
      card = el('div', 'tut');
      document.getElementById('screens')!.appendChild(card);
    }
    card.dataset.idx = String(v.idx);
    const dots = Array.from({ length: v.total }, (_, i) => `<i class="${i < v.idx ? 'done' : i === v.idx ? 'now' : ''}"></i>`).join('');
    card.className = `tut${v.cleared ? ' cleared' : ''}${fresh ? ' enter' : ''}`;
    card.innerHTML = `
      <div class="tut-top"><span class="tut-step">튜토리얼 ${v.idx + 1} / ${v.total}</span><b class="tut-title">${v.title}</b>
        ${v.progress ? `<span class="tut-prog">${v.progress}</span>` : ''}<button class="tut-skip" type="button">건너뛰기</button></div>
      <p class="tut-body">${v.body}</p>
      ${v.cleared ? '<p class="tut-ok">좋습니다! 다음 단계로 넘어갑니다</p>' : v.hint ? `<p class="tut-hint">${v.hint}</p>` : ''}
      <div class="tut-dots">${dots}</div>`;
    card.querySelector<HTMLElement>('.tut-skip')!.onclick = () => {
      sfx.cue('ui_close');
      this.app.skipTutorial();
    };
  }

  tutorialDone(reward: number, onDone: () => void) {
    this.clear();
    const m = el('div', 'modal');
    m.innerHTML = `<div class="box">
      <h2 class="headline win">튜토리얼 완료</h2>
      <p class="sub">이동 · 자동 사격 · 베기 · 패리 · 반사 · 퍼펙트 · 대시 · 레벨 업</p>
      ${reward ? `<div class="total"><b class="coin"></b>+${fmt(reward)}<span>보유 ${fmt(save.gold)}</span></div>` : ''}
      <p class="sub">상점에서 무기를 사고, 출격해서 최종 보스를 쓰러뜨리세요. +5까지 강화한 무기는 각성할 수 있습니다.</p>
      <button class="btn primary" data-a="ok">로비로</button>
    </div>`;
    m.querySelector<HTMLElement>('[data-a=ok]')!.onclick = () => {
      sfx.cue('ui_close');
      onDone();
    };
    root().appendChild(m);
  }

  /** the last word before this device's progress is thrown away */
  private confirmSwitch(info: SwitchInfo): Promise<boolean> {
    return new Promise((resolve) => {
      const m = el('div', 'modal acct-modal confirm-switch');
      const line = (s: Summary) =>
        `골드 ${fmt(s.gold)} · 무기 ${s.weapons}개 · 스킨 ${s.skins}개 · 출격 ${s.runs}회 · 최고 ${Math.floor(s.bestTime / 60)}분 ${Math.floor(s.bestTime % 60)}초`;
      const signup = info.mode === 'signup';
      m.innerHTML = `<div class="box small">
        ${head('주의')}
        <p class="warn-big">${signup ? '새 계정은 처음부터 시작합니다.' : info.account ? '이 기기의 진행이 계정에 저장된 진행으로 바뀝니다.' : '이 계정에는 저장된 진행이 없습니다. 처음부터 시작합니다.'}</p>
        <div class="acct-info"><span>사라지는 진행 (이 기기)</span></div>
        <p class="sum lose-sum">${line(info.local)}</p>
        ${info.account ? `<div class="acct-info"><span>불러올 진행 (계정)</span></div><p class="sum">${line(info.account)}</p>` : ''}
        <div class="btnrow"><button class="btn ghost" data-a="no">취소</button><button class="btn primary" data-a="go">계속</button></div>
      </div>`;
      const done = (v: boolean) => {
        sfx.ui();
        m.remove();
        resolve(v);
      };
      m.querySelector<HTMLElement>('[data-a=go]')!.onclick = () => done(true);
      m.querySelector<HTMLElement>('[data-a=no]')!.onclick = () => done(false);
      root().appendChild(m);
    });
  }

  accountPanel() {
    document.querySelector('.modal.acct-modal')?.remove();
    const m = el('div', 'modal acct-modal');
    const when = cloud.lastSync ? new Date(cloud.lastSync).toLocaleString('ko-KR', { hour12: false }) : '-';
    m.innerHTML = `<div class="box small">
      ${head('계정', 'close')}
      <div class="acct-info"><span>아이디</span><b>${escapeHtml(cloud.user)}</b></div>
      <div class="acct-info"><span>마지막 저장</span><b class="when">${when}</b></div>
      <button class="btn" data-a="me">내 프로필</button>
      <button class="btn" data-a="sync">지금 저장</button>
      <button class="btn danger" data-a="out">로그아웃</button>
    </div>`;
    m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => m.remove();
    m.querySelector<HTMLElement>('[data-a=me]')!.onclick = () => {
      sfx.cue('ui_open');
      m.remove();
      profile(this, cloud.user);
    };
    m.querySelector<HTMLElement>('[data-a=sync]')!.onclick = async () => {
      sfx.ui();
      try {
        await syncNow();
        this.toast('클라우드에 저장했습니다');
        m.remove();
      } catch (x) {
        this.toast(errorText(x));
      }
    };
    m.querySelector<HTMLElement>('[data-a=out]')!.onclick = async () => {
      sfx.ui();
      await signOut();
      this.toast('로그아웃');
      m.remove();
    };
    root().appendChild(m);
  }

  /** this device and the cloud disagree: let the player pick which progress to keep */
  conflict(c: ConflictChoice) {
    document.querySelector('.modal.acct-modal')?.remove();
    const m = el('div', 'modal acct-modal');
    const card = (title: string, s: Summary, k: 'local' | 'cloud') => `
      <button class="pick" data-k="${k}">
        <b>${title}</b>
        <span><i>골드</i>${fmt(s.gold)}</span>
        <span><i>무기</i>${s.weapons}</span>
        <span><i>스킨</i>${s.skins}</span>
        <span><i>출격</i>${s.runs}</span>
        <span><i>최고 기록</i>${Math.floor(s.bestTime / 60)}분 ${Math.floor(s.bestTime % 60)}초</span>
        ${s.updated ? `<em>${new Date(s.updated).toLocaleString('ko-KR', { hour12: false })}</em>` : '<em>현재 기기</em>'}
      </button>`;
    m.innerHTML = `<div class="box">
      ${head('저장 데이터 선택')}
      <p class="sub">이 기기와 클라우드의 진행 상황이 다릅니다. 남길 쪽을 선택하면 다른 쪽은 덮어씁니다.</p>
      <div class="picks">${card('이 기기', c.local, 'local')}${card('클라우드', c.cloud, 'cloud')}</div>
    </div>`;
    m.querySelectorAll<HTMLElement>('.pick').forEach(
      (b) =>
        (b.onclick = async () => {
          sfx.ui();
          m.remove();
          await c.choose(b.dataset.k as 'local' | 'cloud');
          this.toast(b.dataset.k === 'cloud' ? '클라우드에 저장된 진행을 불러왔습니다' : '이 기기의 진행을 클라우드에 저장했습니다');
        }),
    );
    root().appendChild(m);
  }

  /** a gun given to this account by name */
  // ---------------- the Christmas event ----------------
  private eventTimer = 0;
  /** the card in the lobby: a clock until it opens, then what has been gathered */
  private eventCard() {
    const c = document.querySelector<HTMLElement>('.xcard');
    if (!c) return;
    const x = save.xmas, on = save.world === EVENT_WORLD && mayEnter();
    const html = !isOpen()
      ? `<i>${ic('tree')}크리스마스 이벤트</i><b class="xclock">${clockText(untilOpen())}</b><small>12월 25일 0시에 열립니다</small>`
      : x.open
        ? `<i>${ic('tree')}성탄 전야</i><b>${on ? '이 맵으로 출격' : '입장 가능'}</b><small>${ic('candy')}${fmt(x.candy)} · ${TIERS[x.tier].name}</small>`
        : `<i>${ic('tree')}크리스마스 이벤트</i><b>${ic('candy')}${fmt(x.candy)} / ${TICKET}</b><span class="xbar"><u style="width:${Math.min(100, (x.candy / TICKET) * 100)}%"></u></span>`;
    if (c.dataset.h !== html) {
      c.dataset.h = html;
      c.innerHTML = html;
    }
    c.classList.toggle('sel', on);
    c.classList.toggle('ready', isOpen() && !x.open && x.candy >= TICKET);
    c.classList.toggle('soon', !isOpen() && untilOpen() < 60_000);
  }
  /** midnight: the lobby changes where it stands, other screens get a word */
  eventOpened(inLobby: boolean) {
    if (!inLobby) return;
    const b = el('div', 'xopen', `<b>메리 크리스마스</b><span>크리스마스 이벤트가 열렸습니다</span><div class="xconf">${Array.from({ length: 44 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${((i * 53) % 90) / 100}s;--c:${XC[i % 5]};--r:${i % 3}"></i>`).join('')}</div>`);
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 4600);
    this.eventCard();
    const open = document.querySelector('.modal.xmas');
    if (open) {
      open.remove();
      this.event();
    }
  }
  /** what one of the three limited things is, and how far along it is */
  private prizeTile(cat: PrizeCat) {
    const id = PRIZE[cat], st = prizeStage(cat), t = el('div', `xp s${st}`);
    const d = cat === 'job' ? jobAt(jobById(id), st === 2 ? 1 : 0) : cat === 'gun' ? gunAt(gunById(id), st === 2 ? AWAKEN_LV : 0) : swordAt(swordById(id), st === 2 ? AWAKEN_LV : 0);
    t.innerHTML = `<u></u><div class="pvbox"></div><i>${{ gun: '총', sword: '검', job: '직업' }[cat]}</i><b>${d.name}</b><small>${st === 2 ? (cat === 'job' ? '전직 완료' : '각성 완료') : st === 1 ? (cat === 'job' ? '보유 · 한 번 더 나오면 전직' : '보유 · 한 번 더 나오면 각성') : '아직 없음'}</small>`;
    t.querySelector('.pvbox')!.appendChild(previewCanvas({ cat, id, awake: st === 2 && cat !== 'job', path: st === 2 ? 1 : 0 }));
    return t;
  }
  /** the present as a skin for the cube: not a matter of luck, it costs candy */
  private wrapTile() {
    const has = hasWrap(), worn = save.eq.skin === WRAP.id, need = WRAP.candy - save.xmas.candy, d = skinById(WRAP.id);
    const t = el('div', `xp wrap s${has ? 2 : 1}`, `<u>${has ? '보유' : `${ic('candy')}${WRAP.candy}`}</u><div class="pvbox"></div><i>스킨</i><b>${d.name}</b>${
      worn ? '<small>장착 중</small>' : has ? '<button class="btn" data-a="wear">장착</button>' : `<button class="btn${need > 0 ? '' : ' primary'}" data-a="wrap"${need > 0 ? ' disabled' : ''}>${need > 0 ? `사탕 ${need}개 더` : '받기'}</button>`}`);
    t.querySelector('.pvbox')!.appendChild(previewCanvas({ cat: 'skin', id: WRAP.id }));
    return t;
  }
  /** what a difficulty still gives, in one line */
  private tierLine(i: number) {
    const o = odds(i), left = PRIZES.filter((c) => o[c] > 0);
    if (!left.length) return `다 모음 · <b class="coin"></b>${fmt(TIERS[i].gold)}`;
    return `${left.map((c) => ({ gun: '총', sword: '검', job: '직업' })[c]).join('·')} ${Math.round(left.reduce((a, c) => a + o[c], 0) * 100)}%`;
  }
  private prizeRow(z: Prize) {
    if (!z.cat) return el('div', 'spoil', `<div class="pvbox"><b class="coin"></b></div><div><b>골드 ${fmt(z.gold)}</b><small>${z.missed ? '이번에는 한정 보상이 나오지 않았습니다 · 난이도가 높을수록 잘 나옵니다' : z.dry ? '이 난이도의 한정 보상은 다 모았습니다 · 나머지는 더 어려운 곳에서 나옵니다' : '한정 보상을 모두 모았습니다'}</small></div>`);
    const cat = z.cat, id = z.id!;
    const d = cat === 'job' ? jobAt(jobById(id), z.woke ? 1 : 0) : cat === 'gun' ? gunAt(gunById(id), z.woke ? AWAKEN_LV : 0) : swordAt(swordById(id), z.woke ? AWAKEN_LV : 0);
    const row = el('div', 'spoil', `<div class="pvbox"></div><div><b>${d.name}</b><small>한정 ${{ gun: '총', sword: '검', job: '직업' }[cat]} · ${z.woke ? (cat === 'job' ? '전직했습니다' : '각성했습니다') : '새로 얻음 · 장비에서 장착'}</small></div>`);
    row.querySelector('.pvbox')!.appendChild(previewCanvas({ cat, id, awake: z.woke && cat !== 'job', path: z.woke ? 1 : 0 }));
    return row;
  }
  /** the event window */
  event() {
    const x = save.xmas, open = isOpen(), m = el('div', `modal xmas${open && x.open ? ' in' : ''}`);
    this.eventCard();
    m.innerHTML = `<div class="box wide">
      ${head('크리스마스 이벤트', 'close')}
      ${mayGift() ? `<button type="button" class="btn small xgift" data-a="desk">${ic('present')}유저에게 선물 보내기 · 개발자 전용</button>` : ''}
      ${open ? '' : `<div class="xcount"><small>12월 25일 0시 0분에 열립니다</small><b class="xclock">${clockText(untilOpen())}</b></div>`}
      <ol class="xsteps">
        <li><b>사탕 모으기</b><span>모든 스테이지의 적이 가끔 떨어뜨립니다. 정예는 2개, 보스는 10개</span></li>
        <li><b>맵 열기</b><span>사탕 ${TICKET}개로 '성탄 전야'를 엽니다. 한 번 열면 계속 들어갈 수 있습니다</span></li>
        <li><b>세 보스 잡기</b><span>한정 직업, 검, 총 중 하나를 확률로 얻습니다. 어려울수록 강한 것이 나오고, 같은 것이 또 나오면 각성합니다</span></li>
      </ol>
      <div class="xprizes"></div>
      ${open && x.open ? `<div class="xtiers">${TIERS.map((t, i) => `<button class="xt t${i}${i === x.tier ? ' sel' : ''}" data-t="${i}"><b>${t.name}</b><small>${t.note} · 골드 ×${t.mul}</small><em>${this.tierLine(i)}</em></button>`).join('')}</div>` : ''}
      <div class="xgo${open && x.open ? ' full' : ''}"${open ? '' : ' hidden'}>
        <div class="xhave">${ic('candy')}<b>${fmt(x.candy)}</b>${x.open ? `<span>클리어 ${x.wins}회</span>` : `<span>/ ${TICKET}</span><span class="xbar"><u style="width:${Math.min(100, (x.candy / TICKET) * 100)}%"></u></span>`}</div>
        ${!open ? '' : x.open
          ? `<button class="btn" data-a="swap"${x.candy < SWAP.candy ? ' disabled' : ''}>사탕 ${SWAP.candy} ${ic('right')} <b class="coin"></b>${fmt(SWAP.gold)}</button><button class="btn cyan" data-a="coop">${ic('coop')}협동</button><button class="btn primary" data-a="go">출격</button>`
          : `<button class="btn primary" data-a="open"${x.candy < TICKET ? ' disabled' : ''}>${x.candy < TICKET ? `사탕 ${TICKET - x.candy}개 더` : `맵 열기 · 사탕 ${TICKET}`}</button>`}
      </div>
    </div>`;
    const tiles = m.querySelector('.xprizes')!;
    for (const c of PRIZES) tiles.appendChild(this.prizeTile(c));
    if (open) tiles.appendChild(this.wrapTile());
    tiles.classList.toggle('four', open);
    /** the chance of each at the difficulty that is picked */
    const chances = () => {
      if (!open || !x.open) return tiles.querySelectorAll('.xp:not(.wrap) u').forEach((u) => u.remove());
      const o = odds(save.xmas.tier);
      PRIZES.forEach((c, i) => {
        const t = tiles.children[i], st = prizeStage(c), k = Math.round(o[c] * 100);
        t.classList.toggle('no', !k && st < 2);
        t.querySelector('u')!.textContent = st === 2 ? '완료' : k ? `${k}%` : '안 나옴';
      });
    };
    chances();
    const on = (a: string, f: () => void) => {
      const b = m.querySelector<HTMLElement>(`[data-a=${a}]`);
      if (b) b.onclick = f;
    };
    const again = () => (m.remove(), this.event());
    m.querySelectorAll<HTMLElement>('.xt').forEach((b) => (b.onclick = () => {
      this.app.eventTier(Number(b.dataset.t));
      sfx.ui();
      m.querySelectorAll('.xt').forEach((q) => q.classList.toggle('sel', q === b));
      chances();
      this.eventCard();
    }));
    on('close', () => { sfx.cue('ui_close'); m.remove(); });
    on('desk', () => { sfx.cue('ui_open'); giftDesk(this); });
    on('open', () => {
      if (!this.app.eventOpen()) return sfx.deny();
      sfx.cue('xmas_open');
      m.remove();
      this.lobby();
      this.event();
    });
    on('wrap', () => {
      if (!this.app.eventWrap()) return sfx.deny();
      sfx.cue('xmas_open');
      again();
    });
    on('wear', () => {
      save.eq.skin = WRAP.id;
      persist();
      sfx.cue('eq_skin');
      m.remove();
      this.lobby();
      this.event();
    });
    on('swap', () => {
      if (!this.app.eventSwap()) return sfx.deny();
      sfx.cue('candy');
      document.querySelectorAll('.lobby .gold').forEach((q) => (q.outerHTML = this.goldChip()));
      again();
    });
    on('go', () => { sfx.cue('ui_go'); m.remove(); this.app.pickWorld(EVENT_WORLD); this.lobby(); this.app.startRun(); });
    on('coop', () => { sfx.cue('ui_open'); m.remove(); this.app.pickWorld(EVENT_WORLD); this.coopMenu(); });
    root().appendChild(m);
    const clock = m.querySelector('.xcount .xclock');
    if (clock) {
      const t = window.setInterval(() => (m.isConnected ? (clock.textContent = clockText(untilOpen())) : clearInterval(t)), 250);
    }
  }

  gift(id: string, then: () => void) {
    if (id.startsWith('gold:')) {
      const m = el('div', 'modal gift r-legendary');
      m.innerHTML = `<div class="box">${head('선물 도착')}<div class="gift-name"><b>골드 ${(+id.slice(5)).toLocaleString()}</b></div><p class="sub">지갑에 바로 넣어 두었습니다.</p><div class="gift-foot"><button class="btn primary" data-a="ok">받기</button></div></div>`;
      m.querySelector<HTMLElement>('[data-a=ok]')!.onclick = () => (sfx.cue('ui_close'), m.remove(), this.lobby(), then());
      sfx.cue('relic_get');
      return void root().appendChild(m);
    }
    const d = gunById(id), m = el('div', 'modal gift r-admin');
    m.innerHTML = `<div class="box">
      ${head('선물 도착')}
      <div class="pvbox"></div>
      <div class="gift-name"><span class="rr">${RARITY[d.rarity].name}</span><b>${d.name}</b><em>+${save.guns[id]}</em></div>
      <p class="sub">${d.desc}</p>
      <ul>${d.hold.split(' · ').map((t) => t.split(': ')).map(([a, b]) => `<li><b>${a}</b>${b ?? ''}</li>`).join('')}</ul>
      <div class="gift-foot"><button class="btn" data-a="ok">닫기</button><button class="btn primary" data-a="on">바로 장착</button></div>
    </div>`;
    m.querySelector('.pvbox')!.appendChild(previewCanvas({ cat: 'gun', id }));
    const done = () => (m.remove(), then());
    m.querySelector<HTMLElement>('[data-a=on]')!.onclick = () => {
      save.eq.gun = id;
      persist();
      sfx.cue('eq_gun');
      this.app.refreshDemo();
      done();
    };
    m.querySelector<HTMLElement>('[data-a=ok]')!.onclick = () => (sfx.cue('ui_close'), done());
    sfx.cue('relic_get');
    root().appendChild(m);
  }

  toast(msg: string) {
    // one at a time, for as long as it takes to read, and never over an open panel's own header
    document.querySelectorAll('.toast').forEach((o) => o.remove());
    const t = el('div', `toast${document.querySelector('.panel') ? ' aside' : ''}`, msg), ms = Math.min(4200, 1100 + t.textContent!.length * 55);
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 400);
  }
}

export { catalog };
