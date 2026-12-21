// Claude에게 글 한 편을 받아 온다. 앱(개인 API 키)과 매일 스크립트가 같이 쓴다.
import Anthropic from '@anthropic-ai/sdk';
import {
  MODEL,
  PASSAGE_SCHEMA,
  SYSTEM_PROMPT,
  buildUserPrompt,
  checkPassage,
  type PassageBody,
} from './passage.ts';

export class GenerateError extends Error {}

/** 검사를 통과하지 못하면 한 번 더 시도한다. */
export async function generatePassage(
  client: Anthropic,
  field: string,
  avoidTitles: string[],
  signal?: AbortSignal,
): Promise<PassageBody> {
  let last = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const stream = client.beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 64000,
        // 안전 분류기가 드물게 거절하면 서버가 다른 모델로 이어서 쓴다.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: {
          effort: 'high',
          format: { type: 'json_schema', schema: PASSAGE_SCHEMA as unknown as Record<string, unknown> },
        },
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserPrompt(field, avoidTitles) }],
      },
      { signal },
    );
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') {
      throw new GenerateError('이 주제로는 글을 만들지 못했습니다. 다시 시도해 주세요.');
    }
    if (message.stop_reason === 'max_tokens') {
      last = '응답이 중간에 끊김';
      continue;
    }
    const text = message.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('');
    let body: PassageBody;
    try {
      body = JSON.parse(text) as PassageBody;
    } catch {
      last = '응답을 읽을 수 없음';
      continue;
    }
    const problems = checkPassage(body);
    if (problems.length === 0) return body;
    last = problems.join(', ');
  }
  throw new GenerateError(`글이 형식에 맞지 않습니다 (${last}).`);
}
