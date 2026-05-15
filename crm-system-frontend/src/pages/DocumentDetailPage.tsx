import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from '../store/store';
import { fetchDocument, updateDocument } from '../store/slices/documentSlice';
import { DocumentViewer } from '../components/Document/DocumentViewer';
import { DocumentEditor } from '../components/Document/DocumentEditor';
import { SlideShowMode } from '../components/Document/SlideShowMode';
import { FileUpload } from '../components/File/FileUpload';
import { FileViewer } from '../components/File/FileViewer';
import { filesApi } from '../api/files';
import type { FileRecord } from '../types';
import { toast } from 'react-toastify';

export function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { current: doc, loading } = useSelector((s: RootState) => s.documents);
  const [editing, setEditing] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileRecord | null>(null);

  useEffect(() => {
    if (id) {
      dispatch(fetchDocument(id));
      loadFiles(id);
    }
  }, [id]);

  const loadFiles = async (docId: string) => {
    try {
      const data = await filesApi.listByDocument(docId);
      setFiles(data);
    } catch {}
  };

  const handleSave = async (data: { title: string; content: string; changeDescription?: string }) => {
    if (!doc) return;
    setSaving(true);
    const result = await dispatch(updateDocument({ id: doc.id, ...data }));
    setSaving(false);
    if (result.type === 'documents/update/fulfilled') {
      toast.success('Document saved');
      setEditing(false);
    } else {
      toast.error('Failed to save');
    }
  };

  if (loading || !doc) return <div className="loading">Loading document...</div>;

  if (presenting) {
    return (
      <SlideShowMode
        content={doc.content}
        title={doc.title}
        onClose={() => setPresenting(false)}
      />
    );
  }

  return (
    <div className="doc-detail-page">
      {editing ? (
        <DocumentEditor document={doc} onSave={handleSave} loading={saving} />
      ) : (
        <DocumentViewer
          document={doc}
          onEdit={() => setEditing(true)}
          onPresent={() => setPresenting(true)}
        />
      )}

      <div className="doc-sidebar">
        <div className="sidebar-section">
          <h3>Attachments</h3>
          <FileUpload
            documentId={doc.id}
            projectId={doc.projectId}
            onUploaded={(f) => setFiles((prev) => [...prev, f])}
          />
          {files.length > 0 && (
            <div className="file-list">
              {files.map((f) => (
                <button
                  key={f.id}
                  className="file-list-item"
                  onClick={() => setSelectedFile(f)}
                >
                  <span className="file-type-icon"><Icon icon={fileIcon(f.fileType)} width={18} /></span>
                  <span className="file-name">{f.originalName}</span>
                  <span className="file-size">{formatSize(f.size)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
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
  const icons: Record<string, string> = {
    image: 'mdi:image-outline', video: 'mdi:video-outline', pdf: 'mdi:file-pdf-box',
    excel: 'mdi:file-excel-outline', document: 'mdi:file-word-outline', other: 'mdi:paperclip',
  };
  return icons[type] ?? 'mdi:paperclip';
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
