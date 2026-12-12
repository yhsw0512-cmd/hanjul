import { useEffect, useState } from 'react';
import { EntryEditor } from '../components/EntryEditor';
import { MonthNav } from '../components/MonthNav';
import { daysInMonth, formatDay, leadingBlanks, toDateKey, toMonthKey, type DateKey } from '../lib/date';
import { getAllEntries } from '../lib/db';
import { MOODS, type Entry } from '../lib/entry';
import { useNow } from '../lib/useToday';

export function Calendar() {
  const today = toDateKey(useNow());
  const [month, setMonth] = useState(() => toMonthKey(today));
  const [selected, setSelected] = useState<DateKey | null>(null);
  const [entries, setEntries] = useState(new Map<DateKey, Entry>());
  const [error, setError] = useState('');

  useEffect(() => {
    if (selected) return;
    let cancelled = false;
    getAllEntries()
      .then((all) => {
        if (!cancelled) setEntries(new Map(all.map((e) => [e.date, e])));
      })
      .catch(() => setError('기록을 불러오지 못했어요.'));
    return () => {
      cancelled = true;
    };
  }, [selected]);

  if (selected) {
    return (
      <>
        <button type="button" className="link muted" onClick={() => setSelected(null)}>
          ‹ 달력
        </button>
        <h1 className="page-title">{formatDay(selected)}</h1>
        <EntryEditor
          key={selected}
          date={selected}
          placeholder={selected === today ? '오늘의 한 줄' : '그날의 한 줄'}
        />
      </>
    );
  }

  return (
    <>
      <MonthNav month={month} latest={toMonthKey(today)} onChange={setMonth} />
      <div className="calendar">
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <span key={d} className="weekday" aria-hidden="true">
            {d}
          </span>
        ))}
        {Array.from({ length: leadingBlanks(month) }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {daysInMonth(month).map((date) => {
          const entry = entries.get(date);
          const mood = entry && MOODS.find((m) => m.value === entry.mood);
          return (
            <button
              key={date}
              type="button"
              className={entry ? 'day day-filled' : 'day'}
              style={entry && { background: `var(--mood-${entry.mood})` }}
              aria-current={date === today ? 'date' : undefined}
              aria-label={`${formatDay(date)}${mood ? `, 기분 ${mood.label}` : ''}`}
              disabled={date > today}
              onClick={() => setSelected(date)}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
      <p className="status muted">{error}</p>
    </>
  );
}
