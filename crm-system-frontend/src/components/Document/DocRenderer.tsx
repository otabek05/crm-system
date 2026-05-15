import { useState, useRef } from 'react';
import { Icon } from '@iconify/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import rehypeHighlight from 'rehype-highlight';
import type { Components } from 'react-markdown';
import 'highlight.js/styles/github.css';
import { CodeBlock } from './CodeBlock';

import { MEDIA_BASE } from '../../api/baseUrl';

function resolvePdfTokens(content: string): string {
  return content.replace(/\[pdf:([a-f0-9]+):([^\]]+)\]/g, (_, id, name) => {
    const url = `${MEDIA_BASE}/media/${id}`;
    return `<pdf-embed src="${url}" title="${name}" data-id="${id}"></pdf-embed>`;
  });
}

function ResizableImage({
  src, alt, onResize, onDelete,
}: {
  src: string; alt?: string;
  onResize?: (w: number) => void;
  onDelete?: (src: string) => void;
}) {
  const [width, setWidth] = useState<number | null>(null);
  const startX = useRef(0);
  const startW = useRef(0);
  const imgRef = useRef<HTMLImageElement>(null);

  const onMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    startX.current = e.clientX;
    startW.current = imgRef.current?.offsetWidth ?? 400;
    const onMove = (ev: MouseEvent) => {
      setWidth(Math.max(80, startW.current + ev.clientX - startX.current));
    };
    const onUp = (ev: MouseEvent) => {
      onResize?.(Math.max(80, startW.current + ev.clientX - startX.current));
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <span className="resizable-img-wrap" style={{ display: 'inline-block', position: 'relative', maxWidth: '100%' }}>
      <img
        ref={imgRef}
        src={src}
        alt={alt ?? ''}
        className="doc-inline-image"
        style={{ width: width ?? '100%', maxWidth: '100%', display: 'block', borderRadius: 6 }}
        loading="lazy"
      />
      <span className="img-resize-handle" onMouseDown={onMouseDown} title="드래그하여 크기 조정" />
      {onDelete && (
        <button
          className="doc-media-del-btn"
          onClick={e => { e.stopPropagation(); onDelete(src); }}
          title="이미지 삭제"
        >
          <Icon icon="mdi:close" width={13} />
        </button>
      )}
      {alt && <span className="doc-media-caption">{alt}</span>}
    </span>
  );
}

