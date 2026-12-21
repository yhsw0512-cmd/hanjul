import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gradeQuiz, gradeRoles, roleOptions, shuffle } from '../dokhae/src/lib/grade';
import { mergeEntries, todaysEntries } from '../dokhae/src/lib/library';
import {
  allMarks,
  charStyles,
  loadMarks,
  marksAt,
  mergeMarks,
  paragraphOffsets,
  saveMarks,
  snapToWords,
  span,
  stack,
  type Mark,
} from '../dokhae/src/lib/marks';
import {
  FIELDS,
  PASSAGE_SCHEMA,
  checkPassage,
  countChars,
  fieldsForDate,
  toEntry,
  type LibraryIndex,
  type Passage,
} from '../dokhae/src/lib/passage';
import { loadRecords, saveRecord, stats, streak, type ReadRecord } from '../dokhae/src/lib/records';

const DIR = new URL('../dokhae/public/passages/', import.meta.url);
const files = readdirSync(DIR).filter((f) => f !== 'index.json');
const passages = files.map((f) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')) as Passage);
const index = JSON.parse(readFileSync(new URL('index.json', DIR), 'utf8')) as LibraryIndex;

describe('배포된 글', () => {
  it.each(passages.map((p) => [p.id, p] as const))('%s는 검사를 통과한다', (_, p) => {
    expect(checkPassage(p)).toEqual([]);
    expect(p.id.startsWith(p.date)).toBe(true);
  });

  it('목록과 파일이 서로 맞는다', () => {
    expect(index.entries.map((e) => e.id).sort()).toEqual(passages.map((p) => p.id).sort());
    for (const p of passages) expect(index.entries).toContainEqual(toEntry(p));
  });

  it('목록은 최신 날짜가 앞에 온다', () => {
    const dates = index.entries.map((e) => e.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('스키마의 필수 항목이 Passage 본문과 같다', () => {
    const body = Object.keys(passages[0]).filter((k) => !['id', 'date', 'field'].includes(k));
    expect([...PASSAGE_SCHEMA.required].sort()).toEqual(body.sort());
  });
});

describe('검사', () => {
  const good = passages[0];

  it('정답 번호가 범위를 벗어나면 잡아낸다', () => {
    const bad = structuredClone(good);
    bad.questions[2].answer = 5;
    expect(checkPassage(bad).join()).toContain('3번 정답 번호');
  });

  it('첫 문단과 마지막 문단의 역할을 확인한다', () => {
    const bad = structuredClone(good);
    bad.paragraphs[0].role = '사상사 속 대답';
    expect(checkPassage(bad).join()).toContain('도입 질문');
  });

  it('너무 짧은 글을 잡아낸다', () => {
    const bad = structuredClone(good);
    bad.paragraphs = bad.paragraphs.map((p) => ({ ...p, text: p.text.slice(0, 50) }));
    expect(countChars(bad)).toBeLessThan(2000);
    expect(checkPassage(bad).join()).toContain('자');
  });
});

describe('분야 돌리기', () => {
  it('하루 두 편은 서로 다른 분야다', () => {
    for (let d = 1; d <= 28; d++) {
      const [a, b] = fieldsForDate(`2027-02-${String(d).padStart(2, '0')}`);
      expect(a).not.toBe(b);
    }
  });

  it('닷새면 모든 분야를 한 번씩 돈다', () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 5; d++) fieldsForDate(`2027-03-0${d}`).forEach((f) => seen.add(f));
    expect(seen.size).toBe(FIELDS.length);
  });
});

describe('채점', () => {
  const p = passages[0];

  it('문단 역할 선택지는 중복 없이 모든 역할을 담고, 늘 같은 순서다', () => {
    const opts = roleOptions(p);
    expect(new Set(opts).size).toBe(opts.length);
    expect([...opts].sort()).toEqual([...new Set(p.paragraphs.map((x) => x.role))].sort());
    expect(roleOptions(p)).toEqual(opts);
  });

  it('맞힌 개수를 센다', () => {
    const roles = p.paragraphs.map((x) => x.role);
    roles[1] = '결론';
    expect(gradeRoles(p, roles)).toBe(p.paragraphs.length - 1);
    const answers = p.questions.map((q) => q.answer);
    answers[0] = (answers[0] + 1) % 5;
    expect(gradeQuiz(p, answers)).toEqual([false, true, true, true, true]);
  });

  it('섞기는 원소를 잃지 않는다', () => {
    expect(shuffle([1, 2, 3, 4, 5], 42).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('서재', () => {
  const entries = index.entries;

  it('오늘 글이 있으면 오늘 글을 보여 준다', () => {
    const today = entries[0].date;
    const t = todaysEntries(entries, today);
    expect(t.date).toBe(today);
    expect(t.entries.length).toBe(entries.filter((e) => e.date === today).length);
  });

  it('오늘 글이 아직 없으면 가장 최근 글을 보여 준다', () => {
    const t = todaysEntries(entries, '2099-01-01');
    expect(t.date).toBe(entries[0].date);
  });

  it('내가 만든 글은 오늘의 글에 섞이지 않는다', () => {
    const mine: Passage = { ...passages[0], id: 'my-1', date: '2099-01-01' };
    const merged = mergeEntries(entries, [mine]);
    expect(merged[0].id).toBe('my-1');
    expect(todaysEntries(merged, '2099-01-01').entries.every((e) => !e.id.startsWith('my-'))).toBe(true);
  });
});

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
}

function record(passageId: string, day: string, over: Partial<ReadRecord> = {}): ReadRecord {
  return {
    passageId,
    title: 't',
    field: '철학',
    day,
    finishedAt: Date.parse(day),
    readSeconds: 300,
    chars: 2500,
    roleCorrect: 8,
    roleTotal: 10,
    quizCorrect: 4,
    quizTotal: 5,
    quiz: [
      { kind: '추론', chosen: 1, correct: true },
      { kind: '적용', chosen: 2, correct: false },
    ],
    roles: [],
    summary: '',
    reflection: '',
    ...over,
  };
}

describe('기록', () => {
  it('같은 글을 다시 풀면 기록을 바꾼다', () => {
    const s = new MemoryStorage();
    saveRecord(record('a', '2026-12-20'), s);
    saveRecord(record('a', '2026-12-21', { quizCorrect: 5 }), s);
    const list = loadRecords(s);
    expect(list).toHaveLength(1);
    expect(list[0].quizCorrect).toBe(5);
  });

  it('연속 일수: 오늘 안 읽었어도 어제까지 이어졌으면 센다', () => {
    const list = [record('a', '2026-12-18'), record('b', '2026-12-19'), record('c', '2026-12-20')];
    expect(streak(list, '2026-12-20')).toBe(3);
    expect(streak(list, '2026-12-21')).toBe(3);
    expect(streak(list, '2026-12-22')).toBe(0);
  });

  it('통계를 낸다', () => {
    const s = stats([record('a', '2026-12-20'), record('b', '2026-12-20', { readSeconds: 600 })]);
    expect(s.count).toBe(2);
    expect(s.days).toBe(1);
    expect(s.quizRate).toBeCloseTo(0.8);
    expect(s.roleRate).toBeCloseTo(0.8);
    expect(s.charsPerMinute).toBe(500);
    expect(s.byKind).toContainEqual({ kind: '추론', correct: 2, total: 2 });
  });
});

describe('여백 표시', () => {
  it('거꾸로 눌러도 범위가 바르게 잡힌다', () => {
    expect(span(30, 12)).toEqual({ start: 12, end: 30 });
  });

  it('[ ]와 밑줄, 동그라미를 글자마다 표시한다', () => {
    const marks: Mark[] = [
      { id: 'r', kind: 'range', start: 2, end: 6, shape: '△', label: '도입' },
      { id: 'u', kind: 'underline', start: 3, end: 4, note: '' },
      { id: 'c', kind: 'circle', start: 8, end: 10 },
    ];
    const st = charStyles(12, marks);
    expect(st[2].opens).toBe(1);
    expect(st[6].closes).toBe(1);
    expect(st.map((s) => s.underline)).toEqual([false, false, false, true, true, false, false, false, false, false, false, false]);
    expect([st[8].circle, st[9].circle, st[10].circle]).toEqual(['start', 'mid', 'end']);
  });

  it('누른 글자에서 안쪽 표시부터 찾는다', () => {
    const marks: Mark[] = [
      { id: 'big', kind: 'range', start: 0, end: 100, shape: '', label: '' },
      { id: 'small', kind: 'underline', start: 10, end: 20, note: '' },
    ];
    expect(marksAt(marks, 15).map((m) => m.id)).toEqual(['small', 'big']);
    expect(marksAt(marks, 50).map((m) => m.id)).toEqual(['big']);
  });

  it('여백 메모는 겹치지 않게 아래로 민다', () => {
    const tops = stack([
      { id: 'b', want: 100, height: 40 },
      { id: 'a', want: 90, height: 30 },
      { id: 'c', want: 300, height: 10 },
    ]);
    expect(tops.get('a')).toBe(90);
    expect(tops.get('b')).toBe(126);
    expect(tops.get('c')).toBe(300);
  });

  it('손가락으로 누른 범위는 어절 단위로 넓히되 문단을 넘지 않는다', () => {
    const text = '나는 생각한다. 고로존재한다.' + '둘째 문단';
    const offsets = [0, 16];
    // "생각한다."의 '각'부터 "고로존재한다."의 '존'까지 → 두 어절 전체
    expect(snapToWords(text, offsets, 4, 11)).toEqual({ start: 3, end: 15 });
    // 첫 문단 끝 어절을 눌러도 둘째 문단으로 넘어가지 않는다
    expect(snapToWords(text, offsets, 12, 12).end).toBe(15);
    expect(snapToWords(text, offsets, 17, 17).start).toBe(16);
  });

  it('문단 시작 위치를 누적한다', () => {
    expect(paragraphOffsets(['가나다', '라마', '바'])).toEqual([0, 3, 5]);
  });

  it('저장하고, 백업에서 가져오면 없는 것만 더한다', () => {
    const s = new MemoryStorage();
    const a: Mark = { id: 'a', kind: 'circle', start: 1, end: 2 };
    const b: Mark = { id: 'b', kind: 'underline', start: 3, end: 4, note: '→ 요약' };
    saveMarks('p1', [a], s);
    expect(loadMarks('p1', s)).toEqual([a]);
    expect(mergeMarks({ p1: [a, b], p2: [a] }, s)).toBe(2);
    expect(allMarks(s)).toEqual({ p1: [a, b], p2: [a] });
    saveMarks('p2', [], s);
    expect(Object.keys(allMarks(s))).toEqual(['p1']);
  });
});
