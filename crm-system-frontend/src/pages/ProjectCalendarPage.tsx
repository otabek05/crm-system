import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { CalendarView } from '../components/Calendar/CalendarView';
import { calendarApi } from '../api/calendar';
import type { CalendarEvent } from '../types';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { useRole } from '../hooks/useRole';

interface EventForm {
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  location: string;
  color: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

export function ProjectCalendarPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { canDelete } = useRole();
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [key, setKey] = useState(0);
  const { register, handleSubmit, reset, watch, setValue } = useForm<EventForm>({
    defaultValues: { color: '#3b82f6' },
  });
  const selectedColor = watch('color');

  const refresh = () => setKey(k => k + 1);

  const onSubmit = async (data: EventForm) => {
    try {
      await calendarApi.create({
        title: data.title,
        description: data.description,
        startTime: new Date(data.startTime).toISOString(),
        endTime: new Date(data.endTime).toISOString(),
        location: data.location,
        color: data.color || '#3b82f6',
        projectId,
      });
      toast.success('일정이 추가되었습니다');
      setShowCreate(false);
      reset();
      refresh();
    } catch {
      toast.error('일정 추가 실패');
    }
  };

  const handleSlotClick = (start: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T09:00`;
    setValue('startTime', fmt(start));
    setValue('endTime', fmt(start).replace('T09:00', 'T10:00'));
    setShowCreate(true);
  };

  return (
    <div className="cal-page">
      <div className="cal-page-header">
        <h2 className="cal-page-title">캘린더</h2>
        <button className="btn btn-primary btn-sm" onClick={() => { reset(); setShowCreate(true); }}>
          <Icon icon="mdi:plus" width={16} />
          새 일정
        </button>
      </div>

      <CalendarView key={key} projectId={projectId} onSelectEvent={setSelectedEvent} onSelectSlot={handleSlotClick} />

      {/* Event detail modal */}
      {selectedEvent && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setSelectedEvent(null)}>
          <div className="modal">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 12, height: 12, borderRadius: '50%', background: selectedEvent.color ?? '#3b82f6', flexShrink: 0, display: 'inline-block' }} />
                <h2 className="modal-title">{selectedEvent.title}</h2>
              </div>
              <button className="modal-close" onClick={() => setSelectedEvent(null)}>
                <Icon icon="mdi:close" width={20} />
              </button>
            </div>
            <div className="modal-form" style={{ gap: 10 }}>
              {selectedEvent.description && (
                <p style={{ fontSize: '0.875rem', color: '#374151', lineHeight: 1.6 }}>{selectedEvent.description}</p>
              )}
              <div className="event-detail-grid">
                <div className="event-detail-row">
                  <Icon icon="mdi:clock-outline" width={16} style={{ color: '#94a3b8' }} />
                  <span>{new Date(selectedEvent.startTime).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  <span style={{ color: '#94a3b8' }}>~</span>
                  <span>{new Date(selectedEvent.endTime).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                {selectedEvent.location && (
                  <div className="event-detail-row">
                    <Icon icon="mdi:map-marker-outline" width={16} style={{ color: '#94a3b8' }} />
                    <span>{selectedEvent.location}</span>
                  </div>
                )}
              </div>
              <div className="modal-actions">
                {canDelete(selectedEvent.createdBy) && (
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={async () => {
                      await calendarApi.delete(selectedEvent.id);
                      toast.success('삭제되었습니다');
                      setSelectedEvent(null);
                      refresh();
                    }}
                  >
                    <Icon icon="mdi:delete-outline" width={15} />
                    삭제
                  </button>
                )}
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedEvent(null)}>닫기</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create event modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">새 일정</h2>
              <button className="modal-close" onClick={() => setShowCreate(false)}>
                <Icon icon="mdi:close" width={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="modal-form">
              <div className="field">
                <label>제목</label>
                <input className="input" {...register('title', { required: true })} placeholder="일정 제목" autoFocus />
              </div>
              <div className="field">
                <label>설명</label>
                <textarea className="input" {...register('description')} rows={2} placeholder="선택사항" />
              </div>
              <div className="field">
                <label>시작</label>
                <input type="datetime-local" className="input" {...register('startTime', { required: true })} style={{ width: '100%', minWidth: 0 }} />
              </div>
              <div className="field">
                <label>종료</label>
                <input type="datetime-local" className="input" {...register('endTime', { required: true })} style={{ width: '100%', minWidth: 0 }} />
              </div>
              <div className="field">
                <label>장소</label>
                <input className="input" {...register('location')} placeholder="선택사항" />
              </div>
              <div className="field">
                <label>색상</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {COLORS.map(c => (
                    <button
                      key={c}
                      type="button"
                      style={{
                        width: 26, height: 26, borderRadius: '50%', background: c,
                        border: selectedColor === c ? '3px solid #1e293b' : '3px solid transparent',
                        transition: 'border 0.1s',
                      }}
                      onClick={() => setValue('color', c)}
                    />
                  ))}
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>취소</button>
                <button type="submit" className="btn btn-primary">추가</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
