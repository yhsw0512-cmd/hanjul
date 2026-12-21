// 푼 기록. 기기 안(localStorage)에만 둔다.
import { addDays, localDateKey } from './date';

export interface ReadRecord {
  passageId: string;
  title: string;
  field: string;
  /** 다 푼 날(현지 날짜) */
  day: string;
  finishedAt: number;
  readSeconds: number;
  chars: number;
  roleCorrect: number;
  roleTotal: number;
  quizCorrect: number;
  quizTotal: number;
  /** 문항별 종류, 고른 번호, 정답 여부 */
  quiz: { kind: string; chosen: number; correct: boolean }[];
  /** 문단별 고른 역할 */
  roles: string[];
  summary: string;
  reflection: string;
}

const KEY = 'dokhae:records';

export function loadRecords(storage: Storage = localStorage): ReadRecord[] {
  try {
    const raw = storage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as ReadRecord[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveRecord(record: ReadRecord, storage: Storage = localStorage): ReadRecord[] {
  // 같은 글을 다시 풀면 새 기록으로 바꾼다.
  const list = [record, ...loadRecords(storage).filter((r) => r.passageId !== record.passageId)];
  storage.setItem(KEY, JSON.stringify(list));
  return list;
}

export function replaceRecords(list: ReadRecord[], storage: Storage = localStorage): void {
  storage.setItem(KEY, JSON.stringify(list));
}

/** 오늘(또는 어제)까지 하루도 빠지지 않고 읽은 날 수 */
export function streak(records: ReadRecord[], today: string = localDateKey()): number {
  const days = new Set(records.map((r) => r.day));
  let cursor = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export interface Stats {
  count: number;
  days: number;
  quizRate: number;
  roleRate: number;
  /** 분당 읽은 글자 수(중앙값) */
  charsPerMinute: number;
  byKind: { kind: string; correct: number; total: number }[];
}

export function stats(records: ReadRecord[]): Stats {
  const sum = (f: (r: ReadRecord) => number) => records.reduce((n, r) => n + f(r), 0);
  const quizTotal = sum((r) => r.quizTotal);
  const roleTotal = sum((r) => r.roleTotal);
  const speeds = records
    .filter((r) => r.readSeconds >= 30)
    .map((r) => (r.chars / r.readSeconds) * 60)
    .sort((a, b) => a - b);
  const kindMap = new Map<string, { correct: number; total: number }>();
  for (const r of records) {
    for (const q of r.quiz) {
      const k = kindMap.get(q.kind) ?? { correct: 0, total: 0 };
      k.total++;
      if (q.correct) k.correct++;
      kindMap.set(q.kind, k);
    }
  }
  return {
    count: records.length,
    days: new Set(records.map((r) => r.day)).size,
    quizRate: quizTotal ? sum((r) => r.quizCorrect) / quizTotal : 0,
    roleRate: roleTotal ? sum((r) => r.roleCorrect) / roleTotal : 0,
    charsPerMinute: speeds.length ? Math.round(speeds[Math.floor(speeds.length / 2)]) : 0,
    byKind: [...kindMap].map(([kind, v]) => ({ kind, ...v })),
  };
}
