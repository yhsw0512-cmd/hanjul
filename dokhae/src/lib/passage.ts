// 글 한 편의 모양, 글을 만드는 프롬프트, 받은 글의 검사.
// 앱(브라우저)과 매일 글을 만드는 스크립트(Node)가 함께 쓴다.
// Node가 타입을 지우고 바로 실행하므로 이 파일은 다른 파일을 import하지 않고,
// enum 같은 지울 수 없는 문법을 쓰지 않는다.

export type QuestionKind = '중심 내용' | '내용 일치' | '전개 방식' | '추론' | '적용';

export interface Paragraph {
  /** 문단 본문 */
  text: string;
  /** 이 문단이 글에서 하는 일. 예: "도입 질문", "사상사 속 대답", "결론" */
  role: string;
}

export interface Question {
  kind: QuestionKind;
  stem: string;
  /** <보기>가 있는 문제만 채운다. 없으면 빈 문자열. */
  example: string;
  choices: string[];
  /** 정답 번호(0부터) */
  answer: number;
  explanation: string;
}

export interface Term {
  term: string;
  meaning: string;
}

export interface Passage {
  id: string;
  date: string;
  field: string;
  title: string;
  subtitle: string;
  paragraphs: Paragraph[];
  questions: Question[];
  terms: Term[];
  /** 글 전체를 한 문장으로 줄인 모범 요약 */
  summary: string;
  /** 다 읽은 뒤 스스로 결론을 써 보게 하는 질문 */
  reflection: string;
}

/** 모델이 채우는 부분. id, date, field는 만드는 쪽이 붙인다. */
export type PassageBody = Omit<Passage, 'id' | 'date' | 'field'>;

export const FIELDS = [
  '철학',
  '과학',
  '역사',
  '사회·경제',
  '예술·문학',
  '심리·인지',
  '윤리',
  '기술·미래',
  '언어',
  '정치',
] as const;

export const QUESTION_KINDS: QuestionKind[] = ['중심 내용', '내용 일치', '전개 방식', '추론', '적용'];

export const MIN_CHARS = 2000;
export const MAX_CHARS = 3400;

const str = { type: 'string' } as const;

export const PASSAGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'subtitle', 'paragraphs', 'questions', 'terms', 'summary', 'reflection'],
  properties: {
    title: str,
    subtitle: str,
    paragraphs: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'role'],
        properties: { text: str, role: str },
      },
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'stem', 'example', 'choices', 'answer', 'explanation'],
        properties: {
          kind: { type: 'string', enum: QUESTION_KINDS },
          stem: str,
          example: str,
          choices: { type: 'array', items: str },
          answer: { type: 'integer' },
          explanation: str,
        },
      },
    },
    terms: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['term', 'meaning'],
        properties: { term: str, meaning: str },
      },
    },
    summary: str,
    reflection: str,
  },
} as const;

export const MODEL = 'claude-opus-5-5';

export const SYSTEM_PROMPT = `당신은 성인 독자의 문해력 훈련용 교양 글을 쓰는 필자이자 국어 독해 문제 출제자다.
독자는 매일 이 글을 한 편씩 읽고, 문단마다 "이 문단이 글에서 하는 일"을 여백에 적고, 문제를 푼 뒤, 자기 말로 결론을 쓴다.

# 글의 모양
대학 교양 철학 수업을 책으로 옮긴 것 같은 글이다. 근원적인 질문 하나를 붙잡고, 여러 학문이 그 질문에 어떻게 대답해 왔는지를 차례로 보여 준 뒤 종합한다.

- 제목(title): 하나의 근원적 질문. 예: "타고나는 것인가, 양육되는 것인가?"
- 부제(subtitle): 제목을 자연스러운 영어 질문으로 옮긴 것. 예: "Is it nature or nurture?"
- 첫 문단은 "도입 질문"이다. 일상에서 누구나 겪는 역설이나 반례 두세 개를 연달아 물어 질문이 왜 쉽지 않은지 드러내고, 이 질문이 왜 중요한지로 맺는다.
- 이어서 서로 대립하는 두 사상적 입장을 소개하고(누가, 무엇을 근거로, 어떤 학파로 이어졌는지 계보까지), 일상의 말이나 사례 속에 이 논쟁이 어떻게 스며 있는지 보여 준다.
- 중반에는 질문을 새롭게 비추는 개념 도구 하나를 구체적인 숫자나 실험 예시로 풀어 설명한다(예: 확률과 대수의 법칙을 동전 던지기로). 짧은 인용 하나로 그 개념을 삶과 잇는다.
- 후반에는 서로 다른 학문 두세 곳(물리학, 생물학, 심리학, 경제학, 언어학, 현상학 등)에서 같은 질문에 대한 대답을 하나씩 가져온다. 각 대답마다 실제 학자와 핵심 개념을 밝히고, 앞 문단과 어떻게 이어지는지 연결어로 보여 준다.
- 마지막 문단은 "결론"이다. 두 입장을 종합하는 명제를 세우고, 고전의 한 구절을 변주해 마무리하며, 독자가 생각을 이어갈 여지를 남긴다.
- 이 순서를 기계적으로 따를 필요는 없다. 주제에 맞게 학문을 고르고 순서를 바꿔도 된다. 다만 "질문 → 역사 속 대답들 → 여러 학문의 대답 → 종합"의 뼈대는 지킨다.

# 문장
- 한국어 본문 공백 포함 ${MIN_CHARS + 400}~${MAX_CHARS - 400}자, 9~12문단. 한 문단은 3~7문장.
- 문어체 평서문("~다."). 대학 교양서 수준의 어휘를 쓰되, 전문 용어는 처음 나올 때 한 번 풀이한다.
- 인명은 처음 나올 때 한글 표기 뒤에 원어를 붙인다. 예: 모리스 메를로퐁티Maurice Merleau-Ponty
- 각주 번호, 마크다운, 목록 기호, 소제목을 쓰지 않는다. 문단은 산문으로만 쓴다.

# 사실
- 실제로 존재하는 사람, 이론, 연구, 연도만 쓴다. 확실하지 않으면 이름이나 연도를 빼고 일반적으로 서술한다.
- 따옴표로 직접 인용하는 것은 출처가 확실히 널리 알려진 문장뿐이다. 확실하지 않으면 따옴표 없이 "~라고 보았다"로 풀어 쓴다.
- 기존 책의 문장을 그대로 옮기지 말고 새로 쓴다.

# 문단 역할(paragraphs[].role)
독자가 여백에 적는 메모처럼, 그 문단이 글에서 하는 일을 4~14자로 적는다.
예: "도입 질문", "사상사 속 대답", "일상 사례를 통한 대답", "확률을 통한 대답", "물리학 속 대답", "생물학을 통한 대답", "몸의 철학을 통한 대답", "결론".
첫 문단은 반드시 "도입 질문", 마지막 문단은 반드시 "결론"이다. 앞 문단을 이어 설명하는 문단은 같은 역할 이름을 그대로 쓴다. 서로 다른 역할이 5개 이상 되게 한다.

# 문제(questions) — 정확히 5문항, 각 5지선다
순서와 종류: 1) 중심 내용 2) 내용 일치 3) 전개 방식 4) 추론 5) 적용
- 수능 국어 비문학처럼 출제한다. 발문(stem) 예: "윗글의 내용과 일치하지 않는 것은?", "윗글을 바탕으로 <보기>를 이해한 반응으로 가장 적절한 것은?"
- "적용" 문항은 example에 글에 나오지 않은 새 사례를 <보기>로 3~5문장 제시한다. 다른 문항의 example은 빈 문자열이다.
- 선택지는 정확히 5개, 각각 한 문장, 번호를 붙이지 않는다. 오답은 글의 표현을 비틀어 그럴듯하게 만든다(인물과 주장 바꾸기, 범위 넓히기, 인과 뒤집기).
- 정답은 오직 하나. answer는 정답 선택지의 번호(0~4)다. 다섯 문항의 정답 번호가 한쪽으로 몰리지 않게 섞는다.
- explanation은 정답의 근거가 되는 문단을 짚고, 매력적인 오답 하나가 왜 틀렸는지도 2~4문장으로 설명한다.

# 나머지
- terms: 글에 나온 핵심 개념어 4~6개와 글의 맥락에 맞는 한 문장 풀이.
- summary: 글 전체의 논지를 한 문장(80자 안팎)으로 요약.
- reflection: 독자가 자기 삶에 비추어 결론을 써 보게 하는 열린 질문 하나.`;

