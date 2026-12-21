// 본문에 긋는 표시: [ ] 범위(왼쪽 여백 라벨), 밑줄(→ 오른쪽 여백 메모), 동그라미.
// 위치는 글 전체에서의 글자 번호(0부터, 문단을 이어 붙인 순서)이고 end는 그 글자를 포함한다.

export interface RangeMark {
  id: string;
  kind: 'range';
  start: number;
  end: number;
  /** 라벨 앞에 붙는 도형. 예: △ □ ○. 빈 문자열이면 도형 없음 */
  shape: string;
  label: string;
}

export interface UnderlineMark {
  id: string;
  kind: 'underline';
  start: number;
  end: number;
  /** 화살표로 이어지는 오른쪽 여백 메모. 빈 문자열이면 밑줄만 */
  note: string;
}

export interface CircleMark {
  id: string;
  kind: 'circle';
  start: number;
  end: number;
}

export type Mark = RangeMark | UnderlineMark | CircleMark;
export type MarkKind = Mark['kind'];

export const SHAPES = ['△', '□', '○', '☆', '◇', '♡', '✓', '!', '?'];

const key = (passageId: string) => `dokhae:marks:${passageId}`;

export function loadMarks(passageId: string, storage: Storage = localStorage): Mark[] {
  try {
    const list = JSON.parse(storage.getItem(key(passageId)) ?? '[]') as Mark[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveMarks(passageId: string, marks: Mark[], storage: Storage = localStorage): void {
  if (marks.length) storage.setItem(key(passageId), JSON.stringify(marks));
  else storage.removeItem(key(passageId));
}

/** 백업용: 이 기기에 저장된 모든 글의 표시 */
export function allMarks(storage: Storage = localStorage): Record<string, Mark[]> {
  const out: Record<string, Mark[]> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k?.startsWith('dokhae:marks:')) {
      const id = k.slice('dokhae:marks:'.length);
      out[id] = loadMarks(id, storage);
    }
  }
  return out;
}

/** 가져온 표시를 합친다. 같은 id는 그대로 두고 없는 것만 더한다. */
export function mergeMarks(incoming: Record<string, Mark[]>, storage: Storage = localStorage): number {
  let added = 0;
  for (const [passageId, list] of Object.entries(incoming)) {
    if (!Array.isArray(list)) continue;
    const mine = loadMarks(passageId, storage);
    const ids = new Set(mine.map((m) => m.id));
    const fresh = list.filter((m) => m && typeof m.id === 'string' && !ids.has(m.id));
    added += fresh.length;
    if (fresh.length) saveMarks(passageId, [...mine, ...fresh], storage);
  }
  return added;
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** 두 번 누른 위치로 범위를 만든다. 거꾸로 눌러도 된다. */
export function span(a: number, b: number): { start: number; end: number } {
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

/** 이 글자를 덮는 표시 가운데 가장 짧은 것(안쪽 것)부터 */
export function marksAt(marks: Mark[], i: number): Mark[] {
  return marks.filter((m) => m.start <= i && i <= m.end).sort((a, b) => a.end - a.start - (b.end - b.start));
}

/** 각 문단이 글 전체에서 몇 번째 글자부터 시작하는지 */
export function paragraphOffsets(texts: string[]): number[] {
  const out: number[] = [];
  let n = 0;
  for (const t of texts) {
    out.push(n);
    n += t.length;
  }
  return out;
}

export interface CharStyle {
  underline: boolean;
  /** 동그라미 안에서의 위치 */
  circle: '' | 'one' | 'start' | 'mid' | 'end';
  /** 이 글자 앞에 여는 [ 개수 */
  opens: number;
  /** 이 글자 뒤에 닫는 ] 개수 */
  closes: number;
  /** 메모가 달린 밑줄이 여기서 끝나면 뒤에 → 를 붙인다 */
  arrow: boolean;
}

export function charStyles(total: number, marks: Mark[]): CharStyle[] {
  const out: CharStyle[] = Array.from({ length: total }, () => ({ underline: false, circle: '', opens: 0, closes: 0, arrow: false }));
  for (const m of marks) {
    const s = Math.max(0, m.start);
    const e = Math.min(total - 1, m.end);
    if (s > e) continue;
    if (m.kind === 'range') {
      out[s].opens++;
      out[e].closes++;
    } else if (m.kind === 'underline') {
      for (let i = s; i <= e; i++) out[i].underline = true;
      if (m.note) out[e].arrow = true;
    } else {
      for (let i = s; i <= e; i++) out[i].circle = s === e ? 'one' : i === s ? 'start' : i === e ? 'end' : 'mid';
    }
  }
  return out;
}

/**
 * 여백 메모가 겹치지 않게 아래로 민다.
 * want: 붙고 싶은 높이, height: 메모의 높이. 결과는 id → top.
 */
export function stack(items: { id: string; want: number; height: number }[], gap = 6): Map<string, number> {
  const out = new Map<string, number>();
  let bottom = -Infinity;
  for (const it of [...items].sort((a, b) => a.want - b.want)) {
    const top = Math.max(it.want, bottom + gap);
    out.set(it.id, top);
    bottom = top + it.height;
  }
  return out;
}

/**
 * 손가락으로 두 번 눌러 만든 범위를 어절 단위로 넓힌다.
 * 시작은 그 어절의 첫 글자로, 끝은 그 어절의 마지막 글자(문장부호 포함)로. 문단 경계는 넘지 않는다.
 */
export function snapToWords(text: string, offsets: number[], start: number, end: number): { start: number; end: number } {
  const paraStart = (i: number) => {
    let s = 0;
    for (const o of offsets) if (o <= i) s = o;
    return s;
  };
  const paraEnd = (i: number) => {
    const next = offsets.find((o) => o > i);
    return (next ?? text.length) - 1;
  };
  const space = (c: string | undefined) => c === undefined || /\s/.test(c);
  let s = start;
  if (!space(text[s])) while (s > paraStart(start) && !space(text[s - 1])) s--;
  let e = end;
  if (!space(text[e])) while (e < paraEnd(end) && !space(text[e + 1])) e++;
  return { start: s, end: e };
}
