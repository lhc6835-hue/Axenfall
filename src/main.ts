import { Gfx } from './engine/gfx';
import { Input, isTyping } from './engine/input';
import { askAgain, cloud, initCloud, submitScore } from './net/cloud';
import { sfx, type Track } from './engine/audio';
import { clamp, hex } from './engine/math';
import { GUNS, SWORDS, gunById, skinById, swordById, type GunDef, type JobDef, type SkinDef, type Upgrade, type SwordDef } from './game/data';
import { claimRelics, claimStage, masteryLv, myJob, persist, restockAfter, save } from './game/save';
import { jobRef } from './game/advance';
import { masteryGain, masteryOf } from './game/mastery';
import { Run, type Loadout, type RunResult } from './game/run';
import { drawHud, type Banner } from './ui/hud';
import { installIcons } from './ui/icons';
import { EVENT_ON, EVENT_WORLD, claimPrize, isOpen, mayEnter, pickTier, playCode, openTicket, syncClock, buyWrap, swapCandy, untilOpen, type Prize } from './game/xmas';
import { bossInfo, LAST_WORLD, worldById } from './game/worlds';
import { hasBeaten, isBuilt, nextStage, REALMS, realmOpen, stageLabel, stageOpen } from './game/realms';
import { Tutorial } from './game/tutorial';
import { startDrill, type DrillPlan } from './game/drill';
import { drillMenu, drillResult, mayDrill } from './ui/drill';
import { autoPick } from './game/auto';
import { CoopDriver } from './game/coop';
import { Local, Online, mpHttp, newRoomCode, quickMatch, readResume, type CoopLink } from './net/coop/link';
import { initMail, mail, type Opened } from './net/post';
import { unwrapMail } from './ui/gifts';
import { initSocial, social, type Invite } from './net/social';
import { NO_TEXT } from './net/talk';
import { TeamChat } from './ui/teamchat';
import type { Where } from './net/lobby';
import { inviteCard, isAccount } from './ui/friends';
import { GUEST_NAME, MAX_PLAYERS, type Loadout as NetLoadout } from './net/coop/protocol';
import { UI, tickPreviews } from './ui/ui';
import { drawPhotos } from './game/hyeonGun';
import { openFromBlack, slash, wiping } from './ui/transition';
import { enterFullscreen, onFullscreenChange } from './ui/fullscreen';

const H = 200;
const HUD_H = 270;
const stage = document.getElementById('stage')!;
const world = document.getElementById('world') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLCanvasElement;
const wctx = world.getContext('2d')!;
const hctx = hud.getContext('2d')!;
const touchLayer = document.getElementById('touch')!;

let W = 480;
let scale = 2;
let dpr = 1;
const g = new Gfx(W, H);
const input = new Input();
input.bindStage(stage);
input.bindTouch();
const isTouch = matchMedia('(pointer: coarse)').matches;

function layout() {
  const vw = innerWidth, vh = innerHeight;
  W = Math.round(clamp((H * vw) / vh, 300, 460));
  scale = Math.min(vw / W, vh / H);
  dpr = Math.min(2, devicePixelRatio || 1);
  // a small window on a plain screen: draw the HUD at twice its size so it keeps its letters
  if (H * scale * dpr < 480) dpr = 2;
  if (g.w !== W) g.resize(W, H);
  world.width = W;
  world.height = H;
  const cw = W * scale, ch = H * scale;
  for (const c of [world, hud]) {
    c.style.width = cw + 'px';
    c.style.height = ch + 'px';
  }
  stage.style.width = cw + 'px';
  stage.style.height = ch + 'px';
  hud.width = Math.round(cw * dpr);
  hud.height = Math.round(ch * dpr);
  wctx.imageSmoothingEnabled = false;
}
addEventListener('resize', layout);
layout();

function mouseWorld(): [number, number] {
  const r = world.getBoundingClientRect();
  const x = ((input.mouseX - r.left) / r.width) * W;
  const y = ((input.mouseY - r.top) / r.height) * H;
  return [x - g.ox, y - g.oy];
}

/** carols for as long as the event is on, the days before it opens included */
const lobbyTune = EVENT_ON ? 'lobby_town' : 'lobby';

// ---------------- app state ----------------
type Mode = 'lobby' | 'play';
let mode: Mode = 'lobby';
let run: Run;
let paused = false;
let banner: Banner | null = null;
let previewOv: { gun?: GunDef; sword?: SwordDef; skin?: SkinDef; job?: JobDef } | null = null;
let panelSide: 'none' | 'right' = 'none';

