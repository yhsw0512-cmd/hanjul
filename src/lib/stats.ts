import { addDays, toMonthKey, type DateKey, type MonthKey } from './date';
import type { Entry } from './entry';

/** 오늘까지 이어진 연속 기록. 오늘을 아직 안 썼으면 어제까지를 센다. */
export function currentStreak(dates: Iterable<DateKey>, today: DateKey): number {
  const set = new Set(dates);
  let day = set.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (set.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

export function longestStreak(dates: Iterable<DateKey>): number {
  const set = new Set(dates);
  let best = 0;
  for (const date of set) {
    if (set.has(addDays(date, -1))) continue;
    let count = 1;
    while (set.has(addDays(date, count))) count++;
    best = Math.max(best, count);
  }
  return best;
}

/** 기분이 가장 높았던 날들. 최근 것부터 최대 limit개. */
export function bestDays(entries: Entry[], limit = 3): Entry[] {
  const top = Math.max(0, ...entries.map((e) => e.mood));
  return entries
    .filter((e) => e.mood === top)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

export const entriesInMonth = (entries: Entry[], month: MonthKey) =>
  entries
    .filter((e) => toMonthKey(e.date) === month)
    .sort((a, b) => a.date.localeCompare(b.date));
