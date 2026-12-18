# 온쌤 육아상담소

소아청소년정신의학·발달심리학 전통에 기반한 육아상담 챗봇입니다.
오은영 박사가 공개 저서·방송에서 보여 준 상담 원칙과, 그 원칙의 학문적 뿌리
(애착이론, Winnicott, 기질 연구, 감정코칭, 부모훈련 등)를 정리해 상담가 '온쌤'의 지침으로 삼았습니다.
봇은 오은영 박사 본인을 사칭하지 않습니다.

## 구성

| 파일 | 내용 |
|---|---|
| `prompt/system.md` | 상담가의 태도, 상담 흐름, 훈육 원칙, 안전 원칙 |
| `prompt/lineage.md` | 학문적 계보와 참고 문헌 (지식 기반으로 모델에 함께 전달) |
| `safety.ts` | 위기 표현 감지 → 화면에 112 / 109 / 1577-0199 안내를 즉시 표시 |
| `server.ts` | Claude API 스트리밍 서버 (Node 22.18 이상, 의존성은 Anthropic SDK 하나) |
| `public/index.html` | 휴대폰에서도 쓰기 좋은 채팅 화면 |

## 실행

```bash
cd parenting-coach
npm install
ant auth login   # 또는 export ANTHROPIC_API_KEY=...
npm start        # http://localhost:8787
```

`npm test`는 위기 표현 감지를 검사합니다.

## 설계 메모

- 모델: `claude-opus-5-5`, effort `medium`. 거절 시 서버 측 대체 모델(`fallbacks: "default"`)로 이어서 답합니다.
- 시스템 프롬프트와 지식 기반은 바뀌지 않으므로 프롬프트 캐시가 매 요청 적중합니다.
- 대화 기록은 서버에 저장하지 않습니다. 브라우저가 매번 최근 40개까지 보냅니다.
- 상담 원칙을 고치려면 `prompt/system.md`만 수정하고 서버를 다시 시작하면 됩니다.
