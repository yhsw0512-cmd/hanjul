import { useState } from 'react';
import { Calendar } from './screens/Calendar';
import { Summary } from './screens/Summary';
import { Today } from './screens/Today';

const TABS = [
  { id: 'today', label: '오늘' },
  { id: 'calendar', label: '달력' },
  { id: 'summary', label: '요약' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function App() {
  const [tab, setTab] = useState<TabId>('today');

  return (
    <div className="app">
      <main className="page">
        {tab === 'today' ? (
          <Today />
        ) : tab === 'calendar' ? (
          <Calendar />
        ) : (
          <Summary />
        )}
      </main>
      <nav className="tabs" aria-label="화면 전환">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="tab"
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
