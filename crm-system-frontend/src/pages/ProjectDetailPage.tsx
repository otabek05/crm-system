import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProject } from '../store/slices/projectSlice';

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { current: project, loading } = useSelector((s: RootState) => s.projects);

  useEffect(() => {
    if (projectId) dispatch(fetchProject(projectId));
  }, [projectId]);

  if (loading) return <div className="loading">Loading project...</div>;
  if (!project) return <div className="empty-state">Project not found.</div>;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{project.name}</h1>
          {project.description && <p className="page-subtitle">{project.description}</p>}
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <span className={`badge badge--${project.status}`}>{project.status}</span>
            {project.tags.map((t) => <span key={t} className="tag">{t}</span>)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to={`/documents?projectId=${project.id}`} className="btn btn-ghost btn-sm">
            Documents
          </Link>
          <Link to={`/tasks?projectId=${project.id}`} className="btn btn-ghost btn-sm">
            Tasks
          </Link>
          <Link to={`/calendar`} className="btn btn-ghost btn-sm">
            Calendar
          </Link>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="dashboard-section">
          <div className="section-header">
            <h2>Members ({project.members.length})</h2>
          </div>
          <div className="member-list">
            {project.members.map((m) => (
              <div key={m.userId} className="member-item">
                <div className="user-avatar">{m.userId.slice(-2).toUpperCase()}</div>
                <div>
                  <div className="member-id">{m.userId}</div>
                  <span className={`badge badge--${m.role === 'owner' ? 'published' : 'draft'}`}>{m.role}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-header"><h2>Quick Links</h2></div>
          <div className="quick-links">
            <Link to={`/documents?projectId=${project.id}`} className="quick-link-card">
              <span className="quick-link-icon"><Icon icon="mdi:file-document-outline" width={20} /></span>
              <span>View Documents</span>
            </Link>
            <Link to={`/tasks?projectId=${project.id}`} className="quick-link-card">
              <span className="quick-link-icon"><Icon icon="mdi:checkbox-marked-circle-outline" width={20} /></span>
              <span>View Tasks</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
