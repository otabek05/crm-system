import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { issuesApi } from '../api/issues';
import { useAuth } from '../hooks/useAuth';
import { useRole } from '../hooks/useRole';
import { useUser, preloadUsers } from '../hooks/useUserCache';
import { api } from '../api/client';
import { toast } from 'react-toastify';
import type { Issue, IssueStatus, TaskPriority, IssueReviewStatus, User } from '../types';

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

function UserName({ userId }: { userId: string }) {
  const u = useUser(userId);
  return <>{u?.name ?? '...'}</>;
}

export function ProjectIssueDetailPage() {
  const { projectId, issueId } = useParams<{ projectId: string; issueId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin } = useRole();

  const [issue, setIssue] = useState<Issue | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  // Reviewer assignment
  const [showAssignReviewer, setShowAssignReviewer] = useState(false);
  const [reviewerQuery, setReviewerQuery] = useState('');
  const [reviewerResults, setReviewerResults] = useState<User[]>([]);

  // Review submission
  const [showReviewInput, setShowReviewInput] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const load = async () => {
    if (!issueId) return;
    setLoading(true);
    try {
      const data = await issuesApi.get(issueId);
      setIssue(data);
      if (data.reviewedBy) preloadUsers([data.reviewedBy]);
      if (data.createdBy) preloadUsers([data.createdBy]);
    } catch {
      toast.error('이슈를 불러올 수 없습니다');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [issueId]);

  const handleStatusChange = async (status: IssueStatus) => {
    if (!issue) return;
    try {
      const updated = await issuesApi.update(issue.id, { status });
      setIssue(updated);
    } catch { toast.error('상태 변경 실패'); }
  };

  const handleAddComment = async () => {
    if (!issue || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      await issuesApi.addComment(issue.id, commentText.trim());
      setCommentText('');
      const updated = await issuesApi.get(issue.id);
      setIssue(updated);
    } catch { toast.error('댓글 추가 실패'); }
    finally { setSubmittingComment(false); }
  };

  const handleDelete = async () => {
    if (!issue || !confirm(`"${issue.title}" 이슈를 삭제하시겠습니까?`)) return;
    try {
      await issuesApi.delete(issue.id);
      toast.success('삭제되었습니다');
      navigate(`/workspace/${projectId}/issues`);
    } catch { toast.error('삭제 실패'); }
  };

  const searchReviewers = async (q: string) => {
    setReviewerQuery(q);
    if (q.length < 1) { setReviewerResults([]); return; }
    try {
      const res = await api.get<{ data: User[] }>(`/users/search?q=${encodeURIComponent(q)}`);
      setReviewerResults(res.data.data ?? []);
    } catch { setReviewerResults([]); }
  };

  const handleAssignReviewer = async (reviewerId: string) => {
    if (!issue) return;
    try {
      const updated = await issuesApi.requestReview(issue.id, reviewerId);
      setIssue(updated);
      toast.success('검토 요청이 완료되었습니다');
      setShowAssignReviewer(false);
      setReviewerQuery('');
      setReviewerResults([]);
    } catch { toast.error('검토 요청 실패'); }
  };

  const handleSubmitReview = async (action: 'approve' | 'request-changes') => {
    if (!issue) return;
    setSubmittingReview(true);
    try {
      const updated = await issuesApi.submitReview(issue.id, action, reviewNote || undefined);
      setIssue(updated);
      setShowReviewInput(false);
      setReviewNote('');
      toast.success(action === 'approve' ? '승인되었습니다' : '수정을 요청했습니다');
    } catch { toast.error('검토 제출 실패'); }
    finally { setSubmittingReview(false); }
  };

  if (loading) return <div className="loading" style={{ padding: 40 }}>불러오는 중...</div>;
  if (!issue) return <div className="empty-state" style={{ padding: 40 }}>이슈를 찾을 수 없습니다.</div>;

  const isReviewer = issue.reviewedBy === user?.id;
  const canAssignReviewer =
    (isAdmin || issue.createdBy === user?.id) &&
    issue.status !== 'resolved' &&
    issue.status !== 'closed';

  return (
    <div className="page" style={{ maxWidth: 860, margin: '0 auto' }}>
      {/* Back link */}
      <button
        className="btn btn-ghost btn-sm"
        style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 4 }}
        onClick={() => navigate(`/workspace/${projectId}/issues`)}
      >
        <Icon icon="mdi:arrow-left" width={16} />
        이슈 목록
      </button>

      {/* Title row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 20 }}>
        <span style={{
          marginTop: 5, width: 12, height: 12, borderRadius: '50%', flexShrink: 0,
          background: STATUS_COLORS[issue.status],
        }} />
        <h1 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.3, flex: 1 }}>
          {issue.title}
        </h1>
        {(isAdmin || issue.createdBy === user?.id) && (
          <button className="btn btn-danger btn-sm" style={{ flexShrink: 0 }} onClick={handleDelete}>
            <Icon icon="mdi:delete-outline" width={15} /> 삭제
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 240px', gap: 28, alignItems: 'start' }}>
        {/* ── Main column ── */}
        <div>
          {/* Description */}
          {issue.description ? (
            <div style={{
              padding: '16px 18px', border: '1px solid #e2e8f0', borderRadius: 8,
              fontSize: '0.9rem', color: '#374151', lineHeight: 1.7, marginBottom: 24,
              background: '#fff',
            }}>
              {issue.description}
            </div>
          ) : (
            <div style={{ color: '#94a3b8', fontSize: '0.85rem', marginBottom: 24, fontStyle: 'italic' }}>
              설명 없음
            </div>
          )}

          {/* ── Review Banner ── */}
          {issue.reviewedBy && issue.reviewStatus === 'pending' && (
            <div className="task-review-banner" style={{ marginBottom: 20 }}>
              <div className="task-review-banner-info">
                <Icon icon="mdi:eye-outline" width={18} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>검토 대기 중</div>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    검토자: <UserName userId={issue.reviewedBy} />
                  </div>
                </div>
              </div>
              {isReviewer && (
                <div className="task-review-actions">
                  {showReviewInput ? (
                    <div className="task-review-input-row">
                      <input
                        className="input"
                        placeholder="코멘트 (선택)"
                        value={reviewNote}
                        onChange={e => setReviewNote(e.target.value)}
                        style={{ flex: 1, fontSize: '0.82rem' }}
                        autoFocus
                      />
                      <button
                        className="btn btn-sm btn-primary"
                        disabled={submittingReview}
                        onClick={() => handleSubmitReview('approve')}
                      >
                        <Icon icon="mdi:check" width={14} /> 승인
                      </button>
                      <button
                        className="btn btn-sm"
                        style={{ background: '#fef2f2', color: '#ef4444' }}
                        disabled={submittingReview}
                        onClick={() => handleSubmitReview('request-changes')}
                      >
                        <Icon icon="mdi:refresh" width={14} /> 수정 요청
                      </button>
                      <button className="btn btn-sm btn-ghost" onClick={() => setShowReviewInput(false)}>취소</button>
                    </div>
                  ) : (
                    <button className="btn btn-sm btn-ghost" onClick={() => setShowReviewInput(true)}>
                      <Icon icon="mdi:comment-check-outline" width={15} /> 검토하기
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Review result */}
          {issue.reviewStatus && issue.reviewStatus !== 'pending' && (
            <div
              className={`task-review-record task-review-record--${issue.reviewStatus === 'approved' ? 'approved' : 'changes_requested'}`}
              style={{ marginBottom: 20 }}
            >
              <Icon
                icon={issue.reviewStatus === 'approved' ? 'mdi:check-circle' : 'mdi:refresh-circle'}
                width={16}
              />
              <span style={{ fontSize: '0.85rem' }}>
                {REVIEW_LABELS[issue.reviewStatus]}
                {issue.reviewNote && ` — ${issue.reviewNote}`}
              </span>
              {issue.reviewedBy && (
                <span style={{ fontSize: '0.8rem', color: '#64748b', marginLeft: 'auto' }}>
                  <UserName userId={issue.reviewedBy} />
                </span>
              )}
            </div>
          )}

          {/* Comments */}
          <div className="comments-section">
            <h3 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#1e293b', marginBottom: 14 }}>
              댓글 {issue.comments?.length ? `(${issue.comments.length})` : ''}
            </h3>
            {(issue.comments ?? []).length === 0 && (
              <p style={{ fontSize: '0.85rem', color: '#94a3b8', marginBottom: 16 }}>아직 댓글이 없습니다.</p>
            )}
            <div className="comments-list" style={{ marginBottom: 16 }}>
              {(issue.comments ?? []).map(c => (
                <div key={c.id} className="comment-item">
                  <div className="comment-avatar">{c.userId.slice(-2).toUpperCase()}</div>
                  <div className="comment-body">
                    <div className="comment-text">{c.text}</div>
                    <div className="comment-time">{new Date(c.createdAt).toLocaleString('ko-KR')}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="comment-input-row">
              <textarea
                className="input input-sm"
                rows={3}
                placeholder="댓글을 입력하세요..."
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
              />
              <button
                className="btn btn-primary btn-sm"
                disabled={submittingComment || !commentText.trim()}
                onClick={handleAddComment}
              >
                등록
              </button>
            </div>
          </div>
        </div>

        {/* ── Sidebar ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Status */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '12px 14px', background: '#fff' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>상태</div>
            <select
              style={{
                width: '100%',
                border: `1px solid ${STATUS_COLORS[issue.status]}44`,
                background: STATUS_COLORS[issue.status] + '18',
                color: STATUS_COLORS[issue.status],
                fontSize: '0.82rem', fontWeight: 700,
                padding: '5px 10px', borderRadius: 20, outline: 'none', cursor: 'pointer',
              }}
              value={issue.status}
              onChange={e => handleStatusChange(e.target.value as IssueStatus)}
            >
              {Object.entries(STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>

          {/* Priority */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '12px 14px', background: '#fff' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>우선순위</div>
            <span style={{
              display: 'inline-block',
              fontSize: '0.82rem', fontWeight: 600, padding: '4px 10px', borderRadius: 20,
              background: PRIORITY_COLORS[issue.priority] + '22',
              color: PRIORITY_COLORS[issue.priority],
            }}>
              {PRIORITY_LABELS[issue.priority]}
            </span>
          </div>

          {/* Reviewer */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '12px 14px', background: '#fff' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>검토자</div>

            {issue.reviewedBy ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{
                  width: 28, height: 28, borderRadius: '50%', background: '#3b82f6',
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '0.65rem', fontWeight: 700, flexShrink: 0,
                }}>
                  <Icon icon="mdi:account" width={14} />
                </span>
                <div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#1e293b' }}>
                    <UserName userId={issue.reviewedBy} />
                  </div>
                  {issue.reviewStatus && (
                    <div style={{ fontSize: '0.75rem', color: REVIEW_COLORS[issue.reviewStatus], fontWeight: 600 }}>
                      {REVIEW_LABELS[issue.reviewStatus]}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: 8 }}>지정 없음</p>
            )}

            {canAssignReviewer && !showAssignReviewer && (
              <button
                className="btn btn-ghost btn-sm"
                style={{ width: '100%', fontSize: '0.78rem' }}
                onClick={() => setShowAssignReviewer(true)}
              >
                <Icon icon="mdi:eye-plus-outline" width={14} />
                {issue.reviewedBy ? '검토자 변경' : '검토 요청'}
              </button>
            )}

            {showAssignReviewer && (
              <div>
                <input
                  className="input input-sm"
                  placeholder="이름 또는 이메일..."
                  value={reviewerQuery}
                  onChange={e => searchReviewers(e.target.value)}
                  autoFocus
                  style={{ marginBottom: 4 }}
                />
                {reviewerResults.length > 0 && (
                  <div style={{
                    border: '1px solid #e2e8f0', borderRadius: 6,
                    maxHeight: 150, overflowY: 'auto', background: '#fff',
                  }}>
                    {reviewerResults.map(u => (
                      <button
                        key={u.id}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8,
                          width: '100%', padding: '6px 10px', textAlign: 'left',
                          background: 'none', border: 'none', cursor: 'pointer',
                          fontSize: '0.82rem', color: '#1e293b',
                        }}
                        onMouseOver={e => (e.currentTarget.style.background = '#f1f5f9')}
                        onMouseOut={e => (e.currentTarget.style.background = 'none')}
                        onClick={() => handleAssignReviewer(u.id)}
                      >
                        <span style={{
                          width: 22, height: 22, borderRadius: '50%', background: '#64748b',
                          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '0.6rem', fontWeight: 700, flexShrink: 0,
                        }}>
                          {u.name.slice(0, 2)}
                        </span>
                        <span>{u.name}</span>
                        <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>{u.email}</span>
                      </button>
                    ))}
                  </div>
                )}
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: 4, fontSize: '0.75rem' }}
                  onClick={() => { setShowAssignReviewer(false); setReviewerQuery(''); setReviewerResults([]); }}
                >
                  취소
                </button>
              </div>
            )}
          </div>

          {/* Meta */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: '12px 14px', background: '#fff' }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>정보</div>
            <div style={{ fontSize: '0.8rem', color: '#374151', lineHeight: 2 }}>
              <div>생성일: {new Date(issue.createdAt).toLocaleDateString('ko-KR')}</div>
              <div>수정일: {new Date(issue.updatedAt).toLocaleDateString('ko-KR')}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
