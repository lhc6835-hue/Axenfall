// What may be said in the open chat. The server (mp/src/lobby.ts) decides; the client uses the same rules to answer at once.

export const SAY_MAX = 80;
/** in a co-op fight it has to be read at a glance */
export const ROOM_SAY_MAX = 40;
/** messages kept for whoever comes in later */
export const LOG_MAX = 50;
/** the least time between two messages, and how many fit into a longer stretch */
export const SAY_GAP = 1000, SAY_SPAN = 20_000, SAY_MANY = 8;

export interface Said {
  /** rises with time */
  i: number;
  n: string;
  x: string;
  t: number;
  /** the developer */
  a?: 1;
}
export type No = 'login' | 'fast' | 'same' | 'link' | 'hush' | 'empty';
export const NO_TEXT: Record<No, string> = {
  login: '로그인하면 채팅할 수 있습니다',
  fast: '조금만 천천히 보내 주세요',
  same: '같은 말을 연달아 보낼 수 없습니다',
  link: '링크와 전화번호는 보낼 수 없습니다',
  hush: '지금은 채팅이 제한된 상태입니다',
  empty: '',
};

/** one plain line: no control or invisible characters, no towers of accents, no endless runs of one letter */
export function tidy(raw: unknown, max = SAY_MAX) {
  const s = String(raw ?? '')
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\p{Cn}]/gu, ' ')
    .replace(/\p{M}{2,}/gu, '')
    .replace(/(.)\1{9,}/gu, (_, c: string) => c.repeat(10))
    .replace(/\s+/g, ' ')
    .trim();
  return [...s].slice(0, max).join('').trim();
}
/** links, and numbers someone could be called on */
export const hasLink = (s: string) => /https?:|www\.|[a-z0-9-]+\.(com|net|org|kr|io|gg|me|ly|app|dev|xyz|link|shop|site|tv|co)\b/i.test(s) || /0\s*1\s*[016789][\s.\-_]*\d{3,4}[\s.\-_]*\d{4}/.test(s) || /\d{2,3}[\s.\-]\d{3,4}[\s.\-]\d{4}/.test(s);

// written loosely (with marks between the letters), but never across a space: "다시 발사" is no swearing
const GAP = '[.\\-_*~^!1ㅡ]*';
const loose = (w: string) => [...w].join(GAP);
const BAD = [
  ...['씨발', '씨빨', '씨팔', '쉬발', '슈발', '시팔', '싯팔', '씹새', '씹년', '씹놈', '병신', '븅신', '빙신', '좆', '존나', '졸라', '지랄', '개새끼', '개색기', '개새기', '이새끼', '그새끼', '저새끼', '미친놈', '미친년', '창녀', '창년', '느금', '니애미', '니에미', '니엄마', '엠창', '애미뒤', '걸레년', '개년', '섹스', '야동', '강간', '뒤져라', '뒈져', '자살해', '한남충', '김치녀', '보지년', '틀딱', 'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅄ', 'ㅈㄹ', 'ㅗㅗ', 'ㄴㄱㅁ', 'ㅈㄴ'].map(loose),
  `시${GAP}발(?![점역차동사생표견송매전광굴])`,
  ...['fuck', 'fuk', 'shit', 'bitch', 'nigger', 'nigga', 'faggot', 'cunt', 'whore', 'porn'].map(loose),
];
const RX = new RegExp(BAD.join('|'), 'giu');
export const mask = (s: string) => s.replace(RX, (w) => '*'.repeat([...w].length));
