import { useEffect, useState } from 'react';
import { MonthNav } from '../components/MonthNav';
import { MoodChart } from '../components/MoodChart';
import { formatDay, toDateKey, toMonthKey } from '../lib/date';
import { getAllEntries } from '../lib/db';
import type { Entry } from '../lib/entry';
import { bestDays, currentStreak, entriesInMonth, longestStreak } from '../lib/stats';
import { useNow } from '../lib/useToday';
import { frequentWords } from '../lib/words';
import { Backup } from './Backup';

export function Summary() {
  const today = toDateKey(useNow());
  const thisMonth = toMonthKey(today);
  const [month, setMonth] = useState(thisMonth);
  const [all, setAll] = useState<Entry[] | null>(null);
  const [error, setError] = useState('');
  const [showBackup, setShowBackup] = useState(false);

  useEffect(() => {
    if (showBackup) return;
    getAllEntries()
      .then(setAll)
      .catch(() => setError('기록을 불러오지 못했어요.'));
  }, [showBackup]);

  if (showBackup) return <Backup onBack={() => setShowBackup(false)} />;
  if (!all) return <p className="muted">{error}</p>;

  const entries = entriesInMonth(all, month);
  const words = frequentWords(entries.map((e) => e.text));

  return (
    <>
      <div className="toolbar">
        <button type="button" aria-label="백업" onClick={() => setShowBackup(true)}>
          ⚙︎
        </button>
      </div>
      <MonthNav month={month} latest={thisMonth} onChange={setMonth} />

      {entries.length === 0 ? (
        <p className="muted">이 달에는 아직 기록이 없어요.</p>
      ) : (
        <>
          <dl className="numbers">
            <div>
              <dt>기록한 날</dt>
              <dd>{entries.length}일</dd>
            </div>
            <div>
              <dt>가장 긴 연속</dt>
              <dd>{longestStreak(entries.map((e) => e.date))}일</dd>
            </div>
            {month === thisMonth && (
              <div>
                <dt>지금 연속</dt>
                <dd>{currentStreak(all.map((e) => e.date), today)}일</dd>
              </div>
            )}
          </dl>

          <h2>기분의 흐름</h2>
          <MoodChart month={month} entries={entries} />

          <h2>자주 쓴 말</h2>
          {words.length ? (
            <ul className="words">
              {words.map(([word, count]) => (
                <li key={word}>
                  {word} <span className="muted">{count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">아직 두 번 이상 쓴 말이 없어요.</p>
          )}

          <h2>기분이 가장 좋았던 날</h2>
          {bestDays(entries).map((e) => (
            <blockquote key={e.date}>
              <p>{e.text}</p>
              <footer className="muted">{formatDay(e.date)}</footer>
            </blockquote>
          ))}
        </>
      )}
    </>
  );
}
