// Friends, player profiles and invitations: the windows on top of net/social.ts.
import { sfx } from '../engine/audio';
import { hex } from '../engine/math';
import { gunById, jobById, skinById, swordById } from '../game/data';
import { gunAt, swordAt } from '../game/awaken';
import { jobAt, type Path } from '../game/advance';
import { LAST_WORLD, WORLDS, worldById } from '../game/worlds';
import { stageLabel } from '../game/realms';
import { cloud, errorText } from '../net/cloud';
import { ID_OK, type Where } from '../net/lobby';
import { social, type FriendAct, type Invite, type Profile, type Rel } from '../net/social';
import { ic } from './icons';
import { mail } from '../net/post';
import { giftDesk, mayGift } from './gifts';
import { offerTo, tradeMark, trades } from './trade';
import { el, escapeHtml, fmt, head, previewCanvas, type UI } from './ui';

const ago = (at: number) => {
  const m = Math.floor((Date.now() - at) / 60_000);
  return m < 1 ? '방금 전' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
};
/** in words, where someone is; undefined: the lobby can't say */
function whereText(v: { at: Where | null; seen?: number } | undefined) {
  if (!v) return '접속 여부를 알 수 없습니다';
  if (!v.at) return v.seen ? `오프라인 · ${ago(v.seen)} 접속` : '오프라인';
  const w = v.at.w ? ` · ${worldById(v.at.w).name}` : '';
  return ['온라인 · 로비', `전투 중${w}`, `협동 중${w}`, `협동 대기실${w}`][v.at.s];
}
const dotOf = (v: { at: Where | null } | undefined) => (v?.at ? (v.at.s === 1 || v.at.s === 2 ? 'busy' : 'on') : '');
export const isAccount = (name: string) => ID_OK.test(name.toLowerCase());

/** the line in the lobby: friends, and how many are online altogether */
export function mountFriendLine(b: HTMLElement, ui: UI) {
  const paint = () => {
    if (!b.isConnected) return off();
    const n = social.online, near = social.friendsOnline, asks = social.lists?.in.length ?? 0;
    b.innerHTML = `${ic('user')}<span>친구${near ? ` <u>${near}</u>` : ''}</span>${asks ? `<strong>신청 ${asks}</strong>` : ''}${tradeMark()}<em>${n ? `<i class="dot"></i>${fmt(n)}명 접속` : ''}</em>`;
    b.setAttribute('aria-label', `친구${asks ? `, 받은 신청 ${asks}` : ''}${n ? `, ${n}명 접속 중` : ''}`);
  };
  b.onclick = () => {
    sfx.cue('ui_open');
    friends(ui);
  };
  const offs = [social.subscribe(paint), mail.subscribe(paint)], off = () => offs.forEach((f) => f());
  paint();
}

/** does it, says how it went; true when it worked */
async function act(ui: UI, name: string, what: FriendAct) {
  try {
    const { now } = await social.act(name, what);
    const friend = now.friends.some((n) => n.toLowerCase() === name.toLowerCase());
    sfx.cue(what === 'add' || what === 'accept' ? 'pick_up' : 'ui_close');
    ui.toast({ add: friend ? `${name}님과 친구가 되었습니다` : `${name}님에게 친구 신청을 보냈습니다`, accept: `${name}님과 친구가 되었습니다`, decline: '신청을 거절했습니다', cancel: '신청을 취소했습니다', remove: `${name}님과 친구를 끊었습니다` }[what]);
    return true;
  } catch (e) {
    sfx.deny();
    ui.toast(errorText(e));
    // it may have changed under our feet
    void social.refresh().catch(() => {});
    return false;
  }
}

