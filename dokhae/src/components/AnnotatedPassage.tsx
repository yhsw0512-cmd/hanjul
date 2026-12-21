import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  SHAPES,
  charStyles,
  marksAt,
  newId,
  paragraphOffsets,
  snapToWords,
  span,
  stack,
  type CharStyle,
  type Mark,
  type MarkKind,
} from '../lib/marks';
import type { Passage } from '../lib/passage';

interface Layout {
  ml: number;
  mr: number;
  width: number;
  left: Record<string, number>;
  right: Record<string, number>;
  bars: { id: string; y1: number; y2: number }[];
  arrows: { id: string; x1: number; y1: number }[];
}

const EMPTY: Layout = { ml: 0, mr: 0, width: 0, left: {}, right: {}, bars: [], arrows: [] };

const TOOLS: { kind: MarkKind; label: string; first: string; second: string }[] = [
  { kind: 'range', label: '[ ] 범위', first: '[ 시작할 글자를 누르세요', second: '] 끝낼 글자를 누르세요' },
  { kind: 'underline', label: '밑줄 →', first: '밑줄 시작 글자를 누르세요', second: '밑줄 끝 글자를 누르세요' },
  { kind: 'circle', label: '○ 동그라미', first: '동그라미 시작 글자를 누르세요', second: '동그라미 끝 글자를 누르세요' },
];

const Para = memo(function Para({
  text,
  base,
  styles,
  pending,
}: {
  text: string;
  base: number;
  styles: CharStyle[];
  pending: number | null;
}) {
  const nodes: React.ReactNode[] = [];
  for (let k = 0; k < text.length; k++) {
    const i = base + k;
    const st = styles[i];
    for (let o = 0; o < st.opens; o++) {
      nodes.push(
        <span key={`o${i}.${o}`} className="brk" aria-hidden>
          [
        </span>,
      );
    }
    const cls = [st.underline && 'ul', st.circle && `ci ci-${st.circle}`, pending === i && 'pend']
      .filter(Boolean)
      .join(' ');
    nodes.push(
      <span key={i} data-i={i} className={cls || undefined}>
        {text[k]}
      </span>,
    );
    if (st.arrow) {
      nodes.push(
        <span key={`a${i}`} className="brk arrowg" data-arrow={i} aria-hidden>
          →
        </span>,
      );
    }
    for (let c = 0; c < st.closes; c++) {
      nodes.push(
        <span key={`c${i}.${c}`} className="brk" aria-hidden>
          ]
        </span>,
      );
    }
  }
  return <p>{nodes}</p>;
});

/** 글자와 글자 사이, 줄 끝의 빈 곳을 눌렀을 때 가장 가까운 글자를 찾는다. */
function charNear(x: number, y: number): HTMLElement | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const node = doc.caretPositionFromPoint?.(x, y)?.offsetNode ?? doc.caretRangeFromPoint?.(x, y)?.startContainer;
  const el = node?.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement | null);
  return el?.closest<HTMLElement>('[data-i]') ?? null;
}

