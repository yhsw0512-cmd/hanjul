import { useEffect, useMemo, useRef, useState } from 'react';
import { AnnotatedPassage } from '../components/AnnotatedPassage';
import { localDateKey } from '../lib/date';
import { loadMarks, saveMarks, type Mark } from '../lib/marks';
import { gradeQuiz, gradeRoles, roleOptions } from '../lib/grade';
import { countChars, type Passage } from '../lib/passage';
import type { ReadRecord } from '../lib/records';

type Step = 'read' | 'roles' | 'quiz' | 'write' | 'result';

interface Progress {
  step: Step;
  readSeconds: number;
  roles: string[];
  answers: number[];
  summary: string;
  reflection: string;
}

const STEPS: { key: Step; label: string }[] = [
  { key: 'read', label: '읽기' },
  { key: 'roles', label: '문단' },
  { key: 'quiz', label: '문제' },
  { key: 'write', label: '쓰기' },
  { key: 'result', label: '결과' },
];

const progressKey = (id: string) => `dokhae:progress:${id}`;

function freshProgress(p: Passage): Progress {
  return {
    step: 'read',
    readSeconds: 0,
    roles: p.paragraphs.map(() => ''),
    answers: p.questions.map(() => -1),
    summary: '',
    reflection: '',
  };
}

function loadProgress(p: Passage, record?: ReadRecord): Progress {
  if (record) {
    return {
      step: 'result',
      readSeconds: record.readSeconds,
      roles: record.roles,
      answers: record.quiz.map((q) => q.chosen),
      summary: record.summary,
      reflection: record.reflection,
    };
  }
  try {
    const raw = localStorage.getItem(progressKey(p.id));
    if (raw) return { ...freshProgress(p), ...(JSON.parse(raw) as Progress) };
  } catch {
    /* 저장된 진행이 깨졌으면 처음부터 */
  }
  return freshProgress(p);
}

/** 화면이 보이는 동안만 읽는 시간을 센다. */
function useReadingClock(running: boolean) {
  const since = useRef<number | null>(null);
  const total = useRef(0);
  useEffect(() => {
    if (!running) return;
    const start = () => {
      if (document.visibilityState === 'visible') since.current = Date.now();
    };
    const stop = () => {
      if (since.current !== null) total.current += Date.now() - since.current;
      since.current = null;
    };
    const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop());
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [running]);
  return () => {
    const live = since.current !== null ? Date.now() - since.current : 0;
    return Math.round((total.current + live) / 1000);
  };
}

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦'];

