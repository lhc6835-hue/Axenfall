// Advancement: at mastery 10 a job splits into two classes. Each has its own name, colours, trait, both skills and
// aura; the job's id stays the same, so everything that knows the job keeps working, and `adv` says which way it went.
import { jobById, type JobDef } from './data';

export type Path = 1 | 2;
type AdvDef = Pick<JobDef, 'name' | 'a' | 'b' | 'desc' | 'trait' | 'skills'> & { /** what it is about, in a word or two */ role: string };

export const ADVANCES: Record<string, [AdvDef, AdvDef]> = {
  j_merc: [
    {
      name: '폭격대장', role: '광역 폭발', a: 0xff5a2a, b: 0xffd27a, desc: '하늘에서 포탄이 쏟아지는 자리에 늘 그가 있다.',
      trait: { name: '화약 냄새', desc: '적 8마리를 처치할 때마다 즉시 재장전, 체력 4 회복, 마지막 적의 자리에서 폭발' },
      skills: [
        { name: '집속탄', icon: '집', desc: '큰 폭발 뒤 작은 폭탄 7개가 흩어져 연달아 터진다', cd: 9 },
        { name: '융단 폭격', icon: '폭', desc: '조준한 쪽으로 폭탄 14발이 줄지어 떨어지고, 6초간 연사 +35%', cd: 18 },
      ],
    },
    {
      name: '전쟁군주', role: '강화와 돌격', a: 0xffb82a, b: 0xfff2c0, desc: '깃발이 꽂힌 곳이 곧 전선이다.',
      trait: { name: '연전연승', desc: '적 10마리마다 재장전하고 체력 4 회복, 10초간 주는 피해 +6% (5번까지 쌓임)' },
      skills: [
        { name: '군기 강림', icon: '기', desc: '군기가 내리꽂혀 8초간 선다. 둘레의 적을 계속 치고, 안에 있으면 연사 +40%', cd: 13 },
        { name: '총돌격', icon: '돌', desc: '황금 병사 7명이 한 줄로 달려 나가 적을 짓밟고, 6초간 이동 +20%, 연사 +35%', cd: 18 },
      ],
    },
  ],
  j_hunter: [
    {
      name: '신궁', role: '관통과 저격', a: 0xc8f04a, b: 0xfaffe0, desc: '화살이 닿지 않는 곳은 없다.',
      trait: { name: '천 걸음의 눈', desc: '정예와 보스에게 주는 피해 +35%. 멀리 있는 적일수록 피해 최대 +20%' },
      skills: [
        { name: '빛의 화살', icon: '광', desc: '활시위를 끝까지 당겨 일직선 위의 모든 적을 꿰뚫는다', cd: 9 },
        { name: '하늘을 덮는 화살', icon: '천', desc: '넓은 곳에 빛의 화살이 쏟아지고, 끝에 거대한 화살이 내리꽂힌다', cd: 14 },
      ],
    },
    {
      name: '가시숲의 왕', role: '속박과 장악', a: 0x3ecf6a, b: 0xffc8e4, desc: '숲이 그를 따라 자란다.',
      trait: { name: '뿌리의 손아귀', desc: '정예와 보스에게 주는 피해 +25%. 묶이거나 기절한 적에게 주는 피해 +35%' },
      skills: [
        { name: '가시 덩굴', icon: '덩', desc: '덩굴이 적 5곳으로 뻗어 가 휘감고 조이다가 꽃을 터뜨린다', cd: 10 },
        { name: '숲의 진노', icon: '숲', desc: '발밑에서 가시덩굴이 사방으로 뻗어 나가며 적을 꿰뚫고 밀어낸다', cd: 15 },
      ],
    },
  ],
  j_ninja: [
    {
      name: '환영무사', role: '분신과 일격', a: 0x9a5aff, b: 0xf2e6ff, desc: '어느 쪽이 진짜인지 묻는 순간 이미 베였다.',
      trait: { name: '허물', desc: '대시 쿨타임 -30%, 대시 후 1초간 피해 +50%. 떠난 자리에 분신이 남아 주변을 벤다' },
      skills: [
        { name: '분신 난무', icon: '분', desc: '분신 5체가 적에게 달려들어 각자 다섯 번씩 벤다', cd: 9 },
        { name: '천영일섬', icon: '섬', desc: '어둠 속에서 열네 번 베고, 칼을 꽂는 순간 모든 참격이 한꺼번에 터진다 (무적)', cd: 13 },
      ],
    },
    {
      name: '풍마', role: '회전과 흡인', a: 0x3fe0cc, b: 0xeafffa, desc: '바람을 손에 쥐고 던진다.',
      trait: { name: '순풍', desc: '대시 쿨타임 -45%, 대시 후 1.5초간 피해 +50%' },
      skills: [
        { name: '풍마 수리검', icon: '풍', desc: '거대한 수리검이 적 무리에 박혀 돌며 갈아 버리고 되돌아온다', cd: 8 },
        { name: '용오름', icon: '용', desc: '회오리를 일으켜 적을 빨아들이고 바람의 칼날로 벤 뒤 흩날려 버린다', cd: 15 },
      ],
    },
  ],
  j_berserker: [
    {
      name: '염마', role: '화염과 지속', a: 0xff6a1e, b: 0xffe48a, desc: '분노가 끝내 불이 되었다.',
      trait: { name: '들끓는 피', desc: '잃은 체력에 비례해 피해 최대 +70%. 적을 처치하면 15% 확률로 불기둥이 솟는다' },
      skills: [
        { name: '업화 회오리', icon: '업', desc: '2.8초간 세 자루의 불칼로 휘돌고, 끝에 불의 고리를 터뜨린다', cd: 10 },
        { name: '화산 분출', icon: '화', desc: '갈라진 땅에서 불기둥이 연달아 솟고 용암이 3초간 남는다', cd: 13 },
      ],
    },
    {
      name: '거신', role: '충격과 버티기', a: 0xe0a868, b: 0xfff0d2, desc: '산이 걸어온다.',
      trait: { name: '바위 살갗', desc: '잃은 체력에 비례해 피해 최대 +60%. 체력이 절반 아래면 받는 피해 -25%' },
      skills: [
        { name: '거신의 도끼', icon: '도', desc: '산만 한 도끼를 세 번 크게 휘둘러 적과 탄환을 쓸어 낸다', cd: 10 },
        { name: '지각 붕괴', icon: '붕', desc: '뛰어올라 땅을 내리찍는다. 바위가 세 겹으로 솟으며 퍼져 나간다 (무적)', cd: 14 },
      ],
    },
  ],
};
/** how many jobs can advance so far */
export const ADVANCE_COUNT = Object.keys(ADVANCES).length;

const made = new Map<string, JobDef>();
/** a job as it is after going one way (0 = not advanced) */
export function jobAt(def: JobDef, path: number): JobDef {
  const to = ADVANCES[def.id]?.[path - 1];
  if (!to) return def;
  const key = `${def.id}.${path}`;
  let j = made.get(key);
  if (!j) made.set(key, (j = { ...def, ...to, adv: path as Path }));
  return j;
}

/** how a job travels to a teammate: its id, with the way it went behind a dot */
export const jobRef = (j: JobDef) => (j.adv ? `${j.id}.${j.adv}` : j.id);
export function jobByRef(ref: string): JobDef {
  const [id, path] = ref.split('.');
  return jobAt(jobById(id), Number(path) || 0);
}
