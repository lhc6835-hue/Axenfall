// Things that change hands, as the trade and gift windows show them, and the window to pick one.
import { sfx } from '../engine/audio';
import { AWAKEN_LV, awakenOf, gunAt, swordAt } from '../game/awaken';
import { ENHANCE_MAX, GUNS, JOBS, RARITY, RARITY_ORDER, SKINS, SWORDS, gunById, jobById, skinById, swordById } from '../game/data';
import { CATS, levelled, passable, type Cat, type Goods, type Thing } from '../net/goods';
import { ic } from './icons';
import { el, escapeHtml, fmt, head } from './ui';

export const defOf = (c: Cat, id: string) => (c === 'gun' ? gunById(id) : c === 'sword' ? swordById(id) : c === 'job' ? jobById(id) : skinById(id));
export const nameOf = ([c, id, lv]: Thing) => (c === 'gun' ? gunAt(gunById(id), lv).name : c === 'sword' ? swordAt(swordById(id), lv).name : defOf(c, id).name);
const lvText = ([c, , lv]: Thing) => (!levelled(c) || !lv ? '' : lv >= AWAKEN_LV ? '각성' : `+${lv}`);
export const everything = (): Thing[] => CATS.flatMap((c) => (c === 'gun' ? GUNS : c === 'sword' ? SWORDS : c === 'job' ? JOBS : SKINS).filter((d) => passable(c, d.id)).map((d): Thing => [c, d.id, 0]));

export const chip = (t: Thing, more = '') =>
  `<span class="gd" style="--rc:${RARITY[defOf(t[0], t[1]).rarity].color}">${ic(t[0])}<b>${escapeHtml(nameOf(t))}</b>${lvText(t) ? `<small>${lvText(t)}</small>` : ''}${more}</span>`;
/** the whole of it, one under the other */
export const goodsHtml = (g: Goods) =>
  [
    g.gold ? `<span class="gd coinage"><b class="coin"></b><b>${fmt(g.gold)}</b></span>` : '',
    g.candy ? `<span class="gd candies">${ic('candy')}<b>사탕 ${fmt(g.candy)}개</b></span>` : '',
    ...(g.items ?? []).map((t) => chip(t)),
  ].join('') || '<span class="gd nil">없음</span>';

export const digits = (v: string, hi: number) => Math.min(hi, Number(v.replace(/\D/g, '')) || 0);
/** a number field that keeps itself in bounds */
export const amount = (name: string, label: string, icon: string) =>
  `<label class="amt">${icon}<input name="${name}" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="0" aria-label="${label}"></label>`;
export function wireAmount(i: HTMLInputElement, hi: () => number, then: (n: number) => void) {
  i.oninput = () => {
    const n = digits(i.value, hi());
    i.value = n ? fmt(n) : '';
    then(n);
  };
}

/** pick one thing out of a list. `not` says why something can't be taken; `levels` lets the level be chosen too */
export function pick(title: string, things: Thing[], not: (t: Thing) => string, levels: boolean, then: (t: Thing) => void) {
  const m = el('div', 'modal picker');
  let cat: Cat = things.find((t) => !not(t))?.[0] ?? things[0]?.[0] ?? 'gun', lv = 0;
  m.innerHTML = `<div class="box pick-box">${head(title, 'close')}<div class="tabs">${CATS.map((c) => `<button type="button" data-c="${c}">${ic(c)}${{ gun: '총', sword: '검', job: '직업', skin: '스킨' }[c]}</button>`).join('')}</div>
    ${levels ? `<div class="pick-lv"><span>강화</span>${Array.from({ length: AWAKEN_LV + 1 }, (_, i) => `<button type="button" data-l="${i}">${i > ENHANCE_MAX ? '각성' : `+${i}`}</button>`).join('')}</div>` : ''}
    <div class="pick-list"></div></div>`;
  const list = m.querySelector<HTMLElement>('.pick-list')!, rank = (t: Thing) => RARITY_ORDER.indexOf(defOf(t[0], t[1]).rarity);
  const canWake = (t: Thing) => !!awakenOf(t[1]);
  const at = (t: Thing): Thing => (levels && levelled(t[0]) ? [t[0], t[1], Math.min(lv, canWake(t) ? AWAKEN_LV : ENHANCE_MAX)] : t);
  const paint = () => {
    m.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => b.classList.toggle('on', b.dataset.c === cat));
    m.querySelectorAll<HTMLElement>('[data-l]').forEach((b) => b.classList.toggle('on', Number(b.dataset.l) === lv));
    m.querySelector<HTMLElement>('.pick-lv')?.classList.toggle('off', !levelled(cat));
    const rows = things.filter((t) => t[0] === cat).sort((a, b) => rank(b) - rank(a) || b[2] - a[2]);
    list.innerHTML = rows.map((t) => {
      const why = not(t);
      return `<button type="button" data-i="${things.indexOf(t)}"${why ? ' disabled' : ''}>${chip(at(t))}<em>${why || RARITY[defOf(t[0], t[1]).rarity].name}</em></button>`;
    }).join('') || '<p class="fr-none">여기에는 고를 것이 없습니다</p>';
  };
  m.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.a === 'close') return void (sfx.cue('ui_close'), m.remove());
    if (b.dataset.c) {
      cat = b.dataset.c as Cat;
      list.scrollTop = 0;
    } else if (b.dataset.l) lv = Number(b.dataset.l);
    else if (b.dataset.i) {
      sfx.cue('ui_go');
      m.remove();
      return then(at(things[Number(b.dataset.i)]));
    }
    sfx.ui();
    paint();
  };
  paint();
  document.getElementById('screens')!.appendChild(m);
}