function loadout(): Loadout {
  return {
    gun: previewOv?.gun ?? gunById(save.eq.gun),
    gunLvl: previewOv?.gun ? 0 : save.guns[save.eq.gun] ?? 0,
    sword: previewOv?.sword ?? swordById(save.eq.sword),
    swordLvl: previewOv?.sword ? 0 : save.swords[save.eq.sword] ?? 0,
    skin: previewOv?.skin ?? skinById(save.eq.skin),
    job: previewOv?.job ?? myJob(save.eq.job),
    jobLv: masteryLv(save.eq.job),
    world: playCode(unlockedWorld(save.world)),
    tree: save.tree,
  };
}

/** a stage can be played once its world is open and the one before it has been beaten */
function unlockedWorld(id: number) {
  if (id === EVENT_WORLD) return mayEnter() ? id : 1;
  return stageOpen(save, id) ? id : 1;
}

function newDemo() {
  run = new Run(g, loadout(), input, null, true, mouseWorld);
}

installIcons();
const ui = new UI({
  startRun,
  startTutorial() {
    if (wiping() || mode === 'play') return;
    slash(() => beginRun(true));
  },
  skipTutorial() {
    finishTutorial(false);
  },
  startDrill(p) {
    if (!mayDrill() || wiping() || (mode === 'play' && !run.drill)) return;
    slash(() => beginRun(false, null, p));
  },
  drilling: () => !!run.drill,
  coopQuick() {
    coopReset();
    const view = (names: string[], me: number, left: number) =>
      ui.coopWait({
        title: '빠른 매칭',
        code: '',
        sub: left ? `${left}초 뒤 출발 · 더 모이면 함께 갑니다` : '함께할 사람을 찾는 중',
        seats: Array.from({ length: MAX_PLAYERS }, (_, i) => (i < names.length ? { name: names[i], me: i === me } : null)),
        status: '',
        share: false,
      });
    view([myLoad().name], 0, 0);
    const q = quickMatch(save.world === EVENT_WORLD && mayEnter() ? playCode(EVENT_WORLD) : 1, myLoad().name, (w) => view(w.names, w.me, w.left));
    matching = q;
    q.promise.then(
      (r) => {
        matching = null;
        coopConnect(new Online(r.room, myLoad(), r.world, null, r.n));
      },
      (e: Error) => {
        matching = null;
        if (e.message !== 'cancelled') {
          ui.toast('매칭 서버에 연결할 수 없습니다');
          ui.coopMenu();
        }
      },
    );
  },
  async coopCreate() {
    coopReset();
    try {
      const code = await newRoomCode();
      coopConnect(new Online(code, myLoad(), playCode(unlockedWorld(save.world))));
    } catch {
      callOver.length = 0;
      ui.toast('서버에 연결할 수 없습니다');
      ui.coopMenu();
    }
  },
  coopJoin(code, world = 1) {
    joinRoom(code, world);
  },
  coopRoom: () => (link instanceof Online && link.phase === 'waiting' ? link.room : ''),
  coopInvite(name) {
    if (link instanceof Online && link.phase === 'waiting' && link.seat >= 0) return social.invite(name, link.room, link.world);
    callOver.push(name);
    if (!(link instanceof Online)) void ui.app.coopCreate();
  },
  coopBot() {
    coopReset();
    const bot: NetLoadout = { gun: 'g_revolver', gunLvl: 2, sword: 's_katana', swordLvl: 2, skin: 'k_mint', job: 'j_ninja', name: '연습 봇' };
    coopConnect(new Local(myLoad(), bot, playCode(unlockedWorld(save.world))));
  },
  coopCancel() {
    callOver.length = 0;
    coopReset();
    history.replaceState(null, '', location.pathname);
    ui.coopMenu();
  },
  coopStart() {
    link?.send({ k: 'start' });
  },
  preview(o) {
    previewOv = o;
    newDemo();
  },
  demoSkill(i) {
    run.demoCast(i);
  },
  refreshDemo() {
    previewOv = null;
    newDemo();
  },
  eventOpen() {
    if (!openTicket()) return false;
    save.world = EVENT_WORLD;
    persist();
    return true;
  },
  eventSwap: swapCandy,
  eventWrap: buyWrap,
  eventTier: pickTier,
  pickWorld(id) {
    save.world = unlockedWorld(id);
    persist();
    previewOv = null;
    newDemo();
  },
  setPanelSide(s) {
    panelSide = s;
  },
  resume() {
    paused = false;
    ui.clear();
    showOffer();
  },
  playAsGuest() {
    try {
      sessionStorage.setItem(GUEST_KEY, '1');
    } catch {
      /* ignore */
    }
  },
  quitRun() {
    paused = false;
    if (run.drill) return leaveDrill(true);
    // leaving a co-op match gives up the seat
    if (run.coop) link?.leave();
    run.endRun(false);
    run.overT = 0;
  },
});

