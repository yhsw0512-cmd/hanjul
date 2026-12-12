import { isDateKey, toDateKey, type DateKey } from './date';
import { isMood, MAX_TEXT_LENGTH, normalizeText, textLength, type Entry } from './entry';

export interface Backup {
  app: 'hanjul';
  version: 1;
  exportedAt: string;
  entries: Entry[];
}

export function createBackup(entries: Entry[], now = new Date()): string {
  const backup: Backup = { app: 'hanjul', version: 1, exportedAt: now.toISOString(), entries };
  return JSON.stringify(backup, null, 2);
}

export const backupFileName = (now = new Date()) => `hanjul-${toDateKey(now)}.json`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isTime = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

function parseEntry(value: unknown): Entry | null {
  if (!isRecord(value)) return null;
  const { date, text, mood, createdAt, updatedAt } = value;
  if (!isDateKey(date) || !isMood(mood) || !isTime(createdAt) || !isTime(updatedAt)) return null;
  if (typeof text !== 'string') return null;
  const clean = normalizeText(text);
  if (!clean || textLength(clean) > MAX_TEXT_LENGTH) return null;
  return { date, text: clean, mood, createdAt, updatedAt };
}

const newer = (a: Entry, b: Entry) => Date.parse(a.updatedAt) > Date.parse(b.updatedAt);

/** 하나라도 잘못된 기록이 있으면 아무것도 가져오지 않는다. */
export function parseBackup(json: string): Entry[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('JSON 파일이 아니에요.');
  }
  if (!isRecord(data) || data.app !== 'hanjul' || !Array.isArray(data.entries)) {
    throw new Error('한 줄 회고의 백업 파일이 아니에요.');
  }
  if (data.version !== 1) throw new Error('이 버전의 앱에서는 읽을 수 없는 백업이에요.');

  const byDate = new Map<DateKey, Entry>();
  data.entries.forEach((raw, i) => {
    const entry = parseEntry(raw);
    if (!entry) throw new Error(`${i + 1}번째 기록이 올바르지 않아 가져오지 않았어요.`);
    const seen = byDate.get(entry.date);
    if (!seen || newer(entry, seen)) byDate.set(entry.date, entry);
  });
  return [...byDate.values()];
}

export interface ImportPlan {
  toPut: Entry[];
  added: number;
  updated: number;
  kept: number;
}

/** 날짜가 겹치면 더 최근에 고친 기록을 남긴다. */
export function planImport(existing: Entry[], incoming: Entry[]): ImportPlan {
  const current = new Map(existing.map((e) => [e.date, e]));
  const plan: ImportPlan = { toPut: [], added: 0, updated: 0, kept: 0 };
  for (const entry of incoming) {
    const mine = current.get(entry.date);
    if (!mine) plan.added++;
    else if (newer(entry, mine)) plan.updated++;
    else {
      plan.kept++;
      continue;
    }
    plan.toPut.push(entry);
  }
  return plan;
}
