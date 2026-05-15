import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store/store';
import { fetchProject } from '../store/slices/projectSlice';
import { MemberManager } from '../components/Project/MemberManager';

export function ProjectMembersPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { current: project } = useSelector((s: RootState) => s.projects);

  const reload = () => {
    if (projectId) dispatch(fetchProject(projectId));
  };

  useEffect(() => {
    if (projectId) dispatch(fetchProject(projectId));
  }, [projectId]);

  if (!project) return <div className="loading">불러오는 중...</div>;

  return (
    <div className="workspace-section">
      <div className="workspace-section-header">
        <h2>멤버</h2>
      </div>
      <MemberManager project={project} onUpdated={reload} />
    </div>
  );
}