// ---------------- co-op ----------------
let link: CoopLink | null = null;
let matching: { cancel: () => void } | null = null;

function myLoad(): NetLoadout {
  return {
    gun: save.eq.gun,
    gunLvl: save.guns[save.eq.gun] ?? 0,
    sword: save.eq.sword,
    swordLvl: save.swords[save.eq.sword] ?? 0,
    skin: save.eq.skin,
    job: jobRef(myJob(save.eq.job)),
    name: (cloud.user || GUEST_NAME).slice(0, 16),
  };
}

/** friends to call over as soon as this player sits in the room */
const callOver: string[] = [];
/** into a friend's room, from whatever screen of the lobby is open */
function joinRoom(code: string, world: number) {
  coopReset();
  if (panelSide !== 'none' || previewOv) {
    panelSide = 'none';
    previewOv = null;
    newDemo();
  }
  coopConnect(new Online(code, myLoad(), world));
}

/** drop any connection or search in progress */
function coopReset() {
  matching?.cancel();
  matching = null;
  if (link) {
    link.handlers = null;
    link.leave();
  }
  link = null;
}

function coopWaitView(l: CoopLink, status = '') {
  const bot = l instanceof Local;
  const host = l.online.indexOf(true);
  ui.coopWait({
    title: bot ? '봇과 연습' : status ? '협동 대기실' : `협동 대기실 · ${worldById(l.world).name}`,
    code: bot ? '' : l.room,
    sub: bot ? '준비 중' : l.here < 2 ? '코드나 초대 링크를 보내 친구를 기다리세요' : l.host ? '더 기다리거나 지금 출발하세요' : '방장이 시작하기를 기다리는 중',
    seats: (bot ? l.roster.slice(0, 2) : l.roster).map((r, i) => (r ? { name: r.name, me: i === l.seat, host: !bot && i === host, off: !l.online[i] } : null)),
    status,
    share: !bot,
    start: !bot && l.host ? l.here : 0,
  });
}

const team = new TeamChat(
  () => mode === 'play' && !!run.coop && !run.coop.link.local && !run.over && !paused,
  (x) => run.coop?.link.send({ k: 'say', x }),
  () => {
    // keys held down when the line opens would never be let go
    input.keys.clear();
    input.clearPresses();
  },
);
input.onChat = () => team.toggle();

function coopConnect(l: CoopLink) {
  link = l;
  const names: (string | null)[] = [];
  l.handlers = {
    phase(p, _again, reason) {
      if (p === 'play') {
        if (mode !== 'play' || !run.coop || run.over) slash(() => beginRun(false, l));
      } else if (p === 'over') ui.coopVotes?.();
      else if (p === 'waiting') {
        if (reason === 'noshow') ui.toast('동료가 들어오지 않았습니다 · 방에서 더 기다립니다');
        if (mode === 'lobby') coopWaitView(l);
        if (l.seat >= 0) for (const n of callOver.splice(0)) social.invite(n, l.room, l.world);
      }
    },
    roster() {
      // say who has gone
      l.roster.forEach((r, i) => {
        if (!r && names[i] && i !== l.seat) ui.toast(`${names[i]} 나감`);
        names[i] = r?.name ?? null;
      });
      if (mode === 'lobby' && ui.current === 'coop-wait') coopWaitView(l);
      ui.coopVotes?.();
    },
    said(s) {
      if (s !== l.seat && social.isBlocked(l.roster[s]?.name ?? '')) return false;
      if (s !== l.seat && mode === 'play') sfx.cue('ui_open', 0.8);
      return true;
    },
    refused(y) {
      if (NO_TEXT[y]) ui.toast(NO_TEXT[y]);
    },
    status(t) {
      if (mode === 'lobby' && ui.current === 'coop-wait') coopWaitView(l, t);
      else if (t) ui.toast(t);
    },
    error(msg) {
      callOver.length = 0;
      ui.toast(msg);
      link = null;
      if (mode === 'lobby') ui.coopMenu();
      else if (run.coop && !run.over) {
        run.endRun(false);
        run.overT = 0;
      }
    },
  };
  coopWaitView(l, l instanceof Local ? '' : '연결 중');
}

/** whether the account has been looked up since launch, and whether a start is waiting for that */
let settled = false, starting = false;
let boot: Promise<unknown> = Promise.resolve();