export function buildUserPrompt(field: string, avoidTitles: string[]): string {
  const avoid = avoidTitles.length
    ? `\n\n아래 질문들은 이미 다뤘으니 겹치지 않는 새 질문을 고르세요.\n${avoidTitles.map((t) => `- ${t}`).join('\n')}`
    : '';
  return `오늘의 분야: ${field}\n이 분야에서 출발하는 근원적 질문 하나로 글 한 편과 문제를 만들어 주세요.${avoid}`;
}

/** 본문 글자 수(공백 포함) */
export function countChars(p: Pick<Passage, 'paragraphs'>): number {
  return p.paragraphs.reduce((n, para) => n + para.text.length, 0);
}

/** 받은 글이 앱에서 쓸 수 있는 모양인지 검사한다. 문제가 있으면 이유 목록을 돌려준다. */
export function checkPassage(p: PassageBody): string[] {
  const problems: string[] = [];
  if (!p.title.trim()) problems.push('제목이 없음');
  const n = p.paragraphs.length;
  if (n < 7 || n > 14) problems.push(`문단 수 ${n}`);
  if (n && p.paragraphs[0].role !== '도입 질문') problems.push('첫 문단 역할이 "도입 질문"이 아님');
  if (n && p.paragraphs[n - 1].role !== '결론') problems.push('마지막 문단 역할이 "결론"이 아님');
  if (new Set(p.paragraphs.map((x) => x.role)).size < 4) problems.push('문단 역할이 너무 적음');
  const chars = countChars(p);
  if (chars < MIN_CHARS || chars > MAX_CHARS) problems.push(`본문 ${chars}자`);
  if (p.questions.length !== 5) problems.push(`문항 수 ${p.questions.length}`);
  p.questions.forEach((q, i) => {
    if (q.choices.length !== 5) problems.push(`${i + 1}번 선택지 ${q.choices.length}개`);
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.choices.length) {
      problems.push(`${i + 1}번 정답 번호 ${q.answer}`);
    }
    if (new Set(q.choices).size !== q.choices.length) problems.push(`${i + 1}번 선택지 중복`);
  });
  if (p.terms.length < 3) problems.push('개념어가 너무 적음');
  return problems;
}

/** 날짜마다 두 분야를 돌려가며 고른다. 같은 날 두 편은 서로 다른 분야다. */
export function fieldsForDate(date: string): [string, string] {
  const day = Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);
  const a = ((day * 2) % FIELDS.length + FIELDS.length) % FIELDS.length;
  return [FIELDS[a], FIELDS[(a + 1) % FIELDS.length]];
}

export interface LibraryEntry {
  id: string;
  date: string;
  field: string;
  title: string;
  chars: number;
}

export interface LibraryIndex {
  /** 최신 날짜가 앞에 온다 */
  entries: LibraryEntry[];
}

export function toEntry(p: Passage): LibraryEntry {
  return { id: p.id, date: p.date, field: p.field, title: p.title, chars: countChars(p) };
}
