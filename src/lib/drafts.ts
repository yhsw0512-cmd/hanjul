import type { DateKey } from './date';
import type { Mood } from './entry';

/** 저장하지 않고 다른 화면에 다녀와도 쓰던 글이 남도록 메모리에 둔다. */
export const drafts = new Map<DateKey, { text: string; mood: Mood | null }>();
