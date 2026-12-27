// The open chat, and who is here and playing right now: one window, and its button in the lobby.
import { sfx } from '../engine/audio';
import { worldById } from '../game/worlds';
import { isEventCode } from '../game/event';
import { stageLabel } from '../game/realms';
import { cloud } from '../net/cloud';
import type { Here } from '../net/lobby';
import { social } from '../net/social';
import { SAY_GAP, SAY_MAX, type Said } from '../net/talk';
import { profile } from './friends';
import { mayGift } from './gifts';
import { ic } from './icons';
import { el, escapeHtml, fmt, head, type UI } from './ui';

const low = (s: string) => s.toLowerCase();
const mine = (n: string) => !!cloud.user && low(n) === low(cloud.user);
const isFriend = (n: string) => !!social.lists?.friends.some((f) => low(f) === low(n));

/** the newest message this player has seen (the button marks what came after) */
const SEEN_KEY = 'parrycube_chat_seen';
let read = Number(localStorage.getItem(SEEN_KEY)) || 0;
function markRead() {
  const i = social.log.slice(-1)[0]?.i ?? 0;
  if (i <= read) return;
  read = i;
  try {
    localStorage.setItem(SEEN_KEY, String(i));
  } catch {
    /* for this visit only */
  }
}

/** the button in the lobby: how many are playing, and the last thing said */
export function mountChatLine(b: HTMLElement, ui: UI) {
  const paint = () => {
    if (!b.isConnected) return off();
    const last: Said | undefined = social.log[social.log.length - 1], n = social.playing, news = social.log.filter((m) => m.i > read && !mine(m.n)).length;
    b.innerHTML = `<div>${ic('chat')}<span>채팅</span>${news ? `<strong>${news > 9 ? '9+' : news}</strong>` : ''}<em>${social.up ? `<i class="dot"></i>${fmt(n)}명 플레이 중` : '연결 중'}</em></div>
      <small>${last ? `<b>${escapeHtml(last.n)}</b> ${escapeHtml(last.x)}` : '첫 인사를 남겨 보세요'}</small>`;
    b.setAttribute('aria-label', `채팅${news ? `, 새 메시지 ${news}` : ''}, ${n}명 플레이 중`);
  };
  b.onclick = () => {
    sfx.cue('ui_open');
    plaza(ui);
    paint();
  };
  const off = social.subscribe(paint);
  paint();
}

const clock = (t: number) => {
  const d = new Date(t), two = (v: number) => String(v).padStart(2, '0');
  return d.toDateString() === new Date().toDateString() ? `${two(d.getHours())}:${two(d.getMinutes())}` : `${d.getMonth() + 1}/${d.getDate()}`;
};
const stageOf = (w: number) => (isEventCode(w) ? worldById(w).name : `${stageLabel(w)} · ${worldById(w).name}`);