// ── Markdown table helpers ────────────────────────────────────────
function parseTable(md: string): { headers: string[]; rows: string[][] } {
  const lines = md.trim().split('\n').filter(l => l.includes('|'));
  if (lines.length < 2) return { headers: [], rows: [] };
  const split = (l: string) => l.split('|').slice(1, -1).map(c => c.trim());
  return { headers: split(lines[0]), rows: lines.slice(2).map(split) };
}
function serializeTable(headers: string[], rows: string[][]): string {
  const sep = headers.map(() => '------');
  return [
    `| ${headers.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...rows.map(r => `| ${r.join(' | ')} |`),
  ].join('\n');
}

function EditableTable({ tableIndex, raw, onEdit }: {
  tableIndex: number; raw: string; onEdit: (idx: number, newMd: string) => void;
}) {
  const parsed = parseTable(raw);
  const [headers, setHeaders] = useState(parsed.headers);
  const [rows, setRows] = useState(parsed.rows);

  const commit = (h: string[], r: string[][]) => {
    setHeaders(h); setRows(r);
    onEdit(tableIndex, serializeTable(h, r));
  };

  const setCellH = (ci: number, v: string) => { const h = [...headers]; h[ci] = v; commit(h, rows); };
  const setCell = (ri: number, ci: number, v: string) => { const r = rows.map(x => [...x]); r[ri][ci] = v; commit(headers, r); };
  const addRow = () => commit(headers, [...rows, Array(headers.length).fill('')]);
  const addCol = () => commit([...headers, `열 ${headers.length + 1}`], rows.map(r => [...r, '']));
  const delRow = (ri: number) => commit(headers, rows.filter((_, i) => i !== ri));
  const delCol = (ci: number) => commit(headers.filter((_, i) => i !== ci), rows.map(r => r.filter((_, i) => i !== ci)));

  return (
    <div className="editable-table-wrap">
      <table className="editable-table">
        <thead>
          <tr>
            {headers.map((h, ci) => (
              <th key={ci}>
                <div className="editable-table-th">
                  <input className="editable-table-input editable-table-input--header" value={h} onChange={e => setCellH(ci, e.target.value)} />
                  {headers.length > 1 && (
                    <button className="editable-table-del-col" onClick={() => delCol(ci)} title="열 삭제">×</button>
                  )}
                </div>
              </th>
            ))}
            <th className="editable-table-add-col-th">
              <button className="editable-table-add-btn" onClick={addCol} title="열 추가">+</button>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri}>
              {row.map((cell, ci) => (
                <td key={ci}>
                  <input className="editable-table-input" value={cell} onChange={e => setCell(ri, ci, e.target.value)} />
                </td>
              ))}
              <td>
                <button className="editable-table-del-row" onClick={() => delRow(ri)} title="행 삭제">×</button>
              </td>
            </tr>
          ))}
          <tr className="editable-table-add-row-tr">
            <td colSpan={headers.length + 1}>
              <button className="editable-table-add-btn editable-table-add-row-btn" onClick={addRow}>+ 행 추가</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

interface Props {
  content: string;
  onImageResize?: (src: string, newWidth: number) => void;
  onImageDelete?: (src: string) => void;
  onPdfDelete?: (id: string, name: string) => void;
  onTableEdit?: (tableIndex: number, newMd: string) => void;
}

export function DocRenderer({ content, onImageResize, onImageDelete, onPdfDelete, onTableEdit }: Props) {
  const resolved = resolvePdfTokens(content);
  const tableIndexRef = { current: 0 };

  const dynamicComponents: Components = {
    pre({ children, ...rest }) {
      return <CodeBlock {...(rest as React.ComponentPropsWithoutRef<'pre'>)}>{children}</CodeBlock>;
    },
    table({ children }) {
      if (!onTableEdit) {
        return <table className="prose-table">{children}</table>;
      }
      // Find the raw markdown for this table by its occurrence index
      const idx = tableIndexRef.current++;
      const tables = Array.from(content.matchAll(/(\|[^\n]+\|\n)+/g));
      const rawMd = tables[idx]?.[0] ?? '';
      return (
        <EditableTable
          key={idx}
          tableIndex={idx}
          raw={rawMd}
          onEdit={(ti, newMd) => {
            const all = Array.from(content.matchAll(/(\|[^\n]+\|\n)+/g));
            const match = all[ti];
            if (!match || match.index === undefined) return;
            const updated = content.slice(0, match.index) + newMd + '\n' + content.slice(match.index + match[0].length);
            onTableEdit(ti, updated);
          }}
        />
      );
    },
    img({ src, alt }) {
      if (!src) return null;
      return (
        <ResizableImage
          src={src}
          alt={alt}
          onResize={onImageResize ? (w) => onImageResize(src, w) : undefined}
          onDelete={onImageDelete ? () => onImageDelete(src) : undefined}
        />
      );
    },
    // @ts-ignore
    'pdf-embed'({ src, title, 'data-id': dataId }: { src: string; title: string; 'data-id'?: string }) {
      const fileId = dataId ?? src.split('/').pop() ?? '';
      return (
        <span className="doc-media-block" style={{ display: 'block', margin: '16px 0', position: 'relative' }}>
          <iframe
            src={src}
            title={title}
            style={{ width: '100%', height: 540, border: 'none', borderRadius: 8, display: 'block' }}
          />
          <span className="doc-media-caption"><Icon icon="mdi:file-pdf-box" width={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />{title}</span>
          {onPdfDelete && (
            <button
              className="doc-media-del-btn doc-media-del-btn--pdf"
              onClick={e => { e.stopPropagation(); onPdfDelete(fileId, title); }}
              title="PDF 삭제"
            >
              <Icon icon="mdi:close" width={13} />
            </button>
          )}
        </span>
      );
    },
  };

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeRaw, rehypeHighlight]}
      components={dynamicComponents}
    >
      {resolved}
    </ReactMarkdown>
  );
}
