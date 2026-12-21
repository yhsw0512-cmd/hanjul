import type { Passage } from './passage';

/** 문단 역할 고르기의 선택지: 이 글에 나오는 역할을 한 번씩, 정해진 순서로 섞는다. */
export function roleOptions(p: Passage): string[] {
  const unique = [...new Set(p.paragraphs.map((x) => x.role))];
  return shuffle(unique, hash(p.id));
}

export function gradeRoles(p: Passage, chosen: string[]): number {
  return p.paragraphs.reduce((n, para, i) => n + (chosen[i] === para.role ? 1 : 0), 0);
}

export function gradeQuiz(p: Passage, chosen: number[]): boolean[] {
  return p.questions.map((q, i) => chosen[i] === q.answer);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** 같은 글은 언제 열어도 같은 순서가 되도록 씨앗이 있는 섞기 */
export function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let x = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    const j = (x >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
