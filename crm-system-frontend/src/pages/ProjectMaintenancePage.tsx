import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { maintenanceApi } from '../api/maintenance';
import { filesApi } from '../api/files';
import { projectsApi } from '../api/projects';
import { useAuth } from '../hooks/useAuth';
import { useRole } from '../hooks/useRole';
import { preloadUsers } from '../hooks/useUserCache';
import { toast } from 'react-toastify';
import { DocRenderer } from '../components/Document/DocRenderer';
import { SlashEditor } from '../components/Document/SlashEditor';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { UserCard, UserAvatar } from '../components/User/UserCard';
import type { Maintenance, MaintenanceStatus, FileRecord, ProjectMember } from '../types';

import { WS_BASE } from '../api/baseUrl';

const STATUS_LABELS: Record<MaintenanceStatus, string> = {
  open: '열림',
  'in-progress': '진행 중',
  done: '완료',
  cancelled: '취소됨',
};

const PRIORITY_LABELS: Record<string, string> = {
  low: '낮음', medium: '보통', high: '높음', critical: '긴급',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: '#16a34a', medium: '#d97706', high: '#dc2626', critical: '#7c3aed',
};

function StatusIcon({ status }: { status: MaintenanceStatus }) {
  if (status === 'done') return <Icon icon="mdi:check-circle" width={16} style={{ color: '#8b5cf6' }} />;
  if (status === 'cancelled') return <Icon icon="mdi:cancel" width={16} style={{ color: '#6b7280' }} />;
  return <Icon icon="mdi:circle-outline" width={16} style={{ color: '#16a34a' }} />;
}

type View = 'list' | 'detail' | 'new';

