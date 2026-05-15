import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github.css';
import { CodeBlock } from '../components/Document/CodeBlock';
import { tasksApi } from '../api/tasks';
import { uploadFile } from '../api/files';
import { API_BASE, MEDIA_BASE } from '../api/baseUrl';
import { useAuth } from '../hooks/useAuth';
import { useRole } from '../hooks/useRole';
import { UserCard, UserAvatar, UserBadge, UserName } from '../components/User/UserCard';
import { api } from '../api/client';
import { toast } from 'react-toastify';
import type { Task, TaskStatus, TaskPriority, ActivityEvent, TaskComment, FileRecord } from '../types';

const STATUSES: { key: TaskStatus; label: string; color: string; bg: string; icon: string }[] = [
  { key: 'todo',        label: '할 일',   color: '#6b7280', bg: '#f3f4f6', icon: 'mdi:circle-outline' },
  { key: 'in-progress', label: '진행 중', color: '#2563eb', bg: '#dbeafe', icon: 'mdi:progress-clock' },
  { key: 'review',      label: '검토 중', color: '#d97706', bg: '#fef3c7', icon: 'mdi:eye-outline' },
  { key: 'done',        label: '완료',    color: '#16a34a', bg: '#dcfce7', icon: 'mdi:check-circle' },
  { key: 'cancelled',   label: '취소',    color: '#94a3b8', bg: '#f1f5f9', icon: 'mdi:close-circle-outline' },
];

const PRIORITIES: { key: TaskPriority; label: string; color: string; icon: string }[] = [
  { key: 'low',      label: '낮음', color: '#16a34a', icon: 'mdi:arrow-down' },
  { key: 'medium',   label: '보통', color: '#2563eb', icon: 'mdi:minus' },
  { key: 'high',     label: '높음', color: '#d97706', icon: 'mdi:arrow-up' },
  { key: 'critical', label: '긴급', color: '#ef4444', icon: 'mdi:alert' },
];

const STATUS_LABEL: Record<string, string> = {
  todo: '할 일', 'in-progress': '진행 중', review: '검토 중', done: '완료', cancelled: '취소',
};

function statusMeta(s: TaskStatus) { return STATUSES.find(x => x.key === s) ?? STATUSES[0]; }
function priorityMeta(p: TaskPriority) { return PRIORITIES.find(x => x.key === p) ?? PRIORITIES[1]; }
function isOverdue(task: Task) {
  return task.dueDate && task.status !== 'done' && task.status !== 'cancelled'
    && new Date(task.dueDate) < new Date();
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '방금 전';
  if (mins < 60) return `${mins}분 전`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}시간 전`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}일 전`;
  return new Date(dateStr).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
}

interface EditForm {
  title: string; description: string; status: TaskStatus; priority: TaskPriority;
  dueDate: string; tags: string; assignedTo: string[];
}

type TimelineItem =
  | { kind: 'comment'; data: TaskComment }
  | { kind: 'activity'; data: ActivityEvent };

function buildTimeline(task: Task): TimelineItem[] {
  const items: TimelineItem[] = [];

  for (const c of task.comments ?? []) {
    items.push({ kind: 'comment', data: c });
  }
  for (const a of task.activities ?? []) {
    items.push({ kind: 'activity', data: a });
  }

  // Fallback: synthesise events from reviewRequests for old tasks with no activities
  if ((task.activities ?? []).length === 0) {
    for (const r of task.reviewRequests ?? []) {
      items.push({
        kind: 'activity',
        data: { id: r.id + '-req', type: 'review_requested', userId: r.requestedBy, createdAt: r.requestedAt },
      });
      if (r.status !== 'pending' && r.reviewedBy && r.reviewedAt) {
        items.push({
          kind: 'activity',
          data: {
            id: r.id + '-sub', type: 'review_submitted',
            userId: r.reviewedBy, createdAt: r.reviewedAt,
            decision: r.status as 'approved' | 'changes_requested',
            comment: r.comment,
          },
        });
      }
    }
  }

  items.sort((a, b) =>
    new Date(a.data.createdAt).getTime() - new Date(b.data.createdAt).getTime()
  );
  return items;
}

// ── Markdown renderer ─────────────────────────────────────────────────────────
const MD_COMPONENTS = {
  pre({ children, ...rest }: React.ComponentPropsWithoutRef<'pre'>) {
    return <CodeBlock {...rest}>{children}</CodeBlock>;
  },
};