export function friends(ui: UI) {
  document.querySelector('.modal.fr')?.remove();
  const m = el('div', 'modal fr');
  m.innerHTML = `<div class="box fr-box">
    ${head('친구', 'close')}
    <p class="fr-top"></p>
    <form class="fr-add"><input name="who" maxlength="16" placeholder="친구 아이디" aria-label="친구 아이디" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="btn" type="submit">친구 신청</button></form>
    <div class="fr-list"></div>
    <div class="btnrow fr-foot"></div>
  </div>`;
  const list = m.querySelector<HTMLElement>('.fr-list')!, form = m.querySelector('form')!;
  const row = (name: string, cls: string, text: string, btns: string) =>
    `<div class="fr-row ${cls}"><button type="button" class="fr-who" data-u="${escapeHtml(name)}"><i class="dot"></i><b>${escapeHtml(name)}</b><small>${escapeHtml(text)}</small></button><span>${btns}</span></div>`;
  const btn = (a: string, name: string, label: string, cls = '') => `<button type="button" class="btn small ${cls}" data-do="${a}" data-n="${escapeHtml(name)}">${label}</button>`;
  let shown = '';
  const paint = () => {
    if (!m.isConnected) return off();
    const L = social.lists, n = social.online;
    m.querySelector('.fr-top')!.innerHTML = n ? `<i class="dot"></i>지금 <b>${fmt(n)}명</b> 접속 중${L?.friends.length ? ` · 친구 ${social.friendsOnline}/${L.friends.length}명` : ''}` : '접속 서버에 연결하는 중';
    // a guest sees the invitation to log in and nothing that needs an account
    m.querySelector<HTMLElement>('.fr-top')!.hidden = !cloud.user && !n;
    m.querySelector('.fr-box')!.classList.toggle('guest', !cloud.user);
    form.hidden = !cloud.user;
    const foot = m.querySelector<HTMLElement>('.fr-foot')!;
    foot.hidden = !cloud.user;
    foot.innerHTML = `<button type="button" class="btn small" data-go="trades">거래함 ${tradeMark()}</button>${mayGift() ? `<button type="button" class="btn small" data-go="gift">${ic('present')}선물 보내기</button>` : ''}`;
    let html = '';
    if (!cloud.user) html = '<div class="fr-none"><p>로그인하면 친구를 추가하고 같이 할 수 있습니다</p><button type="button" class="btn primary" data-do="login">로그인 · 회원가입</button></div>';
    else if (!L) html = '<div class="spinner"></div>';
    else {
      const on = (x: string) => (social.at(x)?.at ? 0 : 1);
      const sorted = [...L.friends].sort((a, b) => on(a) - on(b) || a.toLowerCase().localeCompare(b.toLowerCase()));
      if (L.in.length) html += `<h3>받은 신청 ${L.in.length}</h3>${L.in.map((x) => row(x, dotOf(social.at(x)), '친구가 되고 싶어 합니다', btn('accept', x, '수락', 'cyan') + btn('decline', x, '거절', 'ghost'))).join('')}`;
      if (sorted.length || L.in.length || L.out.length) html += `<h3>친구 ${L.friends.length} / 50</h3>`;
      html += sorted.map((x) => {
        const v = social.at(x), at = v?.at, here = ui.app.coopRoom();
        const join = at?.s === 3 && at.r && at.r !== here ? btn('join', x, '참가', 'cyan') : '';
        return row(x, dotOf(v), whereText(v), (at ? (at.s === 3 && at.r && at.r === here ? '<em>같은 방</em>' : join + btn('invite', x, '초대')) : '') + btn('trade', x, '거래', 'ghost'));
      }).join('');
      if (!sorted.length) html += `<div class="fr-none"><p>아직 친구가 없습니다. 아이디로 신청하거나, 랭킹에서 이름을 눌러 보세요</p></div>`;
      if (L.out.length) html += `<h3>보낸 신청 ${L.out.length}</h3>${L.out.map((x) => row(x, '', '수락을 기다리는 중', btn('cancel', x, '취소', 'ghost'))).join('')}`;
    }
    if (html === shown) return;
    shown = html;
    const top = list.scrollTop;
    list.innerHTML = html;
    list.scrollTop = top;
  };
  list.onclick = (e) => {
    const t = e.target as HTMLElement, who = t.closest<HTMLElement>('[data-u]'), b = t.closest<HTMLButtonElement>('[data-do]');
    if (who) {
      sfx.cue('ui_open');
      return profile(ui, who.dataset.u!);
    }
    if (!b) return;
    const name = b.dataset.n ?? '';
    if (b.dataset.do === 'login') {
      sfx.cue('ui_open');
      m.remove();
      return ui.loginPanel('login');
    }
    if (b.dataset.do === 'invite') return invite(ui, name, b);
    if (b.dataset.do === 'join') return join(ui, name);
    if (b.dataset.do === 'trade') return void (sfx.cue('ui_open'), offerTo(ui, name));
    b.disabled = true;
    void act(ui, name, b.dataset.do as FriendAct).then((ok) => ok || (b.disabled = false));
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const inp = form.querySelector('input')!, name = inp.value.trim(), b = form.querySelector('button')!;
    if (!isAccount(name)) {
      sfx.deny();
      return ui.toast('아이디는 영문·숫자·밑줄 3~16자입니다');
    }
    b.disabled = true;
    if (await act(ui, name, 'add')) inp.value = '';
    b.disabled = false;
  };
  m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => {
    sfx.cue('ui_close');
    m.remove();
  };
  m.querySelector<HTMLElement>('.fr-foot')!.onclick = (e) => {
    const go = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go;
    if (!go) return;
    sfx.cue('ui_open');
    if (go === 'gift') giftDesk(ui);
    else trades(ui);
  };
  document.getElementById('screens')!.appendChild(m);
  const offs = [social.subscribe(paint), mail.subscribe(paint)], off = () => offs.forEach((f) => f());
  paint();
  if (cloud.user && !social.lists) void social.refresh().catch((e) => ui.toast(errorText(e)));
}

