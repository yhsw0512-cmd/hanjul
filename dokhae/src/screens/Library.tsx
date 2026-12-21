import { useRef, useState } from 'react';
import { formatDate, localDateKey } from '../lib/date';
import { saveLocalPassage } from '../lib/library';
import { FIELDS, type LibraryEntry } from '../lib/passage';
import type { Settings } from '../lib/settings';

export function Library({
  entries,
  doneIds,
  settings,
  onOpen,
  onCreated,
}: {
  entries: LibraryEntry[];
  doneIds: Set<string>;
  settings: Settings;
  onOpen: (id: string) => void;
  onCreated: () => void;
}) {
  const [onlyUnread, setOnlyUnread] = useState(false);
  const shown = onlyUnread ? entries.filter((e) => !doneIds.has(e.id)) : entries;
  const byDate = new Map<string, LibraryEntry[]>();
  for (const e of shown) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);

  return (
    <main className="page">
      <h1 className="page-title">서재</h1>
      <p className="muted small">
        모두 {entries.length}편 · 읽음 {entries.filter((e) => doneIds.has(e.id)).length}편
      </p>
      <label className="check">
        <input type="checkbox" checked={onlyUnread} onChange={(e) => setOnlyUnread(e.target.checked)} />안 읽은 글만
      </label>

      {settings.apiKey && (
        <Create
          apiKey={settings.apiKey}
          avoid={entries.map((e) => e.title)}
          onCreated={(id) => {
            onCreated();
            onOpen(id);
          }}
        />
      )}

      {[...byDate].map(([date, list]) => (
        <section key={date}>
          <h2 className="section">{formatDate(date)}</h2>
          <ul className="list">
            {list.map((e) => (
              <li key={e.id}>
                <button onClick={() => onOpen(e.id)} className={doneIds.has(e.id) ? 'done' : ''}>
                  <span className="list-field">{e.id.startsWith('my-') ? `${e.field} · 내가 만든 글` : e.field}</span>
                  <span className="list-title">{e.title}</span>
                  {doneIds.has(e.id) && <span className="list-done">✓</span>}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {shown.length === 0 && <p className="muted">글이 없습니다.</p>}
    </main>
  );
}

function Create({ apiKey, avoid, onCreated }: { apiKey: string; avoid: string[]; onCreated: (id: string) => void }) {
  const [field, setField] = useState<string>(FIELDS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);

  const create = async () => {
    setBusy(true);
    setError('');
    abort.current = new AbortController();
    try {
      // SDK는 필요할 때만 내려받는다.
      const [{ default: Anthropic }, { generatePassage }] = await Promise.all([
        import('@anthropic-ai/sdk'),
        import('../lib/generate'),
      ]);
      const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
      const body = await generatePassage(client, field, avoid.slice(0, 80), abort.current.signal);
      const id = `my-${Date.now()}`;
      saveLocalPassage({ ...body, id, date: localDateKey(), field });
      onCreated(id);
    } catch (e) {
      if (abort.current?.signal.aborted) return;
      const status = (e as { status?: number }).status;
      setError(
        status === 401
          ? 'API 키가 올바르지 않습니다. 기록 → 설정에서 확인해 주세요.'
          : status === 429
            ? '요청이 많아 잠시 막혔습니다. 1분 뒤 다시 시도해 주세요.'
            : (e as Error).message || '글을 만들지 못했습니다.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="create">
      <p>
        <b>새 글 만들기</b> <span className="muted small">내 API 키 사용 · 1~3분</span>
      </p>
      <div className="create-row">
        <select value={field} onChange={(e) => setField(e.target.value)} disabled={busy}>
          {FIELDS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        {busy ? (
          <button className="secondary" onClick={() => abort.current?.abort()}>
            멈추기
          </button>
        ) : (
          <button className="secondary" onClick={create}>
            만들기
          </button>
        )}
      </div>
      {busy && <p className="muted small">글과 문제를 쓰고 검토하는 중… 화면을 켜 둔 채 기다려 주세요.</p>}
      {error && <p className="error small">{error}</p>}
    </div>
  );
}
