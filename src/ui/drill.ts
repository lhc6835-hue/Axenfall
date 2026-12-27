// Boss practice: pick any boss and stand before it at once. Shown to the makers' account only; it gives nothing.
import { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { Enemy } from '../game/enemies';
import { EVENT_WORLD, TIERS, eventCode } from '../game/event';
import { levelAt, type Drill, type DrillPlan } from '../game/drill';
import { REALMS, isBuilt, stageLabel } from '../game/realms';
import { save } from '../game/save';
import { worldById, type BossDef, type WorldDef } from '../game/worlds';
import { cloud } from '../net/cloud';
import { ADMINS } from '../net/goods';
import { ic } from './icons';
import { el, fmt, head, type UI } from './ui';
import type { RunResult } from '../game/run';

export const mayDrill = () => ADMINS.includes(cloud.user);
/** the lobby's button: there as soon as the account is known, gone when it signs out */
export function mountDrill(b: HTMLElement, ui: UI) {
  const paint = () => {
    if (!b.isConnected) return off();
    b.style.display = mayDrill() ? '' : 'none';
  };
  b.onclick = () => {
    sfx.cue('ui_open');
    drillMenu(ui);
  };
  const off = cloud.subscribe(paint);
  paint();
}

/** the choices stay as they were left for as long as the page is open */
const plan: DrillPlan = { world: 1, boss: 0, safe: false, alone: true, half: false, grown: true };
let tier = -1;
const FLAGS: [keyof DrillPlan & ('safe' | 'alone' | 'half' | 'grown'), string, string][] = [
  ['safe', '무적', '맞아도 체력이 줄지 않습니다'],
  ['alone', '보스만', '잡몹이 몰려오지 않습니다'],
  ['half', '체력 절반부터', '후반 패턴을 바로 봅니다'],
  ['grown', '업그레이드', '그 시점의 레벨만큼 받고 시작합니다'],
];

const PW = 76, PH = 64;
/** the bosses' pictures: the bosses themselves, standing still */
function portraits(box: HTMLElement) {
  const g = new Gfx(PW, PH);
  g.vignette = 0;
  g.buildVignette();
  const all = [...box.querySelectorAll<HTMLCanvasElement>('canvas')].map((c) => {
    const [w, i] = c.dataset.b!.split('.').map(Number), W = worldById(w), e = new Enemy(W.bosses[i].type, PW / 2, PH / 2 + 2, 1, false, !!W.toTheEnd);
    e.spawnT = 0;
    e.state = 'chase';
    c.width = PW;
    c.height = PH;
    return { x: c.getContext('2d')!, e };
  });
  let t = 1;
  const paint = () => {
    if (!box.isConnected) return clearInterval(id);
    t += 0.1;
    const seen = box.getBoundingClientRect();
    for (const { x, e } of all) {
      const r = x.canvas.getBoundingClientRect();
      if (r.bottom < seen.top || r.top > seen.bottom) continue;
      g.clear(0x0e0a1a);
      e.draw(g, t);
      g.present(x);
    }
  };
  const id = window.setInterval(paint, 100);
  paint();
}

/** the list of bosses */
export function drillMenu(ui: UI) {
  document.querySelector('.modal.drill')?.remove();
  if (tier < 0) tier = save.xmas.tier;
  const m = el('div', 'modal drill');
  const groups = (): [string, WorldDef][] => [
    ...REALMS.flatMap((r) => r.stages.filter((s) => isBuilt(s.id)).map((s): [string, WorldDef] => [`${stageLabel(s.id)} · ${s.name}`, worldById(s.id)])),
    ['성탄 전야', worldById(eventCode(tier))],
  ];
  const code = (W: WorldDef) => (W.id === EVENT_WORLD ? eventCode(tier) : W.id);
  const card = (W: WorldDef, B: BossDef, i: number) => `<button type="button" class="dr-boss" data-w="${code(W)}" data-i="${i}" style="--bc:${B.bar}">
    <canvas data-b="${code(W)}.${i}"></canvas><b>${B.name}</b><small>체력 ${fmt(Math.round(B.hp * (1 + (plan.grown ? levelAt(B.at) : 1) * 0.03)))}${plan.grown ? ` · Lv ${levelAt(B.at)}` : ''}</small></button>`;
  const paint = () => {
    const keep = m.querySelector('.dr-list')?.scrollTop ?? 0;
    m.innerHTML = `<div class="box dr-box">${head('보스 연습', 'close')}
      <div class="dr-flags">${FLAGS.map(([k, n, d]) => `<button type="button" data-f="${k}" aria-pressed="${plan[k]}" class="${plan[k] ? 'on' : ''}"><i>${plan[k] ? ic('check') : ''}</i><span><b>${n}</b><small>${d}</small></span></button>`).join('')}</div>
      <div class="dr-list">${groups().map(([name, W]) => `<section><h3>${name}${W.id === EVENT_WORLD ? `<span class="dr-tiers">${TIERS.map((t, i) => `<button type="button" data-t="${i}" class="${i === tier ? 'on' : ''}">${t.name}</button>`).join('')}</span>` : ''}</h3>
        <div class="dr-row">${W.bosses.map((B, i) => card(W, B, i)).join('')}</div></section>`).join('')}</div>
      <p class="dr-foot">지금 낀 장비로 싸웁니다. 골드, 기록, 숙련도는 쌓이지 않습니다</p></div>`;
    m.querySelector('.dr-list')!.scrollTop = keep;
    portraits(m.querySelector('.dr-list')!);
  };
  m.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.a === 'close') return void (sfx.cue('ui_close'), m.remove());
    if (b.dataset.f) {
      const k = b.dataset.f as (typeof FLAGS)[number][0];
      plan[k] = !plan[k];
      sfx.cue('ui_toggle');
      return paint();
    }
    if (b.dataset.t) {
      tier = Number(b.dataset.t);
      sfx.cue('ui_tab');
      return paint();
    }
    if (!b.dataset.w) return;
    plan.world = Number(b.dataset.w);
    plan.boss = Number(b.dataset.i);
    sfx.cue('ui_go');
    ui.app.startDrill({ ...plan });
  };
  document.getElementById('screens')!.appendChild(m);
  paint();
}