export function plaza(ui: UI) {
  document.querySelector('.modal.pz')?.remove();
  const m = el('div', 'modal pz');
  m.innerHTML = `<div class="box pz-box">
    ${head('채팅', 'close')}
    <div class="pz-body">
      <div class="pz-people"></div>
      <div class="pz-chat"><div class="pz-log" role="log" aria-live="polite"></div><button type="button" class="pz-new" hidden>새 메시지 ${ic('go')}</button>
        <form><input name="say" maxlength="${SAY_MAX}" placeholder="메시지" aria-label="메시지" autocomplete="off" enterkeyhint="send"><button class="btn primary" type="submit">보내기</button></form>
        <button type="button" class="btn primary pz-login">로그인하고 채팅하기</button></div>
    </div></div>`;
  const people = m.querySelector<HTMLElement>('.pz-people')!, log = m.querySelector<HTMLElement>('.pz-log')!, form = m.querySelector('form')!, input = form.querySelector('input')!;
  const send = form.querySelector('button')!, login = m.querySelector<HTMLElement>('.pz-login')!, more = m.querySelector<HTMLElement>('.pz-new')!;
  const low2 = () => log.scrollHeight - log.scrollTop - log.clientHeight < 30;
  const person = ([n, s, w]: Here) =>
    `<button type="button" class="pz-one${s === 1 || s === 2 ? ' busy' : ' on'}${mine(n) ? ' me' : isFriend(n) ? ' pal' : ''}" data-u="${escapeHtml(n)}"><i class="dot"></i><b>${escapeHtml(n)}</b>${mine(n) ? '<em>나</em>' : isFriend(n) ? '<em>친구</em>' : ''}<small>${s === 0 || !w ? '로비' : `${['', '', '협동 · ', '협동 대기 · '][s]}${stageOf(w)}`}</small></button>`;
  const line = (q: Said) =>
    `<p class="${mine(q.n) ? 'me' : isFriend(q.n) ? 'pal' : ''}${q.a ? ' dev' : ''}"><time>${clock(q.t)}</time><span><button type="button" data-u="${escapeHtml(q.n)}">${escapeHtml(q.n)}</button>${q.a ? '<em>개발자</em>' : ''}${escapeHtml(q.x)}</span>${mayGift() ? `<button type="button" class="pz-del" data-del="${q.i}" aria-label="메시지 지우기">${ic('close')}</button>` : ''}</p>`;
  let shownP = '', shownL = '', last = 0;
  const paint = () => {
    if (!m.isConnected) return off();
    const H = social.here;
    let html = '';
    if (!H) html = `<div class="pz-none">${social.up ? '<div class="spinner"></div>' : '접속 서버에 연결하는 중'}</div>`;
    else {
      const busy = H.l.filter((p) => p[1] === 1 || p[1] === 2), idle = H.l.filter((p) => p[1] === 0 || p[1] === 3);
      const part = (name: string, l: Here[], g: number) => `<h3>${name} <b>${fmt(l.length + g)}</b></h3>${l.map(person).join('')}${g ? `<p class="pz-guest">게스트 ${fmt(g)}명</p>` : l.length ? '' : '<p class="pz-guest">아직 없습니다</p>'}`;
      html = part('플레이 중', busy, H.g[1]) + part('로비', idle, H.g[0]) + (H.more ? `<p class="pz-guest">외 ${fmt(H.more)}명</p>` : '');
    }
    if (html !== shownP) {
      const top = people.scrollTop;
      people.innerHTML = shownP = html;
      people.scrollTop = top;
    }
    const L = social.log, text = L.length ? L.map(line).join('') : `<div class="pz-none">${social.up ? '아직 메시지가 없습니다. 첫 인사를 남겨 보세요' : ''}</div>`;
    if (text !== shownL) {
      const stay = !shownL || low2(), top = log.scrollTop, newest: Said | undefined = L[L.length - 1], fresh = !!shownL && !!newest && newest.i > last;
      log.innerHTML = shownL = text;
      if (stay || (fresh && mine(newest.n))) log.scrollTop = log.scrollHeight;
      else {
        log.scrollTop = top;
        if (fresh) more.hidden = false;
      }
      if (fresh && !mine(newest.n)) sfx.cue('ui_tap', 0.6);
      last = newest?.i ?? 0;
    }
    markRead();
    form.hidden = !cloud.user;
    login.hidden = !!cloud.user;
  };
  log.onscroll = () => {
    if (low2()) more.hidden = true;
  };
  more.onclick = () => {
    log.scrollTop = log.scrollHeight;
    more.hidden = true;
  };
  m.addEventListener('click', (e) => {
    const t = e.target as HTMLElement, who = t.closest<HTMLElement>('[data-u]'), del = t.closest<HTMLElement>('[data-del]');
    if (del) {
      sfx.cue('ui_close');
      social.unsay(Number(del.dataset.del));
    } else if (who) {
      sfx.cue('ui_open');
      profile(ui, who.dataset.u!);
    }
  });
  let sent = '';
  form.onsubmit = (e) => {
    e.preventDefault();
    const x = input.value.trim();
    if (!x || send.disabled) return;
    sent = x;
    input.value = '';
    send.disabled = true;
    setTimeout(() => (send.disabled = false), SAY_GAP + 100);
    sfx.cue('ui_tap');
    social.talk(x);
  };
  // not taken: the words come back to be mended
  social.onRefused(() => {
    if (m.isConnected && !input.value) input.value = sent;
  });
  login.onclick = () => {
    sfx.cue('ui_open');
    close();
    ui.loginPanel('login');
  };
  const un = social.subscribe(paint), un2 = cloud.subscribe(paint);
  let done = false;
  const off = () => {
    if (done) return;
    done = true;
    un();
    un2();
    social.plaza(false);
  };
  const close = () => {
    m.remove();
    off();
  };
  m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => {
    sfx.cue('ui_close');
    close();
  };
  document.getElementById('screens')!.appendChild(m);
  social.plaza(true);
  paint();
  // (on a phone the keyboard would cover the talk before it is read)
  if (cloud.user && matchMedia('(hover: hover)').matches) input.focus();
}
