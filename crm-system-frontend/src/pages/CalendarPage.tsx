import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { CalendarView } from '../components/Calendar/CalendarView';
import { calendarApi } from '../api/calendar';
import type { CalendarEvent } from '../types';
import { toast } from 'react-toastify';
import { useRole } from '../hooks/useRole';

const EVENT_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

function pad(n: number) { return String(n).padStart(2, '0'); }
function toLocal(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromDate(d: Date, hour = 9) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:00`;
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
}
function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}
function isSameDay(a: string, b: string) {
  const da = new Date(a), db = new Date(b);
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

interface EventForm {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  location: string;
  color: string;
  isPublic: boolean;
}

const EMPTY_FORM: EventForm = {
  title: '', description: '', startTime: '', endTime: '',
  location: '', color: '#3b82f6', isPublic: true,
};

// ── Create/Edit Modal ─────────────────────────────────────────────────────────
function EventModal({
  initial, onSave, onClose, title: modalTitle,
}: {
  initial: Partial<EventForm>;
  onSave: (f: EventForm) => Promise<void>;
  onClose: () => void;
  title: string;
}) {
  const [f, setF] = useState<EventForm>({ ...EMPTY_FORM, ...initial });
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim() || !f.startTime || !f.endTime) return;
    setSaving(true);
    try { await onSave(f); } finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 480 }}>
        <div className="modal-header">
          <h2 className="modal-title">{modalTitle}</h2>
          <button className="modal-close" onClick={onClose}><Icon icon="mdi:close" width={20} /></button>
        </div>
        <form onSubmit={submit} className="modal-form">
          <div className="field">
            <label>제목 *</label>
            <input className="input" value={f.title} onChange={e => setF(p => ({ ...p, title: e.target.value }))} placeholder="일정 제목" autoFocus required />
          </div>
          <div className="field">
            <label>설명</label>
            <textarea className="input" rows={2} value={f.description} onChange={e => setF(p => ({ ...p, description: e.target.value }))} placeholder="선택사항" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="field">
              <label>시작</label>
              <input type="datetime-local" className="input" value={f.startTime} onChange={e => setF(p => ({ ...p, startTime: e.target.value }))} required />
            </div>
            <div className="field">
              <label>종료</label>
              <input type="datetime-local" className="input" value={f.endTime} onChange={e => setF(p => ({ ...p, endTime: e.target.value }))} required />
            </div>
          </div>
          <div className="field">
            <label>장소</label>
            <input className="input" value={f.location} onChange={e => setF(p => ({ ...p, location: e.target.value }))} placeholder="선택사항" />
          </div>
          <div className="field">
            <label>색상</label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {EVENT_COLORS.map(c => (
                <button key={c} type="button"
                  style={{ width: 26, height: 26, borderRadius: '50%', background: c, border: f.color === c ? '3px solid #1e293b' : '3px solid transparent', flexShrink: 0 }}
                  onClick={() => setF(p => ({ ...p, color: c }))}
                />
              ))}
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: '#374151', cursor: 'pointer' }}>
            <input type="checkbox" checked={f.isPublic} onChange={e => setF(p => ({ ...p, isPublic: e.target.checked }))} />
            공개 일정
          </label>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>취소</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !f.title.trim()}>
              {saving ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Event detail modal ────────────────────────────────────────────────────────
function EventDetailModal({
  event, onClose, onEdit, onDelete,
}: {
  event: CalendarEvent;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { canDelete } = useRole();
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: event.color ?? '#3b82f6', flexShrink: 0 }} />
            <h2 className="modal-title">{event.title}</h2>
          </div>
          <button className="modal-close" onClick={onClose}><Icon icon="mdi:close" width={20} /></button>
        </div>
        <div className="modal-form" style={{ gap: 10 }}>
          {event.description && (
            <p style={{ fontSize: '0.875rem', color: '#374151', lineHeight: 1.65, margin: 0 }}>{event.description}</p>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: '#374151' }}>
              <Icon icon="mdi:clock-outline" width={16} style={{ color: '#94a3b8', flexShrink: 0 }} />
              <span>{fmtDateTime(event.startTime)}</span>
              <span style={{ color: '#94a3b8' }}>→</span>
              <span>{fmtDateTime(event.endTime)}</span>
            </div>
            {event.location && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: '#374151' }}>
                <Icon icon="mdi:map-marker-outline" width={16} style={{ color: '#94a3b8', flexShrink: 0 }} />
                <span>{event.location}</span>
              </div>
            )}
            {event.attendees.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', color: '#374151' }}>
                <Icon icon="mdi:account-group-outline" width={16} style={{ color: '#94a3b8', flexShrink: 0 }} />
                <span>참석자 {event.attendees.length}명</span>
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', color: '#94a3b8' }}>
              <Icon icon={event.isPublic ? 'mdi:earth' : 'mdi:lock-outline'} width={15} style={{ flexShrink: 0 }} />
              <span>{event.isPublic ? '공개' : '비공개'}</span>
            </div>
          </div>
          <div className="modal-actions">
            {canDelete(event.createdBy) && (
              <>
                <button className="btn btn-ghost btn-sm" onClick={onEdit}>
                  <Icon icon="mdi:pencil-outline" width={14} /> 편집
                </button>
                <button className="btn btn-danger btn-sm" onClick={onDelete}>
                  <Icon icon="mdi:delete-outline" width={14} /> 삭제
                </button>
              </>
            )}
            <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={onClose}>닫기</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Upcoming events sidebar ───────────────────────────────────────────────────
function UpcomingPanel({ events, onSelect }: { events: CalendarEvent[]; onSelect: (e: CalendarEvent) => void }) {
  const now = new Date();
  const cutoff = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const upcoming = events
    .filter(e => new Date(e.startTime) >= now && new Date(e.startTime) <= cutoff)
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  // Group by day
  const groups: { label: string; items: CalendarEvent[] }[] = [];
  for (const ev of upcoming) {
    const label = isToday(ev.startTime) ? '오늘'
      : isSameDay(ev.startTime, new Date(now.getTime() + 86400000).toISOString()) ? '내일'
      : fmtDate(ev.startTime);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(ev);
    else groups.push({ label, items: [ev] });
  }

  return (
    <div className="cal-upcoming">
      <div className="cal-upcoming-title">
        <Icon icon="mdi:calendar-clock" width={15} />
        다가오는 일정
      </div>
      {groups.length === 0 ? (
        <p className="cal-upcoming-empty">14일 이내 일정이 없습니다</p>
      ) : (
        groups.map(g => (
          <div key={g.label} className="cal-upcoming-group">
            <div className="cal-upcoming-day">{g.label}</div>
            {g.items.map(ev => (
              <button key={ev.id} className="cal-upcoming-item" onClick={() => onSelect(ev)}>
                <span className="cal-upcoming-dot" style={{ background: ev.color ?? '#3b82f6' }} />
                <div className="cal-upcoming-info">
                  <span className="cal-upcoming-name">{ev.title}</span>
                  <span className="cal-upcoming-time">{fmtTime(ev.startTime)}</span>
                </div>
                {ev.location && (
                  <span className="cal-upcoming-loc">
                    <Icon icon="mdi:map-marker-outline" width={11} />{ev.location}
                  </span>
                )}
              </button>
            ))}
          </div>
        ))
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export function CalendarPage() {
  const [calKey, setCalKey]           = useState(0);
  const [allEvents, setAllEvents]     = useState<CalendarEvent[]>([]);
  const [selected, setSelected]       = useState<CalendarEvent | null>(null);
  const [showCreate, setShowCreate]   = useState(false);
  const [editing, setEditing]         = useState(false);
  const [createInit, setCreateInit]   = useState<Partial<EventForm>>({});

  const refresh = () => setCalKey(k => k + 1);

  // Load all events for the upcoming panel (±3 months)
  useEffect(() => {
    const from = new Date(); from.setDate(1);
    const to = new Date(); to.setMonth(to.getMonth() + 3);
    calendarApi.list(from.toISOString(), to.toISOString())
      .then(setAllEvents).catch(() => {});
  }, [calKey]);

  const handleSlot = (start: Date) => {
    setCreateInit({
      startTime: fromDate(start, 9),
      endTime: fromDate(start, 10),
    });
    setShowCreate(true);
  };

  const handleCreate = async (f: EventForm) => {
    await calendarApi.create({
      title: f.title,
      description: f.description || undefined,
      startTime: new Date(f.startTime).toISOString(),
      endTime: new Date(f.endTime).toISOString(),
      location: f.location || undefined,
      color: f.color,
      isPublic: f.isPublic,
    });
    toast.success('일정이 추가되었습니다');
    setShowCreate(false);
    setCreateInit({});
    refresh();
  };

  const handleEdit = async (f: EventForm) => {
    if (!selected) return;
    await calendarApi.update(selected.id, {
      title: f.title,
      description: f.description || undefined,
      startTime: new Date(f.startTime).toISOString(),
      endTime: new Date(f.endTime).toISOString(),
      location: f.location || undefined,
      color: f.color,
      isPublic: f.isPublic,
    });
    toast.success('일정이 수정되었습니다');
    setEditing(false);
    setSelected(null);
    refresh();
  };

  const handleDelete = async () => {
    if (!selected || !confirm(`"${selected.title}" 일정을 삭제하시겠습니까?`)) return;
    await calendarApi.delete(selected.id);
    toast.success('삭제되었습니다');
    setSelected(null);
    refresh();
  };

  const openNew = () => {
    const now = new Date();
    setCreateInit({
      startTime: fromDate(now, now.getHours() + 1),
      endTime: fromDate(now, now.getHours() + 2),
    });
    setShowCreate(true);
  };

  return (
    <div className="page cal-global-page">
      {/* Page header */}
      <div className="cal-global-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Icon icon="mdi:calendar-month" width={22} style={{ color: '#3b82f6' }} />
          <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>캘린더</h1>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openNew}>
          <Icon icon="mdi:plus" width={16} /> 새 일정
        </button>
      </div>

      {/* Layout: calendar + sidebar */}
      <div className="cal-global-body">
        <div className="cal-global-main">
          <CalendarView
            key={calKey}
            onSelectEvent={setSelected}
            onSelectSlot={handleSlot}
          />
        </div>
        <div className="cal-global-side">
          <UpcomingPanel events={allEvents} onSelect={setSelected} />
        </div>
      </div>

      {/* Event detail */}
      {selected && !editing && (
        <EventDetailModal
          event={selected}
          onClose={() => setSelected(null)}
          onEdit={() => setEditing(true)}
          onDelete={handleDelete}
        />
      )}

      {/* Edit event */}
      {selected && editing && (
        <EventModal
          title="일정 편집"
          initial={{
            title: selected.title,
            description: selected.description ?? '',
            startTime: toLocal(selected.startTime),
            endTime: toLocal(selected.endTime),
            location: selected.location ?? '',
            color: selected.color ?? '#3b82f6',
            isPublic: selected.isPublic,
          }}
          onSave={handleEdit}
          onClose={() => setEditing(false)}
        />
      )}

      {/* Create event */}
      {showCreate && (
        <EventModal
          title="새 일정"
          initial={createInit}
          onSave={handleCreate}
          onClose={() => { setShowCreate(false); setCreateInit({}); }}
        />
      )}
    </div>
  );
}
