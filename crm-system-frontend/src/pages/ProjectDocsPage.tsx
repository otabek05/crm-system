import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store/store';
import { fetchDocuments, createDocument, updateDocument } from '../store/slices/documentSlice';
import { DocumentEditor } from '../components/Document/DocumentEditor';
import { DocumentViewer } from '../components/Document/DocumentViewer';
import { SlideShowMode } from '../components/Document/SlideShowMode';
import { FileUpload } from '../components/File/FileUpload';
import { FileViewer } from '../components/File/FileViewer';
import { filesApi } from '../api/files';
import type { Document, FileRecord } from '../types';
import { toast } from 'react-toastify';

export function ProjectDocsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { items: docs, loading } = useSelector((s: RootState) => s.documents);
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);
  const [editing, setEditing] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileRecord | null>(null);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [showNewDoc, setShowNewDoc] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (projectId) dispatch(fetchDocuments(projectId));
  }, [projectId]);

  useEffect(() => {
    if (selectedDoc) loadFiles(selectedDoc.id);
  }, [selectedDoc?.id]);

  const loadFiles = async (docId: string) => {
    try {
      const data = await filesApi.listByDocument(docId);
      setFiles(data);
    } catch {}
  };

  const handleCreate = async () => {
    if (!newDocTitle.trim() || !projectId) return;
    const result = await dispatch(createDocument({ title: newDocTitle, projectId }));
    if (result.type === 'documents/create/fulfilled') {
      setSelectedDoc(result.payload as Document);
      setEditing(true);
      setShowNewDoc(false);
      setNewDocTitle('');
    } else {
      toast.error('Failed to create document');
    }
  };

  const handleSave = async (data: { title: string; content: string; changeDescription?: string }) => {
    if (!selectedDoc) return;
    setSaving(true);
    const result = await dispatch(updateDocument({ id: selectedDoc.id, ...data }));
    setSaving(false);
    if (result.type === 'documents/update/fulfilled') {
      setSelectedDoc(result.payload as Document);
      toast.success('Saved');
      setEditing(false);
    }
  };

  const filteredDocs = docs.filter((d) =>
    d.title.toLowerCase().includes(search.toLowerCase())
  );

  if (presenting && selectedDoc) {
    return (
      <SlideShowMode content={selectedDoc.content} onClose={() => setPresenting(false)} />
    );
  }

  return (
    <div className="docs-workspace">
      {/* Left doc tree */}
      <aside className="docs-sidebar">
        <div className="docs-sidebar-header">
          <span className="docs-sidebar-title">Documents</span>
          <button className="btn-icon" onClick={() => setShowNewDoc(true)} title="New doc">＋</button>
        </div>

        <input
          className="input input-sm docs-search"
          placeholder="Search docs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {showNewDoc && (
          <div className="doc-new-inline">
            <input
              autoFocus
              className="input input-sm"
              placeholder="Document title..."
              value={newDocTitle}
              onChange={(e) => setNewDocTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
                if (e.key === 'Escape') { setShowNewDoc(false); setNewDocTitle(''); }
              }}
            />
            <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
              <button className="btn btn-primary btn-sm" onClick={handleCreate}>Create</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowNewDoc(false)}><Icon icon="mdi:close" width={14} /></button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="loading" style={{ padding: 16 }}>Loading...</div>
        ) : (
          <nav className="docs-tree">
            {filteredDocs.length === 0 && !showNewDoc && (
              <div className="docs-tree-empty">No documents yet</div>
            )}
            {filteredDocs.map((doc) => (
              <button
                key={doc.id}
                className={`docs-tree-item ${selectedDoc?.id === doc.id ? 'docs-tree-item--active' : ''}`}
                onClick={() => { setSelectedDoc(doc); setEditing(false); }}
              >
                <span className="docs-tree-icon">
                  <Icon icon={doc.status === 'published' ? 'mdi:file-document-outline' : 'mdi:file-document-edit-outline'} width={15} />
                </span>
                <span className="docs-tree-label">{doc.title}</span>
                <span className={`badge badge--${doc.status}`} style={{ fontSize: '0.65rem' }}>
                  {doc.status === 'draft' ? 'D' : 'P'}
                </span>
              </button>
            ))}
          </nav>
        )}
      </aside>

      {/* Center content */}
      <div className="docs-content">
        {!selectedDoc ? (
          <div className="workspace-welcome">
            <h2>Select a document</h2>
            <p>Pick a document from the left panel or create a new one.</p>
            <button className="btn btn-primary" onClick={() => setShowNewDoc(true)}>
              + New Document
            </button>
          </div>
        ) : editing ? (
          <DocumentEditor document={selectedDoc} onSave={handleSave} loading={saving} />
        ) : (
          <div className="doc-view-with-attachments">
            <DocumentViewer
              document={selectedDoc}
              onEdit={() => setEditing(true)}
              onPresent={() => setPresenting(true)}
            />
            <div className="doc-attachments-panel">
              <h4>Attachments</h4>
              <FileUpload
                documentId={selectedDoc.id}
                projectId={projectId}
                onUploaded={(f) => setFiles((prev) => [...prev, f])}
              />
              {files.map((f) => (
                <button key={f.id} className="file-list-item" onClick={() => setSelectedFile(f)}>
                  <span><Icon icon={fileIcon(f.fileType)} width={16} /></span>
                  <span className="file-name">{f.originalName}</span>
                  <span className="file-size">{formatSize(f.size)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {selectedFile && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setSelectedFile(null)}>
          <div className="modal modal--large">
            <FileViewer file={selectedFile} onClose={() => setSelectedFile(null)} />
          </div>
        </div>
      )}
    </div>
  );
}

function fileIcon(type: FileRecord['fileType']): string {
  const m: Record<string, string> = { image: 'mdi:image-outline', video: 'mdi:video-outline', pdf: 'mdi:file-pdf-box', excel: 'mdi:file-excel-outline', document: 'mdi:file-word-outline', other: 'mdi:paperclip' };
  return m[type] ?? 'mdi:paperclip';
}

function formatSize(b: number) {
  if (b < 1024) return `${b}B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)}KB`;
  return `${(b / (1024 * 1024)).toFixed(1)}MB`;
}
