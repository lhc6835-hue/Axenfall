// Trades with friends: the offers that are open, and the window to make one.
import { sfx } from '../engine/audio';
import { save } from '../game/save';
import { cloud, errorText } from '../net/cloud';
import { TRADE_DAYS, TRADE_GOLD, TRADE_ITEMS, nothing, ownedAt, thingsOf, type Goods, type Thing, type Trade } from '../net/goods';
import { mail } from '../net/post';
import { social } from '../net/social';
import { amount, chip, goodsHtml, pick, wireAmount } from './goods';
import { ic } from './icons';
import { el, escapeHtml, fmt, head, type UI } from './ui';

const screens = () => document.getElementById('screens')!;

export function trades(ui: UI) {
  document.querySelector('.modal.trades')?.remove();
  const m = el('div', 'modal trades');
  m.innerHTML = `<div class="box fr-box">${head('거래', 'close')}<div class="fr-list"></div><button type="button" class="btn primary" data-do="new">새 거래 제안</button></div>`;
  const list = m.querySelector<HTMLElement>('.fr-list')!;
  let sure = 0, busy = false, shown = '';
  const card = (t: Trade) => {
    // what leaves is shown as it is owned right now
    const mine = (g: Goods): Goods => ({ ...g, items: g.items?.map(([c, id, lv]): Thing => [c, id, Math.max(lv, ownedAt(save, c, id))]) });
    const get = t.mine ? t.want : t.give, pay = t.mine ? t.give : mine(t.want), left = Math.max(1, Math.ceil((t.at + TRADE_DAYS * 86400_000 - Date.now()) / 86400_000));
    return `<article class="tr" data-id="${t.id}"><header><b>${escapeHtml(t.who)}</b><small>${t.mine ? '답을 기다리는 중' : '거래를 제안했습니다'} · ${left}일 남음</small></header>
      <div class="tr-two"><section><i>내가 주는 것</i>${goodsHtml(pay)}</section>${ic('right')}<section class="get"><i>내가 받는 것</i>${goodsHtml(get)}</section></div>
      <div class="btnrow">${t.mine ? '<button type="button" class="btn small ghost" data-do="cancel">제안 취소 · 돌려받기</button>' : `<button type="button" class="btn small primary" data-do="accept">${sure === t.id ? '정말 거래하기' : '거래하기'}</button><button type="button" class="btn small ghost" data-do="decline">거절</button>`}</div></article>`;
  };
  const paint = () => {
    if (!m.isConnected) return off();
    const got = mail.trades.filter((t) => !t.mine), sent = mail.trades.filter((t) => t.mine);
    const html = (got.length ? `<h3>받은 제안 ${got.length}</h3>${got.map(card).join('')}` : '') + (sent.length ? `<h3>보낸 제안 ${sent.length}</h3>${sent.map(card).join('')}` : '')
      || '<div class="fr-none"><p>열려 있는 거래가 없습니다</p><p>친구와 골드, 총, 검, 직업, 스킨을 주고받을 수 있습니다</p></div>';
    if (html === shown) return;
    shown = html;
    const top = list.scrollTop;
    list.innerHTML = html;
    list.scrollTop = top;
  };
  m.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || busy) return;
    if (b.dataset.a === 'close') return void (sfx.cue('ui_close'), m.remove());
    if (b.dataset.do === 'new') return void (sfx.cue('ui_open'), chooseFriend(ui));
    const id = Number(b.closest<HTMLElement>('[data-id]')?.dataset.id), t = mail.trades.find((x) => x.id === id), act = b.dataset.do as 'accept' | 'decline' | 'cancel';
    if (!t) return;
    if (act === 'accept' && sure !== id) {
      sure = id;
      sfx.cue('ui_toggle');
      return paint();
    }
    sure = 0;
    busy = b.disabled = true;
    mail.answer(t, act).then(
      () => {
        sfx.cue(act === 'accept' ? 'pick_up' : 'ui_close');
        if (act === 'decline') ui.toast('거래를 거절했습니다');
        // what came is shown as soon as the windows are out of the way
        if (act === 'accept') document.querySelectorAll('.modal').forEach((x) => x.remove());
      },
      (err) => {
        sfx.deny();
        ui.toast(errorText(err));
        void mail.check().catch(() => {});
      },
    ).finally(() => {
      busy = false;
      shown = '';
      paint();
    });
  };
  screens().appendChild(m);
  const off = mail.subscribe(paint);
  paint();
  void mail.check().catch((e) => ui.toast(errorText(e)));
}