async function startRun() {
  if (wiping() || mode === 'play' || starting) return;
  if (!settled) {
    // just reconnected: let the account answer first, so its questions come before the run, not into it
    starting = true;
    const say = setTimeout(() => ui.toast('저장 데이터 확인 중'), 200);
    await Promise.race([boot, new Promise((r) => setTimeout(r, 2500))]);
    clearTimeout(say);
    starting = false;
    if (wiping() || (mode as Mode) === 'play' || ui.current !== 'lobby' || document.querySelector('.modal')) return;
  }
  // the lobby is cut away and the arena slides in
  slash(beginRun);
}

function toLobby() {
  mode = 'lobby';
  paused = false;
  tutEnding = false;
  touchLayer.classList.remove('on');
  sfx.music(lobbyTune);
  newDemo();
  ui.lobby();
  askAgain();
}

/** the upgrades on offer right now */
let offer: Upgrade[] | null = null;
function showOffer() {
  if (!offer || !run.choosing || run.over) return;
  const choices = offer;
  // the list may have been set up in the pause menu meanwhile
  const auto = run.tutorial ? null : autoPick(choices);
  if (auto) {
    offer = null;
    return run.autoUpgrade(auto);
  }
  input.clearPresses();
  ui.levelUp(
    choices,
    run.upLv,
    (u, byList) => {
      offer = null;
      if (byList) run.autoUpgrade(u);
      else run.applyUpgrade(u);
      input.clearPresses();
    },
    !!run.coop,
    !run.tutorial,
  );
}

function beginRun(tutorial = false, coop: CoopLink | null = null, drill: DrillPlan | null = null) {
  previewOv = null;
  mode = 'play';
  paused = false;
  tutEnding = false;
  offer = null;
  ui.clear();
  input.clearPresses();
  // the tutorial always takes place in the first world; co-op in the room's world
  const load = tutorial ? { ...loadout(), world: 1, tree: undefined } : coop ? { ...loadout(), world: coop.world } : drill ? { ...loadout(), world: drill.world } : loadout();
  run = new Run(g, load, input, {
    levelUp(choices) {
      const lesson = !!run.tutorial;
      const auto = lesson ? null : autoPick(choices);
      if (auto) return run.autoUpgrade(auto);
      offer = choices;
      // (a co-op world levels up behind the pause menu too: the choice waits until it is closed)
      if (!paused) showOffer();
    },
    over: tutorial ? () => finishTutorial(false) : drill ? finishDrill : finishRun,
    banner(text, sub = '', color = '#ffffff') {
      banner = { text, sub, color, t: 2.4 };
    },
  }, false, mouseWorld);
  touchLayer.classList.toggle('on', isTouch);
  touchLayer.classList.toggle('team', !!coop && !coop.local);
  if (coop) {
    coop.talk = [];
    run.coop = new CoopDriver(run, coop);
    const wd = run.world;
    banner = { text: wd.id === EVENT_WORLD ? `협동 · ${wd.name}` : `협동 · ${stageLabel(wd.id)}`, sub: wd.id === EVENT_WORLD ? '세 보스를 모두 쓰러뜨리세요 · 쓰러진 동료는 곁에서 일으킵니다' : wd.halls ? '기계 세 대를 깨고 최종 보스까지 · 쓰러진 동료는 곁에서 일으킵니다' : wd.climb && wd.mutant ? '임계도를 채워 원자로의 심장까지 · 쓰러진 동료는 곁에서 일으킵니다' : wd.climb ? '소환문을 부수며 마왕의 옥좌까지 · 쓰러진 동료는 곁에서 일으킵니다' : wd.toTheEnd ? '세 왕을 넘어 최종 보스까지 · 쓰러진 동료는 곁에서 일으킵니다' : '8분에 나오는 최종 보스까지 · 쓰러진 동료는 곁에서 일으킵니다', color: '#8ff3ff', t: 2.4 };
    sfx.music(tuneNow(wd.battle));
    sfx.runStart(wd.id);
    return;
  }
  if (tutorial) {
    run.tutorial = new Tutorial(run, isTouch);
    banner = null;
    sfx.music('battle');
    sfx.runStart(1);
    return;
  }
  const wd = run.world;
  if (drill) {
    startDrill(run, drill);
    const B = wd.bosses[drill.boss];
    banner = { text: '보스 연습', sub: B.name, color: B.color, t: 1.8 };
    sfx.music(tuneNow(wd.battle));
    return;
  }
  banner = { text: wd.id === EVENT_WORLD ? wd.name : `${stageLabel(wd.id)} · ${wd.name}`, sub: wd.id === EVENT_WORLD ? '선물, 종, 거목 · 세 보스를 모두 쓰러뜨리세요' : wd.halls ? '기계를 하나 골라 다가가세요' : wd.climb && wd.mutant ? '적을 쓰러뜨릴수록 임계도가 빨리 차오릅니다' : wd.climb ? '소환문을 부수며 옥좌까지 올라가세요' : wd.toTheEnd ? '세 왕이 다시 일어섭니다 · 모두 쓰러뜨리세요' : '8분에 나오는 최종 보스를 쓰러뜨리세요', color: wd.id === EVENT_WORLD ? '#ffb0a4' : wd.id === 4 ? '#ffd98a' : wd.id === 3 ? '#bff4ff' : wd.id === 2 ? '#ffb070' : wd.id > 10 ? '#7ff0ff' : '#ffe46a', t: 2.4 };
  touchLayer.classList.toggle('on', isTouch);
  sfx.music(tuneNow(wd.battle));
  sfx.runStart(wd.id);
}

