import type { DateKey } from './date';

export type Mood = 1 | 2 | 3 | 4 | 5;

export const MOODS: { value: Mood; label: string }[] = [
  { value: 1, label: '힘듦' },
  { value: 2, label: '별로' },
  { value: 3, label: '보통' },
  { value: 4, label: '좋음' },
  { value: 5, label: '아주 좋음' },
];

export const MAX_TEXT_LENGTH = 100;

export interface Entry {
  date: DateKey;
  text: string;
  mood: Mood;
  createdAt: string;
  updatedAt: string;
}

export const isMood = (value: unknown): value is Mood =>
  MOODS.some((m) => m.value === value);

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

/** 눈에 보이는 글자 수. 이모지 하나는 1자로 센다. */
export const textLength = (text: string) => [...segmenter.segment(text)].length;

export const clampText = (text: string) =>
  [...segmenter.segment(text)]
    .slice(0, MAX_TEXT_LENGTH)
    .map((s) => s.segment)
    .join('');

export const normalizeText = (text: string) => text.replace(/\s*[\r\n]+\s*/g, ' ').trim();