function chooseFriend(ui: UI) {
  const names = [...(social.lists?.friends ?? [])].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const m = el('div', 'modal picker');
  m.innerHTML = `<div class="box pick-box">${head('누구와 거래할까요?', 'close')}<div class="pick-list">${names.map((n) => `<button type="button" data-n="${escapeHtml(n)}"><span class="gd">${ic('user')}<b>${escapeHtml(n)}</b></span></button>`).join('') || '<p class="fr-none">먼저 친구를 추가하세요</p>'}</div></div>`;
  m.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    m.remove();
    if (!b.dataset.n) return void sfx.cue('ui_close');
    sfx.cue('ui_go');
    offerTo(ui, b.dataset.n);
  };
  screens().appendChild(m);
}

/** put an offer together for one friend */
export function offerTo(ui: UI, name: string) {
  document.querySelector('.modal.offer')?.remove();
  const m = el('div', 'modal offer'), my: Thing[] = [], their: Thing[] = [], gold = [0, 0];
  let theirs: Thing[] | null = null;
  const side = (i: 0 | 1, title: string) => `<section data-s="${i}"><h3>${title}</h3>${amount('g' + i, title + ' 골드', '<b class="coin"></b>')}<div class="of-items"></div><button type="button" class="btn small" data-add="${i}">${ic(i ? 'present' : 'sword')}아이템 고르기</button></section>`;
  m.innerHTML = `<div class="box offer-box">${head('거래 제안', 'close')}<p class="of-to"><b>${escapeHtml(name)}</b>님에게</p>
    <div class="of-two">${side(0, '내가 줄 것')}${side(1, '내가 받을 것')}</div>
    <p class="of-note">내가 줄 것은 제안하는 동안 맡겨 두고, 거절당하거나 ${TRADE_DAYS}일이 지나면 돌아옵니다. 무기는 강화된 채로, 직업은 숙련도와 전직 없이 넘어갑니다</p>
    <button type="button" class="btn primary" data-a="send" disabled>제안 보내기</button></div>`;
  const send = m.querySelector<HTMLButtonElement>('[data-a=send]')!;
  const paint = () => {
    ([my, their] as const).forEach((l, i) => {
      const s = m.querySelector(`[data-s="${i}"]`)!;
      s.querySelector('.of-items')!.innerHTML = l.map((t, k) => `<button type="button" data-off="${i}${k}" aria-label="빼기">${chip(t, ic('close'))}</button>`).join('');
      s.querySelector<HTMLButtonElement>('[data-add]')!.disabled = l.length >= TRADE_ITEMS || (i === 1 && !theirs);
    });
    send.disabled = !theirs || (nothing({ gold: gold[0], items: my }) && nothing({ gold: gold[1], items: their }));
  };
  const field = (i: 0 | 1) => m.querySelector<HTMLInputElement>(`[name=g${i}]`)!;
  wireAmount(field(0), () => Math.min(TRADE_GOLD, save.gold), (n) => ((gold[0] = n), paint()));
  wireAmount(field(1), () => TRADE_GOLD, (n) => ((gold[1] = n), paint()));
  field(0).placeholder = `최대 ${fmt(Math.min(TRADE_GOLD, save.gold))}`;
  const has = (l: Thing[], t: Thing) => l.some((o) => o[1] === t[1]);
  m.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.a === 'close') return void (sfx.cue('ui_close'), m.remove());
    if (b.dataset.off) {
      (b.dataset.off[0] === '0' ? my : their).splice(Number(b.dataset.off[1]), 1);
      sfx.ui();
      return paint();
    }
    if (b.dataset.add) {
      sfx.cue('ui_open');
      const mine = b.dataset.add === '0', to = mine ? my : their;
      return pick(mine ? '줄 아이템' : `${name}님의 아이템`, mine ? thingsOf(save) : theirs!, (t) => (has(to, t) ? '선택함' : mine ? (has(theirs!, t) ? '상대도 보유' : '') : ownedAt(save, t[0], t[1]) >= 0 ? '이미 보유' : ''), false, (t) => (to.push(t), paint()));
    }
    if (b !== send) return;
    send.disabled = true;
    mail.offer(name, { gold: gold[0], items: my }, { gold: gold[1], items: their }).then(
      () => {
        sfx.cue('pick_up');
        ui.toast(`${name}님에게 거래를 제안했습니다`);
        m.remove();
        trades(ui);
      },
      (err) => {
        sfx.deny();
        ui.toast(errorText(err));
        paint();
      },
    );
  };
  screens().appendChild(m);
  paint();
  mail.goods(name).then((l) => ((theirs = l), paint()), (e) => m.isConnected && (ui.toast(errorText(e)), m.remove()));
}

/** the way in, with a mark when an offer waits for an answer */
export const tradeMark = () => (cloud.user && mail.asks ? `<strong>거래 ${mail.asks}</strong>` : '');
