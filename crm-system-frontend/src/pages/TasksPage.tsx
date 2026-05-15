import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProjects } from '../store/slices/projectSlice';
import { TaskBoard } from '../components/Task/TaskBoard';
import { Link } from 'react-router-dom';

export function TasksPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { items: projects } = useSelector((s: RootState) => s.projects);
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId') ?? projects[0]?.id ?? '';

  useEffect(() => {
    dispatch(fetchProjects());
  }, []);

  return (
    <div className="page tasks-page">
      <div className="page-header">
        <div>
          <h1>Tasks</h1>
          {projects.length > 0 && (
            <div className="project-tabs">
              {projects.map((p) => (
                <Link
                  key={p.id}
                  to={`/tasks?projectId=${p.id}`}
                  className={`project-tab ${p.id === projectId ? 'project-tab--active' : ''}`}
                >
                  {p.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {!projectId ? (
        <div className="empty-state">Select a project to view its tasks.</div>
      ) : (
        <TaskBoard projectId={projectId} />
      )}
    </div>
  );
}
