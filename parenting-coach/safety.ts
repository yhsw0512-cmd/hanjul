// 위기 신호를 모델 응답과 별개로 화면에 바로 띄우기 위한 간단한 키워드 감지.
// 모델도 시스템 프롬프트에 따라 안전을 먼저 다루지만, 이 배너는 응답을 기다리지 않고 즉시 보인다.

const CRISIS_PATTERNS: RegExp[] = [
  /죽고\s*싶/,
  /자살/,
  /자해/,
  /목숨/,
  /사라지고\s*싶/,
  /살기\s*싫/,
  /(아이|애|딸|아들)(를|을)?\s*(때리|때릴|때려|해치|해칠|죽이|죽일|던지|던질)/,
  /(때릴|해칠|죽일)\s*(것\s*같|까\s*봐)/,
  /학대/,
  /멍이?\s*(들|있)/,
  /굶(기|겨)/,
  /방치/,
];

export const CRISIS_CONTACTS = [
  { label: '긴급 위험·아동학대 신고', number: '112' },
  { label: '자살예방 상담 (24시간)', number: '109' },
  { label: '정신건강 위기상담', number: '1577-0199' },
] as const;

export function detectCrisis(text: string): boolean {
  const normalized = text.replace(/\s+/g, ' ');
  return CRISIS_PATTERNS.some((p) => p.test(normalized));
}
