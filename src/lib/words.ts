/**
 * 형태소 분석 없이 조사만 떼어 내는 간단한 방식이라 가끔 틀릴 수 있다.
 */

/** 긴 조사부터 확인한다. */
const LONG_PARTICLES = [
  '에서는', '에서도', '으로는', '에게서', '이랑은',
  '에서', '에게', '한테', '까지', '부터', '으로', '이랑', '하고', '처럼', '보다', '마다',
];

/** 앞 글자의 받침 유무에 따라 쓰는 조사 */
const AFTER_CONSONANT = ['이', '은', '을', '과'];
const AFTER_VOWEL = ['가', '는', '를', '와', '랑'];
const ANY = ['에', '의', '도', '만', '로'];

const KEEP = new Set([
  '고양이', '강아지', '호랑이', '어린이', '아이', '떡볶이', '놀이', '나들이', '지하도',
  '회의', '주의', '거의', '정의', '지도', '포도', '온도', '속도', '태도', '제주도',
  '바로', '서로', '새로', '진로', '도로', '피로', '위로',
]);

const STOP = new Set([
  '오늘', '어제', '내일', '하루', '너무', '정말', '진짜', '조금', '많이', '그냥', '다시',
  '그리고', '그래서', '하지만', '근데', '아주', '계속', '함께', '같이', '때문', '있다',
  '없다', '같다', '했어', '좋은', '것', '수', '더', '잘', '안', '못', '좀', '또', '한',
  '그', '이', '저', '나', '내', '때', '날', '중', '후', '전', '긴', '큰', '새', '첫',
]);

const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;

/** 받침 번호. 0은 받침 없음, -1은 한글 음절이 아님 */
function batchim(char: string): number {
  const code = char.charCodeAt(0);
  if (code < HANGUL_FIRST || code > HANGUL_LAST) return -1;
  return (code - HANGUL_FIRST) % 28;
}

export function stripParticle(word: string): string {
  if (KEEP.has(word)) return word;

  for (const p of LONG_PARTICLES) {
    if (word.endsWith(p) && word.length - p.length >= 2) return word.slice(0, -p.length);
  }

  const last = word.slice(-1);
  const stem = word.slice(0, -1);
  if (!stem) return word;
  const final = batchim(stem.slice(-1));
  if (final < 0) return word;

  // '눈을', '비를', '집에'처럼 이 조사들은 한 글자 낱말에서도 뗀다.
  const minStem = last === '을' || last === '를' || last === '에' ? 1 : 2;
  if (stem.length < minStem) return word;

  const matches =
    (AFTER_CONSONANT.includes(last) && final > 0) ||
    (AFTER_VOWEL.includes(last) && final === 0) ||
    ANY.includes(last);
  return matches ? stem : word;
}

/** '걸었다', '먹었어요'처럼 서술어로 보이는 말 */
function looksLikePredicate(word: string): boolean {
  if (/(어요|아요|네요|해요|했어|았어|었어|해서|하게|지만|는데|하며|으며|면서)$/.test(word)) return true;
  // 받침이 ㅆ(번호 20)인 음절 뒤의 '다': 했다, 갔다, 걸었다
  return word.length >= 2 && word.endsWith('다') && batchim(word.slice(-2, -1)) === 20;
}

export function wordsOf(text: string): string[] {
  return (text.match(/[\p{L}\p{N}]+/gu) ?? [])
    .map((raw) => raw.toLowerCase())
    .filter((raw) => !looksLikePredicate(raw))
    .map(stripParticle)
    .filter((word) => !STOP.has(word) && !/^\d+$/.test(word));
}

/** 두 번 이상의 기록에 나온 낱말. 한 문장 안의 반복은 한 번으로 센다. */
export function frequentWords(texts: string[], limit = 8): [string, number][] {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const word of new Set(wordsOf(text))) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
    .slice(0, limit);
}
