import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectCrisis } from '../safety.ts';

test('위기 표현을 감지한다', () => {
  for (const text of [
    '요즘 너무 힘들어서 죽고 싶어요',
    '아이를 때릴 것 같아서 무서워요',
    '아이가 자해를 해요',
    '어린이집에서 멍이 들어서 왔어요',
    '애를 해칠까 봐 겁나요',
  ]) {
    assert.equal(detectCrisis(text), true, text);
  }
});

test('일상적인 육아 고민은 위기로 보지 않는다', () => {
  for (const text of [
    '네 살 아들이 마트에서 드러누워 떼를 써요',
    '동생이 태어난 뒤로 큰애가 아기 말투를 써요',
    '밥을 안 먹고 돌아다녀요',
  ]) {
    assert.equal(detectCrisis(text), false, text);
  }
});