export function Reader({
  passage,
  record,
  fontSize,
  onClose,
  onFinish,
}: {
  passage: Passage;
  record?: ReadRecord;
  fontSize: number;
  onClose: () => void;
  onFinish: (r: ReadRecord) => void;
}) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress(passage, record));
  const [showText, setShowText] = useState(false);
  const elapsed = useReadingClock(progress.step === 'read');
  const top = useRef<HTMLDivElement>(null);
  const options = useMemo(() => roleOptions(passage), [passage]);
  const chars = useMemo(() => countChars(passage), [passage]);
  const [marks, setMarksState] = useState<Mark[]>(() => loadMarks(passage.id));
  const [margins, setMarginsState] = useState(() => localStorage.getItem('dokhae:margins') !== 'off');
  const setMarks = (m: Mark[]) => {
    saveMarks(passage.id, m);
    setMarksState(m);
  };
  const setMargins = (on: boolean) => {
    localStorage.setItem('dokhae:margins', on ? 'on' : 'off');
    setMarginsState(on);
  };

  useEffect(() => {
    if (progress.step !== 'result') localStorage.setItem(progressKey(passage.id), JSON.stringify(progress));
  }, [passage.id, progress]);

  const update = (patch: Partial<Progress>) => setProgress((p) => ({ ...p, ...patch }));
  const go = (step: Step) => {
    update({ step });
    setShowText(false);
    top.current?.scrollIntoView();
  };

  const finish = () => {
    const quizResult = gradeQuiz(passage, progress.answers);
    const r: ReadRecord = {
      passageId: passage.id,
      title: passage.title,
      field: passage.field,
      day: localDateKey(),
      finishedAt: Date.now(),
      readSeconds: progress.readSeconds,
      chars,
      roleCorrect: gradeRoles(passage, progress.roles),
      roleTotal: passage.paragraphs.length,
      quizCorrect: quizResult.filter(Boolean).length,
      quizTotal: passage.questions.length,
      quiz: passage.questions.map((q, i) => ({ kind: q.kind, chosen: progress.answers[i], correct: quizResult[i] })),
      roles: progress.roles,
      summary: progress.summary.trim(),
      reflection: progress.reflection.trim(),
    };
    localStorage.removeItem(progressKey(passage.id));
    onFinish(r);
    go('result');
  };

  const restart = () => {
    localStorage.removeItem(progressKey(passage.id));
    setProgress(freshProgress(passage));
    top.current?.scrollIntoView();
  };

  const stepIndex = STEPS.findIndex((s) => s.key === progress.step);
  const annotated = (editable: boolean) => (
    <AnnotatedPassage
      passage={passage}
      marks={marks}
      onMarks={setMarks}
      fontSize={fontSize}
      margins={margins}
      onMargins={setMargins}
      editable={editable}
    />
  );
  const wide = progress.step === 'read' || showText;

  return (
    <div className="reader" ref={top}>
      <header className="reader-bar">
        <button className="link" onClick={onClose}>
          ← 닫기
        </button>
        <ol className="steps" aria-label="진행 단계">
          {STEPS.map((s, i) => (
            <li key={s.key} className={i === stepIndex ? 'on' : i < stepIndex ? 'done' : ''}>
              {s.label}
            </li>
          ))}
        </ol>
      </header>

      <div className={`page ${wide && margins ? 'wide' : ''}`}>
        <p className="kicker">
          {passage.field} · {chars.toLocaleString()}자
        </p>
        <h1 className="passage-title">{passage.title}</h1>
        <p className="subtitle">{passage.subtitle}</p>

        {progress.step === 'read' && (
          <>
            <p className="hint">
              책에 펜으로 쓰듯 읽어 보세요. 아래 도구로 <b>[ ]</b> 범위를 묶고 왼쪽 여백에 도형과 라벨을, 밑줄을 긋고
              화살표로 오른쪽 여백에 메모를 남길 수 있습니다. 도구를 누른 뒤 시작 글자와 끝 글자를 차례로 누르거나, 글을
              길게 눌러 선택한 다음 도구를 누르세요. 표시를 누르면 고치거나 지울 수 있습니다.
            </p>
            {annotated(true)}
            <button
              className="primary"
              onClick={() => {
                update({ readSeconds: Math.min(elapsed(), 3600) });
                go('roles');
              }}
            >
              다 읽었어요
            </button>
          </>
        )}

        {progress.step === 'roles' && (
          <>
            <p className="hint">
              책 여백에 메모하듯, 각 문단이 글에서 하는 일을 고르세요. 같은 역할이 여러 문단에 나올 수 있습니다.
            </p>
            {passage.paragraphs.map((para, i) => (
              <section key={i} className="role-item">
                <p className="role-text" style={{ fontSize: fontSize - 1 }}>
                  <span className="role-no">{i + 1}</span>
                  {para.text}
                </p>
                <label className="role-pick">
                  <span className="sr-only">{i + 1}문단의 역할</span>
                  <select
                    value={progress.roles[i]}
                    onChange={(e) => {
                      const roles = [...progress.roles];
                      roles[i] = e.target.value;
                      update({ roles });
                    }}
                  >
                    <option value="">이 문단이 하는 일…</option>
                    {options.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </label>
              </section>
            ))}
            <button className="primary" disabled={progress.roles.some((r) => !r)} onClick={() => go('quiz')}>
              문제 풀기
            </button>
          </>
        )}

        {progress.step === 'quiz' && (
          <>
            <button className="link toggle" onClick={() => setShowText((v) => !v)}>
              {showText ? '본문 접기' : '본문 다시 보기'}
            </button>
            {showText && annotated(false)}
            {passage.questions.map((q, i) => (
              <fieldset key={i} className="question">
                <legend>
                  <b>{i + 1}.</b> {q.stem}
                </legend>
                {q.example && (
                  <div className="example">
                    <span>&lt;보기&gt;</span>
                    {q.example}
                  </div>
                )}
                {q.choices.map((c, j) => (
                  <label key={j} className={`choice ${progress.answers[i] === j ? 'picked' : ''}`}>
                    <input
                      type="radio"
                      name={`q${i}`}
                      checked={progress.answers[i] === j}
                      onChange={() => {
                        const answers = [...progress.answers];
                        answers[i] = j;
                        update({ answers });
                      }}
                    />
                    <span className="num">{CIRCLED[j]}</span>
                    <span>{c}</span>
                  </label>
                ))}
              </fieldset>
            ))}
            <button className="primary" disabled={progress.answers.some((a) => a < 0)} onClick={() => go('write')}>
              다음: 내 말로 쓰기
            </button>
          </>
        )}

        {progress.step === 'write' && (
          <>
            <label className="write">
              <span>이 글 전체를 한 문장으로 줄이면?</span>
              <textarea
                rows={3}
                value={progress.summary}
                onChange={(e) => update({ summary: e.target.value })}
                placeholder="필자는 …라고 주장한다."
              />
            </label>
            <label className="write">
              <span>{passage.reflection}</span>
              <textarea
                rows={5}
                value={progress.reflection}
                onChange={(e) => update({ reflection: e.target.value })}
                placeholder="나의 결론을 자유롭게 적어 보세요."
              />
            </label>
            <button className="primary" disabled={progress.summary.trim().length < 10} onClick={finish}>
              채점하기
            </button>
          </>
        )}

        {progress.step === 'result' && (
          <>
            <Result passage={passage} progress={progress} chars={chars} onRestart={restart} onClose={onClose} marks={marks} />
            <button className="link toggle" onClick={() => setShowText((v) => !v)}>
              {showText ? '본문 접기' : '내 표시와 함께 본문 다시 읽기'}
            </button>
            {showText && annotated(true)}
          </>
        )}
      </div>
    </div>
  );
}

