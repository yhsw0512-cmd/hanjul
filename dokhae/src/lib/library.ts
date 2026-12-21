// 글 서재: 매일 배포되는 글(passages/*.json)과 이 기기에서 직접 만든 글을 합친다.
import { toEntry, type LibraryEntry, type LibraryIndex, type Passage } from './passage';

const LOCAL_KEY = 'dokhae:local-passages';
const BASE = `${import.meta.env.BASE_URL}passages/`;

export async function fetchIndex(): Promise<LibraryEntry[]> {
  const res = await fetch(`${BASE}index.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`index ${res.status}`);
  const index = (await res.json()) as LibraryIndex;
  return index.entries;
}

export function loadLocalPassages(): Passage[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    return raw ? (JSON.parse(raw) as Passage[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalPassage(p: Passage): void {
  localStorage.setItem(LOCAL_KEY, JSON.stringify([p, ...loadLocalPassages()]));
}

export async function loadPassage(id: string): Promise<Passage> {
  const local = loadLocalPassages().find((p) => p.id === id);
  if (local) return local;
  const res = await fetch(`${BASE}${encodeURIComponent(id)}.json`);
  if (!res.ok) throw new Error(`passage ${res.status}`);
  return (await res.json()) as Passage;
}

/** 배포된 글과 이 기기에서 만든 글을 날짜 최신순으로 합친다. */
export function mergeEntries(remote: LibraryEntry[], local: Passage[]): LibraryEntry[] {
  const all = [...local.map(toEntry), ...remote];
  const seen = new Set<string>();
  return all
    .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date)));
}

/**
 * 오늘 읽을 글. 오늘 날짜 글이 있으면 그것을, 아직 없으면(새벽 배포 전 등)
 * 가장 최근 날짜의 글을 보여 준다.
 */
export function todaysEntries(entries: LibraryEntry[], today: string): { date: string; entries: LibraryEntry[] } {
  const remoteDates = entries.filter((e) => !e.id.startsWith('my-')).map((e) => e.date);
  const dated = remoteDates.filter((d) => d <= today).sort().reverse();
  const date = dated[0] ?? today;
  return { date, entries: entries.filter((e) => e.date === date && !e.id.startsWith('my-')) };
}