/** back from boss practice, to its list or the bare lobby. Nothing is written down */
function leaveDrill(list: boolean) {
  slash(() => {
    toLobby();
    if (list) drillMenu(ui);
  });
}
function finishDrill(r: RunResult) {
  const d = run.drill!, b = run.boss;
  touchLayer.classList.remove('on');
  sfx.music(null);
  if (r.won) sfx.victory();
  else sfx.defeat();
  drillResult(ui, r, d, run.world.bosses[d.boss].name, b ? b.hp / b.max : d.half ? 0.5 : 1, () => slash(() => beginRun(false, null, d)), () => leaveDrill(true), () => leaveDrill(false));
}

let tutEnding = false;
const TUTORIAL_REWARD = 300;

/** the tutorial ends (cleared, skipped or quit): reward the first clear, then back to the lobby */
function finishTutorial(done: boolean) {
  if (tutEnding || !run.tutorial) return;
  tutEnding = true;
  // hold the world still behind the closing screens
  run.choosing = true;
  ui.tutorial(null);
  touchLayer.classList.remove('on');
  const reward = done && !save.tutorial ? TUTORIAL_REWARD : 0;
  save.gold += reward;
  save.tutorial = true;
  persist();
  sfx.music(null);
  const back = () =>
    slash(toLobby);
  if (done) {
    sfx.victory();
    ui.tutorialDone(reward, back);
  } else back();
}

function finishRun(r: RunResult) {
  const bonus = Math.round((Math.floor(r.time / 10) * 2 + (r.won ? 800 : 0) + r.perfects * 3) * run.world.gold);
  let note = '', onward = false;
  if (r.won && r.world !== EVENT_WORLD && !hasBeaten(save, r.world)) {
    const shut = REALMS.filter((x) => isBuilt(x.stages[0].id) && !realmOpen(save, x));
    if (r.world <= LAST_WORLD) save.cleared = r.world;
    else save.beaten.push(r.world);
    const next = nextStage(r.world), fresh = shut.filter((x) => realmOpen(save, x));
    const said = next ? [`${stageLabel(next)} · ${worldById(next).name} 해금`] : r.world === LAST_WORLD ? ['클래식 완주 · 네 왕의 이야기가 끝났습니다'] : [];
    if (next) save.world = next;
    onward = !!next;
    note = [...said, ...fresh.map((x) => `새 월드 · ${x.name} 해금`)].join(' · ');
  }
  save.gold += r.gold + bonus;
  // the kings of the last world leave their relics behind, even when the run is lost afterwards
  const spoils = r.world === LAST_WORLD ? claimRelics(run.bossDone.map((d, i) => d || (r.won && i === run.bossDone.length - 1))) : r.won ? claimStage(r.world) : [];
  // the event: candy is kept whatever the end; its world gives one of its three things to whoever opened the way
  save.xmas.candy += r.candy;
  let prize: Prize | null = null;
  if (r.world === EVENT_WORLD && r.won) {
    if (save.xmas.open) prize = claimPrize(r.tier ?? 0);
    else note = '사탕을 모아 맵을 열면 클리어할 때마다 한정 보상을 받습니다';
  }
  if (spoils.length || prize) sfx.cue('relic_get', 1, 1, 0.5);
  save.runs++;
  if (r.time > save.best.time) save.best.time = r.time;
  if (r.kills > save.best.kills) save.best.kills = r.kills;
  if (r.level > save.best.level) save.best.level = r.level;
  const restocked = restockAfter(r.time);
  // the job that was brought along learns from the fight
  const jid = save.eq.job, xp = masteryGain(r, run.bossDone.filter(Boolean).length + (r.won && !run.bossDone[run.bossDone.length - 1] ? 1 : 0)), before = masteryOf(save.mastery[jid]);
  save.mastery[jid] = (save.mastery[jid] ?? 0) + xp;
  const learned = { id: jid, xp, before, after: masteryOf(save.mastery[jid]) };
  if (learned.after.lv > before.lv) sfx.cue('mastery_up', 1, 1, 0.9);
  persist();
  touchLayer.classList.remove('on');
  sfx.music(null);
  if (r.won) sfx.victory();
  else sfx.defeat();
  const coop = run.coop ? link : null;
  const leave = () => {
    if (coop) coopReset();
    slash(toLobby);
  };
  ui.result(
    r,
    bonus,
    note,
    spoils,
    prize,
    learned,
    restocked,
    leave,
    // straight on: the stage just opened after a first clear, the same one again otherwise
    { label: onward ? '다음 스테이지' : r.won ? '한 판 더' : '다시 도전', go: () => { if (!onward) save.world = r.world; slash(beginRun); } },
    coop && link === coop
      ? {
          again: () => coop.send({ k: 'again' }),
          votes: () => coop.again,
          seat: coop.seat,
          here: () => coop.here,
          alone: () => coop.here < 2 || coop.phase === 'waiting',
          mates: coop.roster.flatMap((r, i) => (r && i !== coop.seat && isAccount(r.name) ? [r.name] : [])),
        }
      : undefined,
  );
  // the ranking: logged-in players record the run, guests are told what they're missing
  const report = {
    world: r.world,
    coop: !!coop,
    time: r.time,
    kills: r.kills,
    level: r.level,
    perfects: r.perfects,
    won: r.won,
    gun: save.eq.gun,
    sword: save.eq.sword,
    skin: save.eq.skin,
  };
  // (the event's world has no board of its own)
  if (r.world === EVENT_WORLD) return;
  if (!cloud.user) ui.rankNote(null, cloud.status === 'out');
  else submitScore(report).then((res) => ui.rankNote(res, false));
}

