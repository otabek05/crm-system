import { useParams } from 'react-router-dom';
import { TaskBoard } from '../components/Task/TaskBoard';

export function ProjectTasksPage() {
  const { projectId } = useParams<{ projectId: string }>();
  if (!projectId) return null;
  return <TaskBoard projectId={projectId} />;
}
