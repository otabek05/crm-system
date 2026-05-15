import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { projectsApi } from '../../api/projects';
import type { Project } from '../../types';

interface TreeNodeProps {
  project: Project;
  depth?: number;
}

function TreeNode({ project, depth = 0 }: TreeNodeProps) {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [children, setChildren] = useState<Project[]>([]);
  const [open, setOpen] = useState(projectId === project.id);
  const [loaded, setLoaded] = useState(false);

  const isActive = projectId === project.id;

  const toggle = async () => {
    if (!loaded) {
      const data = await projectsApi.children(project.id);
      setChildren(data);
      setLoaded(true);
    }
    navigate(`/workspace/${project.id}`);
    setOpen(o => !o);
  };

  useEffect(() => {
    if (isActive && !loaded) {
      projectsApi.children(project.id).then(data => {
        setChildren(data);
        setLoaded(true);
        if (data.length > 0) setOpen(true);
      });
    }
  }, [isActive]);

  const color = project.color ?? '#3b82f6';
  const icon = project.icon ?? '◈';
  const hasChildren = loaded && children.length > 0;

  return (
    <div className="tree-node" style={{ paddingLeft: depth * 12 }}>
      <button
        className={`tree-project-btn ${isActive ? 'tree-project-btn--active' : ''}`}
        onClick={toggle}
        style={{ '--project-color': color } as any}
      >
        <span className="tree-arrow">
          {hasChildren
            ? <Icon icon={open ? 'mdi:chevron-down' : 'mdi:chevron-right'} width={14} />
            : <span style={{ width: 14, display: 'inline-block' }} />}
        </span>
        <span className="tree-project-icon" style={{ color }}>{icon}</span>
        <span className="tree-project-name">{project.name}</span>
      </button>

      {open && children.length > 0 && (
        <div className="tree-children">
          {children.map(child => (
            <TreeNode key={child.id} project={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  projects: Project[];
}

export function ProjectNavTree({ projects }: Props) {
  return (
    <div className="project-nav-tree">
      {projects.map(p => (
        <TreeNode key={p.id} project={p} />
      ))}
    </div>
  );
}
