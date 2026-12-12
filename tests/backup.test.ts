import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup, planImport } from '../src/lib/backup';
import { clearEntries, getAllEntries, putEntries, saveEntry } from '../src/lib/db';
import type { Entry } from '../src/lib/entry';

const entry = (date: string, text: string, updatedAt = '2026-12-01T12:00:00.000Z'): Entry => ({
  date,
  text,
  mood: 3,
  createdAt: '2026-12-01T12:00:00.000Z',
  updatedAt,
});

const file = (entries: unknown[], extra = {}) =>
  JSON.stringify({ app: 'hanjul', version: 1, entries, ...extra });

async function restore(json: string) {
  const plan = planImport(await getAllEntries(), parseBackup(json));
  await putEntries(plan.toPut);
  return plan;
}

beforeEach(clearEntries);

describe('백업과 복원', () => {
  it('내보낸 파일로 지운 기기를 그대로 되살린다', async () => {
    await saveEntry('2026-11-30', '첫눈 ❄️', 5);
    await saveEntry('2026-12-01', '"따옴표" \\ 역슬래시', 1);
    const before = await getAllEntries();
    const json = createBackup(before);

    await clearEntries();
    const plan = await restore(json);

    expect(plan).toMatchObject({ added: 2, updated: 0, kept: 0 });
    expect(await getAllEntries()).toEqual(before);
  });

  it('겹치는 날짜는 최근에 고친 것을 남기고, 없는 기록은 지우지 않는다', async () => {
    await putEntries([
      entry('2026-12-01', '기기가 최신', '2026-12-05T00:00:00.000Z'),
      entry('2026-12-02', '기기가 예전', '2026-12-01T00:00:00.000Z'),
      entry('2026-12-03', '기기에만 있음'),
    ]);
    const plan = await restore(
      file([
        entry('2026-12-01', '파일이 예전', '2026-12-02T00:00:00.000Z'),
        entry('2026-12-02', '파일이 최신', '2026-12-03T00:00:00.000Z'),
        entry('2026-12-04', '파일에만 있음'),
      ]),
    );
    expect(plan).toMatchObject({ added: 1, updated: 1, kept: 1 });
    expect((await getAllEntries()).map((e) => e.text)).toEqual([
      '기기가 최신', '파일이 최신', '기기에만 있음', '파일에만 있음',
    ]);
  });

  it('같은 파일을 두 번 가져와도 그대로다', async () => {
    const json = file([entry('2026-12-01', '한 줄')]);
    await restore(json);
    expect(await restore(json)).toMatchObject({ added: 0, updated: 0, kept: 1 });
    expect(await getAllEntries()).toHaveLength(1);
  });

  it('파일 안에 같은 날짜가 여럿이면 최근 것만 쓴다', () => {
    const parsed = parseBackup(
      file([
        entry('2026-12-01', '나중', '2026-12-03T00:00:00.000Z'),
        entry('2026-12-01', '먼저', '2026-12-02T00:00:00.000Z'),
      ]),
    );
    expect(parsed.map((e) => e.text)).toEqual(['나중']);
  });

  it.each([
    ['JSON이 아님', '{'],
    ['다른 파일', '{"hello":1}'],
    ['null', 'null'],
    ['모르는 버전', file([], { version: 2 })],
    ['없는 날짜', file([entry('2026-02-30', 'x')])],
    ['기분 범위 밖', file([{ ...entry('2026-12-01', 'x'), mood: 6 }])],
    ['빈 글', file([entry('2026-12-01', '  ')])],
    ['101자', file([entry('2026-12-01', '가'.repeat(101))])],
    ['시각 오류', file([entry('2026-12-01', 'x', 'yesterday?')])],
    ['일부만 잘못됨', file([entry('2026-12-01', '정상'), null])],
  ])('잘못된 파일은 거절한다: %s', (_, json) => {
    expect(() => parseBackup(json)).toThrow();
  });
});