// ---------------- loop ----------------
let last = performance.now();
let broken = 0;
function frame(now: number) {
  // a thrown error must not stop the loop: schedule the next frame first
  requestAnimationFrame(frame);
  // dev tooling can take over the clock to render exact frames (trailers, thumbnails)
  if (import.meta.env.DEV && (window as any).__manual) return;
  try {
    step(now);
    broken = 0;
  } catch (e) {
    console.error(e);
    // a run that can no longer be drawn would be a dead black screen: get the player out of it
    if (++broken === 45 && mode === 'play') {
      if (run.coop) coopReset();
      toLobby();
      ui.toast('오류가 나서 로비로 돌아왔습니다');
    }
  }
}

if (import.meta.env.DEV) {
  /** advance the whole app by exactly dt seconds and draw it */
  (window as any).__step = (dt: number) => step(last + dt * 1000);
}

/** the two on-screen skill buttons: name, and a shade that drains with the cooldown */
const skillBtns = [document.getElementById('t-s1')!, document.getElementById('t-s2')!];
function skillButtons() {
  const j = run.player.job;
  skillBtns.forEach((b, i) => {
    const s = j.def.skills[i], left = Math.max(0, j.cds[i]), shut = run.bladeOnly;
    const key = `${j.def.id}${j.def.adv ?? ''}|${shut ? '-' : Math.ceil(left)}`;
    if (b.dataset.k !== key) {
      b.dataset.k = key;
      b.innerHTML = `<b>${!shut && left > 0 ? Math.ceil(left) : s.icon}</b><small>${s.name}</small>`;
      b.style.setProperty('--jc', hex(j.def.a));
      b.classList.toggle('ready', left <= 0 && !shut);
    }
    b.style.setProperty('--cd', String(shut ? 1 : left / j.cdOf(i)));
  });
}

