import { useEffect, useState, type FormEvent } from 'react';
import type { DateKey } from '../lib/date';
import { deleteEntry, getEntry, saveEntry } from '../lib/db';
import { drafts } from '../lib/drafts';
import { MAX_TEXT_LENGTH, MOODS, normalizeText, textLength, type Entry, type Mood } from '../lib/entry';

interface Props {
  date: DateKey;
  placeholder?: string;
  onDirtyChange?: (dirty: boolean) => void;
}

export function EntryEditor({ date, placeholder = '오늘의 한 줄', onDirtyChange }: Props) {
  const [saved, setSaved] = useState<Entry | null>(null);
  const [text, setText] = useState('');
  const [mood, setMood] = useState<Mood | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getEntry(date)
      .then((entry) => {
        if (cancelled) return;
        const draft = drafts.get(date);
        setSaved(entry ?? null);
        setText(draft?.text ?? entry?.text ?? '');
        setMood(draft ? draft.mood : (entry?.mood ?? null));
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setMessage('기록을 불러오지 못했어요. 앱을 다시 열어 주세요.');
      });
    return () => {
      cancelled = true;
    };
  }, [date]);

  const dirty = !loading && (text !== (saved?.text ?? '') || mood !== (saved?.mood ?? null));

  useEffect(() => {
    if (loading) return;
    if (dirty) drafts.set(date, { text, mood });
    else drafts.delete(date);
    onDirtyChange?.(dirty);
  }, [date, text, mood, dirty, loading, onDirtyChange]);

  if (loading) return <p className="muted">{message}</p>;

  const length = textLength(text);
  const tooLong = length > MAX_TEXT_LENGTH;
  const canSave = normalizeText(text) !== '' && mood !== null && !tooLong && dirty;

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!canSave || mood === null) return;
    try {
      const entry = await saveEntry(date, text, mood);
      drafts.delete(date);
      setSaved(entry);
      setText(entry.text);
      setMessage('저장했어요.');
      (document.activeElement as HTMLElement | null)?.blur();
    } catch {
      setMessage('저장하지 못했어요. 다시 시도해 주세요.');
    }
  }

  async function remove() {
    try {
      await deleteEntry(date);
      drafts.delete(date);
      setSaved(null);
      setText('');
      setMood(null);
      setConfirmingDelete(false);
      setMessage('지웠어요.');
    } catch {
      setMessage('지우지 못했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <form className="editor" onSubmit={submit}>
      <textarea
        className="line-input"
        aria-label="한 줄"
        placeholder={placeholder}
        rows={3}
        value={text}
        autoFocus={!saved}
        enterKeyHint="done"
        onChange={(e) => {
          setText(e.target.value.replace(/[\r\n]+/g, ' '));
          setMessage('');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (!e.nativeEvent.isComposing) e.currentTarget.blur();
          }
        }}
      />
      <p className={tooLong ? 'counter counter-over' : 'counter'}>
        {length}/{MAX_TEXT_LENGTH}
      </p>

      <fieldset className="moods">
        <legend className="sr-only">오늘의 기분</legend>
        {MOODS.map((m) => (
          <label key={m.value} className="mood">
            <input
              type="radio"
              name={`mood-${date}`}
              checked={mood === m.value}
              onChange={() => {
                setMood(m.value);
                setMessage('');
              }}
            />
            <span className="mood-dot" style={{ background: `var(--mood-${m.value})` }} />
            <span className="mood-label">{m.label}</span>
          </label>
        ))}
      </fieldset>

      <button type="submit" className="primary" disabled={!canSave}>
        {saved ? '고쳐 쓰기' : '저장'}
      </button>
      <p className="status muted" role="status">
        {message}
      </p>

      {saved &&
        (confirmingDelete ? (
          <p className="delete-row">
            이 기록을 지울까요?
            <button type="button" className="link danger" onClick={remove}>
              지우기
            </button>
            <button type="button" className="link" onClick={() => setConfirmingDelete(false)}>
              취소
            </button>
          </p>
        ) : (
          <p className="delete-row">
            <button type="button" className="link muted" onClick={() => setConfirmingDelete(true)}>
              이 기록 지우기
            </button>
          </p>
        ))}
    </form>
  );
}