export function AnnotatedPassage({
  passage,
  marks,
  onMarks,
  fontSize,
  margins,
  onMargins,
  editable,
}: {
  passage: Passage;
  marks: Mark[];
  onMarks: (m: Mark[]) => void;
  fontSize: number;
  margins: boolean;
  onMargins: (on: boolean) => void;
  editable: boolean;
}) {
  const texts = useMemo(() => passage.paragraphs.map((p) => p.text), [passage]);
  const offsets = useMemo(() => paragraphOffsets(texts), [texts]);
  const fullText = useMemo(() => texts.join(''), [texts]);
  const styles = useMemo(() => charStyles(fullText.length, marks), [fullText, marks]);

  const [tool, setTool] = useState<MarkKind | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ mark: Mark; isNew: boolean } | null>(null);
  const [layout, setLayout] = useState<Layout>(EMPTY);
  const [, setTick] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  const noteEls = useRef(new Map<string, HTMLElement>());

  // 화면 폭이나 글꼴이 바뀌면 여백 메모 위치를 다시 잰다.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTick((t) => t + 1));
    ro.observe(el);
    document.fonts?.ready.then(() => setTick((t) => t + 1));
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    const w = wrap.current;
    if (!w || !margins) {
      if (layout !== EMPTY) setLayout(EMPTY);
      return;
    }
    const wr = w.getBoundingClientRect();
    const cs = getComputedStyle(w);
    const rect = (i: number) => w.querySelector(`[data-i="${i}"]`)?.getBoundingClientRect();
    const height = (id: string) => noteEls.current.get(id)?.offsetHeight ?? 20;
    const leftItems: { id: string; want: number; height: number }[] = [];
    const rightItems: { id: string; want: number; height: number }[] = [];
    const bars: Layout['bars'] = [];
    const arrows: Layout['arrows'] = [];
    for (const m of marks) {
      if (m.kind === 'range') {
        const s = rect(m.start);
        const e = rect(m.end);
        if (!s || !e) continue;
        leftItems.push({ id: m.id, want: Math.round(s.top - wr.top - 2), height: height(m.id) });
        bars.push({ id: m.id, y1: Math.round(s.top - wr.top), y2: Math.round(e.bottom - wr.top) });
      } else if (m.kind === 'underline' && m.note) {
        const e = w.querySelector(`[data-arrow="${m.end}"]`)?.getBoundingClientRect() ?? rect(m.end);
        if (!e) continue;
        // 밑줄 끝의 → 에서 줄 사이 빈 곳을 따라 오른쪽 여백까지 점선을 잇는다.
        const y = Math.round(e.bottom - wr.top + fontSize * 0.3);
        rightItems.push({ id: m.id, want: y - 10, height: height(m.id) });
        arrows.push({ id: m.id, x1: Math.round(e.right - wr.left + 2), y1: y });
      }
    }
    const next: Layout = {
      ml: parseFloat(cs.paddingLeft),
      mr: parseFloat(cs.paddingRight),
      width: Math.round(wr.width),
      left: Object.fromEntries(stack(leftItems)),
      right: Object.fromEntries(stack(rightItems)),
      bars,
      arrows,
    };
    if (JSON.stringify(next) !== JSON.stringify(layout)) setLayout(next);
  });

  const excerpt = (m: Mark) => {
    const t = fullText.slice(m.start, m.end + 1);
    return t.length > 70 ? `${t.slice(0, 34)} … ${t.slice(-30)}` : t;
  };

  const create = (kind: MarkKind, s: { start: number; end: number }) => {
    setTool(null);
    setPending(null);
    const base = { id: newId(), ...s };
    if (kind === 'circle') {
      onMarks([...marks, { ...base, kind }]);
      return;
    }
    const mark: Mark = kind === 'range' ? { ...base, kind, shape: '△', label: '' } : { ...base, kind, note: '' };
    setEditing({ mark, isNew: true });
  };

  /** 글을 길게 눌러 선택해 두었으면 그 범위를 글자 번호로 바꾼다. */
  const selectionSpan = (): { start: number; end: number } | null => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount || !article.current) return null;
    const r = sel.getRangeAt(0);
    if (!article.current.contains(r.commonAncestorContainer)) return null;
    const hits = [...article.current.querySelectorAll<HTMLElement>('[data-i]')].filter((el) => r.intersectsNode(el));
    if (hits[0] && r.startContainer.parentElement === hits[0] && r.startOffset >= (hits[0].textContent?.length ?? 1)) {
      hits.shift();
    }
    const last = hits[hits.length - 1];
    if (last && r.endContainer.parentElement === last && r.endOffset === 0) hits.pop();
    if (!hits.length) return null;
    return span(Number(hits[0].dataset.i), Number(hits[hits.length - 1].dataset.i));
  };

  const pickTool = (kind: MarkKind) => {
    const s = selectionSpan();
    if (s) {
      window.getSelection()?.removeAllRanges();
      create(kind, s);
      return;
    }
    setPending(null);
    setTool((t) => (t === kind ? null : kind));
  };

  const onTextClick = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-i]') ?? charNear(e.clientX, e.clientY);
    if (!el) return;
    const i = Number(el.dataset.i);
    if (tool) {
      if (pending === null) setPending(i);
      else {
        const s = span(pending, i);
        create(tool, snapToWords(fullText, offsets, s.start, s.end));
      }
      return;
    }
    if (!editable) return;
    const hit = marksAt(marks, i)[0];
    if (hit) setEditing({ mark: hit, isNew: false });
  };

  const save = (m: Mark) => {
    const exists = marks.some((x) => x.id === m.id);
    onMarks(exists ? marks.map((x) => (x.id === m.id ? m : x)) : [...marks, m]);
    setEditing(null);
  };

  const remove = (id: string) => {
    onMarks(marks.filter((x) => x.id !== id));
    setEditing(null);
  };

  const step = TOOLS.find((t) => t.kind === tool);
  const textRight = layout.width - layout.mr;

  return (
    <>
      <div
        ref={wrap}
        className={`annot ${margins ? '' : 'no-margins'} ${tool ? 'tooling' : ''}`}
        style={{ fontSize }}
      >
        <article ref={article} className="passage" onClick={onTextClick}>
          {texts.map((t, i) => (
            <Para key={i} text={t} base={offsets[i]} styles={styles} pending={pending} />
          ))}
        </article>

        {margins && (
          <>
            <svg className="annot-svg" width={layout.width} aria-hidden>
              <defs>
                <marker id="arrowhead" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M0,0 L8,4 L0,8" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </marker>
              </defs>
              {layout.bars.map((b) => {
                const x = layout.ml - 5;
                return <path key={b.id} d={`M${x + 4},${b.y1} H${x} V${b.y2} H${x + 4}`} className="bar" />;
              })}
              {layout.arrows.map((a) => {
                const y2 = (layout.right[a.id] ?? a.y1 - 10) + 10;
                const end = Math.max(textRight + 6, a.x1 + 10);
                const bend = Math.min(Math.max(a.x1 + 4, textRight - 2), end - 4);
                return (
                  <path
                    key={a.id}
                    d={`M${a.x1},${a.y1} H${bend} L${end},${y2}`}
                    className="arrow"
                    markerEnd="url(#arrowhead)"
                  />
                );
              })}
            </svg>
            {marks.map((m) => {
              if (m.kind === 'range') {
                return (
                  <button
                    key={m.id}
                    ref={(el) => void (el ? noteEls.current.set(m.id, el) : noteEls.current.delete(m.id))}
                    className="mlabel"
                    style={{ top: layout.left[m.id] ?? 0, width: Math.max(layout.ml - 12, 20) }}
                    onClick={() => editable && setEditing({ mark: m, isNew: false })}
                  >
                    {m.shape && <span className="shape">{m.shape}</span>}
                    {m.label}
                  </button>
                );
              }
              if (m.kind === 'underline' && m.note) {
                return (
                  <button
                    key={m.id}
                    ref={(el) => void (el ? noteEls.current.set(m.id, el) : noteEls.current.delete(m.id))}
                    className="mnote"
                    style={{ top: layout.right[m.id] ?? 0, width: Math.max(layout.mr - 10, 20) }}
                    onClick={() => editable && setEditing({ mark: m, isNew: false })}
                  >
                    {m.note}
                  </button>
                );
              }
              return null;
            })}
          </>
        )}
      </div>

      {editable && (
        <div className="pen-bar" role="toolbar" aria-label="표시 도구">
          {step ? (
            <div className="pen-hint">
              <span>{pending === null ? step.first : step.second}</span>
              <button
                className="link"
                onClick={() => {
                  setTool(null);
                  setPending(null);
                }}
              >
                취소
              </button>
            </div>
          ) : (
            <div className="pen-tools">
              {TOOLS.map((t) => (
                <button key={t.kind} onPointerDown={(e) => e.preventDefault()} onClick={() => pickTool(t.kind)}>
                  {t.label}
                </button>
              ))}
              <button className={margins ? 'on' : ''} onClick={() => onMargins(!margins)} aria-pressed={margins}>
                여백
              </button>
            </div>
          )}
        </div>
      )}

      {editing && (
        <MarkEditor
          mark={editing.mark}
          isNew={editing.isNew}
          excerpt={excerpt(editing.mark)}
          onSave={save}
          onDelete={() => remove(editing.mark.id)}
          onCancel={() => setEditing(null)}
        />
      )}
    </>
  );
}

