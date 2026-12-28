// The worlds a player travels between. Each is a planet of four stages: three of its own and a last one where it all
// comes together. All of them are open from the start: a player goes where it pleases them. (In the code a stage is still a `WorldDef` in worlds.ts, under the number its records are kept by.)
import { EVENT_WORLD, isEventCode } from './event';
import { WORLDS } from './worlds';

export interface Realm {
  key: 'classic' | 'arcade' | 'heaven' | 'legacy' | 'ruin';
  name: string;
  /** in front of a stage's number */
  short: string;
  sub: string;
  /** in order; one that isn't in worlds.ts yet is still being made */
  stages: { id: number; name: string }[];
  /** a stage that has to be beaten before this world opens (none does today) */
  after?: number;
}
export const REALMS: Realm[] = [
  {
    key: 'classic', name: '월드 클래식', short: '클래식', sub: '시계가 멈춘 밤, 네 왕의 땅',
    stages: [{ id: 1, name: '자정 회랑' }, { id: 2, name: '용광로 심층' }, { id: 3, name: '서리 첨탑' }, { id: 4, name: '종언의 옥좌' }],
  },
  {
    key: 'arcade', name: '월드 아케이드', short: '아케이드', sub: '동전 하나로 켜진 네온의 별',
    stages: [{ id: 11, name: '블록 공장' }, { id: 12, name: '네온 미로' }, { id: 13, name: '핀볼 궁전' }, { id: 14, name: '게임 오버' }],
  },
  {
    key: 'heaven', name: '월드 헤븐', short: '헤븐', sub: '구름 위에 떠 있는 빛의 시험장',
    stages: [{ id: 21, name: '하늘의 문' }, { id: 22, name: '별의 정원' }, { id: 23, name: '빛의 성가대' }, { id: 24, name: '하얀 결투장' }],
  },
  {
    key: 'legacy', name: '월드 레거시', short: '레거시', sub: '용사와 마왕이 사는 오래된 이야기 속',
    stages: [{ id: 31, name: '시작의 들판' }, { id: 32, name: '고블린 숲' }, { id: 33, name: '오크 요새' }, { id: 34, name: '마왕성' }],
  },
  {
    key: 'ruin', name: '월드 아포칼립스', short: '아포칼립스', sub: '모두가 변해 가는 무너진 도시',
    stages: [{ id: 41, name: '무너진 도심' }, { id: 42, name: '잠긴 지하철' }, { id: 43, name: '격리 구역' }, { id: 44, name: '원자로 심장' }],
  },
];

/** how far someone is: the classic stages are counted, all others listed */
export interface Progress {
  cleared: number;
  beaten: number[];
}
export const realmOf = (id: number) => REALMS.find((r) => r.stages.some((s) => s.id === id)) ?? REALMS[0];
export const stageNo = (id: number) => realmOf(id).stages.findIndex((s) => s.id === id) + 1;
export const isBuilt = (id: number) => WORLDS.some((w) => w.id === id);
export const hasBeaten = (p: Progress, id: number) => (id <= REALMS[0].stages.length ? id <= p.cleared : p.beaten.includes(id));
/** the makers' account walks through every gate; what it has beaten stays as it is */
let master = false;
export const masterKey = (on: boolean) => { master = on; };
export const hasMasterKey = () => master;
export const realmOpen = (p: Progress, r: Realm) => master || !r.after || hasBeaten(p, r.after);
/** a stage can be played once its world is open and the one before it has been beaten */
export function stageOpen(p: Progress, id: number) {
  const r = realmOf(id), i = r.stages.findIndex((s) => s.id === id);
  return i >= 0 && isBuilt(id) && realmOpen(p, r) && (master || i === 0 || hasBeaten(p, r.stages[i - 1].id));
}
/** the next one after it in the same world, if it can be played already */
export const nextStage = (id: number) => {
  const r = realmOf(id), n = r.stages[r.stages.findIndex((s) => s.id === id) + 1];
  return n && isBuilt(n.id) ? n.id : 0;
};
/** 클래식 2, 아케이드 1 */
export const stageLabel = (id: number) => (id === EVENT_WORLD || isEventCode(id) ? '성탄 전야' : `${realmOf(id).short} ${stageNo(id)}`);
