import { useRef, useState } from 'react';
import { formatDate } from '../lib/date';
import { allMarks, mergeMarks, type Mark } from '../lib/marks';
import { replaceRecords, stats, streak, type ReadRecord } from '../lib/records';
import type { Settings } from '../lib/settings';

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function Records({
  records,
  onRecords,
  settings,
  onSettings,
}: {
  records: ReadRecord[];
  onRecords: (r: ReadRecord[]) => void;
  settings: Settings;
  onSettings: (s: Settings) => void;
}) {
  const s = stats(records);
  const [key, setKey] = useState(settings.apiKey);
  const file = useRef<HTMLInputElement>(null);

  const exportRecords = async () => {
    const blob = new Blob([JSON.stringify({ app: 'dokhae', version: 2, records, marks: allMarks() }, null, 1)], {
      type: 'application/json',
    });
    const name = `한편-기록-${new Date().toISOString().slice(0, 10)}.json`;
    const f = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] })) {
      await navigator.share({ files: [f] }).catch(() => {});
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importRecords = async (f: File) => {
    try {
      const data = JSON.parse(await f.text()) as { records?: ReadRecord[]; marks?: Record<string, Mark[]> };
      if (!Array.isArray(data.records)) throw new Error();
      const byId = new Map(records.map((r) => [r.passageId, r]));
      for (const r of data.records) {
        const mine = byId.get(r.passageId);
        if (!mine || mine.finishedAt < r.finishedAt) byId.set(r.passageId, r);
      }
      const merged = [...byId.values()].sort((a, b) => b.finishedAt - a.finishedAt);
      replaceRecords(merged);
      onRecords(merged);
      const added = data.marks && typeof data.marks === 'object' ? mergeMarks(data.marks) : 0;
      alert(`기록 ${data.records.length}개${added ? `, 여백 표시 ${added}개` : ''}를 합쳤습니다.`);
    } catch {
      alert('이 파일은 읽을 수 없습니다.');
    }
  };

  return (
    <main className="page">
      <h1 className="page-title">기록</h1>
      <div className="score-row">
        <div>
          <b>{streak(records)}</b>
          <span>연속 일</span>
        </div>
        <div>
          <b>{s.count}</b>
          <span>읽은 글</span>
        </div>
        <div>
          <b>{s.charsPerMinute || '–'}</b>
          <span>분당 글자</span>
        </div>
      </div>
      {s.count > 0 && (
        <>
          <h2 className="section">정답률</h2>
          <ul className="bars">
            <Bar label="문단 역할" rate={s.roleRate} />
            <Bar label="문제 전체" rate={s.quizRate} />
            {s.byKind.map((k) => (
              <Bar key={k.kind} label={k.kind} rate={k.total ? k.correct / k.total : 0} note={`${k.correct}/${k.total}`} />
            ))}
          </ul>
          <h2 className="section">최근</h2>
          <ul className="history">
            {records.slice(0, 30).map((r) => (
              <li key={r.passageId}>
                <span className="muted small">
                  {formatDate(r.day)} · {r.field}
                </span>
                <span>{r.title}</span>
                <span className="small">
                  문제 {r.quizCorrect}/{r.quizTotal} · 문단 {r.roleCorrect}/{r.roleTotal}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="section">설정</h2>
      <label className="field">
        <span>글자 크기 {settings.fontSize}px</span>
        <input
          type="range"
          min={15}
          max={24}
          value={settings.fontSize}
          onChange={(e) => onSettings({ ...settings, fontSize: Number(e.target.value) })}
        />
      </label>
      <label className="field">
        <span>Anthropic API 키 (선택)</span>
        <input
          type="password"
          autoComplete="off"
          placeholder="sk-ant-…"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          onBlur={() => onSettings({ ...settings, apiKey: key.trim() })}
        />
        <span className="muted small">
          넣으면 서재에서 원하는 분야의 글을 더 만들 수 있습니다. 키는 이 기기에만 저장되고 Anthropic으로만 보냅니다. 매일 올라오는
          글은 키 없이도 읽을 수 있습니다.
        </span>
      </label>

      <h2 className="section">백업</h2>
      <p className="muted small">기록과 여백 표시는 이 기기에만 있습니다. 다른 기기로 옮기거나 보관하려면 내보내세요.</p>
      <div className="actions-row">
        <button className="secondary" onClick={exportRecords} disabled={!records.length}>
          내보내기
        </button>
        <button className="secondary" onClick={() => file.current?.click()}>
          가져오기
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importRecords(f);
            e.target.value = '';
          }}
        />
      </div>
    </main>
  );
}

function Bar({ label, rate, note }: { label: string; rate: number; note?: string }) {
  return (
    <li className="bar">
      <span>{label}</span>
      <span className="track">
        <span style={{ width: pct(rate) }} />
      </span>
      <span className="small">{note ?? pct(rate)}</span>
    </li>
  );
}
