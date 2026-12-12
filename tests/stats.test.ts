import { describe, expect, it } from 'vitest';
import type { Entry, Mood } from '../src/lib/entry';
import { bestDays, currentStreak, entriesInMonth, longestStreak } from '../src/lib/stats';
import { frequentWords, stripParticle, wordsOf } from '../src/lib/words';

const entry = (date: string, mood: Mood = 3): Entry => ({
  date,
  mood,
  text: date,
  createdAt: '',
  updatedAt: '',
});

describe('현재 연속 기록', () => {
  const days = ['2026-12-09', '2026-12-10', '2026-12-11'];

  it('오늘을 아직 안 썼으면 어제까지 이어진다', () => {
    expect(currentStreak(days, '2026-12-12')).toBe(3);
    expect(currentStreak([...days, '2026-12-12'], '2026-12-12')).toBe(4);
  });

  it('하루를 통째로 거르면 끊긴다', () => {
    expect(currentStreak(days, '2026-12-13')).toBe(0);
    expect(currentStreak([], '2026-12-13')).toBe(0);
  });

  it('지난 날짜를 채우면 다시 이어진다', () => {
    const gap = ['2026-12-09', '2026-12-11'];
    expect(currentStreak(gap, '2026-12-11')).toBe(1);
    expect(currentStreak([...gap, '2026-12-10'], '2026-12-11')).toBe(3);
  });

  it('연말을 넘는다', () => {
    expect(currentStreak(['2026-12-31', '2027-01-01'], '2027-01-01')).toBe(2);
  });
});

describe('월간 통계', () => {
  it('가장 긴 연속 기록', () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(['2026-12-05', '2026-12-01', '2026-12-02', '2026-12-06', '2026-12-07'])).toBe(3);
  });

  it('그 달 기록만 날짜순으로 고른다', () => {
    const all = [entry('2026-12-02'), entry('2026-11-30'), entry('2026-12-01'), entry('2027-12-01')];
    expect(entriesInMonth(all, '2026-12').map((e) => e.date)).toEqual(['2026-12-01', '2026-12-02']);
  });

  it('기분이 가장 좋았던 날은 최근 것부터 3개까지', () => {
    const all = [entry('2026-12-01', 5), entry('2026-12-02', 4), entry('2026-12-03', 5),
      entry('2026-12-04', 5), entry('2026-12-05', 5)];
    expect(bestDays(all).map((e) => e.date)).toEqual(['2026-12-05', '2026-12-04', '2026-12-03']);
    expect(bestDays([])).toEqual([]);
  });
});

describe('자주 쓴 말', () => {
  it('조사를 뗀다', () => {
    expect(['회사에서', '회사는', '회사를', '산책을', '눈을', '친구랑'].map(stripParticle))
      .toEqual(['회사', '회사', '회사', '산책', '눈', '친구']);
    expect(['길에', '집에'].map(stripParticle)).toEqual(['길', '집']);
  });

  it('조사처럼 끝나는 낱말은 남긴다', () => {
    expect(['노을', '가을', '고양이', '회의', '바다', '제주도'].map(stripParticle))
      .toEqual(['노을', '가을', '고양이', '회의', '바다', '제주도']);
  });

  it('서술어와 흔한 말은 뺀다', () => {
    expect(wordsOf('오늘은 너무 바빴다, 바다를 봤다!')).toEqual(['바다']);
    expect(wordsOf('산책을 하며 긴 길에 섰다')).toEqual(['산책', '길']);
  });

  it('두 기록 이상에 나온 말만, 한 문장 안의 반복은 한 번만 센다', () => {
    expect(frequentWords(['산책 산책 산책', '회사에서 회의', '회사는 조용', '산책을 했다']))
      .toEqual([['산책', 2], ['회사', 2]]);
  });
});
