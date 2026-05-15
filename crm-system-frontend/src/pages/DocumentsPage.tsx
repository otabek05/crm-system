import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import type { RootState, AppDispatch } from '../store/store';
import { fetchDocuments, createDocument } from '../store/slices/documentSlice';
import { fetchProjects } from '../store/slices/projectSlice';
import { toast } from 'react-toastify';

export function DocumentsPage() {
  const dispatch = useDispatch<AppDispatch>();
  const { items: docs, loading } = useSelector((s: RootState) => s.documents);
  const { items: projects } = useSelector((s: RootState) => s.projects);
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId') ?? projects[0]?.id ?? '';
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');

  useEffect(() => {
    dispatch(fetchProjects());
  }, []);

  useEffect(() => {
    if (projectId) dispatch(fetchDocuments(projectId));
  }, [projectId]);

  const handleCreate = async () => {
    if (!newTitle.trim() || !projectId) return;
    const result = await dispatch(createDocument({ title: newTitle, projectId }));
    if (result.type === 'documents/create/fulfilled') {
      toast.success('Document created!');
      setShowCreate(false);
      setNewTitle('');
    } else {
      toast.error('Failed to create document');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Documents</h1>
          {projects.length > 0 && (
            <div className="project-tabs">
              {projects.map((p) => (
                <Link
                  key={p.id}
                  to={`/documents?projectId=${p.id}`}
                  className={`project-tab ${p.id === projectId ? 'project-tab--active' : ''}`}
                >
                  {p.name}
                </Link>
              ))}
            </div>
          )}
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)} disabled={!projectId}>
          + New Document
        </button>
      </div>

      {showCreate && (
        <div className="create-inline">
          <input
            autoFocus
            className="input"
            placeholder="Document title..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') setShowCreate(false); }}
          />
          <button className="btn btn-primary btn-sm" onClick={handleCreate}>Create</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}>Cancel</button>
        </div>
      )}

      {loading ? (
        <div className="loading">Loading documents...</div>
      ) : !projectId ? (
        <div className="empty-state">Select or create a project first.</div>
      ) : docs.length === 0 ? (
        <div className="empty-state">No documents yet. Create your first document.</div>
      ) : (
        <div className="doc-list">
          {docs.map((doc) => (
            <Link key={doc.id} to={`/documents/${doc.id}`} className="doc-list-item">
              <div className="doc-list-title">{doc.title}</div>
              <div className="doc-list-meta">
                <span className={`badge badge--${doc.status}`}>{doc.status}</span>
                <span>v{doc.version}</span>
                <span>{new Date(doc.updatedAt).toLocaleDateString()}</span>
                {doc.tags.map((t) => <span key={t} className="tag">{t}</span>)}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
