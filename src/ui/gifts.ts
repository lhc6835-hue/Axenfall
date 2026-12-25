// Gifts: the developer's window to send them, and the wrapped box they arrive in.
import { sfx } from '../engine/audio';
import { EVENT_ON, WRAP, isOpen } from '../game/xmas';
import { errorText } from '../net/cloud';
import { GIFT, nothing, type Thing } from '../net/goods';
import { mail, type Member, type Opened, type Sent } from '../net/post';
import { social } from '../net/social';
import { amount, chip, everything, goodsHtml, pick, wireAmount } from './goods';
import { ic } from './icons';
import { el, escapeHtml, fmt, head, previewCanvas, type UI } from './ui';

const screens = () => document.getElementById('screens')!;
export const mayGift = () => !!social.lists?.admin;

export function giftDesk(ui: UI, to: string[] = []) {
  if (!mayGift()) return;
  document.querySelector('.modal.desk')?.remove();
  const m = el('div', 'modal desk'), items: Thing[] = [], chosen = new Set(to.map((n) => n.toLowerCase()));
  let people: Member[] = [], online = new Set<string>(), gold = 0, candy = 0, sure = false, log: Sent[] | null = null;
  m.innerHTML = `<div class="box desk-box">${head('선물 보내기', 'close')}
    <div class="tabs"><button type="button" class="on" data-v="new">${ic('present')}새 선물</button><button type="button" data-v="log">${ic('check')}보낸 선물</button></div>
    <div class="desk-two"><section class="desk-who"><div class="desk-find"><input name="find" placeholder="아이디 찾기" aria-label="아이디 찾기" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="btn small" data-a="all"></button></div><div class="desk-list"><div class="spinner"></div></div></section>
      <section class="desk-what"><div class="desk-sum">${amount('gold', '골드', '<b class="coin"></b>')}${amount('candy', '사탕', ic('candy'))}</div>
        <div class="of-items"></div><button type="button" class="btn small" data-a="add">${ic('present')}아이템 넣기</button>
        <input class="desk-note" name="note" maxlength="${GIFT.note}" placeholder="함께 보낼 말 (없어도 됩니다)" aria-label="함께 보낼 말" autocomplete="off"></section></div>
    <div class="desk-log fr-list" hidden></div>
    <button type="button" class="btn primary" data-a="send" disabled></button></div>`;
  const q = <T extends HTMLElement>(s: string) => m.querySelector<T>(s)!;
  const find = q<HTMLInputElement>('[name=find]'), list = q('.desk-list'), send = q<HTMLButtonElement>('[data-a=send]');
  const goods = () => ({ gold, candy, items });
  const visible = () => people.filter((p) => p.name.toLowerCase().includes(find.value.trim().toLowerCase()));
  const foot = () => {
    const n = chosen.size, none = nothing(goods());
    send.disabled = !n || none || n > GIFT.people;
    send.textContent = !n ? '받을 사람을 고르세요' : n > GIFT.people ? `한 번에 ${GIFT.people}명까지` : none ? `${n}명 · 선물을 담으세요` : sure ? `정말 ${n}명에게 보내기` : `${n}명에게 보내기`;
    const v = visible();
    q('[data-a=all]').textContent = v.length && v.every((p) => chosen.has(p.name.toLowerCase())) ? '모두 빼기' : '모두 고르기';
  };
  const who = () => {
    const top = list.scrollTop;
    list.innerHTML = visible().map((p) => {
      const id = p.name.toLowerCase(), on = chosen.has(id);
      return `<button type="button" class="${on ? 'on' : ''}" data-p="${escapeHtml(id)}" aria-pressed="${on}"><i class="tick">${on ? ic('check') : ''}</i><b>${escapeHtml(p.name)}</b><small class="${online.has(id) ? 'live' : ''}">${online.has(id) ? '온라인' : p.updated ? new Date(p.updated).toLocaleDateString('ko-KR') : '기록 없음'}</small></button>`;
    }).join('') || '<p class="fr-none">그런 아이디가 없습니다</p>';
    list.scrollTop = top;
    foot();
  };
  const what = () => {
    q('.of-items').innerHTML = items.map((t, k) => `<button type="button" data-off="${k}" aria-label="빼기">${chip(t, ic('close'))}</button>`).join('');
    q<HTMLButtonElement>('[data-a=add]').disabled = items.length >= GIFT.items;
    foot();
  };
  const unsure = () => (sure = false);
  find.oninput = who;
  wireAmount(q('[name=gold]'), () => GIFT.gold, (n) => ((gold = n), unsure(), foot()));
  wireAmount(q('[name=candy]'), () => GIFT.candy, (n) => ((candy = n), unsure(), foot()));
  const book = () => {
    const box = q('.desk-log');
    box.innerHTML = !log ? '<div class="spinner"></div>' : log.map((g) => `<article class="tr"><header><b>${escapeHtml(g.name)}</b><small class="${g.got ? 'live' : ''}">${g.got ? '받음' : '아직 열지 않음'} · ${new Date(g.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></header><div class="desk-goods">${goodsHtml(g.goods)}</div>${g.note ? `<p>${escapeHtml(g.note)}</p>` : ''}</article>`).join('') || '<div class="fr-none"><p>아직 보낸 선물이 없습니다</p></div>';
  };
  m.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.a === 'close') return void (sfx.cue('ui_close'), m.remove());
    if (b.dataset.v) {
      const old = b.dataset.v === 'log';
      m.querySelectorAll<HTMLElement>('[data-v]').forEach((x) => x.classList.toggle('on', x === b));
      q('.desk-two').hidden = send.hidden = old;
      q('.desk-log').hidden = !old;
      sfx.ui();
      if (old) {
        log = null;
        book();
        mail.sent().then((l) => ((log = l), m.isConnected && book()), (err) => ui.toast(errorText(err)));
      }
      return;
    }
    if (b.dataset.a === 'send') {
      if (!sure) {
        sure = true;
        sfx.cue('ui_toggle');
        return foot();
      }
      send.disabled = true;
      return void mail.gift([...chosen], goods(), q<HTMLInputElement>('[name=note]').value).then(
        (n) => {
          sfx.cue('xmas_open');
          ui.toast(`${n}명에게 선물을 보냈습니다`);
          chosen.clear();
          unsure();
          who();
        },
        (err) => {
          sfx.deny();
          ui.toast(errorText(err));
          unsure();
          foot();
        },
      );
    }
    unsure();
    if (b.dataset.a === 'add') {
      sfx.cue('ui_open');
      return pick('넣을 아이템', everything(), (t) => (items.some((o) => o[1] === t[1]) ? '담았습니다' : ''), true, (t) => (items.push(t), what()));
    }
    sfx.ui();
    if (b.dataset.off) {
      items.splice(Number(b.dataset.off), 1);
      return what();
    }
    if (b.dataset.a === 'all') {
      const v = visible().map((p) => p.name.toLowerCase()), all = v.every((x) => chosen.has(x));
      for (const x of v) all ? chosen.delete(x) : chosen.add(x);
    } else if (b.dataset.p) chosen.has(b.dataset.p) ? chosen.delete(b.dataset.p) : chosen.add(b.dataset.p);
    who();
  };
  screens().appendChild(m);
  what();
  mail.everyone().then(async (l) => {
    if (!m.isConnected) return;
    // whoever was chosen on the way in stands first
    people = l.sort((a, b) => Number(chosen.has(b.name.toLowerCase())) - Number(chosen.has(a.name.toLowerCase())));
    who();
    // the lobby answers for fifty at a time
    for (let i = 0; i < l.length && m.isConnected; i += 50) {
      const s = await social.who(l.slice(i, i + 50).map((p) => p.name.toLowerCase()));
      if (!s) break;
      for (const [id, v] of Object.entries(s)) if (v.at) online.add(id);
      if (m.isConnected) who();
    }
  }, (e) => m.isConnected && (ui.toast(errorText(e)), m.remove()));
}

