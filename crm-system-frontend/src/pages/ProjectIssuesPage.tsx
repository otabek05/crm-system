import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { issuesApi } from '../api/issues';
import { useAuth } from '../hooks/useAuth';
import { useRole } from '../hooks/useRole';
import { preloadUsers } from '../hooks/useUserCache';
import { toast } from 'react-toastify';
import type { Issue, IssueStatus, TaskPriority, IssueReviewStatus } from '../types';

const STATUS_LABELS: Record<IssueStatus, string> = {
  open: '열림',
  'in-progress': '진행 중',
  resolved: '해결됨',
  closed: '닫힘',
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: '낮음',
  medium: '보통',
  high: '높음',
  critical: '긴급',
};

const REVIEW_LABELS: Record<IssueReviewStatus, string> = {
  pending: '검토 대기',
  approved: '승인됨',
  'changes-requested': '수정 요청',
};

const STATUS_COLORS: Record<IssueStatus, string> = {
  open: '#ef4444',
  'in-progress': '#3b82f6',
  resolved: '#10b981',
  closed: '#6b7280',
};

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: '#10b981',
  medium: '#f59e0b',
  high: '#ef4444',
  critical: '#7c3aed',
};

const REVIEW_COLORS: Record<IssueReviewStatus, string> = {
  pending: '#d97706',
  approved: '#10b981',
  'changes-requested': '#ef4444',
};

export function ProjectIssuesPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin } = useRole();

  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', priority: 'medium' as TaskPriority });

  const load = async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const data = await issuesApi.list(projectId, filterStatus || undefined);
      setIssues(data);
      const reviewerIds = data.map(i => i.reviewedBy).filter(Boolean) as string[];
      if (reviewerIds.length) preloadUsers(reviewerIds);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [projectId, filterStatus]);

  const handleCreate = async () => {
    if (!form.title.trim() || !projectId) return;
    try {
      await issuesApi.create({ ...form, projectId });
      toast.success('이슈가 생성되었습니다');
      setShowCreate(false);
      setForm({ title: '', description: '', priority: 'medium' });
      load();
    } catch { toast.error('이슈 생성에 실패했습니다'); }
  };

  const handleStatusChange = async (issue: Issue, status: IssueStatus, e: React.ChangeEvent<HTMLSelectElement>) => {
    e.stopPropagation();
    try {
      const updated = await issuesApi.update(issue.id, { status });
      setIssues(prev => prev.map(i => i.id === updated.id ? updated : i));
    } catch { toast.error('변경 실패'); }
  };

  const handleDelete = async (issue: Issue, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`"${issue.title}" 이슈를 삭제하시겠습니까?`)) return;
    try {
      await issuesApi.delete(issue.id);
      toast.success('삭제되었습니다');
      setIssues(prev => prev.filter(i => i.id !== issue.id));
    } catch { toast.error('삭제 실패'); }
  };

  const openCount = issues.filter(i => i.status === 'open' || i.status === 'in-progress').length;
  const closedCount = issues.filter(i => i.status === 'resolved' || i.status === 'closed').length;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>이슈 관리</h1>
          <p className="page-subtitle">
            <span style={{ color: '#ef4444', fontWeight: 600 }}>{openCount}개 열린 이슈</span>
            &nbsp;·&nbsp;
            <span style={{ color: '#64748b' }}>{closedCount}개 닫힌 이슈</span>
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>+ 새 이슈</button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {(['', 'open', 'in-progress', 'resolved', 'closed'] as const).map(s => (
          <button
            key={s}
            className={`btn btn-sm ${filterStatus === s ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setFilterStatus(s)}
          >
            {s === '' ? '전체' : STATUS_LABELS[s as IssueStatus]}
          </button>
        ))}
      </div>

      {/* Issue list */}
      {loading ? (
        <div className="loading">불러오는 중...</div>
      ) : issues.length === 0 ? (
        <div className="empty-state">
          <p>이슈가 없습니다.</p>
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>첫 이슈 만들기</button>
        </div>
      ) : (
        <div className="issue-list">
          {issues.map(issue => (
            <div
              key={issue.id}
              className="issue-row"
              style={{ cursor: 'pointer' }}
              onClick={() => navigate(`/workspace/${projectId}/issues/${issue.id}`)}
            >
              <div className="issue-row-left">
                <span
                  className="issue-status-dot"
                  style={{ background: STATUS_COLORS[issue.status] }}
                  title={STATUS_LABELS[issue.status]}
                />
                <div>
                  <div className="issue-row-title">{issue.title}</div>
                  <div className="issue-row-meta">
                    <span
                      className="priority-badge"
                      style={{ background: PRIORITY_COLORS[issue.priority] + '22', color: PRIORITY_COLORS[issue.priority] }}
                    >
                      {PRIORITY_LABELS[issue.priority]}
                    </span>
                    {issue.reviewStatus && (
                      <span
                        className="priority-badge"
                        style={{
                          background: REVIEW_COLORS[issue.reviewStatus] + '22',
                          color: REVIEW_COLORS[issue.reviewStatus],
                        }}
                      >
                        {REVIEW_LABELS[issue.reviewStatus]}
                      </span>
                    )}
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                      댓글 {issue.comments?.length ?? 0}개
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <select
                  className="input input-sm"
                  style={{ width: 110 }}
                  value={issue.status}
                  onClick={e => e.stopPropagation()}
                  onChange={e => handleStatusChange(issue, e.target.value as IssueStatus, e)}
                >
                  {Object.entries(STATUS_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
                {(isAdmin || issue.createdBy === user?.id) && (
                  <button
                    className="btn-icon"
                    style={{ color: '#ef4444', fontSize: '0.85rem' }}
                    onClick={e => handleDelete(issue, e)}
                    title="삭제"
                  >
                    
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <h2 className="modal-title">새 이슈 만들기</h2>
            <div className="modal-form">
              <div className="field">
                <label>제목 *</label>
                <input
                  className="input"
                  placeholder="이슈 제목을 입력하세요"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div className="field">
                <label>설명</label>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="이슈에 대한 자세한 설명..."
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className="field">
                <label>우선순위</label>
                <select
                  className="input"
                  value={form.priority}
                  onChange={e => setForm(f => ({ ...f, priority: e.target.value as TaskPriority }))}
                >
                  <option value="low">낮음</option>
                  <option value="medium">보통</option>
                  <option value="high">높음</option>
                  <option value="critical">긴급</option>
                </select>
              </div>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>취소</button>
                <button className="btn btn-primary" onClick={handleCreate} disabled={!form.title.trim()}>만들기</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
