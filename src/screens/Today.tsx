import { useEffect, useRef, useState } from 'react';
import { EntryEditor } from '../components/EntryEditor';
import { addDays, formatDay, isLateNight, toDateKey } from '../lib/date';
import { getEntry } from '../lib/db';
import { useNow } from '../lib/useToday';

export function Today() {
  const now = useNow();
  const today = toDateKey(now);
  const [dirty, setDirty] = useState(false);
  // 화면에 표시 중인 '오늘'. 쓰는 중에 자정이 지나면 바꾸지 않는다.
  const [shownDay, setShownDay] = useState(today);
  const [writingYesterday, setWritingYesterday] = useState(false);
  const [yesterdayEmpty, setYesterdayEmpty] = useState(false);

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const showToday = () => {
    setShownDay(today);
    setWritingYesterday(false);
  };

  // 날짜가 바뀌면 새 날로 넘어간다. 쓰던 중이었다면 저장한 뒤에도 그 화면에 머물고,
  // 앱을 벗어날 때나 아래 버튼을 누를 때 넘어간다.
  useEffect(() => {
    if (today === shownDay) return;
    const move = () => {
      if (!dirtyRef.current) showToday();
    };
    move();
    document.addEventListener('visibilitychange', move);
    return () => document.removeEventListener('visibilitychange', move);
  }, [today, shownDay]);

  const yesterday = addDays(shownDay, -1);
  const lateNight = isLateNight(now) && shownDay === today;

  useEffect(() => {
    if (!lateNight || writingYesterday) return;
    let cancelled = false;
    getEntry(yesterday).then((entry) => {
      if (!cancelled) setYesterdayEmpty(!entry);
    });
    return () => {
      cancelled = true;
    };
  }, [lateNight, writingYesterday, yesterday]);

  const date = writingYesterday ? yesterday : shownDay;

  return (
    <>
      <h1 className="page-title">{formatDay(date)}</h1>
      <EntryEditor
        key={date}
        date={date}
        placeholder={writingYesterday ? '어제의 한 줄' : '오늘의 한 줄'}
        onDirtyChange={setDirty}
      />
      {today !== shownDay && !dirty && (
        <button type="button" className="link" onClick={showToday}>
          {formatDay(today)} 쓰기
        </button>
      )}
      {writingYesterday ? (
        <button type="button" className="link muted" onClick={() => setWritingYesterday(false)}>
          오늘로 돌아가기
        </button>
      ) : (
        lateNight &&
        yesterdayEmpty && (
          <button type="button" className="link" onClick={() => setWritingYesterday(true)}>
            어제 기록 쓰기
          </button>
        )
      )}
    </>
  );
}
