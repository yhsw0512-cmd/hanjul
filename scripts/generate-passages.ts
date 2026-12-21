// 오늘(한국 시간) 읽을 글 두 편을 만들어 dokhae/public/passages/에 저장한다.
// GitHub Actions가 매일 새벽 실행한다. 직접 실행: ANTHROPIC_API_KEY=… npm run generate [-- 2026-12-22]
import Anthropic from '@anthropic-ai/sdk';
import { readFile, writeFile } from 'node:fs/promises';
import { generatePassage } from '../dokhae/src/lib/generate.ts';
import { fieldsForDate, toEntry, type LibraryIndex, type Passage } from '../dokhae/src/lib/passage.ts';

const DIR = new URL('../dokhae/public/passages/', import.meta.url);
const PER_DAY = 2;

function seoulToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
}

const date = process.argv[2] ?? seoulToday();
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`날짜 형식이 아닙니다: ${date}`);

const indexUrl = new URL('index.json', DIR);
const index = JSON.parse(await readFile(indexUrl, 'utf8')) as LibraryIndex;
const have = index.entries.filter((e) => e.date === date).length;
if (have >= PER_DAY) {
  console.log(`${date}: 이미 ${have}편 있음`);
  process.exit(0);
}

const client = new Anthropic();
const avoid = index.entries.map((e) => e.title).slice(0, 120);
const fields = fieldsForDate(date).slice(have);

const made: Passage[] = [];
// 두 편이 같은 질문을 고르지 않도록 차례로 만든다.
for (const [i, field] of fields.entries()) {
  const body = await generatePassage(client, field, [...made.map((p) => p.title), ...avoid]);
  const passage: Passage = { ...body, id: `${date}-${have + i + 1}`, date, field };
  await writeFile(new URL(`${passage.id}.json`, DIR), JSON.stringify(passage, null, 1) + '\n');
  made.push(passage);
  console.log(`${passage.id} [${field}] ${passage.title}`);
}

index.entries = [...made.map(toEntry).reverse(), ...index.entries].sort((a, b) =>
  a.date === b.date ? a.id.localeCompare(b.id) : b.date.localeCompare(a.date),
);
await writeFile(indexUrl, JSON.stringify(index, null, 1) + '\n');
