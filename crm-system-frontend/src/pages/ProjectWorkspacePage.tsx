import { useEffect, useState } from 'react';
import { useParams, Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { Icon } from '@iconify/react';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProjects, fetchProject, createProject } from '../store/slices/projectSlice';
import { useRole } from '../hooks/useRole';
import { toast } from 'react-toastify';

interface CreateForm {
  name: string;
  description: string;
  parentId: string;
  color: string;
  icon: string;
}

const ICONS = ['◈', '◉', '◎', '⬡', '⬢', '◆', '◇', '▣', '⊞', '⊟'];
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

const PROJECT_TABS = [
  { key: '',            label: '개요',    icon: 'mdi:home-outline' },
  { key: 'tasks',       label: '업무',    icon: 'mdi:checkbox-marked-circle-outline' },
  { key: 'docs',        label: '문서',    icon: 'mdi:file-document-outline' },
  { key: 'maintenance', label: '유지보수', icon: 'mdi:wrench-outline' },
  { key: 'calendar',    label: '캘린더',   icon: 'mdi:calendar-month-outline' },
  { key: 'members',     label: '멤버',    icon: 'mdi:account-group-outline' },
];

export function ProjectWorkspacePage() {
  const dispatch = useDispatch<AppDispatch>();
  const { projectId } = useParams<{ projectId: string }>();
  const { items: allProjects, current: currentProject } = useSelector((s: RootState) => s.projects);
  const { isAdmin } = useRole();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const [createParentId, setCreateParentId] = useState('');

  const rootProjects = allProjects.filter(p => !p.parentId);
  const activeProject = allProjects.find(p => p.id === projectId) ?? currentProject;

  const { register, handleSubmit, reset, setValue, watch } = useForm<CreateForm>({
    defaultValues: { color: '#3b82f6', icon: '◈' },
  });
  const selectedColor = watch('color');
  const selectedIcon = watch('icon');

  useEffect(() => { dispatch(fetchProjects()); }, []);
  useEffect(() => { if (projectId) dispatch(fetchProject(projectId)); }, [projectId]);

  const onSubmit = async (data: CreateForm) => {
    const result = await dispatch(createProject({
      name: data.name,
      description: data.description,
      parentId: data.parentId || undefined,
      color: data.color,
      icon: data.icon,
    }));
    if (result.type === 'projects/create/fulfilled') {
      toast.success('프로젝트가 생성되었습니다');
      setShowCreate(false);
      reset();
      dispatch(fetchProjects());
    } else {
      toast.error('프로젝트 생성 실패');
    }
  };

  const openCreate = (parentId = '') => {
    setCreateParentId(parentId);
    setValue('parentId', parentId);
    setShowCreate(true);
  };

  return (
    <div className="workspace-layout">
      {/* ── Top project tab bar (only when a project is selected) ── */}
      {projectId && (
        <div className="proj-topbar">
          <div className="proj-topbar-info">
            {activeProject && (
              <>
                <span className="proj-topbar-icon" style={{ color: activeProject.color ?? '#3b82f6' }}>
                  {activeProject.icon ?? '◈'}
                </span>
                <span className="proj-topbar-name">{activeProject.name}</span>
                <span className="proj-topbar-sep" />
              </>
            )}
          </div>
          <nav className="proj-tabs">
            {PROJECT_TABS.map(tab => (
              <NavLink
                key={tab.key}
                to={`/workspace/${projectId}${tab.key ? `/${tab.key}` : ''}`}
                end={tab.key === ''}
                className={({ isActive }) => `proj-tab ${isActive ? 'proj-tab--active' : ''}`}
              >
                <Icon icon={tab.icon} width={15} />
                <span>{tab.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="proj-topbar-actions">
            {isAdmin && (
              <button className="btn btn-ghost btn-sm" onClick={() => openCreate(projectId)} title="하위 프로젝트 추가">
                <Icon icon="mdi:plus" width={16} />
                하위 프로젝트
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Main content ── */}
      <div className="workspace-main">
        {!projectId ? (
          <div className="workspace-welcome">
            <div className="project-cards-header">
              <h2>프로젝트</h2>
              {isAdmin && (
                <button className="btn btn-primary btn-sm" onClick={() => openCreate()}>
                  <Icon icon="mdi:plus" width={16} />
                  새 프로젝트
                </button>
              )}
            </div>

            {rootProjects.length === 0 ? (
              <div className="project-cards-empty">
                <Icon icon="mdi:folder-open-outline" width={56} />
                <p>프로젝트가 없습니다</p>
                {isAdmin && (
                  <button className="btn btn-primary" onClick={() => openCreate()}>
                    <Icon icon="mdi:plus" width={18} />
                    첫 프로젝트 만들기
                  </button>
                )}
              </div>
            ) : (
              <div className="project-cards-grid">
                {rootProjects.map(p => (
                  <button
                    key={p.id}
                    className="project-card"
                    onClick={() => navigate(`/workspace/${p.id}`)}
                  >
                    <div className="project-card-icon" style={{ background: (p.color ?? '#3b82f6') + '22', color: p.color ?? '#3b82f6' }}>
                      {p.icon ?? '◈'}
                    </div>
                    <div className="project-card-body">
                      <div className="project-card-name">{p.name}</div>
                      {p.description && <div className="project-card-desc">{p.description}</div>}
                    </div>
                    <Icon icon="mdi:chevron-right" width={18} className="project-card-arrow" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <Outlet />
        )}
      </div>

      {/* ── Create project modal ── */}
      {showCreate && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">
                {createParentId ? '새 하위 프로젝트' : '새 프로젝트'}
              </h2>
              <button className="modal-close" onClick={() => setShowCreate(false)}>
                <Icon icon="mdi:close" width={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit(onSubmit)} className="modal-form">
              <div className="field">
                <label>이름</label>
                <input className="input" {...register('name', { required: true })} placeholder="예: 웹 프론트엔드" />
              </div>
              <div className="field">
                <label>설명</label>
                <textarea className="input" {...register('description')} rows={2} placeholder="선택사항..." />
              </div>

              <div className="field">
                <label>아이콘</label>
                <div className="icon-picker">
                  {ICONS.map(ic => (
                    <button
                      key={ic}
                      type="button"
                      className={`icon-btn ${selectedIcon === ic ? 'icon-btn--active' : ''}`}
                      onClick={() => setValue('icon', ic)}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>색상</label>
                <div className="color-picker">
                  {COLORS.map(col => (
                    <button
                      key={col}
                      type="button"
                      className={`color-btn ${selectedColor === col ? 'color-btn--active' : ''}`}
                      style={{ background: col }}
                      onClick={() => setValue('color', col)}
                    />
                  ))}
                </div>
              </div>

              <input type="hidden" {...register('parentId')} />
              <input type="hidden" {...register('color')} />
              <input type="hidden" {...register('icon')} />

              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>취소</button>
                <button type="submit" className="btn btn-primary">만들기</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
