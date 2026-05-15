import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { calendarApi } from '../../api/calendar';
import type { CalendarEvent } from '../../types';

const MONTHS_KR = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
const DAYS_KR = ['일', '월', '화', '수', '목', '금', '토'];

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface CalEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: CalendarEvent;
}

interface Props {
  projectId?: string;
  onSelectEvent?: (event: CalendarEvent) => void;
  onSelectSlot?: (start: Date, end: Date) => void;
}

export function CalendarView({ projectId, onSelectEvent, onSelectSlot }: Props) {
  const [current, setCurrent] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const year = current.getFullYear();
  const month = current.getMonth();

  const loadEvents = async (y: number, m: number) => {
    setLoading(true);
    try {
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m + 2, 0);
      const data = await calendarApi.list(start.toISOString(), end.toISOString(), projectId);
      setEvents(data.map((e: CalendarEvent) => ({
        id: e.id,
        title: e.title,
        start: new Date(e.startTime),
        end: new Date(e.endTime),
        resource: e,
      })));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadEvents(year, month); }, [year, month, projectId]);

  const prev = () => setCurrent(d => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const next = () => setCurrent(d => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  const goToday = () => setCurrent(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  // Build calendar grid
  const firstDayOfMonth = new Date(year, month, 1);
  const startPad = firstDayOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: { date: Date; outside: boolean }[] = [];
  for (let i = startPad - 1; i >= 0; i--) {
    cells.push({ date: new Date(year, month, -i), outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month, d), outside: false });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: new Date(year, month + 1, cells.length - daysInMonth - startPad + 1), outside: true });
  }

  const todayKey = dateKey(new Date());

  // Group events by date key
  const byDate = new Map<string, CalEvent[]>();
  events.forEach(e => {
    const k = dateKey(e.start);
    if (!byDate.has(k)) byDate.set(k, []);
    byDate.get(k)!.push(e);
  });

  return (
    <div className="nc-calendar">
      {/* Header */}
      <div className="nc-header">
        <button className="nc-nav-btn" onClick={prev}>
          <Icon icon="mdi:chevron-left" width={20} />
        </button>
        <span className="nc-month-title">{year}년 {MONTHS_KR[month]}</span>
        <button className="nc-nav-btn" onClick={next}>
          <Icon icon="mdi:chevron-right" width={20} />
        </button>
        <button className="nc-today-btn" onClick={goToday}>오늘</button>
        {loading && <Icon icon="mdi:loading" width={16} style={{ marginLeft: 8, color: '#94a3b8', animation: 'spin 1s linear infinite' }} />}
      </div>

      {/* Weekday labels */}
      <div className="nc-weekdays">
        {DAYS_KR.map((d, i) => (
          <div
            key={d}
            className={`nc-weekday ${i === 0 ? 'nc-weekday--sun' : i === 6 ? 'nc-weekday--sat' : ''}`}
          >
            {d}
          </div>
        ))}
      </div>

      {/* Month grid */}
      <div className="nc-grid">
        {cells.map((cell, i) => {
          const k = dateKey(cell.date);
          const cellEvents = byDate.get(k) ?? [];
          const isToday = k === todayKey;
          const isSun = cell.date.getDay() === 0;
          const isSat = cell.date.getDay() === 6;

          return (
            <div
              key={i}
              className={`nc-cell ${cell.outside ? 'nc-cell--outside' : ''}`}
              onClick={() => {
                if (!cell.outside) onSelectSlot?.(cell.date, cell.date);
              }}
            >
              <div className={[
                'nc-day-num',
                isToday ? 'nc-day-num--today' : '',
                isSun && !cell.outside ? 'nc-day-num--sun' : '',
                isSat && !cell.outside ? 'nc-day-num--sat' : '',
              ].filter(Boolean).join(' ')}>
                {cell.date.getDate()}
              </div>
              {cellEvents.slice(0, 3).map(e => {
                const color = e.resource.color ?? '#3b82f6';
                const timeStr = e.start.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
                return (
                  <div
                    key={e.id}
                    className="nc-event"
                    style={{
                      background: color + '20',
                      borderLeft: `3px solid ${color}`,
                      color,
                    }}
                    onClick={ev => { ev.stopPropagation(); onSelectEvent?.(e.resource); }}
                  >
                    <span className="nc-event-time">{timeStr}</span>
                    <span className="nc-event-title">{e.title}</span>
                  </div>
                );
              })}
              {cellEvents.length > 3 && (
                <div className="nc-event-more">+{cellEvents.length - 3}개 더</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