function Md({ text }: { text: string }) {
  return (
    <div className="md-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={MD_COMPONENTS}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

// ── File attachment (image / video / other) ───────────────────────────────────
function FileAttachment({ fileId, onRemove }: { fileId: string; onRemove?: () => void }) {
  const [file, setFile] = useState<FileRecord | null>(null);

  useEffect(() => {
    import('../api/files').then(m => m.getFileMeta(fileId))
      .then(setFile).catch(() => {});
  }, [fileId]);

  if (!file) {
    return (
      <div className="task-file-chip">
        <Icon icon="mdi:file-outline" width={14} style={{ flexShrink: 0 }} />
        <span className="task-file-chip-name">{fileId.slice(-8)}</span>
      </div>
    );
  }

  const fMediaUrl = `${MEDIA_BASE}/media/${file.id}`;
  const fDownloadUrl = `${API_BASE}/files/${file.id}/download`;

  if (file.fileType === 'image') {
    return (
      <div className="task-file-media-card">
        <img src={fMediaUrl} alt={file.originalName} className="task-file-img" />
        <div className="task-file-media-bar">
          <Icon icon="mdi:image-outline" width={13} />
          <span className="task-file-media-name">{file.originalName}</span>
          <a href={fDownloadUrl} download className="task-file-dl-btn" title="다운로드">
            <Icon icon="mdi:download" width={13} />
          </a>
          {onRemove && <button className="task-file-chip-del" onClick={onRemove}><Icon icon="mdi:close" width={12} /></button>}
        </div>
      </div>
    );
  }

  if (file.fileType === 'video') {
    return (
      <div className="task-file-media-card">
        <video src={fMediaUrl} controls className="task-file-video" />
        <div className="task-file-media-bar">
          <Icon icon="mdi:video-outline" width={13} />
          <span className="task-file-media-name">{file.originalName}</span>
          <a href={fDownloadUrl} download className="task-file-dl-btn" title="다운로드">
            <Icon icon="mdi:download" width={13} />
          </a>
          {onRemove && <button className="task-file-chip-del" onClick={onRemove}><Icon icon="mdi:close" width={12} /></button>}
        </div>
      </div>
    );
  }

  const iconMap: Record<string, string> = {
    pdf: 'mdi:file-pdf-box', excel: 'mdi:file-excel-box', document: 'mdi:file-word-box',
  };
  return (
    <div className="task-file-chip">
      <Icon icon={iconMap[file.fileType] ?? 'mdi:file-outline'} width={14} style={{ flexShrink: 0 }} />
      <span className="task-file-chip-name">{file.originalName}</span>
      <a href={fDownloadUrl} download className="task-file-dl-btn" title="다운로드">
        <Icon icon="mdi:download" width={12} />
      </a>
      {onRemove && <button className="task-file-chip-del" onClick={onRemove}><Icon icon="mdi:close" width={12} /></button>}
    </div>
  );
}

// ── Small pending file chip used inside the review form ───────────────────────
interface PendingFile { id: string; name: string; fileType: string; url: string; }

function PendingFileChip({ pf, onRemove }: { pf: PendingFile; onRemove: () => void }) {
  return (
    <div className="pending-file-chip">
      {pf.fileType === 'image' ? (
        <img src={pf.url} alt={pf.name} className="pending-file-thumb" />
      ) : pf.fileType === 'video' ? (
        <video src={pf.url} className="pending-file-thumb" muted />
      ) : (
        <Icon icon="mdi:file-outline" width={16} style={{ color: '#64748b' }} />
      )}
      <span className="pending-file-name">{pf.name}</span>
      <button className="task-file-chip-del" onClick={onRemove}><Icon icon="mdi:close" width={12} /></button>
    </div>
  );
}

interface UserSearchResult { id: string; name: string; email: string; }

// ── Activity event (inline status/review lines) ───────────────────────────────
function ActivityEventCard({ event }: { event: ActivityEvent }) {
  if (event.type === 'status_changed') {
    const from = STATUS_LABEL[event.fromStatus ?? ''] ?? event.fromStatus ?? '';
    const to   = STATUS_LABEL[event.toStatus   ?? ''] ?? event.toStatus   ?? '';
    const toMeta = STATUSES.find(s => s.key === event.toStatus);
    return (
      <div className="tl-event">
        <div className="tl-event-dot" style={{ background: toMeta?.color ?? '#94a3b8' }} />
        <div className="tl-event-body">
          <UserBadge userId={event.userId} />
          <span className="tl-event-text">
            {'님이 상태를 '}
            <span className="tl-status-from">{from}</span>
            {' → '}
            <span className="tl-status-to" style={{ color: toMeta?.color }}>
              <Icon icon={toMeta?.icon ?? 'mdi:circle'} width={12} style={{ verticalAlign: 'middle' }} />
              {' '}{to}
            </span>
            {' (으)로 변경'}
          </span>
          <span className="tl-event-time">{timeAgo(event.createdAt)}</span>
        </div>
      </div>
    );
  }

  if (event.type === 'review_requested') {
    return (
      <div className="tl-event">
        <div className="tl-event-dot" style={{ background: '#d97706' }} />
        <div className="tl-event-body">
          <UserBadge userId={event.userId} />
          <span className="tl-event-text">님이 검토를 요청했습니다</span>
          <span className="tl-event-time">{timeAgo(event.createdAt)}</span>
        </div>
      </div>
    );
  }

  if (event.type === 'review_submitted') {
    const approved = event.decision === 'approved';
    return (
      <div className={`tl-review-card ${approved ? 'tl-review-card--approved' : 'tl-review-card--changes'}`}>
        <div className="tl-review-card-header">
          <Icon icon={approved ? 'mdi:check-circle' : 'mdi:refresh-circle'} width={17} />
          <UserBadge userId={event.userId} />
          <span>{approved ? '님이 승인했습니다' : '님이 수정을 요청했습니다'}</span>
          <span className="tl-event-time">{timeAgo(event.createdAt)}</span>
        </div>
        {event.comment && (
          <div className="tl-review-card-comment"><Md text={event.comment} /></div>
        )}
      </div>
    );
  }

  return null;
}

// ── Comment card ──────────────────────────────────────────────────────────────
function CommentCard({
  comment, currentUserId, isAdmin, onDelete,
}: {
  comment: TaskComment;
  currentUserId?: string;
  isAdmin: boolean;
  onDelete: (id: string) => void;
}) {
  const canDel = isAdmin || comment.userId === currentUserId;
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="tl-comment">
      {/* Left: single avatar */}
      <UserAvatar userId={comment.userId} size={32} />
      <div className="tl-comment-card">
        <div className="tl-comment-header">
          {/* Name only (no second avatar) */}
          <UserName userId={comment.userId} />
          <span className="tl-event-time">{timeAgo(comment.createdAt)}</span>
          {canDel && (
            confirming ? (
              <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }}>
                <button className="btn btn-danger btn-xs" onClick={() => { onDelete(comment.id); setConfirming(false); }}>삭제</button>
                <button className="btn btn-ghost btn-xs" onClick={() => setConfirming(false)}>취소</button>
              </div>
            ) : (
              <button className="tl-comment-del" title="댓글 삭제" onClick={() => setConfirming(true)}>
                <Icon icon="mdi:delete-outline" width={14} />
              </button>
            )
          )}
        </div>
        <div className="tl-comment-body"><Md text={comment.text} /></div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export function ProjectTaskDetailPage() {
  const { projectId, taskId } = useParams<{ projectId: string; taskId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { canDelete } = useRole();

  const [task, setTask]       = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm]       = useState<EditForm>({
    title: '', description: '', status: 'todo', priority: 'medium', dueDate: '', tags: '', assignedTo: [],
  });
  const [saving, setSaving] = useState(false);

  // Comment
  const [comment, setComment]               = useState('');
  const [submittingComment, setSubmitting]  = useState(false);
  const commentFileRef                      = useRef<HTMLInputElement>(null);
  const [commentFiles, setCommentFiles]     = useState<PendingFile[]>([]);
  const [commentUploading, setCommentUploading] = useState(false);

  // Checklist
  const [newCheckItem, setNewCheckItem] = useState('');

  // Review
  const [reviewComment, setReviewComment]   = useState('');
  const [showReviewInput, setShowReviewInput] = useState(false);
  const reviewFileRef                       = useRef<HTMLInputElement>(null);
  const [reviewFiles, setReviewFiles]       = useState<PendingFile[]>([]);
  const [reviewUploading, setReviewUploading] = useState(false);

  // Task file upload
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Assignee search
  const [assigneeQuery, setAssigneeQuery]   = useState('');
  const [assigneeResults, setAssigneeResults] = useState<UserSearchResult[]>([]);

  const isAdmin = user?.role === 'admin';

  const load = async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const t = await tasksApi.get(taskId);
      setTask(t);
      setForm({
        title: t.title, description: t.description ?? '',
        status: t.status, priority: t.priority,
        dueDate: t.dueDate ? t.dueDate.slice(0, 10) : '',
        tags: t.tags.join(', '), assignedTo: t.assignedTo ?? [],
      });
    } catch { toast.error('업무를 불러올 수 없습니다'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [taskId]);

  const refresh = async () => {
    if (!taskId) return;
    try { setTask(await tasksApi.get(taskId)); } catch {}
  };

  const handleSave = async () => {
    if (!task || !form.title.trim()) return;
    setSaving(true);
    try {
      const updated = await tasksApi.update(task.id, {
        title: form.title, description: form.description || undefined,
        status: form.status, priority: form.priority,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
        assignedTo: form.assignedTo,
      });
      setTask(updated); setEditing(false);
      toast.success('업무가 업데이트되었습니다');
    } catch { toast.error('저장 실패'); }
    finally { setSaving(false); }
  };

  const handleStatusChange = async (status: TaskStatus) => {
    if (!task) return;
    try {
      const updated = await tasksApi.update(task.id, { status });
      setTask(updated); setForm(f => ({ ...f, status }));
    } catch { toast.error('상태 변경 실패'); }
  };

  const handleDelete = async () => {
    if (!task || !confirm(`"${task.title}" 업무를 삭제하시겠습니까?`)) return;
    try {
      await tasksApi.delete(task.id);
      toast.success('삭제되었습니다');
      navigate(`/workspace/${projectId}/tasks`);
    } catch { toast.error('삭제 실패'); }
  };

  // ── Comment file upload ──
  const handleCommentFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setCommentUploading(true);
    try {
      for (const file of files) {
        const r = await uploadFile(file);
        setCommentFiles(p => [...p, { id: r.id, name: r.originalName, fileType: r.fileType, url: r.url }]);
      }
    } catch { toast.error('파일 업로드 실패'); }
    finally { setCommentUploading(false); e.target.value = ''; }
  };

  const handleComment = async () => {
    if (!task || (!comment.trim() && commentFiles.length === 0)) return;
    setSubmitting(true);
    try {
      await tasksApi.addComment(task.id, comment.trim() || ' ');
      for (const cf of commentFiles) {
        try { await tasksApi.attachFile(task.id, cf.id); } catch {}
      }
      setComment(''); setCommentFiles([]);
      await refresh();
    } catch { toast.error('댓글 추가 실패'); }
    finally { setSubmitting(false); }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!task) return;
    try { await tasksApi.deleteComment(task.id, commentId); await refresh(); }
    catch { toast.error('댓글 삭제 실패'); }
  };

  // ── Checklist ──
  const toggleCheck = async (id: string, done: boolean) => {
    if (!task) return;
    const updated = (task.checklist ?? []).map(i => i.id === id ? { ...i, done } : i);
    try { setTask(await tasksApi.updateChecklist(task.id, updated)); }
    catch { toast.error('체크리스트 저장 실패'); }
  };

  const addCheckItem = async () => {
    if (!task || !newCheckItem.trim()) return;
    const updated = [...(task.checklist ?? []), { id: '', text: newCheckItem.trim(), done: false }];
    try { setTask(await tasksApi.updateChecklist(task.id, updated)); setNewCheckItem(''); }
    catch { toast.error('추가 실패'); }
  };

  const deleteCheckItem = async (id: string) => {
    if (!task) return;
    const updated = (task.checklist ?? []).filter(i => i.id !== id);
    try { setTask(await tasksApi.updateChecklist(task.id, updated)); } catch {}
  };

  // ── Review ──
  const handleRequestReview = async () => {
    if (!task) return;
    try { setTask(await tasksApi.requestReview(task.id)); toast.success('검토 요청이 완료되었습니다'); }
    catch { toast.error('검토 요청 실패'); }
  };

  const handleReviewFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setReviewUploading(true);
    try {
      for (const file of files) {
        const r = await uploadFile(file);
        setReviewFiles(p => [...p, { id: r.id, name: r.originalName, fileType: r.fileType, url: r.url }]);
      }
    } catch { toast.error('파일 업로드 실패'); }
    finally { setReviewUploading(false); e.target.value = ''; }
  };

  const handleSubmitReview = async (decision: 'approved' | 'changes_requested') => {
    if (!task) return;
    try {
      const updated = await tasksApi.submitReview(task.id, decision, reviewComment || undefined);
      setTask(updated);
      for (const rf of reviewFiles) {
        try { await tasksApi.attachFile(task.id, rf.id); } catch {}
      }
      if (reviewFiles.length > 0) await refresh();
      setShowReviewInput(false); setReviewComment(''); setReviewFiles([]);
      toast.success(decision === 'approved' ? '승인되었습니다' : '수정 요청이 전송되었습니다');
    } catch { toast.error('검토 실패'); }
  };

  // ── Task file upload ──
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !task) return;
    try {
      const result = await uploadFile(file);
      setTask(await tasksApi.attachFile(task.id, result.id));
      toast.success('파일이 첨부되었습니다');
    } catch { toast.error('파일 업로드 실패'); }
    e.target.value = '';
  };

  const handleDetach = async (fileId: string) => {
    if (!task) return;
    try { await tasksApi.detachFile(task.id, fileId); await refresh(); }
    catch { toast.error('파일 제거 실패'); }
  };

  // ── Assignee search ──
  const searchAssignees = async (q: string) => {
    setAssigneeQuery(q);
    if (q.length < 1) { setAssigneeResults([]); return; }
    try {
      const res = await api.get<{ data: UserSearchResult[] }>(`/users/search?q=${encodeURIComponent(q)}`);
      setAssigneeResults((res.data.data ?? []).filter(u => !form.assignedTo.includes(u.id)));
    } catch { setAssigneeResults([]); }
  };

  const toggleAssignee = (uid: string) => {
    setForm(f => ({
      ...f,
      assignedTo: f.assignedTo.includes(uid)
        ? f.assignedTo.filter(id => id !== uid)
        : [...f.assignedTo, uid],
    }));
    setAssigneeQuery(''); setAssigneeResults([]);
  };

  if (loading) return <div className="loading" style={{ padding: 40 }}>불러오는 중...</div>;
  if (!task)   return <div className="empty-state" style={{ padding: 40 }}>업무를 찾을 수 없습니다.</div>;

  const sm       = statusMeta(task.status);
  const pm       = priorityMeta(task.priority);
  const checklist  = task.checklist ?? [];
  const checkDone  = checklist.filter(i => i.done).length;
  const latestReview = (task.reviewRequests ?? []).at(-1);
  const pendingReview = latestReview?.status === 'pending';
  const overdue    = isOverdue(task);
  const timeline   = buildTimeline(task);

  return (
    <div className="page" style={{ maxWidth: 960, margin: 0, paddingBottom: 40 }}>

      {/* Back */}
      <button
        className="btn btn-ghost btn-sm"
        style={{ marginBottom: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
        onClick={() => navigate(`/workspace/${projectId}/tasks`)}
      >
        <Icon icon="mdi:arrow-left" width={16} /> 업무 목록
      </button>

      {/* Header */}
      <div className="pr-header">
        <div className="pr-header-title-row">
          {editing ? (
            <input
              className="input"
              style={{ flex: 1, fontSize: '1.15rem', fontWeight: 700 }}
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              autoFocus
            />
          ) : (
            <h1 className="pr-title">{task.title}</h1>
          )}
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            {editing ? (
              <>
                <button className="btn btn-primary btn-sm" disabled={saving || !form.title.trim()} onClick={handleSave}>
                  {saving ? '저장 중...' : '저장'}
                </button>
                <button className="btn btn-ghost btn-sm" onClick={() => {
                  setEditing(false);
                  setForm({ title: task.title, description: task.description ?? '', status: task.status, priority: task.priority, dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '', tags: task.tags.join(', '), assignedTo: task.assignedTo ?? [] });
                }}>취소</button>
              </>
            ) : (
              <>
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
                  <Icon icon="mdi:pencil-outline" width={15} /> 편집
                </button>
                {canDelete(task.createdBy) && (
                  <button className="btn btn-danger btn-sm" onClick={handleDelete}>
                    <Icon icon="mdi:delete-outline" width={15} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        <div className="pr-header-meta">
          <span className="pr-status-badge" style={{ background: sm.bg, color: sm.color, borderColor: sm.color + '44' }}>
            <Icon icon={sm.icon} width={14} />{sm.label}
          </span>
          <span className="pr-meta-chip">
            <Icon icon={pm.icon} width={13} style={{ color: pm.color }} />{pm.label}
          </span>
          {task.dueDate && (
            <span className="pr-meta-chip" style={{ color: overdue ? '#ef4444' : undefined }}>
              <Icon icon="mdi:calendar-outline" width={13} />
              {new Date(task.dueDate).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' })}
              {overdue && <Icon icon="mdi:alert" width={12} style={{ marginLeft: 2 }} />}
            </span>
          )}
          <span className="pr-meta-chip" style={{ color: '#94a3b8', fontSize: '0.75rem' }}>
            {new Date(task.createdAt).toLocaleDateString('ko-KR')} 생성
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 240px', gap: 24, marginTop: 20, alignItems: 'start' }}>

        {/* ── Main column ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Description */}
          <div className="pr-card">
            <div className="pr-card-label">설명</div>
            {editing ? (
              <textarea className="input" rows={4} value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="업무 설명..." />
            ) : task.description ? (
              <Md text={task.description} />
            ) : (
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0, fontStyle: 'italic' }}>설명 없음</p>
            )}
          </div>

          {/* Checklist */}
          {(checklist.length > 0 || !editing) && (
            <div className="pr-card">
              <div className="pr-card-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Icon icon="mdi:format-list-checks" width={14} />
                체크리스트
                {checklist.length > 0 && (
                  <>
                    <span className="task-checklist-progress">{checkDone}/{checklist.length}</span>
                    <div className="task-checklist-bar" style={{ flex: 1 }}>
                      <div className="task-checklist-fill" style={{ width: `${(checkDone / checklist.length) * 100}%` }} />
                    </div>
                  </>
                )}
              </div>
              {checklist.map(item => (
                <div key={item.id} className="task-check-item">
                  <input type="checkbox" checked={item.done} onChange={e => toggleCheck(item.id, e.target.checked)} className="task-check-box" />
                  <span className={`task-check-text ${item.done ? 'task-check-text--done' : ''}`}>{item.text}</span>
                  <button className="task-check-del" onClick={() => deleteCheckItem(item.id)}><Icon icon="mdi:close" width={12} /></button>
                </div>
              ))}
              <div className="task-check-add" style={{ marginTop: checklist.length ? 6 : 0 }}>
                <input className="task-check-input" placeholder="+ 항목 추가..."
                  value={newCheckItem} onChange={e => setNewCheckItem(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCheckItem(); } }} />
                {newCheckItem.trim() && <button className="btn btn-sm btn-ghost" onClick={addCheckItem}>추가</button>}
              </div>
            </div>
          )}

          {/* Attached files */}
          <div className="pr-card">
            <div className="pr-card-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icon icon="mdi:paperclip" width={14} />
              첨부 파일
              {(task.attachedFiles ?? []).length > 0 && (
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>({task.attachedFiles.length})</span>
              )}
              <button className="task-file-upload-btn" style={{ marginLeft: 'auto' }} onClick={() => fileInputRef.current?.click()}>
                <Icon icon="mdi:upload" width={13} /> 업로드
              </button>
              <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFileUpload} />
            </div>
            {(task.attachedFiles ?? []).length > 0 ? (
              <div className="task-file-grid" style={{ marginTop: 8 }}>
                {task.attachedFiles.map(fid => (
                  <FileAttachment key={fid} fileId={fid} onRemove={() => handleDetach(fid)} />
                ))}
              </div>
            ) : (
              <p style={{ fontSize: '0.82rem', color: '#94a3b8', margin: '6px 0 0', fontStyle: 'italic' }}>첨부된 파일이 없습니다</p>
            )}
          </div>

          {/* ── Divider between task info and review/activity ── */}
          <div className="pr-section-divider">
            <span className="pr-section-divider-label">검토 &amp; 활동</span>
          </div>

          {/* Review pending banner */}
          {task.status === 'review' && pendingReview && (
            <div className="pr-review-banner">
              <div className="pr-review-banner-left">
                <Icon icon="mdi:eye-check-outline" width={20} style={{ color: '#d97706' }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>검토 대기 중</div>
                  <div style={{ fontSize: '0.8rem', color: '#92400e', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <UserBadge userId={latestReview!.requestedBy} />
                    님이 검토를 요청했습니다
                  </div>
                </div>
              </div>
              {user?.id !== latestReview?.requestedBy && (
                <div className="pr-review-banner-actions">
                  {showReviewInput ? (
                    <div className="pr-review-form">
                      <textarea
                        className="input pr-review-textarea"
                        placeholder="검토 코멘트... (마크다운 지원)"
                        value={reviewComment}
                        onChange={e => setReviewComment(e.target.value)}
                        rows={3}
                      />
                      {reviewFiles.length > 0 && (
                        <div className="pr-review-pending-files">
                          {reviewFiles.map(rf => (
                            <PendingFileChip key={rf.id} pf={rf} onRemove={() => setReviewFiles(p => p.filter(f => f.id !== rf.id))} />
                          ))}
                        </div>
                      )}
                      <div className="pr-review-form-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => reviewFileRef.current?.click()}
                          disabled={reviewUploading}
                        >
                          <Icon icon={reviewUploading ? 'mdi:loading' : 'mdi:paperclip'} width={14} />
                          {reviewUploading ? '업로드 중...' : '파일 첨부'}
                        </button>
                        <input ref={reviewFileRef} type="file" multiple style={{ display: 'none' }} onChange={handleReviewFileSelect} />
                        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                          <button className="btn btn-sm btn-primary" onClick={() => handleSubmitReview('approved')} disabled={reviewUploading}>
                            <Icon icon="mdi:check" width={14} /> 승인
                          </button>
                          <button className="btn btn-sm" style={{ background: '#fef2f2', color: '#ef4444', border: '1px solid #fca5a5' }} onClick={() => handleSubmitReview('changes_requested')} disabled={reviewUploading}>
                            <Icon icon="mdi:refresh" width={14} /> 수정 요청
                          </button>
                          <button className="btn btn-sm btn-ghost" onClick={() => { setShowReviewInput(false); setReviewFiles([]); setReviewComment(''); }}>취소</button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button className="btn btn-sm btn-primary" onClick={() => setShowReviewInput(true)}>
                      <Icon icon="mdi:comment-check-outline" width={15} /> 검토하기
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Request review button */}
          {!editing && task.status !== 'review' && task.status !== 'done' && task.status !== 'cancelled' && (
            <button className="task-request-review-btn" onClick={handleRequestReview}>
              <Icon icon="mdi:eye-plus-outline" width={16} /> 검토 요청
            </button>
          )}

          {/* ── Activity timeline ── */}
          <div className="pr-timeline">
            <div className="pr-timeline-title">
              {user && <UserAvatar userId={user.id} size={22} />}
              <Icon icon="mdi:timeline-text-outline" width={15} />
              활동 내역
            </div>

            {timeline.length === 0 && (
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', padding: '8px 0' }}>아직 활동이 없습니다.</p>
            )}

            <div className="pr-timeline-list">
              {timeline.map((item, i) =>
                item.kind === 'comment' ? (
                  <CommentCard
                    key={item.data.id || i}
                    comment={item.data}
                    currentUserId={user?.id}
                    isAdmin={isAdmin}
                    onDelete={handleDeleteComment}
                  />
                ) : (
                  <ActivityEventCard key={item.data.id || i} event={item.data} />
                )
              )}
            </div>

            {/* Comment input */}
            <div className="pr-comment-input-area">
              {user && <UserAvatar userId={user.id} size={32} />}
              <div style={{ flex: 1 }}>
                <textarea
                  className="input pr-comment-textarea"
                  rows={3}
                  placeholder="댓글을 작성하세요... (마크다운 지원, Ctrl+Enter로 전송)"
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); handleComment(); } }}
                />
                {commentFiles.length > 0 && (
                  <div className="pr-comment-pending-files">
                    {commentFiles.map(cf => (
                      <PendingFileChip key={cf.id} pf={cf} onRemove={() => setCommentFiles(p => p.filter(f => f.id !== cf.id))} />
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => commentFileRef.current?.click()}
                    disabled={commentUploading}
                  >
                    <Icon icon={commentUploading ? 'mdi:loading' : 'mdi:paperclip'} width={14} />
                    {commentUploading ? '업로드 중...' : '파일'}
                  </button>
                  <input ref={commentFileRef} type="file" multiple style={{ display: 'none' }} onChange={handleCommentFileSelect} />
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ marginLeft: 'auto' }}
                    onClick={handleComment}
                    disabled={submittingComment || commentUploading || (!comment.trim() && commentFiles.length === 0)}
                  >
                    {submittingComment ? '...' : '댓글 작성'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* Status */}
          <div className="pr-sidebar-card">
            <div className="pr-sidebar-label">상태</div>
            {editing ? (
              <select className="input input-sm" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as TaskStatus }))}>
                {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            ) : (
              <select className="pr-status-select" style={{ borderColor: sm.color + '55', background: sm.bg, color: sm.color }}
                value={task.status} onChange={e => handleStatusChange(e.target.value as TaskStatus)}>
                {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            )}
          </div>

          {/* Priority */}
          <div className="pr-sidebar-card">
            <div className="pr-sidebar-label">우선순위</div>
            {editing ? (
              <select className="input input-sm" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value as TaskPriority }))}>
                {PRIORITIES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            ) : (
              <span className="pr-priority-badge" style={{ background: pm.color + '18', color: pm.color }}>
                <Icon icon={pm.icon} width={13} />{pm.label}
              </span>
            )}
          </div>

          {/* Due date */}
          <div className="pr-sidebar-card">
            <div className="pr-sidebar-label">마감일</div>
            {editing ? (
              <input type="date" className="input input-sm" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            ) : task.dueDate ? (
              <span style={{ fontSize: '0.85rem', color: overdue ? '#ef4444' : '#374151', fontWeight: overdue ? 600 : 400, display: 'flex', alignItems: 'center', gap: 4 }}>
                {new Date(task.dueDate).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}
                {overdue && <Icon icon="mdi:alert" width={13} style={{ color: '#ef4444' }} />}
              </span>
            ) : <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>없음</span>}
          </div>

          {/* Assignees */}
          <div className="pr-sidebar-card">
            <div className="pr-sidebar-label">담당자</div>
            {editing ? (
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: form.assignedTo.length ? 6 : 0 }}>
                  {form.assignedTo.map(uid => (
                    <div key={uid} className="task-assignee-chip">
                      <UserCard userId={uid} showEmail={false} size="sm" />
                      <button type="button" className="task-assignee-remove" onClick={() => toggleAssignee(uid)}>
                        <Icon icon="mdi:close" width={11} />
                      </button>
                    </div>
                  ))}
                </div>
                <input className="input input-sm" placeholder="이름 검색..."
                  value={assigneeQuery} onChange={e => searchAssignees(e.target.value)} />
                {assigneeResults.length > 0 && (
                  <div style={{ border: '1px solid #e2e8f0', borderRadius: 6, marginTop: 4, maxHeight: 130, overflowY: 'auto', background: '#fff' }}>
                    {assigneeResults.map(u => (
                      <button key={u.id}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', padding: '6px 8px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.82rem', color: '#1e293b', textAlign: 'left' }}
                        onMouseOver={e => (e.currentTarget.style.background = '#f1f5f9')}
                        onMouseOut={e => (e.currentTarget.style.background = 'none')}
                        onClick={() => toggleAssignee(u.id)}
                      >
                        <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#64748b', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 700, flexShrink: 0 }}>
                          {u.name.slice(0, 2)}
                        </span>
                        <span>{u.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : task.assignedTo.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {task.assignedTo.map(uid => (
                  <UserCard key={uid} userId={uid} showEmail={false} size="sm" />
                ))}
              </div>
            ) : (
              <span style={{ fontSize: '0.82rem', color: '#94a3b8' }}>없음</span>
            )}
          </div>

          {/* Tags */}
          {(task.tags.length > 0 || editing) && (
            <div className="pr-sidebar-card">
              <div className="pr-sidebar-label">태그</div>
              {editing ? (
                <input className="input input-sm" placeholder="예: 프론트엔드, 버그" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {task.tags.map(t => <span key={t} className="tag">{t}</span>)}
                </div>
              )}
            </div>
          )}

          {/* Meta */}
          <div className="pr-sidebar-card">
            <div className="pr-sidebar-label">정보</div>
            <div style={{ fontSize: '0.78rem', color: '#64748b', lineHeight: 2 }}>
              <div>생성: {new Date(task.createdAt).toLocaleDateString('ko-KR')}</div>
              <div>수정: {new Date(task.updatedAt).toLocaleDateString('ko-KR')}</div>
              {(task.comments ?? []).length > 0 && <div>댓글: {task.comments.length}개</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