function invite(ui: UI, name: string, b: HTMLButtonElement) {
  sfx.cue('ui_go');
  b.disabled = true;
  setTimeout(() => (b.disabled = false), 8000);
  ui.app.coopInvite(name);
}
function join(ui: UI, name: string) {
  const at = social.at(name)?.at;
  if (at?.s !== 3 || !at.r) {
    sfx.deny();
    return ui.toast('이미 방을 떠났습니다');
  }
  sfx.cue('ui_go');
  ui.app.coopJoin(at.r, at.w);
}

/** anyone's profile: whether they are here, what they carry, how far they have come */
export function profile(ui: UI, name: string) {
  document.querySelector('.modal.prof')?.remove();
  const m = el('div', 'modal prof');
  m.innerHTML = `<div class="box prof-box">${head('프로필', 'close')}<div class="prof-body"><div class="spinner"></div></div></div>`;
  m.querySelector<HTMLElement>('[data-a=close]')!.onclick = () => {
    sfx.cue('ui_close');
    m.remove();
  };
  document.getElementById('screens')!.appendChild(m);
  const body = m.querySelector<HTMLElement>('.prof-body')!, id = name.toLowerCase();
  let p: Profile | null = null, sure = false, state: { at: Where | null; seen?: number } | undefined, asked = 0;
  const relNow = (): Rel => {
    const L = social.lists, has = (l: string[]) => l.some((n) => n.toLowerCase() === id);
    if (cloud.user.toLowerCase() === id) return 'self';
    if (!L) return cloud.user ? p!.rel : 'none';
    return has(L.friends) ? 'friend' : has(L.in) ? 'in' : has(L.out) ? 'out' : 'none';
  };
  let key = '';
  const status = () => {
    const s = m.querySelector('.prof-at');
    if (!s) return;
    const v = relNow() === 'friend' ? social.at(id) ?? state : state;
    s.className = `prof-at ${dotOf(v)}`;
    s.innerHTML = `<i class="dot"></i>${whereText(v)}`;
  };
  const buttons = () => {
    const rel = relNow(), at = social.at(id)?.at, here = ui.app.coopRoom();
    const B = (a: string, label: string, cls = '') => `<button type="button" class="btn ${cls}" data-do="${a}">${label}</button>`;
    const html = !cloud.user
      ? B('login', '로그인하고 친구 신청')
      : (rel === 'friend'
        ? (at?.s === 3 && at.r && at.r !== here ? B('join', '같이 하기 · 방에 참가', 'primary') : at && !(at.r && at.r === here) ? B('invite', '같이 하기 · 초대', 'primary') : '') + B('trade', '거래') + B('remove', sure ? '정말 끊기' : '친구 끊기', sure ? 'danger' : 'ghost')
        : ({ self: '', in: B('accept', '친구 신청 수락', 'primary') + B('decline', '거절', 'ghost'), out: B('cancel', '보낸 신청 취소', 'ghost'), none: B('add', '친구 신청', 'primary') } as Record<string, string>)[rel]) + (mayGift() ? B('gift', '선물 보내기') : '');
    // the open chat: anyone can stop reading someone; the developer can stop them talking
    const talk = rel === 'self' ? '' : B('block', social.isBlocked(id) ? '채팅 차단 해제' : '채팅 차단', 'ghost') + (mayGift() ? B('hush', '채팅 금지 24시간', 'ghost') + B('unhush', '금지 해제', 'ghost') : '');
    if (html + talk === key) return;
    key = html + talk;
    m.querySelector('.prof-do')!.innerHTML = key;
  };
  const ask = async () => {
    if (Date.now() - asked < 1500) return;
    asked = Date.now();
    state = (await social.who([id]))?.[id];
    if (m.isConnected) status();
  };
  const refresh = () => {
    if (!m.isConnected) return stop();
    if (!p) return;
    status();
    buttons();
  };
  const off = social.subscribe(refresh), beat = window.setInterval(() => (m.isConnected ? void ask() : stop()), 5000);
  const stop = () => {
    off();
    clearInterval(beat);
  };
  void ask();
  social.profile(name).then(
    (r) => {
      if (!m.isConnected) return;
      p = r;
      const w = r.wears, job = w && jobAt(jobById(w.job), w.path as Path), gear = (icon: string, c: string, n: string, lv = 0) => `<div style="--tc:${c}">${ic(icon)}<b>${escapeHtml(n)}</b>${lv ? `<small>+${lv}</small>` : ''}</div>`;
      const cell = (b: string) => {
        const s = r.best.find((x) => x.board === b);
        return s ? `<b${s.won ? ' class="won"' : ''}>${fmt(s.score)}</b>` : '<b class="nil">-</b>';
      };
      body.innerHTML = `<div class="prof-top"><div class="pvbox"></div><div><h3>${escapeHtml(r.name)}</h3><p class="prof-at"></p>
          <p class="prof-since">${new Date(r.created).toLocaleDateString('ko-KR')} 가입${w ? ` · ${w.cleared ? `${stageLabel(Math.min(w.cleared, LAST_WORLD))} 클리어` : '첫 스테이지 도전 중'}` : ''}</p></div></div>
        ${w && job ? `<div class="prof-gear">${gear('job', hex(job.a), job.name)}${gear('gun', 'var(--gun)', gunAt(gunById(w.gun), w.gunLvl).name, w.gunLvl)}${gear('sword', 'var(--sword)', swordAt(swordById(w.sword), w.swordLvl).name, w.swordLvl)}${gear('skin', 'var(--body)', skinById(w.skin).name)}</div>` : ''}
        <div class="prof-best"><i>최고 점수</i><i>혼자</i><i>협동</i>${WORLDS.filter((wd) => wd.id <= LAST_WORLD || r.best.some((x) => parseInt(x.board) === wd.id)).map((wd) => `<span>${wd.name}</span>${cell(`${wd.id}s`)}${cell(`${wd.id}c`)}`).join('')}</div>
        <div class="btnrow prof-do"></div>`;
      if (w) body.querySelector('.pvbox')!.appendChild(previewCanvas({ cat: 'job', id: jobById(w.job).id, path: w.path as Path, skin: skinById(w.skin).id }));
      else body.querySelector('.pvbox')!.innerHTML = ic('user');
      refresh();
    },
    (e) => m.isConnected && (body.innerHTML = `<div class="fr-none"><p>${escapeHtml(errorText(e))}</p></div>`),
  );
  body.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-do]');
    if (!b || !p) return;
    const what = b.dataset.do!;
    if (what === 'login') {
      sfx.cue('ui_open');
      document.querySelectorAll('.modal.prof, .modal.fr, .modal.pz, .modal.rank-modal').forEach((x) => x.remove());
      return ui.loginPanel('login');
    }
    if (what === 'block') {
      const on = !social.isBlocked(id);
      sfx.cue('ui_toggle');
      social.block(p.name, on);
      return ui.toast(on ? `${p.name}님의 메시지를 숨깁니다` : `${p.name}님의 메시지를 다시 표시합니다`);
    }
    if (what === 'hush' || what === 'unhush') return void (sfx.cue('ui_toggle'), social.hush(p.name, what === 'hush' ? 24 : 0));
    if (what === 'invite') return invite(ui, p.name, b);
    if (what === 'join') return join(ui, p.name);
    if (what === 'trade') return void (sfx.cue('ui_open'), offerTo(ui, p.name));
    if (what === 'gift') return void (sfx.cue('ui_open'), giftDesk(ui, [p.name]));
    if (what === 'remove' && !sure) {
      sure = true;
      sfx.cue('ui_toggle');
      return buttons();
    }
    sure = false;
    b.disabled = true;
    void act(ui, p.name, what as FriendAct).then((ok) => {
      if (!ok) b.disabled = false;
      refresh();
    });
  };
}

/** a friend's invitation, held at the top of the lobby until it is answered or runs out */
export function inviteCard(v: Invite, answer: (yes: boolean) => void) {
  document.querySelector('.call')?.remove();
  const c = el('div', 'call');
  const left = Math.max(1, v.until - Date.now());
  c.innerHTML = `<p>${ic('coop')}<span><b>${escapeHtml(v.from)}</b>님이 협동에 초대했습니다<small>${worldById(v.world).name}</small></span></p><div class="btnrow"><button type="button" class="btn small primary" data-a="yes">참가</button><button type="button" class="btn small ghost" data-a="no">거절</button></div><i style="animation-duration:${left}ms"></i>`;
  c.querySelector<HTMLElement>('[data-a=yes]')!.onclick = () => (c.remove(), sfx.cue('ui_go'), answer(true));
  c.querySelector<HTMLElement>('[data-a=no]')!.onclick = () => (c.remove(), sfx.cue('ui_close'), answer(false));
  document.body.appendChild(c);
  return c;
}
