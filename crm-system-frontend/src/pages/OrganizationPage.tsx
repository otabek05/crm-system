import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProjects } from '../store/slices/projectSlice';
import { orgApi, type Organization } from '../api/org';
import { useRole } from '../hooks/useRole';
import { toast } from 'react-toastify';

const STATUS_KO: Record<string, string> = { active: '활성', archived: '보관됨', deleted: '삭제됨' };

export function OrganizationPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { items: projects, loading } = useSelector((s: RootState) => s.projects);
  const { isAdmin } = useRole();

  const [org, setOrg] = useState<Organization | null>(null);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  useEffect(() => {
    dispatch(fetchProjects());
    orgApi.get().then(setOrg).catch(() => {});
  }, []);

  const handleSaveOrg = async () => {
    try {
      const updated = await orgApi.update({ name: editName, description: editDesc });
      setOrg(updated);
      setEditing(false);
      toast.success('조직 정보가 업데이트되었습니다');
    } catch { toast.error('업데이트 실패'); }
  };

  return (
    <div className="org-page">
      {/* Org header */}
      <div className="org-header">
        <div className="org-logo" style={{ background: org?.color ?? '#3b82f6' }}>
          {org?.name?.[0]?.toUpperCase() ?? '◈'}
        </div>
        <div className="org-info">
          {editing ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input
                className="input"
                value={editName}
                onChange={e => setEditName(e.target.value)}
                placeholder="조직 이름"
                style={{ fontSize: '1.4rem', fontWeight: 700 }}
              />
              <input
                className="input"
                value={editDesc}
                onChange={e => setEditDesc(e.target.value)}
                placeholder="조직 설명"
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-primary btn-sm" onClick={handleSaveOrg}>저장</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>취소</button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="org-name">{org?.name ?? '조직'}</h1>
              {org?.description && <p className="org-desc">{org.description}</p>}
              {isAdmin && (
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: 6 }}
                  onClick={() => { setEditName(org?.name ?? ''); setEditDesc(org?.description ?? ''); setEditing(true); }}
                >
                  <Icon icon="mdi:pencil-outline" width={14} /> 조직 정보 편집
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="org-stats">
        <div className="org-stat">
          <div className="org-stat-value">{projects.length}</div>
          <div className="org-stat-label">프로젝트</div>
        </div>
        <div className="org-stat">
          <div className="org-stat-value">{projects.filter(p => p.status === 'active').length}</div>
          <div className="org-stat-label">활성 프로젝트</div>
        </div>
        <div className="org-stat">
          <div className="org-stat-value">{projects.reduce((a, p) => a + p.members.length, 0)}</div>
          <div className="org-stat-label">전체 멤버 수</div>
        </div>
      </div>

      {/* Projects */}
      <div className="org-section">
        <div className="org-section-header">
          <h2>프로젝트</h2>
          {isAdmin && <Link to="/workspace" className="btn btn-primary btn-sm">+ 새 프로젝트</Link>}
        </div>

        {loading ? (
          <div className="loading">불러오는 중...</div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <p>아직 프로젝트가 없습니다.</p>
            <Link to="/workspace" className="btn btn-primary">프로젝트 만들기</Link>
          </div>
        ) : (
          <div className="org-projects-grid">
            {projects.map(p => (
              <Link key={p.id} to={`/workspace/${p.id}`} className="org-project-card">
                <div className="org-project-card-top">
                  <span className="org-project-icon" style={{ color: p.color ?? '#3b82f6' }}>
                    {p.icon ?? '◈'}
                  </span>
                  <span className={`badge badge--${p.status}`}>{STATUS_KO[p.status] ?? p.status}</span>
                </div>
                <h3 className="org-project-name">{p.name}</h3>
                {p.description && <p className="org-project-desc">{p.description}</p>}
                <div className="org-project-footer">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Icon icon="mdi:account-group-outline" width={14} /> {p.members.length}명</span>
                  <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>
                    {new Date(p.createdAt).toLocaleDateString('ko-KR')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
