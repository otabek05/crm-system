import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProject } from '../store/slices/projectSlice';
import { projectsApi } from '../api/projects';
import type { Project } from '../types';
import { MemberManager } from '../components/Project/MemberManager';
import { DocRenderer } from '../components/Document/DocRenderer';
import { SlashEditor } from '../components/Document/SlashEditor';
import { useRole } from '../hooks/useRole';
import { toast } from 'react-toastify';

const STATUS_KO: Record<string, string> = { active: '활성', archived: '보관됨', deleted: '삭제됨' };

export function ProjectOverviewPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { current: project } = useSelector((s: RootState) => s.projects);
  const { isAdmin } = useRole();
  const [children, setChildren] = useState<Project[]>([]);
  const [editingOverview, setEditingOverview] = useState(false);
  const [overviewDraft, setOverviewDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const reload = () => { if (projectId) dispatch(fetchProject(projectId)); };

  useEffect(() => {
    if (projectId) {
      dispatch(fetchProject(projectId));
      projectsApi.children(projectId).then(setChildren);
    }
  }, [projectId]);

  const handleSaveOverview = async () => {
    if (!projectId) return;
    setSaving(true);
    try {
      await projectsApi.update(projectId, { overview: overviewDraft } as any);
      reload();
      setEditingOverview(false);
      toast.success('개요가 저장되었습니다');
    } catch { toast.error('저장 실패'); }
    finally { setSaving(false); }
  };

  if (!project) return <div className="loading">불러오는 중...</div>;

  return (
    <div className="workspace-section">
      {/* Project header */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.4rem', fontWeight: 800 }}>
          <span style={{ color: project.color ?? '#3b82f6', fontSize: '1.5rem' }}>{project.icon ?? '◈'}</span>
          {project.name}
        </h2>
        {project.description && <p className="page-subtitle" style={{ marginTop: 4 }}>{project.description}</p>}
      </div>

      {/* Quick nav cards */}
      <div className="overview-nav-cards" style={{ marginBottom: 32 }}>
        {[
          { to: 'docs',        label: '문서',    icon: 'mdi:file-document-outline',   desc: '마크다운 문서 관리' },
          { to: 'maintenance', label: '유지보수', icon: 'mdi:wrench-outline',           desc: '이슈 추적 및 관리' },
          { to: 'calendar',    label: '캘린더',  icon: 'mdi:calendar-month-outline',   desc: '일정 및 마감일' },
          { to: 'members',     label: '멤버',    icon: 'mdi:account-group-outline',    desc: `${project.members.length}명` },
        ].map(item => (
          <Link key={item.to} to={item.to} className="overview-nav-card">
            <span className="overview-nav-icon"><Icon icon={item.icon} width={22} /></span>
            <div>
              <div className="overview-nav-label">{item.label}</div>
              <div className="overview-nav-desc">{item.desc}</div>
            </div>
          </Link>
        ))}
      </div>

      {/* Overview markdown */}
      <div className="project-overview-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#374151' }}>프로젝트 개요</h3>
          {isAdmin && !editingOverview && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => { setOverviewDraft((project as any).overview ?? ''); setEditingOverview(true); }}
            >
              <Icon icon="mdi:pencil-outline" width={14} /> 편집
            </button>
          )}
        </div>

        {editingOverview ? (
          <div className="overview-editor">
            <SlashEditor
              value={overviewDraft}
              onChange={setOverviewDraft}
              projectId={projectId}
              placeholder="프로젝트 개요를 마크다운으로 작성하세요... / 를 입력하면 이미지 등을 삽입할 수 있습니다."
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditingOverview(false)}>취소</button>
              <button className="btn btn-primary btn-sm" onClick={handleSaveOverview} disabled={saving}>
                {saving ? '저장 중...' : '저장'}
              </button>
            </div>
          </div>
        ) : (
          <div className="overview-content prose">
            {(project as any).overview ? (
              <DocRenderer content={(project as any).overview} />
            ) : (
              <p
                style={{ color: '#94a3b8', fontStyle: 'italic', cursor: isAdmin ? 'pointer' : 'default' }}
                onClick={() => isAdmin && (setOverviewDraft(''), setEditingOverview(true))}
              >
                {isAdmin ? '클릭하여 프로젝트 개요를 작성하세요...' : '개요가 없습니다.'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Sub-projects */}
      {children.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#374151', marginBottom: 12 }}>
            하위 프로젝트 ({children.length})
          </h3>
          <div className="project-grid">
            {children.map(c => (
              <Link key={c.id} to={`/workspace/${c.id}`} className="project-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: c.color ?? '#3b82f6' }}>{c.icon ?? '◈'}</span>
                  <span className="project-card-title">{c.name}</span>
                </div>
                {c.description && <p className="project-card-desc">{c.description}</p>}
                <span className={`badge badge--${c.status}`}>{STATUS_KO[c.status] ?? c.status}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Members (inline at bottom) */}
      <div style={{ marginTop: 32 }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#374151', marginBottom: 12 }}>멤버</h3>
        <MemberManager project={project} onUpdated={reload} />
      </div>
    </div>
  );
}
