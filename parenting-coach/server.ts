import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CRISIS_CONTACTS, detectCrisis } from './safety.ts';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 8787);
const MODEL = 'claude-opus-5-5';
const MAX_TURNS = 40; // 브라우저가 보내는 대화 기록 상한
const MAX_CHARS = 4000; // 메시지 하나의 최대 길이

// 시스템 프롬프트는 서버 시작 시 한 번만 읽는다. 바뀌지 않으므로 프롬프트 캐시가 매 요청 적중한다.
const SYSTEM_PROMPT = readFileSync(join(here, 'prompt/system.md'), 'utf8');
const LINEAGE = readFileSync(join(here, 'prompt/lineage.md'), 'utf8');
const INDEX_HTML = readFileSync(join(here, 'public/index.html'));

const client = new Anthropic();

type ChatTurn = { role: 'user' | 'assistant'; content: string };

function parseHistory(body: unknown): ChatTurn[] | null {
  if (typeof body !== 'object' || body === null) return null;
  const messages = (body as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_TURNS) return null;
  const turns: ChatTurn[] = [];
  for (const m of messages) {
    if (typeof m !== 'object' || m === null) return null;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return null;
    if (content.length === 0 || content.length > MAX_CHARS) return null;
    turns.push({ role, content });
  }
  if (turns[0].role !== 'user' || turns[turns.length - 1].role !== 'user') return null;
  return turns;
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 512 * 1024) throw new Error('too large');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function send(res: ServerResponse, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function handleChat(req: IncomingMessage, res: ServerResponse) {
  let history: ChatTurn[] | null;
  try {
    history = parseHistory(await readJson(req));
  } catch {
    history = null;
  }
  if (!history) {
    res.writeHead(400, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: '대화 형식이 올바르지 않습니다.' }));
    return;
  }

  res.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
  });

  const latest = history[history.length - 1].content;
  if (detectCrisis(latest)) send(res, 'crisis', CRISIS_CONTACTS);

  const abort = new AbortController();
  res.on('close', () => abort.abort());

  try {
    const stream = client.beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 8000,
        output_config: { effort: 'medium' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: [
          { type: 'text', text: SYSTEM_PROMPT },
          {
            type: 'text',
            text: `<지식_기반>\n${LINEAGE}\n</지식_기반>`,
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: history,
      },
      { signal: abort.signal },
    );

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        send(res, 'text', event.delta.text);
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') {
      send(res, 'error', '이 내용에는 답하기 어렵습니다. 질문을 조금 바꿔서 다시 말씀해 주세요.');
    } else if (final.stop_reason === 'max_tokens') {
      send(res, 'text', '\n\n(답변이 길어 여기서 끊겼습니다. "이어서"라고 보내 주세요.)');
    }
    send(res, 'done', null);
  } catch (error) {
    if (abort.signal.aborted) return;
    let message = '잠시 연결이 원활하지 않습니다. 조금 뒤에 다시 시도해 주세요.';
    if (error instanceof Anthropic.AuthenticationError) message = '서버의 API 인증 설정을 확인해 주세요.';
    else if (error instanceof Anthropic.RateLimitError) message = '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.';
    else if (error instanceof Anthropic.APIError) console.error(`API error ${error.status}:`, error.message);
    else console.error(error);
    send(res, 'error', message);
  } finally {
    res.end();
  }
}

const server = createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(INDEX_HTML);
  } else if (req.method === 'POST' && req.url === '/api/chat') {
    void handleChat(req, res);
  } else {
    res.writeHead(404);
    res.end();
  }
});

server.listen(PORT, () => {
  console.log(`온쌤 육아상담소: http://localhost:${PORT}`);
});