function step(now: number) {
  // (never backwards: a clock that jumps back would throw every spring and the camera out of the world)
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  if (mode === 'play') {
    if (input.take('pause') && (!run.choosing || run.coop) && !run.over) {
      paused = !paused;
      if (paused) ui.pause();
      else {
        ui.clear();
        showOffer();
      }
    }
    // a co-op world can't be paused: the menu opens over a game that keeps going
    if (!paused || run.coop) run.update(dt);
    if (paused) input.clearPresses();
  } else {
    // the lobby cube takes the slash button (parry practice) exactly as a run does: a press made
    // during a hit-stop is kept until the world moves again. Every other button is ignored here.
    run.update(dt);
    input.take('dash');
    input.take('reload');
    input.take('pause');
    // keep the showcase cube in the free part of the screen
    const off = panelSide === 'right' ? W * 0.27 : 0;
    run.camX = off;
    run.camY = panelSide === 'right' ? 2 : 7;
  }
  team.tick();
  if (banner) banner.t -= dt;
  eventClock();
  if (mode === 'play' && run.tutorial && !tutEnding) {
    const v = run.tutorial.view;
    ui.tutorial(paused ? null : v);
    if (v.finished) finishTutorial(true);
  }
  if (mode === 'play' && !run.over && !run.tutorial) {
    const wd = run.world;
    sfx.music(run.finale?.silent() ? null : tuneNow(run.boss ? bossInfo(wd, run.boss.type).music : run.halls ? run.halls.tune() : wd.battle));
  }
  sfx.update(dt);

  run.render(wctx);
  hctx.setTransform(1, 0, 0, 1, 0, 0);
  hctx.clearRect(0, 0, hud.width, hud.height);
  // the HUD has pixels of its own: whole device pixels to each, so every block and letter is sharp
  const hp = Math.max(1, Math.round(hud.height / HUD_H)), hs = hp / dpr;
  drawPhotos(hctx, g, hud.width / W);
  hctx.setTransform(hp, 0, 0, hp, 0, 0);
  drawHud(hctx, run, hud.width / hp, hud.height / hp, hp, scale / hs, mode === 'play' ? banner : null, mode === 'play', isTouch || input.touchMode);
  tickPreviews(dt);
  if (mode === 'play' && (isTouch || input.touchMode)) skillButtons();
  if (import.meta.env.DEV) {
    (window as any).__run = run;
    (window as any).__ui = ui;
    (window as any).__swords = SWORDS;
    (window as any).__guns = GUNS;
  }
}

// ---------------- the event's opening ----------------
let eventOpen = isOpen(), asked = 0;
/** it opens on the second, on whatever screen the player happens to be */
/** worlds 1-4 and their bosses have carols of their own while the event is on */
const CAROLS: Partial<Record<Track, Track>> = {
  battle: 'carol_nave', battle2: 'carol_oven', battle3: 'carol_rink', battle4: 'carol_throne',
  boss1: 'carol_warden', boss2: 'carol_overlord', boss3: 'carol_golem', boss4: 'carol_duelist', boss5: 'carol_crystal', boss6: 'carol_crown', boss7: 'carol_origin',
};
const tuneNow = (t: Track) => (isOpen() && CAROLS[t]) || t;

function eventClock() {
  // (the tester's account has signed out: back to waiting for the hour)
  if (eventOpen && !isOpen()) eventOpen = false;
  if (!EVENT_ON || eventOpen) return;
  // the game server's clock counts, not the device's: ask it again shortly before
  const left = untilOpen();
  if (left < 90_000 && !asked) {
    asked = 1;
    void syncClock(mpHttp() + '/time');
  }
  if (left > 0) return;
  eventOpen = true;
  sfx.cue('xmas_open');
  if (mode === 'play') banner = { text: '메리 크리스마스', sub: '이벤트가 열렸습니다 · 적들이 사탕을 떨어뜨립니다', color: '#ffb0a4', t: 3.6 };
  ui.eventOpened(mode === 'lobby');
}

// audio needs a user gesture
const unlock = () => sfx.init();
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
addEventListener('touchstart', unlock);

// any click (or key) in the game goes fullscreen, unless turned off in settings
const goFull = (e: Event) => {
  if (!save.fullscreen) return;
  if (e instanceof KeyboardEvent && (e.code === 'Escape' || e.repeat || isTyping(e))) return;
  if ((e.target as HTMLElement | null)?.closest?.('.acct-modal')) return;
  enterFullscreen();
};
addEventListener('pointerup', goFull);
addEventListener('touchend', goFull);
addEventListener('keydown', goFull);
// leaving fullscreen mid-run (Esc, swipe) pauses so nothing is lost
onFullscreenChange((on) => {
  if (!on && mode === 'play' && !paused && !run.over && !run.choosing) {
    paused = true;
    ui.pause();
  }
});
sfx.setVolume(save.sfxVol);
sfx.setMusicVolume(save.musicVol);
sfx.setEnabled(save.sound);
sfx.setMusic(save.music);
sfx.music(lobbyTune);

document.fonts?.ready.then(() => undefined);
newDemo();
ui.lobby();
openFromBlack();