export function ProjectMaintenancePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { user } = useAuth();
  const { isAdmin } = useRole();

  const [items, setItems] = useState<Maintenance[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const [view, setView] = useState<View>('list');
  const [selected, setSelected] = useState<Maintenance | null>(null);
  const [editing, setEditing] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [filterPriority, setFilterPriority] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<FileRecord[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [reviewerIds, setReviewerIds] = useState<string[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New/Edit form state
  const [form, setForm] = useState({
    title: '', content: '', priority: 'medium', assignedTo: '',
  });
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const data = await maintenanceApi.list(projectId);
      setItems(data);
      // load project members for reviewer selection
      const proj = await projectsApi.get(projectId);
      setMembers(proj.members ?? []);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [projectId]);

  // WebSocket — connect when viewing a specific issue
  useEffect(() => {
    if (!selected) return;
    const ws = new WebSocket(`${WS_BASE}/ws/maintenance/${selected.id}`);
    wsRef.current = ws;
    ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === 'comment' && data.comment) {
          setSelected(prev => {
            if (!prev) return prev;
            const already = prev.comments?.some(c => c.id === data.comment.id);
            if (already) return prev;
            return { ...prev, comments: [...(prev.comments ?? []), data.comment] };
          });
        }
      } catch {}
    };
    return () => { ws.close(); wsRef.current = null; };
  }, [selected?.id]);

  // Load files + preload user data when viewing an issue
  useEffect(() => {
    if (!selected) return;
    maintenanceApi.listFiles(selected.id).then(setAttachedFiles).catch(() => {});
    setReviewerIds((selected as any).reviewers ?? []);
    // Preload all user IDs referenced in this issue
    const ids = [
      selected.createdBy,
      ...(selected.comments ?? []).map(c => c.userId),
      ...((selected as any).reviewers ?? []),
    ].filter(Boolean);
    preloadUsers(ids);
  }, [selected?.id]);


  const canEdit = (item: Maintenance) =>
    isAdmin || item.createdBy === user?.id || item.assignedTo === user?.id;

  const openItems = items.filter(i => i.status === 'open' || i.status === 'in-progress');
  const closedItems = items.filter(i => i.status === 'done' || i.status === 'cancelled');
  const visibleItems = (tab === 'open' ? openItems : closedItems)
    .filter(i => !filterPriority || (i as any).priority === filterPriority);

  const handleCreate = async () => {
    if (!form.title.trim() || !projectId) return;
    setSaving(true);
    try {
      await maintenanceApi.create({ title: form.title, content: form.content, projectId });
      toast.success('이슈가 생성되었습니다');
      setForm({ title: '', content: '', priority: 'medium', assignedTo: '' });
      setView('list');
      load();
    } catch { toast.error('생성 실패'); }
    finally { setSaving(false); }
  };

  const handleSaveEdit = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await maintenanceApi.update(selected.id, {
        title: editTitle || undefined,
        content: editContent,
      });
      setSelected(updated);
      setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
      setEditing(false);
      toast.success('저장되었습니다');
    } catch { toast.error('저장 실패'); }
    finally { setSaving(false); }
  };

  const handleStatusChange = async (item: Maintenance, status: MaintenanceStatus) => {
    try {
      const updated = await maintenanceApi.update(item.id, { status });
      setItems(prev => prev.map(i => i.id === updated.id ? updated : i));
      if (selected?.id === item.id) setSelected(updated);
      toast.success('상태가 변경되었습니다');
    } catch { toast.error('변경 실패'); }
  };

  const handleDelete = async (item: Maintenance) => {
    if (!confirm(`"${item.title}"을 삭제하시겠습니까?`)) return;
    try {
      await maintenanceApi.delete(item.id);
      toast.success('삭제되었습니다');
      if (selected?.id === item.id) { setSelected(null); setView('list'); }
      load();
    } catch { toast.error('삭제 실패'); }
  };

  const handleAddComment = async () => {
    if (!selected || !commentText.trim()) return;
    setSubmittingComment(true);
    const text = commentText;
    setCommentText(''); // clear immediately for UX
    try {
      // Don't optimistically add — the WebSocket broadcast will deliver it.
      // If WS is not connected, fall back to API response.
      const newComment = await maintenanceApi.addComment(selected.id, text);
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        // WS not live — add manually
        if (newComment?.id) {
          setSelected(prev => prev ? { ...prev, comments: [...(prev.comments ?? []), newComment] } : prev);
        }
      }
    } catch {
      setCommentText(text); // restore on error
      toast.error('댓글 추가 실패');
    }
    finally { setSubmittingComment(false); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setUploadingFile(true);
    try {
      const record = await filesApi.upload(file, { projectId, module: 'maintenance', category: 'external' }, () => {});
      const updated = await maintenanceApi.attachFile(selected.id, record.id);
      setSelected(updated);
      setAttachedFiles(prev => [...prev, record]);
      toast.success(`${record.originalName} 첨부됨`);
    } catch { toast.error('파일 업로드 실패'); }
    finally { setUploadingFile(false); }
  };

  const handleReviewerToggle = async (userId: string) => {
    if (!selected) return;
    const next = reviewerIds.includes(userId)
      ? reviewerIds.filter(r => r !== userId)
      : [...reviewerIds, userId];
    setReviewerIds(next);
    try {
      await maintenanceApi.updateReviewers(selected.id, next);
    } catch { toast.error('리뷰어 업데이트 실패'); }
  };

  const openDetail = (item: Maintenance) => {
    setSelected(item);
    setEditing(false);
    setView('detail');
  };

  /* ────────────────── NEW ISSUE FORM ────────────────── */
  if (view === 'new') return (
    <div className="gh-new-issue">
      <div className="gh-new-issue-header">
        <button className="gh-back-link" onClick={() => setView('list')}>← 이슈 목록</button>
        <h2>새 이슈 만들기</h2>
      </div>
      <div className="gh-new-issue-body">
        <div className="field">
          <label className="gh-label">제목 *</label>
          <input
            className="input"
            placeholder="이슈 제목을 입력하세요"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
          />
        </div>
        <div className="field">
          <label className="gh-label">내용 (마크다운 지원)</label>
          <div style={{ border: '1px solid #d0d7de', borderRadius: 8, padding: '12px 14px', minHeight: 200 }}>
            <SlashEditor
              value={form.content}
              onChange={v => setForm(f => ({ ...f, content: v }))}
              projectId={projectId}
              module="maintenance"
              category="internal"
              placeholder="내용을 입력하세요. / 를 입력하면 이미지, PDF 등을 삽입할 수 있습니다."
            />
          </div>
        </div>
        <div className="gh-new-issue-actions">
          <button className="btn btn-ghost" onClick={() => setView('list')}>취소</button>
          <button className="btn btn-primary" onClick={handleCreate} disabled={saving || !form.title.trim()}>
            {saving ? '생성 중...' : '이슈 등록'}
          </button>
        </div>
      </div>
    </div>
  );

  /* ────────────────── DETAIL VIEW ────────────────── */
  if (view === 'detail' && selected) return (
    <div className="gh-detail">
      {/* Header */}
      <div className="gh-detail-header">
        <button className="gh-back-link" onClick={() => setView('list')}>← 이슈 목록</button>
        <div className="gh-detail-title-row">
          {editing ? (
            <input
              className="input gh-title-edit-input"
              value={editTitle}
              onChange={e => setEditTitle(e.target.value)}
            />
          ) : (
            <h1 className="gh-detail-title">{selected.title}</h1>
          )}
          {canEdit(selected) && !editing && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(true); setEditTitle(selected.title); setEditContent(selected.content); }}>
              편집
            </button>
          )}
        </div>
        <div className="gh-detail-meta">
          <span className={`gh-status-badge gh-status-badge--${selected.status}`}>
            <StatusIcon status={selected.status} /> {STATUS_LABELS[selected.status]}
          </span>
          <span className="gh-meta-text">
            {new Date(selected.createdAt).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} 등록
          </span>
          <span className="gh-meta-text">댓글 {selected.comments?.length ?? 0}개</span>
        </div>
      </div>

      <div className="gh-detail-body">
        {/* Main content area */}
        <div className="gh-detail-main">
          {/* Issue body */}
          <div className="gh-comment-block gh-comment-block--op">
            <UserAvatar userId={selected.createdBy} size={36} />
            <div className="gh-comment-content">
              <div className="gh-comment-header">
                <UserCard userId={selected.createdBy} showEmail={false} size="sm" />
                <span className="gh-comment-time">{new Date(selected.createdAt).toLocaleString('ko-KR')}</span>
                {canEdit(selected) && !editing && (
                  <button className="gh-comment-edit-btn" onClick={() => { setEditing(true); setEditTitle(selected.title); setEditContent(selected.content); }}>
                    편집
                  </button>
                )}
              </div>
              <div className="gh-comment-body prose">
                {editing ? (
                  <div>
                    <SlashEditor
                      value={editContent}
                      onChange={setEditContent}
                      projectId={projectId}
                      module="maintenance"
                      category="internal"
                      placeholder="내용을 입력하세요. / 를 입력하면 이미지, PDF 등을 삽입할 수 있습니다."
                    />
                    <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>취소</button>
                      <button className="btn btn-primary btn-sm" onClick={handleSaveEdit} disabled={saving}>
                        {saving ? '저장 중...' : '저장'}
                      </button>
                    </div>
                  </div>
                ) : selected.content ? (
                  <DocRenderer content={selected.content} />
                ) : (
                  <p style={{ color: '#57606a', fontStyle: 'italic' }}>내용 없음</p>
                )}
              </div>
            </div>
          </div>

          {/* Comments */}
          {(selected.comments ?? []).map(c => (
            <div key={c.id} className="gh-comment-block">
              <UserAvatar userId={c.userId} size={36} />
              <div className="gh-comment-content">
                <div className="gh-comment-header">
                  <UserCard userId={c.userId} showEmail={false} size="sm" />
                  <span className="gh-comment-time" style={{ marginLeft: 'auto' }}>
                    {new Date(c.createdAt).toLocaleString('ko-KR')}
                  </span>
                </div>
                <div className="gh-comment-body prose" style={{ fontSize: '0.88rem' }}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{c.text}</ReactMarkdown>
                </div>
              </div>
            </div>
          ))}

          {/* Add comment — real-time via WebSocket */}
          <div className="gh-add-comment">
            {user?.id && <UserAvatar userId={user.id} size={36} />}
            <div className="gh-add-comment-box">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
                <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 600 }}>● 실시간</span>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>마크다운 지원 · **굵게** _기울임_ `코드` - 목록</span>
              </div>
              <textarea
                className="gh-textarea"
                rows={5}
                placeholder="댓글을 작성하세요... (Ctrl+Enter로 등록, 마크다운 지원)"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleAddComment(); }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={submittingComment || !commentText.trim()}
                  onClick={handleAddComment}
                >
                  댓글 등록
                </button>
              </div>
            </div>
          </div>

          {/* File attachments */}
          <div style={{ marginTop: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#374151' }}>
                첨부 파일 ({attachedFiles.length})
              </span>
              <button
                className="btn btn-ghost btn-sm"
                disabled={uploadingFile}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadingFile ? '업로드 중...' : '+ 파일 첨부'}
              </button>
              <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFileUpload} />
            </div>
            {attachedFiles.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {attachedFiles.map(f => (
                  <a
                    key={f.id}
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
                      border: '1px solid #d0d7de', borderRadius: 6, fontSize: '0.85rem', color: '#0969da',
                    }}
                  >
                    <Icon icon={f.mimeType?.startsWith('image/') ? 'mdi:image-outline' : f.mimeType === 'application/pdf' ? 'mdi:file-pdf-box' : 'mdi:paperclip'} width={16} />
                    <span style={{ flex: 1 }}>{f.originalName}</span>
                    <span style={{ fontSize: '0.75rem', color: '#57606a' }}>
                      {(f.size / 1024).toFixed(0)} KB
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="gh-detail-sidebar">
          <div className="gh-sidebar-section">
            <div className="gh-sidebar-label">상태</div>
            <select
              className="input input-sm"
              value={selected.status}
              onChange={e => handleStatusChange(selected, e.target.value as MaintenanceStatus)}
              disabled={!canEdit(selected)}
            >
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>

          {/* Reviewers */}
          <div className="gh-sidebar-section">
            <div className="gh-sidebar-label">리뷰어</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {members.length === 0 ? (
                <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>멤버 없음</span>
              ) : (
                members.map(m => (
                  <label key={m.userId} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={reviewerIds.includes(m.userId)}
                      onChange={() => handleReviewerToggle(m.userId)}
                    />
                    <UserCard userId={m.userId} showEmail size="sm" />
                  </label>
                ))
              )}
            </div>
          </div>

          {(isAdmin || selected.createdBy === user?.id) && (
            <div className="gh-sidebar-section">
              <div className="gh-sidebar-label">작업</div>
              <button
                className="btn btn-ghost btn-sm"
                style={{ color: '#ef4444', width: '100%' }}
                onClick={() => handleDelete(selected)}
              >
                이슈 삭제
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );

  /* ────────────────── LIST VIEW ────────────────── */
  return (
    <div className="gh-issues">
      {/* Header */}
      <div className="gh-issues-header">
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b' }}>유지보수 이슈</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setView('new')}>+ 새 이슈</button>
      </div>

      {/* Issue list box */}
      <div className="gh-list-box">
        {/* Tabs */}
        <div className="gh-list-tabs">
          <button
            className={`gh-tab ${tab === 'open' ? 'gh-tab--active' : ''}`}
            onClick={() => setTab('open')}
          >
            ◉ 열린 이슈 {openItems.length}
          </button>
          <button
            className={`gh-tab ${tab === 'closed' ? 'gh-tab--active' : ''}`}
            onClick={() => setTab('closed')}
          >
            <Icon icon="mdi:check-circle-outline" width={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />닫힌 이슈 {closedItems.length}
          </button>

          <div style={{ flex: 1 }} />

          {/* Priority filter */}
          <select
            className="input input-sm"
            style={{ width: 110, fontSize: '0.82rem' }}
            value={filterPriority}
            onChange={e => setFilterPriority(e.target.value)}
          >
            <option value="">전체 우선순위</option>
            {Object.entries(PRIORITY_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>

        {/* Rows */}
        {loading ? (
          <div className="gh-list-empty">불러오는 중...</div>
        ) : visibleItems.length === 0 ? (
          <div className="gh-list-empty">
            {tab === 'open' ? '열린 이슈가 없습니다.' : '닫힌 이슈가 없습니다.'}
          </div>
        ) : (
          visibleItems.map(item => (
            <div key={item.id} className="gh-issue-row" onClick={() => openDetail(item)}>
              <div className="gh-issue-row-icon">
                <StatusIcon status={item.status} />
              </div>
              <div className="gh-issue-row-body">
                <div className="gh-issue-row-title">
                  {item.title}
                  <span
                    className="gh-priority-tag"
                    style={{ background: (PRIORITY_COLORS[(item as any).priority] ?? '#6b7280') + '22', color: PRIORITY_COLORS[(item as any).priority] ?? '#6b7280' }}
                  >
                    {PRIORITY_LABELS[(item as any).priority] ?? ''}
                  </span>
                </div>
                <div className="gh-issue-row-meta">
                  <span>{new Date(item.createdAt).toLocaleDateString('ko-KR')} 등록</span>
                  {(item.comments?.length ?? 0) > 0 && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><Icon icon="mdi:comment-outline" width={13} /> {item.comments.length}</span>
                  )}
                </div>
              </div>
              {/* Quick status buttons */}
              <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexShrink: 0 }}
                onClick={e => e.stopPropagation()}
              >
                {item.status !== 'done' && item.status !== 'cancelled' && (
                  <button
                    className="gh-quick-btn gh-quick-btn--done"
                    title="완료로 표시"
                    onClick={() => handleStatusChange(item, 'done')}
                  >
                    <Icon icon="mdi:check" width={13} style={{ verticalAlign: 'middle' }} /> 완료
                  </button>
                )}
                {(item.status === 'done' || item.status === 'cancelled') && (
                  <button
                    className="gh-quick-btn gh-quick-btn--reopen"
                    title="다시 열기"
                    onClick={() => handleStatusChange(item, 'open')}
                  >
                    ↩ 열기
                  </button>
                )}
                <select
                  className="gh-status-select"
                  value={item.status}
                  onChange={e => handleStatusChange(item, e.target.value as MaintenanceStatus)}
                >
                  {Object.entries(STATUS_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
