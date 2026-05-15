import { useState } from 'react';
import { Icon } from '@iconify/react';
import type { FileRecord } from '../../types';
import { API_BASE, MEDIA_BASE } from '../../api/baseUrl';

interface Props {
  file: FileRecord;
  onClose?: () => void;
}

// Always build URLs from window.location.origin so they work on any host
function mediaUrl(file: FileRecord) {
  return `${MEDIA_BASE}/media/${file.id}`;
}
function downloadUrl(file: FileRecord) {
  return `${API_BASE}/files/${file.id}/download`;
}

function ImageViewer({ file }: { file: FileRecord }) {
  const [zoomed, setZoomed] = useState(false);
  return (
    <div className={`img-viewer ${zoomed ? 'img-viewer--zoomed' : ''}`} onClick={() => setZoomed(!zoomed)}>
      <img src={mediaUrl(file)} alt={file.originalName} />
    </div>
  );
}

function VideoViewer({ file }: { file: FileRecord }) {
  return (
    <video controls className="video-viewer" src={mediaUrl(file)}>
      Your browser does not support video playback.
    </video>
  );
}

function ExcelViewer({ file }: { file: FileRecord }) {
  const [sheets, setSheets] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);

  const loadExcel = async () => {
    const { read, utils } = await import('xlsx');
    const response = await fetch(downloadUrl(file), {
      headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
    });
    const buffer = await response.arrayBuffer();
    const wb = read(buffer, { type: 'array' });
    const allSheets = wb.SheetNames.map((name) => ({
      name,
      data: utils.sheet_to_json(wb.Sheets[name], { header: 1 }) as any[][],
    }));
    setSheets(allSheets);
    setLoaded(true);
  };

  if (!loaded) {
    return (
      <div className="file-load-prompt">
        <button className="btn btn-primary" onClick={loadExcel}>Load Excel File</button>
      </div>
    );
  }

  return (
    <div className="excel-viewer">
      {sheets.map((sheet) => (
        <div key={sheet.name} className="excel-sheet">
          <h3 className="sheet-name">{sheet.name}</h3>
          <div className="table-wrapper">
            <table className="excel-table">
              <tbody>
                {sheet.data.slice(0, 200).map((row: any[], ri: number) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci} className="excel-cell">{String(cell ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

function PDFViewer({ file }: { file: FileRecord }) {
  const src = `${API_BASE}/files/${file.id}/download?inline=true#toolbar=1`;
  return (
    <iframe
      src={src}
      className="pdf-viewer"
      title={file.originalName}
    />
  );
}

export function FileViewer({ file, onClose }: Props) {
  const renderContent = () => {
    switch (file.fileType) {
      case 'image': return <ImageViewer file={file} />;
      case 'video': return <VideoViewer file={file} />;
      case 'pdf': return <PDFViewer file={file} />;
      case 'excel': return <ExcelViewer file={file} />;
      default:
        return (
          <div className="file-download-prompt">
            <p>{file.originalName}</p>
            <a href={downloadUrl(file)} download className="btn btn-primary">
              Download File
            </a>
          </div>
        );
    }
  };

  return (
    <div className="file-viewer">
      <div className="file-viewer-header">
        <span className="file-viewer-name">{file.originalName}</span>
        <div className="file-viewer-actions">
          <a href={downloadUrl(file)} download className="btn btn-ghost btn-sm">
            ↓ Download
          </a>
          {onClose && (
            <button className="btn btn-ghost btn-sm" onClick={onClose}>
              <Icon icon="mdi:close" width={16} />
            </button>
          )}
        </div>
      </div>
      <div className="file-viewer-body">{renderContent()}</div>
    </div>
  );
}
