import { addMonths, formatMonth, type MonthKey } from '../lib/date';

interface Props {
  month: MonthKey;
  /** 이 달 다음으로는 넘어갈 수 없다. */
  latest: MonthKey;
  onChange: (month: MonthKey) => void;
}

export function MonthNav({ month, latest, onChange }: Props) {
  return (
    <div className="month-nav">
      <button type="button" aria-label="이전 달" onClick={() => onChange(addMonths(month, -1))}>
        ‹
      </button>
      <h1>{formatMonth(month)}</h1>
      <button
        type="button"
        aria-label="다음 달"
        disabled={month >= latest}
        onClick={() => onChange(addMonths(month, 1))}
      >
        ›
      </button>
    </div>
  );
}
