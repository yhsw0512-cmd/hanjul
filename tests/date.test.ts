import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  daysInMonth,
  formatDay,
  fromDateKey,
  isDateKey,
  isLateNight,
  leadingBlanks,
  toDateKey,
} from '../src/lib/date';

describe('자정 전후', () => {
  it('23:59:59.999와 00:00:00은 서로 다른 날이다', () => {
    expect(toDateKey(new Date(2026, 11, 12, 23, 59, 59, 999))).toBe('2026-12-12');
    expect(toDateKey(new Date(2026, 11, 13, 0, 0, 0, 0))).toBe('2026-12-13');
  });

  it('현지 시간을 쓴다 (UTC 날짜와 다른 시각에도)', () => {
    // 테스트 시간대의 양 끝 시각. UTC로 바꾸면 날짜가 달라질 수 있다.
    expect(toDateKey(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
    expect(toDateKey(new Date(2026, 0, 1, 23, 30))).toBe('2026-01-01');
  });

  it('새벽 4시 전만 늦은 밤이다', () => {
    expect(isLateNight(new Date(2026, 11, 13, 0, 0))).toBe(true);
    expect(isLateNight(new Date(2026, 11, 13, 3, 59))).toBe(true);
    expect(isLateNight(new Date(2026, 11, 13, 4, 0))).toBe(false);
    expect(isLateNight(new Date(2026, 11, 12, 23, 59))).toBe(false);
  });
});

describe('날짜 계산', () => {
  it('월말, 연말, 윤년을 넘는다', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });

  it('서머타임이 바뀌는 날에도 하루씩 움직인다', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
  });

  it('달을 넘긴다', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });

  it('달의 날짜 수와 시작 요일', () => {
    expect(daysInMonth('2026-12')).toHaveLength(31);
    expect(daysInMonth('2028-02')).toHaveLength(29);
    expect(daysInMonth('2027-02')).toHaveLength(28);
    expect(leadingBlanks('2026-12')).toBe(2); // 2026-12-01은 화요일
  });

  it('날짜 키를 되돌려도 같다', () => {
    expect(toDateKey(fromDateKey('2026-12-12'))).toBe('2026-12-12');
    expect(formatDay('2026-12-12')).toBe('12월 12일 토요일');
  });

  it('없는 날짜는 날짜 키가 아니다', () => {
    expect(isDateKey('2028-02-29')).toBe(true);
    expect(isDateKey('2027-02-29')).toBe(false);
    expect(isDateKey('2026-13-01')).toBe(false);
    expect(isDateKey('2026-1-1')).toBe(false);
    expect(isDateKey(20261212)).toBe(false);
  });
});