// accounts: progress pulled from the cloud redraws the lobby; disagreements are put to the player
cloud.setConflictHandler((c) => {
  // never over a run: it waits for the lobby
  if (mode !== 'lobby') return false;
  ui.conflict(c);
  return true;
});
addEventListener('parrycube:progress', () => {
  if (mode !== 'lobby') return;
  previewOv = null;
  newDemo();
  if (ui.current === 'lobby') ui.lobby();
  else if (ui.current === 'shop') ui.shop();
  else if (ui.current === 'loadout') ui.loadout();
  else if (ui.current === 'chars') ui.characters();
});
// something was handed to this account by name: it is unwrapped at the first quiet moment in the lobby
const gifts: (string | Opened)[] = [];
function unwrap() {
  if (!gifts.length) return;
  if (mode !== 'lobby' || ui.current !== 'lobby' || starting || wiping() || document.querySelector('.modal')) return void setTimeout(unwrap, 600);
  const g = gifts.shift()!;
  if (typeof g === 'string') ui.gift(g, unwrap);
  else unwrapMail(g, unwrap);
}
addEventListener('parrycube:gift', (e) => {
  gifts.push(...(e as CustomEvent<string[]>).detail);
  setTimeout(unwrap, 600);
});
// letters: the save has changed already; the screen follows once no window is in the way
let stale = false;
function catchUp() {
  if (!stale || mode !== 'lobby' || starting || wiping() || document.querySelector('.modal')) return;
  stale = false;
  dispatchEvent(new Event('parrycube:progress'));
}
addEventListener('parrycube:mail', (e) => {
  stale = true;
  for (const o of (e as CustomEvent<Opened[]>).detail) {
    if (o.kind === 'gift' || o.kind === 'trade') gifts.push(o);
    else if (o.kind === 'back') ui.toast(o.note === '2' ? `${o.from}님이 거래를 거절했습니다 · 맡긴 것이 돌아왔습니다` : o.note === '4' ? '거래 제안이 끝났습니다 · 맡긴 것이 돌아왔습니다' : '제안을 거두고 맡긴 것을 돌려받았습니다');
  }
  setTimeout(unwrap, 300);
});
// ---------------- friends ----------------
function whereAmI(): Where {
  if (mode === 'play') return { s: run.coop && link instanceof Online ? 2 : 1, w: run.load.world ?? 1 };
  if (link instanceof Online && link.phase === 'waiting' && link.seat >= 0) return { s: 3, w: link.world, ...(link.n ? {} : { r: link.room }) };
  return { s: 0 };
}
/** invitations not answered yet; they wait out a run */
let calls: Invite[] = [];
let card: { v: Invite; el: HTMLElement } | null = null;
function tickCalls() {
  mail.carry();
  catchUp();
  social.tell(whereAmI());
  calls = calls.filter((c) => c.until > Date.now());
  const free = mode === 'lobby' && !starting && !wiping();
  if (card && (!free || !calls.includes(card.v))) {
    card.el.remove();
    card = null;
  }
  if (card || !free || !calls.length) return;
  const v = calls[0];
  card = {
    v,
    el: inviteCard(v, (yes) => {
      calls = calls.filter((c) => c !== v);
      card = null;
      if (yes) joinRoom(v.room, v.world);
      else social.refuse(v.from);
    }),
  };
}
setInterval(tickCalls, 500);

const GUEST_KEY = 'parrycube_guest';
if (EVENT_ON) void syncClock(mpHttp() + '/time');
boot = initCloud().finally(() => (settled = true));
boot.then(() => {
  initSocial({
    invited(v) {
      if (link instanceof Online && link.room === v.room) return;
      calls = [...calls.filter((c) => c.from !== v.from), v];
      sfx.cue('login_ok');
      if (mode === 'play') ui.toast(`${v.from}님의 협동 초대 · 로비로 돌아오면 참가할 수 있습니다`);
      tickCalls();
    },
    notice(text) {
      ui.toast(text);
    },
  });
  initMail(() => mode === 'lobby' && !starting);
  // first thing on launch for someone who isn't signed in: the welcome with login / sign-up
  let guest = false;
  try {
    guest = sessionStorage.getItem(GUEST_KEY) === '1';
  } catch {
    /* ignore */
  }
  if (cloud.status !== 'out' || guest || starting || wiping() || mode !== 'lobby' || ui.current !== 'lobby') return;
  if (document.querySelector('.modal')) return;
  ui.loginPanel('login', true);
});
requestAnimationFrame(frame);

{
  const resume = readResume();
  const invite = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
  if (resume) {
    // a refresh mid-match: take the same seat again
    coopConnect(new Online(resume.room, myLoad(), resume.world, resume.token));
  } else if (/^[A-Z2-9]{5}$/.test(invite)) {
    coopConnect(new Online(invite, myLoad(), 1));
  }
}
