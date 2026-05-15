import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProjects } from '../store/slices/projectSlice';
import { useAuth } from '../hooks/useAuth';

const STATUS_KO: Record<string, string> = {
  active: '활성',
  archived: '보관됨',
  deleted: '삭제됨',
};

export function DashboardPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const { items: projects, loading } = useSelector((s: RootState) => s.projects);

  useEffect(() => {
    dispatch(fetchProjects());
  }, []);

  return (
    <div className="page dashboard-page">
      <div className="page-header">
        <h1>안녕하세요, {user?.name}님</h1>
        <p className="page-subtitle">워크스페이스 현황을 확인하세요</p>
      </div>

      <div className="dashboard-grid">
        <section className="dashboard-section">
          <div className="section-header">
            <h2>내 프로젝트</h2>
            <Link to="/workspace" className="btn btn-ghost btn-sm">전체 보기 →</Link>
          </div>
          {loading ? (
            <div className="loading">불러오는 중...</div>
          ) : projects.length === 0 ? (
            <div className="empty-state">
              <p>아직 프로젝트가 없습니다.</p>
              <Link to="/workspace" className="btn btn-primary">프로젝트 만들기</Link>
            </div>
          ) : (
            <div className="project-grid">
              {projects.slice(0, 6).map((p) => (
                <Link key={p.id} to={`/workspace/${p.id}`} className="project-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ color: p.color ?? '#3b82f6' }}>{p.icon ?? '◈'}</span>
                    <h3 className="project-card-title">{p.name}</h3>
                  </div>
                  {p.description && <p className="project-card-desc">{p.description}</p>}
                  <div className="project-card-meta">
                    <span className={`badge badge--${p.status}`}>{STATUS_KO[p.status] ?? p.status}</span>
                    <span className="project-member-count">멤버 {p.members.length}명</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="dashboard-section">
          <div className="section-header">
            <h2>빠른 이동</h2>
          </div>
          <div className="quick-links">
            <Link to="/workspace" className="quick-link-card">
              <span className="quick-link-icon">◈</span>
              <span>프로젝트</span>
            </Link>
            <Link to="/calendar" className="quick-link-card">
              <span className="quick-link-icon">◷</span>
              <span>캘린더</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
