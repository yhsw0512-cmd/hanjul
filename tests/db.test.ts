import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { clearEntries, getAllEntries, getEntry, saveEntry } from '../src/lib/db';
import { textLength } from '../src/lib/entry';

beforeEach(clearEntries);

describe('저장소', () => {
  it('같은 날 다시 저장하면 하나를 고친다', async () => {
    await saveEntry('2026-12-12', '처음', 3, new Date(2026, 11, 12, 21));
    await saveEntry('2026-12-12', '고침', 5, new Date(2026, 11, 12, 23));
    const all = await getAllEntries();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ text: '고침', mood: 5 });
    expect(all[0].createdAt).toBe(new Date(2026, 11, 12, 21).toISOString());
    expect(all[0].updatedAt).toBe(new Date(2026, 11, 12, 23).toISOString());
  });

  it('줄바꿈은 공백이 되고 빈 글과 100자 초과는 거절한다', async () => {
    await saveEntry('2026-12-11', ' 산책\n했다 ', 4);
    expect((await getEntry('2026-12-11'))?.text).toBe('산책 했다');
    await expect(saveEntry('2026-12-12', '   ', 3)).rejects.toThrow();
    await expect(saveEntry('2026-12-12', '가'.repeat(101), 3)).rejects.toThrow();
    await saveEntry('2026-12-12', '가'.repeat(100), 3);
  });

  it('이모지는 1자로 센다', () => {
    expect(textLength('👨‍👩‍👧‍👦🙂')).toBe(2);
  });
});
