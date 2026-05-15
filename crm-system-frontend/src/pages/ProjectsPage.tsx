import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProjects, createProject } from '../store/slices/projectSlice';
import { toast } from 'react-toastify';

interface CreateForm {
  name: string;
  description: string;
  isPublic: boolean;
}

export function ProjectsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { items: projects, loading } = useSelector((s: RootState) => s.projects);
  const [showCreate, setShowCreate] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateForm>();

  useEffect(() => {
    dispatch(fetchProjects());
  }, []);

  const onSubmit = async (data: CreateForm) => {
    const result = await dispatch(createProject(data));
    if (result.type === 'projects/create/fulfilled') {
      toast.success('Project created!');
      setShowCreate(false);
      reset();
    } else {
      toast.error('Failed to create project');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Projects</h1>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          + New Project
        </button>
      </div>

      {showCreate && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <h2 className="modal-title">Create Project</h2>
            <form onSubmit={handleSubmit(onSubmit)} className="modal-form">
              <div className="field">
                <label>Project Name</label>
                <input
                  className="input"
                  {...register('name', { required: 'Name is required' })}
                  placeholder="My Project"
                />
                {errors.name && <span className="field-error">{errors.name.message}</span>}
              </div>
              <div className="field">
                <label>Description</label>
                <textarea className="input" {...register('description')} rows={3} placeholder="Optional description..." />
              </div>
              <label className="checkbox-label">
                <input type="checkbox" {...register('isPublic')} />
                Public project
              </label>
              <div className="modal-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="loading">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="empty-state">
          <p>No projects yet. Create your first project to get started.</p>
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="project-card">
              <h3 className="project-card-title">{p.name}</h3>
              {p.description && <p className="project-card-desc">{p.description}</p>}
              <div className="project-card-meta">
                <span className={`badge badge--${p.status}`}>{p.status}</span>
                <span className="project-member-count">{p.members.length} members</span>
              </div>
              {p.tags.length > 0 && (
                <div className="project-tags">
                  {p.tags.map((t) => <span key={t} className="tag">{t}</span>)}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
