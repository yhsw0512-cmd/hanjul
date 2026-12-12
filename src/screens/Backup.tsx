import { useEffect, useState, type ChangeEvent } from 'react';
import { backupFileName, createBackup, parseBackup, planImport, type ImportPlan } from '../lib/backup';
import { getAllEntries, putEntries } from '../lib/db';
import type { Entry } from '../lib/entry';

export function Backup({ onBack }: { onBack: () => void }) {
  // 공유 창은 버튼을 누른 직후에만 열 수 있어 기록을 미리 읽어 둔다.
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [incoming, setIncoming] = useState<Entry[] | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [message, setMessage] = useState('');

  const reload = () =>
    getAllEntries()
      .then(setEntries)
      .catch(() => setMessage('기록을 불러오지 못했어요.'));

  useEffect(() => {
    reload();
  }, []);

  async function exportFile() {
    if (!entries) return;
    const name = backupFileName();
    const file = new File([createBackup(entries)], name, { type: 'application/json' });
    const touch = window.matchMedia('(pointer: coarse)').matches;

    if (touch && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        setMessage('내보냈어요.');
      } catch (error) {
        if ((error as Error).name !== 'AbortError') setMessage('내보내지 못했어요.');
      }
      return;
    }

    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage(`${name} 파일로 내보냈어요.`);
  }

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPlan(null);
    try {
      const parsed = parseBackup(await file.text());
      setIncoming(parsed);
      setPlan(planImport(await getAllEntries(), parsed));
      setMessage('');
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  async function apply() {
    if (!incoming) return;
    try {
      const latest = planImport(await getAllEntries(), incoming);
      await putEntries(latest.toPut);
      setMessage(`${latest.toPut.length}건을 가져왔어요.`);
      setPlan(null);
      setIncoming(null);
      await reload();
    } catch {
      setMessage('가져오지 못했어요. 다시 시도해 주세요.');
    }
  }

  return (
    <>
      <button type="button" className="link muted" onClick={onBack}>
        ‹ 요약
      </button>
      <h1 className="page-title">백업</h1>
      <p className="muted">
        일기는 이 기기 안에만 저장돼요. 앱이나 브라우저 데이터를 지우면 사라지니 가끔 내보내 두세요.
      </p>

      <h2>내보내기</h2>
      <button type="button" className="primary" disabled={!entries?.length} onClick={exportFile}>
        JSON으로 내보내기{entries ? ` (${entries.length}건)` : ''}
      </button>

      <h2>가져오기</h2>
      <label className="primary file-button">
        백업 파일 고르기
        <input type="file" accept=".json,application/json" className="sr-only" onChange={chooseFile} />
      </label>

      {plan && (
        <div className="import-plan">
          <p>
            새로 추가 {plan.added}건, 바뀜 {plan.updated}건, 그대로 {plan.kept}건
            <br />
            <span className="muted">날짜가 겹치면 더 최근에 고친 기록을 남겨요.</span>
          </p>
          {plan.toPut.length > 0 && (
            <button type="button" className="primary" onClick={apply}>
              가져오기
            </button>
          )}
          <button
            type="button"
            className="link muted"
            onClick={() => {
              setPlan(null);
              setIncoming(null);
            }}
          >
            {plan.toPut.length > 0 ? '취소' : '닫기'}
          </button>
        </div>
      )}
      <p className="status" role="status">
        {message}
      </p>
    </>
  );
}