/** how it went, and once more */
export function drillResult(ui: UI, r: RunResult, d: Drill, name: string, left: number, again: () => void, list: () => void, lobby: () => void) {
  ui.clear();
  const m = el('div', 'modal'), s = d.since < 0 ? 0 : Math.max(0, r.time - d.since);
  m.innerHTML = `<div class="box result dr-result">
    <h2 class="headline ${r.won ? 'win' : 'lose'}">${r.won ? '격파' : '패배'}</h2><p class="sub">${name}</p>
    <div class="res">
      <div><i>싸운 시간</i><b>${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초</b></div>
      <div><i>보스 남은 체력</i><b>${r.won ? 0 : Math.max(1, Math.ceil(left * 100))}%</b></div>
      <div><i>패리 / 퍼펙트</i><b>${r.parries} / ${r.perfects}</b></div>
      <div><i>${d.safe ? '무적으로 막은 피해' : '받은 피해'}</i><b>${fmt(Math.round(d.lost))}</b></div>
    </div>
    <div class="btnrow"><button class="btn primary" data-a="again">다시</button><button class="btn" data-a="list">다른 보스</button><button class="btn" data-a="ok">로비로</button></div></div>`;
  const on = (a: string, cue: 'ui_go' | 'ui_open' | 'ui_close', f: () => void) => (m.querySelector<HTMLElement>(`[data-a=${a}]`)!.onclick = () => { sfx.cue(cue); f(); });
  on('again', 'ui_go', again);
  on('list', 'ui_open', list);
  on('ok', 'ui_close', lobby);
  document.getElementById('screens')!.appendChild(m);
}
