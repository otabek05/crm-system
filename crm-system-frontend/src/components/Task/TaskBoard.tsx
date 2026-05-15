import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import type { RootState, AppDispatch } from '../../store/store';
import { fetchTasks } from '../../store/slices/taskSlice';
import type { Task, TaskStatus, TaskPriority } from '../../types';
import { tasksApi } from '../../api/tasks';
import { uploadFile } from '../../api/files';
import { toast } from 'react-toastify';
import { useAuth } from '../../hooks/useAuth';
import { UserAvatar, UserCard } from '../User/UserCard';
import { useUser } from '../../hooks/useUserCache';

// ── Constants ────────────────────────────────────────────────
const STATUSES: { key: TaskStatus; label: string; color: string; bg: string }[] = [
  { key: 'todo',        label: '할 일',   color: '#6b7280', bg: '#f3f4f6' },
  { key: 'in-progress', label: '진행 중', color: '#2563eb', bg: '#dbeafe' },
  { key: 'review',      label: '검토 중', color: '#d97706', bg: '#fef3c7' },
  { key: 'done',        label: '완료',    color: '#16a34a', bg: '#dcfce7' },
  { key: 'cancelled',   label: '취소',    color: '#94a3b8', bg: '#f1f5f9' },
];

const PRIORITIES: { key: TaskPriority; label: string; color: string }[] = [
  { key: 'low',      label: '낮음', color: '#16a34a' },
  { key: 'medium',   label: '보통', color: '#2563eb' },
  { key: 'high',     label: '높음', color: '#d97706' },
  { key: 'critical', label: '긴급', color: '#ef4444' },
];

function statusMeta(s: TaskStatus) { return STATUSES.find(x => x.key === s) ?? STATUSES[0]; }
function priorityMeta(p: TaskPriority) { return PRIORITIES.find(x => x.key === p) ?? PRIORITIES[1]; }

function isOverdue(task: Task) {
  return task.dueDate && task.status !== 'done' && task.status !== 'cancelled'
    && new Date(task.dueDate) < new Date();
}

function relativeDue(dateStr: string | undefined): { text: string; urgent: boolean } | null {
  if (!dateStr) return null;
  const diff = Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86_400_000);
  if (diff < 0) return { text: `${-diff}일 초과`, urgent: true };
  if (diff === 0) return { text: '오늘 마감', urgent: true };
  if (diff <= 3) return { text: `${diff}일 남음`, urgent: true };
  return { text: new Date(dateStr).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' }), urgent: false };
}

// ── Sub-components ────────────────────────────────────────────
function StatusBadge({ status }: { status: TaskStatus }) {
  const m = statusMeta(status);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: m.bg, color: m.color, fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>
      {m.label}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: TaskPriority }) {
  const m = priorityMeta(priority);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: m.color, fontSize: '0.72rem', fontWeight: 700, border: `1px solid ${m.color}44`, padding: '1px 7px', borderRadius: 20, background: m.color + '10' }}>
      {m.label}
    </span>
  );
}

// ── Filter bar ────────────────────────────────────────────────
interface Filters {
  search: string;
  priority: TaskPriority | '';
  assigneeId: string;
  overdueOnly: boolean;
}

