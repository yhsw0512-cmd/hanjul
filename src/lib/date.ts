/**
 * 날짜는 모두 'YYYY-MM-DD' 문자열(날짜 키)로 다룬다. 기기의 현지 시간 기준이다.
 * toISOString()과 new Date('YYYY-MM-DD')는 UTC 기준이라 여기서는 쓰지 않는다.
 */
export type DateKey = string;

/** 이 시각(시) 전에는 '어제 기록 쓰기'를 보여준다. */
export const LATE_NIGHT_END_HOUR = 4;

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export function toDateKey(date: Date): DateKey {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 현지 시간 정오의 Date. 서머타임이 있는 지역에서도 날짜가 밀리지 않는다. */
export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(y, m - 1, d);
  return date;
}

export function isDateKey(value: unknown): value is DateKey {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    toDateKey(fromDateKey(value)) === value
  );
}

export function addDays(key: DateKey, days: number): DateKey {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

/** 'YYYY-MM' */
export type MonthKey = string;

export const toMonthKey = (key: DateKey): MonthKey => key.slice(0, 7);

export function addMonths(month: MonthKey, months: number): MonthKey {
  const date = fromDateKey(`${month}-01`);
  date.setMonth(date.getMonth() + months);
  return toMonthKey(toDateKey(date));
}

export function daysInMonth(month: MonthKey): DateKey[] {
  const keys: DateKey[] = [];
  for (let key = `${month}-01`; toMonthKey(key) === month; key = addDays(key, 1)) {
    keys.push(key);
  }
  return keys;
}

/** 달력 첫 줄에서 1일 앞에 비워 둘 칸 수 (일요일 시작) */
export const leadingBlanks = (month: MonthKey) => fromDateKey(`${month}-01`).getDay();

/** '12월 12일 토요일' */
export function formatDay(key: DateKey): string {
  const date = fromDateKey(key);
  return `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEKDAYS[date.getDay()]}요일`;
}

/** '2026년 12월' */
export function formatMonth(month: MonthKey): string {
  const [y, m] = month.split('-').map(Number);
  return `${y}년 ${m}월`;
}

export const isLateNight = (now: Date) => now.getHours() < LATE_NIGHT_END_HOUR;
