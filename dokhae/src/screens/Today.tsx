import { formatDate } from '../lib/date';
import { todaysEntries } from '../lib/library';
import type { LibraryEntry } from '../lib/passage';
import { streak, type ReadRecord } from '../lib/records';

export function Today({
  today,
  entries,
  loading,
  loadError,
  onRetry,
  records,
  doneIds,
  onOpen,
}: {
  today: string;
  entries: LibraryEntry[];
  loading: boolean;
  loadError: boolean;
  onRetry: () => void;
  records: ReadRecord[];
  doneIds: Set<string>;
  onOpen: (id: string) => void;
}) {
  const { date, entries: list } = todaysEntries(entries, today);
  const days = streak(records, today);
  const readToday = records.filter((r) => r.day === today).length;
  const unreadOlder = entries.filter((e) => !doneIds.has(e.id) && e.date < date);

  return (
    <main className="page">
      <p className="kicker">{formatDate(today)}</p>
      <h1 className="page-title">오늘의 한 편</h1>
      <p className="streak">
        {days > 0 ? (
          <>
            <b>{days}일</b> 연속으로 읽고 있어요
          </>
        ) : (
          '오늘 한 편으로 시작해 보세요'
        )}
        {readToday > 0 && <span className="muted"> · 오늘 {readToday}편 완료</span>}
      </p>

      {loading && <p className="muted">글을 불러오는 중…</p>}
      {loadError && entries.length === 0 && (
        <p className="muted">
          글 목록을 불러오지 못했습니다.{' '}
          <button className="link" onClick={onRetry}>
            다시 시도
          </button>
        </p>
      )}
      {date !== today && list.length > 0 && (
        <p className="muted small">오늘 글이 아직 올라오지 않아 가장 최근 글({formatDate(date)})을 보여 드려요.</p>
      )}

      <ul className="cards">
        {list.map((e, i) => (
          <li key={e.id}>
            <button className={`card ${doneIds.has(e.id) ? 'done' : ''}`} onClick={() => onOpen(e.id)}>
              <span className="card-meta">
                {i + 1}편 · {e.field} · {e.chars.toLocaleString()}자 · 약 {Math.max(5, Math.round(e.chars / 400))}분
              </span>
              <span className="card-title">{e.title}</span>
              <span className="card-state">{doneIds.has(e.id) ? '다 풀었어요 · 다시 보기' : '읽기 시작 →'}</span>
            </button>
          </li>
        ))}
      </ul>

      {list.length > 0 && list.every((e) => doneIds.has(e.id)) && unreadOlder.length > 0 && (
        <>
          <h2 className="section">더 읽고 싶다면</h2>
          <ul className="cards">
            {unreadOlder.slice(0, 2).map((e) => (
              <li key={e.id}>
                <button className="card" onClick={() => onOpen(e.id)}>
                  <span className="card-meta">
                    {formatDate(e.date)} · {e.field}
                  </span>
                  <span className="card-title">{e.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <details className="howto">
        <summary>이렇게 읽어요</summary>
        <ol>
          <li>
            <b>읽기</b> — 한 번에 끝까지. 읽은 시간으로 분당 글자 수를 잽니다.
          </li>
          <li>
            <b>문단</b> — 문단마다 글에서 하는 일(도입 질문, 사상사 속 대답, 결론…)을 고릅니다.
          </li>
          <li>
            <b>문제</b> — 중심 내용·내용 일치·전개 방식·추론·적용 5문항.
          </li>
          <li>
            <b>쓰기</b> — 한 문장 요약과 나의 결론. 모범 요약과 나란히 비교합니다.
          </li>
        </ol>
      </details>
    </main>
  );
}