function MarkEditor({
  mark,
  isNew,
  excerpt,
  onSave,
  onDelete,
  onCancel,
}: {
  mark: Mark;
  isNew: boolean;
  excerpt: string;
  onSave: (m: Mark) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [shape, setShape] = useState(mark.kind === 'range' ? mark.shape : '');
  const [text, setText] = useState(mark.kind === 'range' ? mark.label : mark.kind === 'underline' ? mark.note : '');
  const custom = shape !== '' && !SHAPES.includes(shape);

  const submit = () => {
    if (mark.kind === 'range') onSave({ ...mark, shape: shape.trim(), label: text.trim() });
    else if (mark.kind === 'underline') onSave({ ...mark, note: text.trim() });
    else onCancel();
  };

  const title =
    mark.kind === 'range' ? '범위 라벨 · 왼쪽 여백' : mark.kind === 'underline' ? '밑줄 메모 · 오른쪽 여백' : '동그라미';

  return (
    <div className="sheet-backdrop" onClick={onCancel}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <p className="sheet-title">{title}</p>
        <blockquote className="sheet-quote">
          {mark.kind === 'range' ? `[${excerpt}]` : excerpt}
        </blockquote>

        {mark.kind === 'range' && (
          <>
            <div className="shapes" role="radiogroup" aria-label="도형">
              {SHAPES.map((s) => (
                <button key={s} role="radio" aria-checked={shape === s} className={shape === s ? 'on' : ''} onClick={() => setShape(s)}>
                  {s}
                </button>
              ))}
              <button role="radio" aria-checked={shape === ''} className={shape === '' ? 'on' : ''} onClick={() => setShape('')}>
                없음
              </button>
              <input
                aria-label="도형 직접 쓰기"
                placeholder="직접"
                maxLength={3}
                value={custom ? shape : ''}
                onChange={(e) => setShape(e.target.value)}
                className={custom ? 'on' : ''}
              />
            </div>
            <textarea
              rows={3}
              autoFocus={isNew}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="이 범위가 하는 일. 예: 역사 속 질문에 대한 대답"
            />
          </>
        )}

        {mark.kind === 'underline' && (
          <textarea
            rows={3}
            autoFocus={isNew}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="→ 화살표 끝에 쓸 메모. 비워 두면 밑줄만 남습니다."
          />
        )}

        <div className="sheet-actions">
          {mark.kind !== 'circle' && (
            <button className="primary" onClick={submit}>
              {isNew ? '긋기' : '저장'}
            </button>
          )}
          {!isNew && (
            <button className="danger" onClick={onDelete}>
              지우기
            </button>
          )}
          <button className="link" onClick={onCancel}>
            취소
          </button>
        </div>
      </div>
    </div>
  );
}