function FilterBar({
  filters, onChange, memberIds,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  memberIds: string[];
}) {
  return (
    <div className="tk-filters">
      <div className="tk-filter-search">
        <Icon icon="mdi:magnify" width={15} style={{ color: '#9ca3af', flexShrink: 0 }} />
        <input
          className="tk-filter-input"
          placeholder="업무 검색..."
          value={filters.search}
          onChange={e => onChange({ ...filters, search: e.target.value })}
        />
        {filters.search && (
          <button className="tk-filter-clear" onClick={() => onChange({ ...filters, search: '' })}>
            <Icon icon="mdi:close" width={13} />
          </button>
        )}
      </div>

      <div className="tk-filter-chips">
        {PRIORITIES.map(p => (
          <button
            key={p.key}
            className={`tk-filter-chip ${filters.priority === p.key ? 'tk-filter-chip--active' : ''}`}
            style={filters.priority === p.key ? { borderColor: p.color, color: p.color, background: p.color + '14' } : {}}
            onClick={() => onChange({ ...filters, priority: filters.priority === p.key ? '' : p.key })}
          >
            {p.label}
          </button>
        ))}
        <button
          className={`tk-filter-chip ${filters.overdueOnly ? 'tk-filter-chip--active tk-filter-chip--danger' : ''}`}
          onClick={() => onChange({ ...filters, overdueOnly: !filters.overdueOnly })}
        >
          <Icon icon="mdi:clock-alert-outline" width={12} />
          기한 초과
        </button>
      </div>

      {memberIds.length > 0 && (
        <div className="tk-filter-avatars">
          {memberIds.map(uid => (
            <button
              key={uid}
              className={`tk-filter-avatar-btn ${filters.assigneeId === uid ? 'tk-filter-avatar-btn--active' : ''}`}
              onClick={() => onChange({ ...filters, assigneeId: filters.assigneeId === uid ? '' : uid })}
              title={uid}
            >
              <UserAvatar userId={uid} size={24} />
            </button>
          ))}
        </div>
      )}

      {(filters.search || filters.priority || filters.assigneeId || filters.overdueOnly) && (
        <button className="tk-filter-reset" onClick={() => onChange({ search: '', priority: '', assigneeId: '', overdueOnly: false })}>
          초기화
        </button>
      )}
    </div>
  );
}

// ── Create / Edit Modal ───────────────────────────────────────
interface TaskForm {
  title: string; description: string; status: TaskStatus; priority: TaskPriority;
  dueDate: string; tags: string; assignedTo: string[];
  attachedFiles: string[];
}
const EMPTY_FORM: TaskForm = {
  title: '', description: '', status: 'todo', priority: 'medium',
  dueDate: '', tags: '', assignedTo: [], attachedFiles: [],
};

interface PendingFile { id: string; name: string; fileType: string; url: string; }

function MemberRow({ uid, selected, onToggle }: { uid: string; selected: boolean; onToggle: () => void }) {
  const user = useUser(uid);
  return (
    <button
      type="button"
      className={`task-member-row ${selected ? 'task-member-row--selected' : ''}`}
      onClick={onToggle}
    >
      <UserAvatar userId={uid} size={26} />
      <span className="task-member-name">{user?.name ?? '…'}</span>
      {user?.email && <span className="task-member-email">{user.email}</span>}
      <span className="task-member-check">
        {selected && <Icon icon="mdi:check-circle" width={16} />}
      </span>
    </button>
  );
}

