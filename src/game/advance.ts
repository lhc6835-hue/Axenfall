// Advancement: at mastery 10 a job splits into two classes. Each has its own name, colours, trait, both skills and
// aura; the job's id stays the same, so everything that knows the job keeps working, and `adv` says which way it went.
import { jobById, type JobDef } from './data';

export type Path = 1 | 2;
type AdvDef = Pick<JobDef, 'name' | 'a' | 'b' | 'desc' | 'trait' | 'skills'> & { /** what it is about, in a word or two */ role: string };

export const ADVANCES: Record<string, AdvDef[]> = {
  j_merc: [
    {
      name: '폭격대장', role: '광역 폭발', a: 0xff5a2a, b: 0xffd27a, desc: '하늘에서 포탄이 쏟아지는 자리에 늘 그가 있습니다.',
      trait: { name: '화약 냄새', desc: '적 8마리를 처치할 때마다 즉시 재장전, 체력 4 회복, 마지막 적의 자리에서 폭발' },
      skills: [
        { name: '집속탄', icon: '집', desc: '큰 폭발 뒤 작은 폭탄 7개가 흩어져 연달아 터집니다', cd: 9 },
        { name: '융단 폭격', icon: '폭', desc: '조준한 쪽으로 폭탄 14발이 줄지어 떨어지고, 6초간 연사 +35%', cd: 18 },
      ],
    },
    {
      name: '전쟁군주', role: '강화와 돌격', a: 0xffb82a, b: 0xfff2c0, desc: '깃발이 꽂힌 곳이 곧 전선입니다.',
      trait: { name: '연전연승', desc: '적 10마리마다 재장전하고 체력 4 회복, 10초간 주는 피해 +6% (5번까지 쌓임)' },
      skills: [
        { name: '군기 강림', icon: '기', desc: '군기가 내리꽂혀 8초간 섭니다. 둘레의 적을 계속 치고, 안에 있으면 연사 +40%', cd: 13 },
        { name: '총돌격', icon: '돌', desc: '황금 병사 7명이 한 줄로 달려 나가 적을 짓밟고, 6초간 이동 +20%, 연사 +35%', cd: 18 },
      ],
    },
  ],
  j_hunter: [
    {
      name: '신궁', role: '관통과 저격', a: 0xc8f04a, b: 0xfaffe0, desc: '화살이 닿지 않는 곳은 없습니다.',
      trait: { name: '천 걸음의 눈', desc: '정예와 보스에게 주는 피해 +35%. 멀리 있는 적일수록 피해 최대 +20%' },
      skills: [
        { name: '빛의 화살', icon: '광', desc: '활시위를 끝까지 당겨 일직선 위의 모든 적을 꿰뚫습니다', cd: 9 },
        { name: '하늘을 덮는 화살', icon: '천', desc: '넓은 곳에 빛의 화살이 쏟아지고, 끝에 거대한 화살이 내리꽂힙니다', cd: 14 },
      ],
    },
    {
      name: '가시숲의 왕', role: '속박과 장악', a: 0x3ecf6a, b: 0xffc8e4, desc: '숲이 그를 따라 자랍니다.',
      trait: { name: '뿌리의 손아귀', desc: '정예와 보스에게 주는 피해 +25%. 묶이거나 기절한 적에게 주는 피해 +35%' },
      skills: [
        { name: '가시 덩굴', icon: '덩', desc: '덩굴이 적 다섯에게 뻗어 가 휘감고 조이다가 꽃을 터뜨립니다', cd: 10 },
        { name: '숲의 진노', icon: '숲', desc: '발밑에서 가시덩굴이 사방으로 뻗어 나가며 적을 꿰뚫고 밀어냅니다', cd: 15 },
      ],
    },
  ],
  j_ninja: [
    {
      name: '환영무사', role: '분신과 일격', a: 0x9a5aff, b: 0xf2e6ff, desc: '어느 쪽이 진짜인지 묻는 순간 이미 베였습니다.',
      trait: { name: '허물', desc: '대시 쿨타임 -30%, 대시 후 1초간 피해 +50%. 떠난 자리에 분신이 남아 주변을 벱니다' },
      skills: [
        { name: '분신 난무', icon: '분', desc: '분신 다섯이 적에게 달려들어 저마다 다섯 번씩 벱니다', cd: 9 },
        { name: '천영일섬', icon: '섬', desc: '어둠 속에서 열네 번 베고, 칼을 꽂는 순간 모든 참격이 한꺼번에 터집니다 (무적)', cd: 13 },
      ],
    },
    {
      name: '풍마', role: '회전과 흡인', a: 0x3fe0cc, b: 0xeafffa, desc: '바람을 손에 쥐고 던집니다.',
      trait: { name: '순풍', desc: '대시 쿨타임 -45%, 대시 후 1.5초간 피해 +50%' },
      skills: [
        { name: '풍마 수리검', icon: '풍', desc: '거대한 수리검이 적 무리에 박혀 돌며 갈아 버리고 되돌아옵니다', cd: 8 },
        { name: '용오름', icon: '용', desc: '회오리를 일으켜 적을 빨아들이고 바람의 칼날로 벤 뒤 흩날려 버립니다', cd: 15 },
      ],
    },
  ],
  j_berserker: [
    {
      name: '염마', role: '화염과 지속', a: 0xff6a1e, b: 0xffe48a, desc: '분노가 끝내 불이 되었습니다.',
      trait: { name: '들끓는 피', desc: '잃은 체력에 비례해 피해 최대 +70%. 적을 처치하면 15% 확률로 불기둥이 솟습니다' },
      skills: [
        { name: '업화 회오리', icon: '업', desc: '2.8초간 세 자루의 불칼로 휘돌고, 끝에 불의 고리를 터뜨립니다', cd: 10 },
        { name: '화산 분출', icon: '화', desc: '갈라진 땅에서 불기둥이 연달아 솟고 용암이 3초간 남습니다', cd: 13 },
      ],
    },
    {
      name: '거신', role: '충격과 버티기', a: 0xe0a868, b: 0xfff0d2, desc: '산이 걸어옵니다.',
      trait: { name: '바위 살갗', desc: '잃은 체력에 비례해 피해 최대 +60%. 체력이 절반 아래면 받는 피해 -25%' },
      skills: [
        { name: '거신의 도끼', icon: '도', desc: '산만 한 도끼를 세 번 크게 휘둘러 적과 탄환을 쓸어 냅니다', cd: 10 },
        { name: '지각 붕괴', icon: '붕', desc: '뛰어올라 땅을 내리찍습니다. 바위가 세 겹으로 솟으며 퍼져 나갑니다 (무적)', cd: 14 },
      ],
    },
  ],
  j_alchemist: [
    {
      name: '맹독술사', role: '중독과 장악', a: 0x9ae83a, b: 0xeaffb0, desc: '한 방울이면 충분합니다. 그는 바다를 붓습니다.',
      trait: { name: '스며드는 독', desc: '총과 검에 맞은 적은 3초간 중독되어 계속 다칩니다. 중독된 적은 죽을 때 35% 확률로 터져 독을 퍼뜨립니다' },
      skills: [
        { name: '맹독 해일', icon: '해', desc: '조준한 쪽으로 독의 파도가 밀려가 적을 휩쓸고, 지나간 자리가 독에 잠깁니다', cd: 9 },
        { name: '부식의 늪', icon: '늪', desc: '적 무리 밑이 4.6초간 늪이 됩니다. 끌어당기고 부글거리다 독기둥으로 솟구칩니다', cd: 15 },
      ],
    },
    {
      name: '황금왕', role: '황금과 처형', a: 0xffc83a, b: 0xfffae0, desc: '그의 손이 닿은 것은 모두 값이 매겨집니다.',
      trait: { name: '미다스의 손', desc: '정예와 보스에게 주는 피해 +25%. 처치한 적은 15% 확률로 금괴가 되어 터지고 골드를 남깁니다' },
      skills: [
        { name: '황금 연성진', icon: '황', desc: '연성진에서 금기둥 10개가 차례로 솟고, 끝에 거대한 금괴가 솟아 적을 굳힙니다', cd: 11 },
        { name: '현자의 돌', icon: '현', desc: '6초간 붉은 돌이 떠서 가까운 적 5마리를 계속 태우고 체력을 회복시킵니다. 끝에 깨지며 폭발', cd: 17 },
      ],
    },
  ],
  j_paladin: [
    {
      name: '심판관', role: '징벌과 폭딜', a: 0xffd25a, b: 0xffffff, desc: '판결은 하늘에서 내려옵니다.',
      trait: { name: '즉결 심판', desc: '최대 체력 +30, 패리 성공 시 체력 4 회복. 패리하면 가까운 적에게 빛의 검이 떨어집니다' },
      skills: [
        { name: '천검', icon: '검', desc: '거대한 빛의 검이 내리꽂히고, 땅을 가르는 십자 빛이 적을 태웁니다', cd: 9 },
        { name: '하늘의 눈길', icon: '눈', desc: '빛기둥이 3.6초간 적을 쫓아다니며 태우고, 끝에 크게 터집니다', cd: 14 },
      ],
    },
    {
      name: '수호성인', role: '방벽과 회복', a: 0x86c8ff, b: 0xffe9b0, desc: '그가 선 곳은 함락된 적이 없습니다.',
      trait: { name: '굳건한 맹세', desc: '최대 체력 +60, 받는 피해 -15%, 패리 성공 시 체력 6 회복' },
      skills: [
        { name: '방패 돌격', icon: '방', desc: '거대한 빛의 방패가 적과 탄환을 밀어붙이며 나아가 끝에서 터집니다', cd: 9 },
        { name: '불멸의 성채', icon: '채', desc: '6.5초간 빛의 벽돌로 성벽을 쌓습니다. 안에서는 받는 피해 -50%, 체력 회복. 끝나면 벽이 사방으로 날아갑니다', cd: 19 },
      ],
    },
  ],
  j_storm: [
    {
      name: '뇌제', role: '낙뢰와 섬멸', a: 0xa08cff, b: 0xe6e0ff, desc: '하늘이 그의 편입니다.',
      trait: { name: '과충전', desc: '총과 검이 맞을 때 30% 확률로 적 5명에게 연쇄 번개' },
      skills: [
        { name: '뇌창', icon: '창', desc: '번개의 창을 적 무리에 던져 꽂습니다. 창에 벼락이 다섯 번 떨어집니다', cd: 10 },
        { name: '먹구름', icon: '운', desc: '4.4초간 먹구름이 떠서 벼락을 퍼붓고, 마지막에 거대한 벼락이 떨어집니다', cd: 15 },
      ],
    },
    {
      name: '자기장의 군주', role: '흡인과 압착', a: 0x3ae0ff, b: 0xc8fbff, desc: '쇠붙이는 모두 그의 것입니다.',
      trait: { name: '반발장', desc: '총과 검이 맞을 때 18% 확률로 연쇄 번개. 4초마다 다가오는 탄환을 한꺼번에 떨어뜨립니다' },
      skills: [
        { name: '뇌구', icon: '구', desc: '번개 구체가 적 사이를 떠다니며 6마리를 계속 감전시키고 터집니다', cd: 9 },
        { name: '철괴 압착', icon: '철', desc: '거대한 쇳조각 넷이 적을 끌어모은 뒤 하나로 맞물리며 짓누르고, 다시 터져 나갑니다', cd: 14 },
      ],
    },
  ],
  j_necro: [
    {
      name: '망자의 군주', role: '소환과 군단', a: 0x5affa8, b: 0xdcffec, desc: '쓰러진 자는 모두 그의 병사입니다.',
      trait: { name: '되살아난 군단', desc: '영혼 하나당 주는 피해 +1.5%(최대 12). 처치한 적이 15% 확률로 일어나 7초간 함께 싸웁니다' },
      skills: [
        { name: '망자의 군단', icon: '군', desc: '무덤을 열어 망자들과 거대한 뼈 거인을 불러내 12초간 싸우게 합니다', cd: 15 },
        { name: '뼈 감옥', icon: '뼈', desc: '갈비뼈가 솟아 적 무리를 가두고 조이다가 한꺼번에 다물립니다', cd: 11 },
      ],
    },
    {
      name: '사신', role: '처형과 수확', a: 0x9aa8ff, b: 0xeef0ff, desc: '때가 되면 그가 옵니다.',
      trait: { name: '깊은 수확', desc: '영혼을 20까지 거둡니다. 영혼 하나당 주는 피해 +1.5%, 영혼이 4의 배수가 될 때마다 체력 1 회복' },
      skills: [
        { name: '사신의 낫', icon: '낫', desc: '거대한 낫으로 두 바퀴 휩쓸며 영혼을 빼앗아 회복합니다. 체력이 35% 아래인 적에게는 피해 2.5배', cd: 9 },
        { name: '황천의 문', icon: '황', desc: '문이 열리고 망자의 강이 쏟아집니다. 거둔 영혼을 모두 써서 더 강해집니다', cd: 14 },
      ],
    },
  ],
  j_dragoon: [
    {
      name: '용왕', role: '화염과 광역', a: 0xff6a1e, b: 0xffe6a0, desc: '용을 빌리던 자가 용을 부리게 되었습니다.',
      trait: { name: '꺼지지 않는 불', desc: '받는 피해 -15%, 피격 시 화염이 터져 나옵니다. 스킬에 맞은 적은 3초간 불탑니다' },
      skills: [
        { name: '화룡 강림', icon: '룡', desc: '비늘로 이어진 화룡이 날아가 적 무리를 휘감고, 한가운데로 내리꽂혀 폭발합니다', cd: 11 },
        { name: '용왕의 업화', icon: '업', desc: '불줄기를 길게 뿜으며 크게 휩쓸고, 지나간 땅에서 불기둥이 뒤따라 솟습니다', cd: 15 },
      ],
    },
    {
      name: '창룡기사', role: '돌파와 강하', a: 0x3aa0ff, b: 0xe4f6ff, desc: '하늘에서 내려오는 푸른 창.',
      trait: { name: '두 번째 창끝', desc: '받는 피해 -15%. 검으로 베면 30% 확률로 푸른 창이 뒤따라 꿰뚫습니다' },
      skills: [
        { name: '창룡 연격', icon: '연', desc: '눈에 보이지 않을 만큼 빠르게 열두 번 찌르고, 거대한 창으로 한 번에 꿰뚫습니다', cd: 9 },
        { name: '삼단 강하', icon: '강', desc: '세 번 뛰어올라 적 한가운데로 떨어집니다. 마지막에는 창 일곱 자루가 함께 내리꽂힙니다 (무적)', cd: 15 },
      ],
    },
  ],
  j_chrono: [
    {
      name: '영겁의 지배자', role: '정지와 청산', a: 0x4aeedd, b: 0xfff4cc, desc: '그의 시계가 멈추면 모두가 멈춥니다.',
      trait: { name: '되돌린 죽음', desc: '쓰러질 피해를 받으면 3초 전으로 되돌아가 살아납니다 (60초마다). 패리하면 스킬 쿨타임 1.5초 감소, 퍼펙트는 3.5초' },
      skills: [
        { name: '자정', icon: '자', desc: '적 아래에 거대한 시계가 열려 시곗바늘이 한 바퀴 베고, 자정이 되면 크게 터집니다', cd: 11 },
        { name: '영원의 모래시계', icon: '사', desc: '3.4초간 시간을 멈춥니다. 그동안 준 피해의 40%를 모래가 다 떨어질 때 한 번 더 줍니다', cd: 21 },
      ],
    },
    {
      name: '태엽술사', role: '기계와 연사', a: 0xe8a23a, b: 0xffe8b8, desc: '시간은 맞물려 돌아가는 톱니일 뿐입니다.',
      trait: { name: '감긴 태엽', desc: '패리하면 쿨타임 1초 감소(퍼펙트 2.5초), 8초간 연사 +7%, 주는 피해 +4% (5번까지 쌓임)' },
      skills: [
        { name: '맞물린 톱니', icon: '톱', desc: '맞물린 톱니바퀴 세 개가 굴러가며 적을 갈아 내고, 끝에서 부서지며 터집니다', cd: 10 },
        { name: '시계탑', icon: '탑', desc: '시계탑이 떨어져 종을 여섯 번 울립니다. 울릴 때마다 충격파가 퍼지고 마지막이 가장 큽니다', cd: 18 },
      ],
    },
  ],
  j_blood: [
    {
      name: '진조', role: '흡혈과 군집', a: 0xff2038, b: 0xffc4c8, desc: '가장 오래된 갈증.',
      trait: { name: '오래된 갈증', desc: '주는 피해의 5%만큼 체력 회복 (초당 최대 10). 체력이 90% 이상이면 주는 피해 +15%' },
      skills: [
        { name: '박쥐 떼', icon: '박', desc: '박쥐 떼가 되어 적 무리를 물어뜯고, 빼앗은 피로 체력을 회복합니다', cd: 9 },
        { name: '선혈의 성배', icon: '혈', desc: '모든 적의 피를 머리 위로 빨아올려 거대한 구체를 만들고, 터뜨려 핏방울로 내리꽂습니다', cd: 21 },
      ],
    },
    {
      name: '월식의 처형자', role: '참격과 처형', a: 0xe0284a, b: 0xffe2e6, desc: '달이 해를 삼키는 날, 그가 검을 듭니다.',
      trait: { name: '처형', desc: '체력 40% 아래인 적에게 주는 피해 +35%. 주는 피해의 3%만큼 회복 (초당 최대 6), 처치 시 25% 확률로 체력 1 회복' },
      skills: [
        { name: '월아 오연참', icon: '참', desc: '초승달 칼날 다섯 개를 날립니다. 뒤로 갈수록 커지고 모두 적을 꿰뚫습니다', cd: 8 },
        { name: '월락', icon: '락', desc: '빛이 꺼지고 검은 달이 적 위로 떨어집니다. 부서진 달에서 칼날 여섯 개가 퍼져 나갑니다', cd: 22 },
      ],
    },
  ],
  j_star: [
    {
      name: '성좌의 주인', role: '별자리와 광선', a: 0x6ac0ff, b: 0xfff0c0, desc: '하늘의 모든 선은 그가 그었습니다.',
      trait: { name: '길잡이 별', desc: '모든 피해 +20%, 스킬 쿨타임 -25%. 스킬을 쓰면 작은 별 6개가 맴돌다 적에게 날아갑니다' },
      skills: [
        { name: '별자리', icon: '좌', desc: '적들에게 별을 박아 멈추고 선으로 잇습니다. 선이 적을 태우다가 모든 별이 한꺼번에 터집니다', cd: 12 },
        { name: '행성 정렬', icon: '렬', desc: '행성 여섯 개가 한 줄로 늘어서고, 그 뒤에서 거대한 빛이 모두를 꿰뚫습니다', cd: 20 },
      ],
    },
    {
      name: '종말의 별', role: '흡입과 소멸', a: 0xa050ff, b: 0xffd6ff, desc: '모든 별이 돌아갈 자리.',
      trait: { name: '무너지는 별', desc: '모든 피해 +15%, 스킬 쿨타임 -20%. 처치한 적이 18% 확률로 무너져 주위를 끌어당기고 터집니다' },
      skills: [
        { name: '공간 절개', icon: '절', desc: '공간을 길게 갈라 적을 틈으로 빨아들이고, 닫히는 순간 모두를 부숩니다', cd: 12 },
        { name: '대폭발', icon: '멸', desc: '바닥이 블록째 뜯겨 한 점으로 압축되고, 정적 뒤에 새로운 우주가 터져 나옵니다', cd: 25 },
      ],
    },
  ],
  j_arcade: [
    {
      name: '핀볼 마에스트로', role: '난타와 대박', a: 0xffb03a, b: 0xff5ad0, desc: '공이 멈추지 않는 한, 판은 끝나지 않습니다.',
      trait: { name: '엑스트라 볼', desc: '모든 피해 +8%. 처치한 적이 14% 확률로 작은 강철 공이 되어 튀어 다닙니다. 콘티뉴는 체력 60%로 되살아납니다' },
      skills: [
        { name: '멀티볼', icon: '멀', desc: '범퍼 셋이 솟아오르고 강철 공 셋이 그 사이를 6초간 튕겨 다닙니다. 범퍼는 부딪칠 때마다 터집니다', cd: 13 },
        { name: '잭팟', icon: '잭', desc: '같은 그림 셋이 맞으면 동전이 쏟아집니다. 777은 피해 +50%, 종은 기절, 체리는 체력 30 회복', cd: 19 },
      ],
    },
    {
      name: '미로의 설계자', role: '속박과 길 만들기', a: 0x7a6aff, b: 0x7affe0, desc: '출구는 처음부터 그리지 않았습니다.',
      trait: { name: '빛의 발자취', desc: '모든 피해 +8%. 대시한 자리에 빛의 벽이 2초간 남아 탄을 막고 적을 감전시킵니다. 콘티뉴는 체력 60%로 되살아납니다' },
      skills: [
        { name: '빛의 질주', icon: '질', desc: '빛의 질주자가 적 아홉을 직각으로 꺾어 꿰뚫습니다. 뒤에 남은 벽이 적을 감전시키다 한꺼번에 터집니다', cd: 12 },
        { name: '끝없는 미로', icon: '끝', desc: '바닥 전체가 네온 미로로 바뀝니다. 빛의 파도가 네 번 훑으며 적을 묶고, 마지막에 미로가 통째로 터집니다', cd: 22 },
      ],
    },
  ],
  j_heaven: [
    {
      name: '세라프', role: '집중 폭발과 추격', a: 0xffd070, b: 0xffffff, desc: '여섯 날개가 펼쳐지면 그림자가 설 곳이 없습니다.',
      trait: { name: '여섯 날개', desc: '모든 피해 +8%, 이동 속도 +10%. 대시하면 깃털 7개가, 패리하면 4개가 적을 찾아 날아갑니다' },
      skills: [
        { name: '세 겹의 광륜', icon: '륜', desc: '빛의 고리 셋이 차례로 떨어져 적을 가두고, 한가운데가 폭발하며 탄까지 지웁니다', cd: 13 },
        { name: '천 개의 깃', icon: '깃', desc: '거대한 날개를 펴 깃털을 세 차례 흩날리고, 마지막에는 가장 몰린 곳에 한꺼번에 꽂습니다', cd: 20 },
      ],
    },
    {
      name: '천상의 지휘자', role: '속박과 전체 공격', a: 0x9af0e8, b: 0xffd070, desc: '지휘봉이 내려오면 하늘도 숨을 죽입니다.',
      trait: { name: '울림', desc: '모든 피해 +8%, 이동 속도 +10%. 스킬을 쓸 때마다 주위로 울림이 퍼져 탄을 지우고 적을 밀어냅니다. 대시하면 깃털 4개가 날아갑니다' },
      skills: [
        { name: '빛의 오선지', icon: '오', desc: '빛나는 다섯 줄이 적을 묶고, 음표 여덟 개가 그 위에서 터진 뒤 마지막 화음이 모두를 벱니다', cd: 12 },
        { name: '교향곡', icon: '교', desc: '현악, 관악, 타악이 차례로 몰아치고, 마지막에는 모든 악기가 함께 화면을 뒤흔듭니다', cd: 23 },
      ],
    },
  ],
  j_legacy: [
    {
      name: '전설의 용사', role: '동료와 결정타', a: 0xffd070, b: 0x7ac8ff, desc: '혼자서는 여기까지 올 수 없었습니다.',
      trait: { name: '전설의 레벨 업', desc: '모든 피해 +8%. 레벨이 오를 때마다 훨씬 큰 충격파가 퍼지고 체력을 20 회복합니다. 레벨마다 피해 +1% (최대 +20%)' },
      skills: [
        { name: '용사 파티', icon: '파', desc: '전사, 마법사, 궁수, 사제가 8초 동안 함께 싸웁니다. 사제는 체력을 계속 회복해 줍니다', cd: 20 },
        { name: '성검 해방', icon: '성', desc: '성검을 하늘 끝까지 늘인 뒤 적이 몰린 쪽으로 단번에 내리칩니다', cd: 13 },
      ],
    },
    {
      name: '마왕', role: '속박과 연쇄 폭발', a: 0xb04aff, b: 0xff4a7a, desc: '왕좌는 비어 있는 법이 없습니다.',
      trait: { name: '검은 불꽃', desc: '모든 피해 +8%. 처치한 적이 14% 확률로 검은 불꽃이 되어 다른 적에게 옮겨붙습니다. 레벨 업 효과는 그대로입니다' },
      skills: [
        { name: '마왕의 손아귀', icon: '악', desc: '검은 손이 솟아 적을 한가운데로 끌어모으고, 주먹을 쥐어 으스러뜨립니다', cd: 13 },
        { name: '마왕성 강림', icon: '성', desc: '마왕성이 솟아올라 다섯 탑이 6초 동안 보랏빛 불을 쏘고, 무너지며 크게 폭발합니다', cd: 23 },
      ],
    },
  ],
  // the Christmas event's job goes one way only, and not by mastery: a second gift takes it there
  j_xmas: [
    {
      name: '겨울밤의 군주', role: '광역과 속박', a: 0x5af0a0, b: 0xfff4c8, desc: '눈이 그치지 않는 밤, 그가 등불을 켭니다.',
      trait: { name: '황금 선물', desc: '모든 피해 +18%. 처치한 적이 17% 확률로 선물을 남깁니다. 열에 셋은 황금 선물이라 체력을 10 회복하고 쿨타임을 2초 줄입니다' },
      skills: [
        { name: '빛의 거목', icon: '목', desc: '적 한가운데서 거대한 빛의 나무가 층층이 자라고, 꼭대기의 별이 떨어져 모두를 부숩니다', cd: 13 },
        { name: '고요한 밤', icon: '밤', desc: '세상이 멈추고 모든 적이 얼음에 갇힙니다. 2.5초 뒤 종이 울리면 얼음이 한꺼번에 깨집니다', cd: 20 },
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
