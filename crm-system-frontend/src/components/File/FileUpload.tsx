import { useRef, useState } from 'react';
import { filesApi } from '../../api/files';
import type { FileRecord } from '../../types';

interface Props {
  documentId?: string;
  projectId?: string;
  onUploaded: (file: FileRecord) => void;
}

export function FileUpload({ documentId, projectId, onUploaded }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  const upload = async (file: File) => {
    setError('');
    setProgress(0);
    try {
      const data = await filesApi.upload(file, { documentId, projectId }, setProgress);
      onUploaded(data);
    } catch (e: any) {
      setError(e.response?.data?.error ?? 'Upload failed');
    } finally {
      setProgress(null);
    }
  };

  const handleFiles = (files: FileList | null) => {
    if (files?.[0]) upload(files[0]);
  };

  return (
    <div
      className={`file-drop-zone ${dragging ? 'file-drop-zone--active' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*,.pdf,.xlsx,.xls,.docx,.doc,.md,.txt"
        style={{ display: 'none' }}
        onChange={(e) => handleFiles(e.target.files)}
      />

      {progress !== null ? (
        <div className="upload-progress">
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>
          <span>{progress}%</span>
        </div>
      ) : (
        <div className="drop-zone-content">
          <span className="drop-icon">⬆</span>
          <p>Drop file here or click to upload</p>
          <small>Images, Videos, PDF, Excel, Word, Markdown</small>
        </div>
      )}

      {error && <p className="upload-error">{error}</p>}
    </div>
  );
}
