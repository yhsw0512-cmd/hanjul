import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { DateKey } from './date';
import { normalizeText, textLength, MAX_TEXT_LENGTH, type Entry, type Mood } from './entry';

interface HanjulDB extends DBSchema {
  entries: { key: DateKey; value: Entry };
}

let dbPromise: Promise<IDBPDatabase<HanjulDB>> | undefined;

function getDB() {
  dbPromise ??= openDB<HanjulDB>('hanjul', 1, {
    upgrade(db) {
      db.createObjectStore('entries', { keyPath: 'date' });
    },
  }).catch((error) => {
    dbPromise = undefined;
    throw error;
  });
  return dbPromise;
}

export async function getEntry(date: DateKey): Promise<Entry | undefined> {
  return (await getDB()).get('entries', date);
}

/** 날짜 순(오래된 것부터) */
export async function getAllEntries(): Promise<Entry[]> {
  return (await getDB()).getAll('entries');
}

/** 같은 날짜의 기록이 있으면 고치고, 처음 쓴 시각은 유지한다. */
export async function saveEntry(
  date: DateKey,
  text: string,
  mood: Mood,
  now = new Date(),
): Promise<Entry> {
  const clean = normalizeText(text);
  if (!clean) throw new Error('내용이 비어 있습니다.');
  if (textLength(clean) > MAX_TEXT_LENGTH) throw new Error('100자를 넘었습니다.');

  const tx = (await getDB()).transaction('entries', 'readwrite');
  const previous = await tx.store.get(date);
  const entry: Entry = {
    date,
    text: clean,
    mood,
    createdAt: previous?.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
  };
  await tx.store.put(entry);
  await tx.done;
  return entry;
}

export async function deleteEntry(date: DateKey): Promise<void> {
  await (await getDB()).delete('entries', date);
}

export async function putEntries(entries: Entry[]): Promise<void> {
  const tx = (await getDB()).transaction('entries', 'readwrite');
  await Promise.all([...entries.map((e) => tx.store.put(e)), tx.done]);
}

export async function clearEntries(): Promise<void> {
  await (await getDB()).clear('entries');
}