/** a letter that brought something: a gift still wrapped, or what a trade came to */
export function unwrapMail(o: Opened, then: () => void) {
  const gift = o.kind === 'gift', xmas = gift && EVENT_ON && isOpen(), m = el('div', `modal parcel${xmas ? ' xmas' : ''}`);
  const gave = o.kind === 'trade' ? (o.note ? (JSON.parse(o.note) as Opened['give']) : o.take) : null;
  const bye = () => (m.remove(), then());
  const inside = () => {
    const things = o.give.items ?? [];
    m.innerHTML = `<div class="box parcel-box">${head(gift ? (xmas ? '메리 크리스마스' : '선물 도착') : '거래 완료')}
      <p class="sub"><b>${escapeHtml(o.from)}</b>${gift ? '님이 보낸 선물' : '님에게서 받은 것'}</p>${gift && o.note ? `<p class="say">${escapeHtml(o.note)}</p>` : ''}
      <div class="parcel-in">${o.give.gold ? `<div class="pc"><b class="coin"></b><b>골드 ${fmt(o.give.gold)}</b></div>` : ''}${o.give.candy ? `<div class="pc">${ic('candy')}<b>사탕 ${fmt(o.give.candy)}개</b></div>` : ''}${things.map((t, i) => `<div class="pc" data-i="${i}"><div class="pvbox"></div>${chip(t)}${o.dup.includes(t[1]) ? '<small>이미 있어서 골드로 바뀌었습니다</small>' : ''}</div>`).join('')}${nothing(o.give) ? '<div class="pc"><b>없음</b></div>' : ''}</div>
      ${o.paid ? `<p class="sub">대신 받은 골드 <b>${fmt(o.paid)}</b></p>` : ''}${gave ? `<div class="desk-goods gave"><i>내가 준 것</i>${goodsHtml(gave)}</div>` : ''}
      <button type="button" class="btn primary" data-a="ok">확인</button></div>`;
    m.querySelectorAll<HTMLElement>('[data-i]').forEach((p) => {
      const [cat, id, lv] = things[Number(p.dataset.i)];
      p.querySelector('.pvbox')!.appendChild(previewCanvas({ cat, id, awake: lv > 5 }));
    });
    m.querySelector<HTMLElement>('[data-a=ok]')!.onclick = () => (sfx.cue('ui_close'), bye());
  };
  if (gift) {
    m.innerHTML = `<div class="box parcel-box shut">${head('선물 도착')}<button type="button" class="wrapped" aria-label="선물 열기"></button><p class="sub"><b>${escapeHtml(o.from)}</b>님이 선물을 보냈습니다</p><button type="button" class="btn primary" data-a="open">열어 보기</button></div>`;
    m.querySelector('.wrapped')!.appendChild(previewCanvas({ cat: 'skin', id: WRAP.id, bare: true }));
    m.querySelectorAll<HTMLElement>('.wrapped, [data-a=open]').forEach((b) => (b.onclick = () => (sfx.cue(xmas ? 'xmas_open' : 'relic_get'), inside())));
    sfx.cue('pick_up');
  } else {
    inside();
    sfx.cue('relic_get');
  }
  screens().appendChild(m);
}