function TaskModal({
  initial, onSave, onClose, title: modalTitle, memberIds, currentUserId,
}: {
  initial: Partial<TaskForm>;
  onSave: (f: TaskForm) => Promise<void>;
  onClose: () => void;
  title: string;
  memberIds: string[];
  currentUserId: string;
}) {
  const [f, setF] = useState<TaskForm>({ ...EMPTY_FORM, ...initial });
  const [saving, setSaving] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleAssignee = (uid: string) => {
    setF(p => ({
      ...p,
      assignedTo: p.assignedTo.includes(uid)
        ? p.assignedTo.filter(id => id !== uid)
        : [...p.assignedTo, uid],
    }));
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const result = await uploadFile(file);
        setPendingFiles(prev => [...prev, { id: result.id, name: result.originalName, fileType: result.fileType, url: result.url }]);
        setF(p => ({ ...p, attachedFiles: [...p.attachedFiles, result.id] }));
      }
    } catch {
      toast.error('파일 업로드 실패');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const removePendingFile = (id: string) => {
    setPendingFiles(prev => prev.filter(f => f.id !== id));
    setF(p => ({ ...p, attachedFiles: p.attachedFiles.filter(fid => fid !== id) }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    setSaving(true);
    try { await onSave(f); } finally { setSaving(false); }
  };

  const isMeAssigned = currentUserId ? f.assignedTo.includes(currentUserId) : false;

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal task-modal">
        <div className="modal-header">
          <h2 className="modal-title">{modalTitle}</h2>
          <button className="modal-close" onClick={onClose}><Icon icon="mdi:close" width={20} /></button>
        </div>
        <form onSubmit={submit} className="modal-form">
          <div className="field">
            <label>제목 *</label>
            <input className="input" value={f.title} onChange={e => setF(p => ({ ...p, title: e.target.value }))} placeholder="업무 제목" autoFocus required />
          </div>
          <div className="field">
            <label>설명</label>
            <textarea className="input" rows={2} value={f.description} onChange={e => setF(p => ({ ...p, description: e.target.value }))} placeholder="선택사항..." />
          </div>
          <div className="task-modal-row">
            <div className="field">
              <label>상태</label>
              <select className="input" value={f.status} onChange={e => setF(p => ({ ...p, status: e.target.value as TaskStatus }))}>
                {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label>우선순위</label>
              <select className="input" value={f.priority} onChange={e => setF(p => ({ ...p, priority: e.target.value as TaskPriority }))}>
                {PRIORITIES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label>마감일</label>
              <input type="date" className="input" value={f.dueDate} onChange={e => setF(p => ({ ...p, dueDate: e.target.value }))} />
            </div>
          </div>

          {/* Assignees */}
          <div className="field">
            <label>담당자</label>
            <div className="task-assignee-section">
              {currentUserId && (
                <button
                  type="button"
                  className={`task-me-btn ${isMeAssigned ? 'task-me-btn--active' : ''}`}
                  onClick={() => toggleAssignee(currentUserId)}
                >
                  <Icon icon={isMeAssigned ? 'mdi:account-check' : 'mdi:account-plus-outline'} width={14} />
                  나에게 할당
                </button>
              )}
              {memberIds.length > 0 && (
                <div className="task-member-list">
                  {memberIds.map(uid => (
                    <MemberRow key={uid} uid={uid} selected={f.assignedTo.includes(uid)} onToggle={() => toggleAssignee(uid)} />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="field">
            <label>태그 (쉼표 구분)</label>
            <input className="input" value={f.tags} onChange={e => setF(p => ({ ...p, tags: e.target.value }))} placeholder="예: 프론트엔드, 버그" />
          </div>

          {/* File attachments */}
          <div className="field">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              파일 첨부
              <button type="button" className="task-file-upload-btn" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                <Icon icon={uploading ? 'mdi:loading' : 'mdi:paperclip'} width={13} />
                {uploading ? '업로드 중...' : '파일 선택'}
              </button>
              <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={handleFileSelect} />
            </label>
            {pendingFiles.length > 0 && (
              <div className="task-modal-files">
                {pendingFiles.map(pf => (
                  <div key={pf.id} className="task-modal-file-item">
                    {pf.fileType === 'image' ? <img src={pf.url} alt={pf.name} className="task-modal-file-thumb" />
                      : pf.fileType === 'video' ? <video src={pf.url} className="task-modal-file-thumb" />
                      : <div className="task-modal-file-icon"><Icon icon="mdi:file-outline" width={22} /></div>}
                    <span className="task-modal-file-name">{pf.name}</span>
                    <button type="button" className="task-file-chip-del" onClick={() => removePendingFile(pf.id)}>
                      <Icon icon="mdi:close" width={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>취소</button>
            <button type="submit" className="btn btn-primary" disabled={saving || !f.title.trim() || uploading}>
              {saving ? '저장 중...' : '저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


// ── Board View ────────────────────────────────────────────────
function BoardView({ tasks, onSelect, onAddClick }: {
  tasks: Task[];
  onSelect: (t: Task) => void;
  onAddClick: (s: TaskStatus) => void;
}) {
  const boardStatuses = STATUSES.filter(s => s.key !== 'cancelled');
  const total = tasks.filter(t => t.status !== 'cancelled').length;
  const done  = tasks.filter(t => t.status === 'done').length;
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {total > 0 && (
        <div className="tk-progress-bar-wrap">
          <div className="tk-progress-bar" style={{ width: pct + '%' }} />
          <span className="tk-progress-label">{pct}% 완료 ({done}/{total})</span>
        </div>
      )}
      <div className="tk-board">
        {boardStatuses.map(col => {
          const colTasks = tasks.filter(t => t.status === col.key);
          return (
            <div key={col.key} className="tk-col">
              <div className="tk-col-header">
                <div className="tk-col-title-row">
                  <span className="tk-col-dot" style={{ background: col.color }} />
                  <span className="tk-col-label">{col.label}</span>
                  <span className="tk-col-count">{colTasks.length}</span>
                </div>
                <button className="tk-col-add" onClick={() => onAddClick(col.key as TaskStatus)} title="업무 추가">
                  <Icon icon="mdi:plus" width={16} />
                </button>
              </div>
              <div className="tk-cards">
                {colTasks.map(task => (
                  <TaskCard key={task.id} task={task} onClick={() => onSelect(task)} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TaskCard({ task, onClick }: { task: Task; onClick: () => void }) {
  const overdue = isOverdue(task);
  const sm = statusMeta(task.status);
  const pm = priorityMeta(task.priority);
  const due = relativeDue(task.dueDate);
  const checkDone = task.checklist.filter(c => c.done).length;
  const checkTotal = task.checklist.length;

  return (
    <div className={`tk-card ${overdue ? 'tk-card--overdue' : ''}`} onClick={onClick} style={{ borderLeft: `3px solid ${sm.color}` }}>
      <div className="tk-card-meta-row">
        {task.number ? <span className="tk-card-num">#{task.number}</span> : null}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: pm.color, fontSize: '0.68rem', fontWeight: 700, border: `1px solid ${pm.color}44`, padding: '1px 6px', borderRadius: 20, background: pm.color + '12' }}>
          {pm.label}
        </span>
        {due && (
          <span className={`tk-card-due ${due.urgent ? 'tk-card-due--urgent' : ''}`}>
            <Icon icon="mdi:clock-outline" width={11} />
            {due.text}
          </span>
        )}
      </div>
      <div className="tk-card-title">{task.title}</div>
      {task.description && <p className="tk-card-desc">{task.description.slice(0, 80)}{task.description.length > 80 ? '…' : ''}</p>}
      <div className="tk-card-foot">
        {checkTotal > 0 && (
          <span className="tk-card-check-badge">
            <Icon icon="mdi:checkbox-marked-outline" width={12} />
            {checkDone}/{checkTotal}
          </span>
        )}
        {task.tags.slice(0, 2).map(t => <span key={t} className="tk-tag">{t}</span>)}
        {task.assignedTo.length > 0 && (
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 2 }}>
            {task.assignedTo.slice(0, 3).map(uid => <UserAvatar key={uid} userId={uid} size={20} />)}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Table View ────────────────────────────────────────────────
function TableView({ tasks, onSelect }: { tasks: Task[]; onSelect: (t: Task) => void }) {
  return (
    <div className="tk-table-wrap">
      <table className="tk-table">
        <thead>
          <tr>
            <th style={{ width: 48 }}>#</th>
            <th>제목</th>
            <th>상태</th>
            <th>우선순위</th>
            <th>담당자</th>
            <th>마감일</th>
            <th>체크리스트</th>
          </tr>
        </thead>
        <tbody>
          {STATUSES.map(s => {
            const group = tasks.filter(t => t.status === s.key);
            if (group.length === 0) return null;
            return [
              <tr key={`hdr-${s.key}`} className="tk-table-group-hdr">
                <td colSpan={7}>
                  <span className="tk-table-group-label" style={{ color: s.color, background: s.bg }}>
                    {s.label} · {group.length}
                  </span>
                </td>
              </tr>,
              ...group.map(task => {
                const overdue = isOverdue(task);
                const due = relativeDue(task.dueDate);
                const checkDone = task.checklist.filter(c => c.done).length;
                const checkTotal = task.checklist.length;
                return (
                  <tr key={task.id} className="tk-table-row" onClick={() => onSelect(task)}>
                    <td style={{ fontSize: '0.75rem', color: '#9ca3af', fontWeight: 600 }}>
                      {task.number ? `#${task.number}` : ''}
                    </td>
                    <td className="tk-table-title">{task.title}</td>
                    <td><StatusBadge status={task.status} /></td>
                    <td><PriorityBadge priority={task.priority} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 3 }}>
                        {task.assignedTo.slice(0, 3).map(uid => <UserAvatar key={uid} userId={uid} size={22} />)}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: overdue ? '#ef4444' : '#64748b', fontWeight: overdue ? 700 : 400 }}>
                      {due ? due.text : '—'}
                    </td>
                    <td>
                      {checkTotal > 0 ? (
                        <span className="tk-card-check-badge">
                          <Icon icon="mdi:checkbox-marked-outline" width={12} />
                          {checkDone}/{checkTotal}
                        </span>
                      ) : '—'}
                    </td>
                  </tr>
                );
              }),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Main TaskBoard ────────────────────────────────────────────
interface Props { projectId: string; }

export function TaskBoard({ projectId }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const { items: tasks, loading } = useSelector((s: RootState) => s.tasks);
  const { current: currentProject } = useSelector((s: RootState) => s.projects);
  const { user } = useAuth();
  const navigate = useNavigate();
  const params = useParams<{ projectId: string }>();
  const pid = projectId || params.projectId || '';
  const memberIds = currentProject?.members.map(m => m.userId) ?? [];

  const [view, setView] = useState<'board' | 'table'>('board');
  const [showCreate, setShowCreate] = useState(false);
  const [createStatus, setCreateStatus] = useState<TaskStatus>('todo');
  const [filters, setFilters] = useState<Filters>({ search: '', priority: '', assigneeId: '', overdueOnly: false });

  useEffect(() => { dispatch(fetchTasks({ projectId })); }, [projectId]);

  const reload = () => dispatch(fetchTasks({ projectId }));

  const filtered = useMemo(() => {
    return tasks.filter(t => {
      if (filters.search && !t.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
      if (filters.priority && t.priority !== filters.priority) return false;
      if (filters.assigneeId && !t.assignedTo.includes(filters.assigneeId)) return false;
      if (filters.overdueOnly && !isOverdue(t)) return false;
      return true;
    });
  }, [tasks, filters]);

  const handleCreate = async (f: TaskForm) => {
    const task = await tasksApi.create({
      title: f.title,
      description: f.description || undefined,
      projectId,
      priority: f.priority,
      dueDate: f.dueDate ? new Date(f.dueDate).toISOString() : undefined,
      tags: f.tags ? f.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      assignedTo: f.assignedTo.length > 0 ? f.assignedTo : (user?.id ? [user.id] : []),
    });
    for (const fileId of f.attachedFiles) {
      try { await tasksApi.attachFile(task.id, fileId); } catch {}
    }
    toast.success('업무가 추가되었습니다');
    setShowCreate(false);
    reload();
  };

  const openCreate = (status: TaskStatus = 'todo') => {
    setCreateStatus(status);
    setShowCreate(true);
  };

  const createInitial: Partial<TaskForm> = {
    status: createStatus,
    assignedTo: user?.id ? [user.id] : [],
  };

  const stats = STATUSES.map(s => ({ ...s, count: tasks.filter(t => t.status === s.key).length }));
  const goToTask = (task: Task) => navigate(`/workspace/${pid}/tasks/${task.id}`);
  const isFiltered = !!(filters.search || filters.priority || filters.assigneeId || filters.overdueOnly);

  return (
    <div className="tk-page">
      {/* Stats header */}
      <div className="tk-header">
        <div className="tk-stats">
          {stats.map(s => (
            <div key={s.key} className="tk-stat" style={{ borderLeft: `3px solid ${s.color}` }}>
              <span className="tk-stat-num" style={{ color: s.color }}>{s.count}</span>
              <span className="tk-stat-label">{s.label}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div className="tk-view-toggle">
            <button className={`tk-view-btn ${view === 'board' ? 'tk-view-btn--active' : ''}`} onClick={() => setView('board')}>
              <Icon icon="mdi:view-column-outline" width={16} /> 보드
            </button>
            <button className={`tk-view-btn ${view === 'table' ? 'tk-view-btn--active' : ''}`} onClick={() => setView('table')}>
              <Icon icon="mdi:table-large" width={16} /> 테이블
            </button>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => openCreate()}>
            <Icon icon="mdi:plus" width={16} /> 업무 추가
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <FilterBar filters={filters} onChange={setFilters} memberIds={memberIds} />

      {/* Filtered hint */}
      {isFiltered && (
        <div className="tk-filter-hint">
          <Icon icon="mdi:filter-outline" width={13} />
          {filtered.length}개 표시 중 (전체 {tasks.length}개)
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="loading">업무를 불러오는 중...</div>
      ) : view === 'board' ? (
        <BoardView tasks={filtered} onSelect={goToTask} onAddClick={openCreate} />
      ) : (
        <TableView tasks={filtered} onSelect={goToTask} />
      )}

      {/* Create modal */}
      {showCreate && (
        <TaskModal
          title="새 업무"
          initial={createInitial}
          onSave={handleCreate}
          onClose={() => setShowCreate(false)}
          memberIds={memberIds}
          currentUserId={user?.id ?? ''}
        />
      )}
    </div>
  );
}