function Result({
  passage,
  progress,
  chars,
  onRestart,
  onClose,
  marks,
}: {
  passage: Passage;
  progress: Progress;
  chars: number;
  onRestart: () => void;
  onClose: () => void;
  marks: Mark[];
}) {
  const fullText = passage.paragraphs.map((p) => p.text).join('');
  const myNotes = [...marks]
    .filter((m) => (m.kind === 'range' && (m.label || m.shape)) || (m.kind === 'underline' && m.note))
    .sort((a, b) => a.start - b.start);
  const quiz = gradeQuiz(passage, progress.answers);
  const roleCorrect = gradeRoles(passage, progress.roles);
  const cpm = progress.readSeconds >= 30 ? Math.round((chars / progress.readSeconds) * 60) : null;

  return (
    <>
      <div className="score-row">
        <div>
          <b>
            {quiz.filter(Boolean).length}/{quiz.length}
          </b>
          <span>문제</span>
        </div>
        <div>
          <b>
            {roleCorrect}/{passage.paragraphs.length}
          </b>
          <span>문단 역할</span>
        </div>
        <div>
          <b>{cpm ? `${cpm}` : '–'}</b>
          <span>분당 글자</span>
        </div>
      </div>

      <h2 className="section">문제 풀이</h2>
      {passage.questions.map((q, i) => (
        <details key={i} className={`review ${quiz[i] ? 'ok' : 'miss'}`} open={!quiz[i]}>
          <summary>
            <span className="mark">{quiz[i] ? '○' : '✕'}</span> {i + 1}. {q.stem}
            <span className="kind">{q.kind}</span>
          </summary>
          {q.example && (
            <div className="example">
              <span>&lt;보기&gt;</span>
              {q.example}
            </div>
          )}
          <ol className="review-choices">
            {q.choices.map((c, j) => (
              <li
                key={j}
                className={j === q.answer ? 'answer' : j === progress.answers[i] ? 'wrong' : ''}
              >
                <span className="num">{CIRCLED[j]}</span> {c}
              </li>
            ))}
          </ol>
          <p className="explain">{q.explanation}</p>
        </details>
      ))}

      <h2 className="section">글의 뼈대</h2>
      <ol className="skeleton">
        {passage.paragraphs.map((para, i) => {
          const mine = progress.roles[i];
          const ok = mine === para.role;
          return (
            <li key={i}>
              <span className="role">{para.role}</span>
              {!ok && mine && <span className="mine">내 답: {mine}</span>}
              <span className="lead">{para.text.slice(0, 42)}…</span>
            </li>
          );
        })}
      </ol>

      {myNotes.length > 0 && (
        <>
          <h2 className="section">내 여백 메모</h2>
          <ul className="my-notes">
            {myNotes.map((m) => (
              <li key={m.id}>
                {m.kind === 'range' ? (
                  <>
                    <span className="mn-label">
                      {m.shape} {m.label}
                    </span>
                    <span className="mn-quote">[{fullText.slice(m.start, Math.min(m.end + 1, m.start + 40))}…]</span>
                  </>
                ) : (
                  m.kind === 'underline' && (
                    <>
                      <span className="mn-quote ul-quote">{fullText.slice(m.start, m.end + 1)}</span>
                      <span className="mn-label">→ {m.note}</span>
                    </>
                  )
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="section">요약 비교</h2>
      <p className="compare">
        <span>나</span>
        {progress.summary || '—'}
      </p>
      <p className="compare model">
        <span>모범</span>
        {passage.summary}
      </p>
      {progress.reflection && (
        <p className="compare">
          <span>나의 결론</span>
          {progress.reflection}
        </p>
      )}

      <h2 className="section">핵심 개념</h2>
      <dl className="terms">
        {passage.terms.map((t) => (
          <div key={t.term}>
            <dt>{t.term}</dt>
            <dd>{t.meaning}</dd>
          </div>
        ))}
      </dl>

      <div className="actions">
        <button className="primary" onClick={onClose}>
          완료
        </button>
        <button className="link" onClick={onRestart}>
          처음부터 다시 풀기
        </button>
      </div>
    </>
  );
}
