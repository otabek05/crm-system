import { useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import type { Document } from '../../types';
import { DocRenderer } from './DocRenderer';

interface Props {
  document: Document;
  onEdit?: () => void;
  onPresent?: () => void;
}

export function DocumentViewer({ document, onEdit, onPresent }: Props) {
  const navigate = useNavigate();

  return (
    <div className="doc-viewer">
      <div className="doc-viewer-header">
        <div>
          <h1 className="doc-viewer-title">{document.title}</h1>
          <div className="doc-meta">
            <span className={`badge badge--${document.status}`}>{document.status}</span>
            <span className="doc-meta-item">v{document.version}</span>
            <span className="doc-meta-item">{document.viewCount} views</span>
            <span className="doc-meta-item">
              Updated {new Date(document.updatedAt).toLocaleDateString()}
            </span>
          </div>
          {document.tags.length > 0 && (
            <div className="doc-tags">
              {document.tags.map((t) => (
                <span key={t} className="tag">{t}</span>
              ))}
            </div>
          )}
        </div>
        <div className="doc-viewer-actions">
          {onPresent && (
            <button className="btn btn-ghost btn-sm" onClick={onPresent}>
              ▶ Present
            </button>
          )}
          {onEdit && (
            <button className="btn btn-primary btn-sm" onClick={onEdit}>
              <Icon icon="mdi:pencil-outline" width={15} /> 편집
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => navigate(`/documents/${document.id}/history`)}
          >
            History
          </button>
        </div>
      </div>

      <div className="doc-viewer-body prose">
        <DocRenderer content={document.content || '*No content yet...*'} />
      </div>
    </div>
  );
}
