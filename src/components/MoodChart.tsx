import { daysInMonth, type MonthKey } from '../lib/date';
import { MOODS, type Entry } from '../lib/entry';

const WIDTH = 320;
const HEIGHT = 150;
const LEFT = 8;
const RIGHT = 8;
const TOP = 10;
const BOTTOM = 26;

export function MoodChart({ month, entries }: { month: MonthKey; entries: Entry[] }) {
  const days = daysInMonth(month).length;
  const x = (day: number) => LEFT + ((day - 1) / (days - 1)) * (WIDTH - LEFT - RIGHT);
  const y = (mood: number) => TOP + ((5 - mood) / 4) * (HEIGHT - TOP - BOTTOM);
  const points = entries.map((e) => ({ ...e, day: Number(e.date.slice(8)) }));
  const summary = points
    .map((p) => `${p.day}일 ${MOODS[p.mood - 1].label}`)
    .join(', ');

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`기분 변화: ${summary}`}>
        {MOODS.map((m) => (
          <line key={m.value} x1={0} x2={WIDTH} y1={y(m.value)} y2={y(m.value)} className="chart-rule" />
        ))}
        <polyline className="chart-line" points={points.map((p) => `${x(p.day)},${y(p.mood)}`).join(' ')} />
        {points.map((p) => (
          <circle key={p.date} cx={x(p.day)} cy={y(p.mood)} r={4.5} style={{ fill: `var(--mood-${p.mood})` }} />
        ))}
        {[1, 10, 20, days].map((day) => (
          <text key={day} x={x(day)} y={HEIGHT - 4} textAnchor={day === 1 ? 'start' : day === days ? 'end' : 'middle'}>
            {day}일
          </text>
        ))}
      </svg>
      <figcaption>위로 갈수록 기분이 좋았던 날이에요.</figcaption>
    </figure>
  );
}
