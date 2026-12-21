import { useCallback, useEffect, useMemo, useState } from 'react';
import { localDateKey } from './lib/date';
import { fetchIndex, loadLocalPassages, loadPassage, mergeEntries } from './lib/library';
import type { LibraryEntry, Passage } from './lib/passage';
import { loadRecords, saveRecord, type ReadRecord } from './lib/records';
import { loadSettings, saveSettings, type Settings } from './lib/settings';
import { Library } from './screens/Library';
import { Reader } from './screens/Reader';
import { Records } from './screens/Records';
import { Today } from './screens/Today';

type Tab = 'today' | 'library' | 'records';

export function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [remote, setRemote] = useState<LibraryEntry[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [localVersion, setLocalVersion] = useState(0);
  const [records, setRecords] = useState<ReadRecord[]>(() => loadRecords());
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  const [open, setOpen] = useState<Passage | null>(null);
  const [opening, setOpening] = useState(false);
  const today = localDateKey();

  const refresh = useCallback(() => {
    setLoadError(false);
    fetchIndex()
      .then(setRemote)
      .catch(() => setLoadError(true));
  }, []);

  useEffect(refresh, [refresh]);

  // 앱으로 돌아오면 새 글이 올라왔는지 다시 본다.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  // localVersion은 이 기기에서 새 글을 만들었을 때 목록을 다시 읽게 한다.
  const entries = useMemo(
    () => (void localVersion, mergeEntries(remote ?? [], loadLocalPassages())),
    [remote, localVersion],
  );
  const doneIds = useMemo(() => new Set(records.map((r) => r.passageId)), [records]);

  const setSettings = (s: Settings) => {
    saveSettings(s);
    setSettingsState(s);
  };

  const openPassage = async (id: string) => {
    if (opening) return;
    setOpening(true);
    try {
      setOpen(await loadPassage(id));
      window.scrollTo(0, 0);
    } catch {
      alert('글을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
    } finally {
      setOpening(false);
    }
  };

  if (open) {
    return (
      <Reader
        key={open.id}
        passage={open}
        record={records.find((r) => r.passageId === open.id)}
        fontSize={settings.fontSize}
        onClose={() => {
          setOpen(null);
          window.scrollTo(0, 0);
        }}
        onFinish={(r) => setRecords(saveRecord(r))}
      />
    );
  }

  return (
    <>
      {tab === 'today' && (
        <Today
          today={today}
          entries={entries}
          loading={remote === null && !loadError}
          loadError={loadError}
          onRetry={refresh}
          records={records}
          doneIds={doneIds}
          onOpen={openPassage}
        />
      )}
      {tab === 'library' && (
        <Library
          entries={entries}
          doneIds={doneIds}
          settings={settings}
          onOpen={openPassage}
          onCreated={() => setLocalVersion((v) => v + 1)}
        />
      )}
      {tab === 'records' && (
        <Records records={records} onRecords={setRecords} settings={settings} onSettings={setSettings} />
      )}
      <nav className="tabs">
        {(
          [
            ['today', '오늘'],
            ['library', '서재'],
            ['records', '기록'],
          ] as const
        ).map(([key, label]) => (
          <button key={key} className="tab" aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </nav>
    </>
  );
}
