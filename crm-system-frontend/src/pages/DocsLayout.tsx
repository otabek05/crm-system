import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import type { RootState, AppDispatch } from '../store/store';
import { fetchDocuments, fetchDocument, createDocument, updateDocument } from '../store/slices/documentSlice';
import { fetchProject } from '../store/slices/projectSlice';
import type { Document, FileRecord } from '../types';
import { toast } from 'react-toastify';
import { useAuth } from '../hooks/useAuth';
import { useRole } from '../hooks/useRole';
import { documentsApi } from '../api/documents';
import { filesApi } from '../api/files';
import { DocRenderer } from '../components/Document/DocRenderer';
import { SlashEditor } from '../components/Document/SlashEditor';
import { downloadMd, downloadPdf, downloadDocx } from '../utils/exportDoc';

type Mode = 'preview' | 'edit';

function getFileIcon(mime: string) {
  if (mime === 'application/pdf') return 'mdi:file-pdf-box';
  if (mime.includes('word') || mime.includes('docx') || mime.includes('.doc')) return 'mdi:file-word';
  if (mime.includes('excel') || mime.includes('xlsx') || mime.includes('spreadsheet')) return 'mdi:file-excel';
  if (mime.includes('powerpoint') || mime.includes('pptx') || mime.includes('presentation')) return 'mdi:file-powerpoint';
  if (mime.includes('zip') || mime.includes('rar') || mime.includes('tar') || mime.includes('gzip') || mime.includes('7z')) return 'mdi:zip-box';
  if (mime.includes('hwp') || mime.includes('haansoft') || mime.includes('hanword')) return 'mdi:file-document';
  return 'mdi:file-outline';
}
function getFileIconColor(mime: string) {
  if (mime === 'application/pdf') return '#ef4444';
  if (mime.includes('word') || mime.includes('docx')) return '#2563eb';
  if (mime.includes('excel') || mime.includes('xlsx') || mime.includes('spreadsheet')) return '#16a34a';
  if (mime.includes('powerpoint') || mime.includes('pptx')) return '#f97316';
  if (mime.includes('zip') || mime.includes('rar') || mime.includes('tar')) return '#7c3aed';
  if (mime.includes('hwp') || mime.includes('haansoft')) return '#0891b2';
  return '#64748b';
}

// ── Helpers to detect removed media in saved content ─────────────────
function extractMediaIds(content: string): Set<string> {
  const ids = new Set<string>();
  if (!content) return ids;
  // Match /media/:id anywhere (covers markdown ![](url), <img src="">, <video src="">, etc.)
  const mediaRe = /\/media\/([a-f0-9]{24})/g;
  // Also match PDF tokens [pdf:id:name]
  const pdfRe = /\[pdf:([a-f0-9]{24}):[^\]]*\]/g;
  let m: RegExpExecArray | null;
  while ((m = mediaRe.exec(content))) ids.add(m[1]);
  while ((m = pdfRe.exec(content))) ids.add(m[1]);
  return ids;
}
function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocsLayout() {
  const { projectId } = useParams<{ projectId: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const { user, fetchMe } = useAuth();
  const { canDelete } = useRole();

  const { items: docs, loading, current: docCurrent } = useSelector((s: RootState) => s.documents);
  useSelector((s: RootState) => s.projects); // keep project subscription for fetchProject side-effects

  const [search, setSearch] = useState('');
  const [showNewDoc, setShowNewDoc] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('preview');
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [inlineTitleEdit, setInlineTitleEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<FileRecord[]>([]);
  const [attachUploading, setAttachUploading] = useState(false);

  const previewRef = useRef<HTMLDivElement>(null);
  const attachInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) fetchMe();
    if (projectId) {
      dispatch(fetchProject(projectId));
      dispatch(fetchDocuments(projectId));
    }
  }, [projectId]);

  // Auto-select first doc on initial load, then fetch its full content
  useEffect(() => {
    if (docs.length > 0 && !selectedId) {
      const first = docs[0];
      setSelectedId(first.id);
      dispatch(fetchDocument(first.id));
    }
  }, [docs, selectedId]);

  // Load attachments when selected doc changes
  useEffect(() => {
    if (selectedId) {
      filesApi.listByDocument(selectedId).then(setAttachments).catch(() => setAttachments([]));
    } else {
      setAttachments([]);
    }
  }, [selectedId]);

  const filteredDocs = docs.filter(d =>
    d.title.toLowerCase().includes(search.toLowerCase())
  );

  // Prefer the fully-fetched `current` doc (has content) over the list item (which may have content from the list now, but current is always authoritative)
  const selectedDoc = (docCurrent?.id === selectedId ? docCurrent : null)
    ?? docs.find(d => d.id === selectedId)
    ?? null;

  const selectDoc = (doc: Document) => {
    if (mode === 'edit' && selectedDoc && hasUnsavedChanges()) {
      if (!confirm('저장하지 않은 변경사항이 있습니다. 이동하시겠습니까?')) return;
    }
    setSelectedId(doc.id);
    setMode('preview');
    setInlineTitleEdit(false);
    // Always fetch full document to ensure content + images are present
    dispatch(fetchDocument(doc.id));
  };

  const hasUnsavedChanges = () =>
    selectedDoc && (editContent !== (selectedDoc.content ?? '') || editTitle !== selectedDoc.title);

  const startEdit = (doc: Document) => {
    // Use the fully-fetched current doc's content if available
    const fullDoc = docCurrent?.id === doc.id ? docCurrent : doc;
    setEditContent(fullDoc.content ?? '');
    setEditTitle(fullDoc.title);
    setMode('edit');
    setInlineTitleEdit(false);
  };

  const handleSave = async () => {
    if (!selectedDoc) return;
    setSaving(true);
    const result = await dispatch(updateDocument({
      id: selectedDoc.id,
      title: editTitle || selectedDoc.title,
      content: editContent,
    }));
    setSaving(false);
    if (result.type === 'documents/update/fulfilled') {
      // Delete files that were removed from the document content
      const oldIds = extractMediaIds(selectedDoc.content);
      const newIds = extractMediaIds(editContent);
      oldIds.forEach(id => {
        if (!newIds.has(id)) {
          filesApi.delete(id).catch(() => {}); // silent — file may not exist
        }
      });
      // Refresh attachment list in case some were removed
      if (selectedDoc.id) {
        filesApi.listByDocument(selectedDoc.id).then(setAttachments).catch(() => {});
      }
      setMode('preview');
      toast.success('저장되었습니다');
    }
  };

  const handleTitleSave = async (doc: Document, newTitle: string) => {
    if (!newTitle.trim() || newTitle === doc.title) { setInlineTitleEdit(false); return; }
    await dispatch(updateDocument({ id: doc.id, title: newTitle, content: doc.content }));
    setInlineTitleEdit(false);
  };

  const handleCreate = async () => {
    if (!newDocTitle.trim() || !projectId) return;
    const result = await dispatch(createDocument({ title: newDocTitle, projectId }));
    if (result.type === 'documents/create/fulfilled') {
      const doc = result.payload as Document;
      setShowNewDoc(false);
      setNewDocTitle('');
      setSelectedId(doc.id);
      setEditContent('');
      setEditTitle(doc.title);
      setMode('edit');
    } else { toast.error('문서 생성 실패'); }
  };

  const handleDelete = async (doc: Document) => {
    if (!confirm(`"${doc.title}" 문서를 삭제하시겠습니까?`)) return;
    try {
      await documentsApi.delete(doc.id);
      if (selectedId === doc.id) {
        setSelectedId(null);
        setMode('preview');
      }
      await dispatch(fetchDocuments(projectId!));
      toast.success('삭제되었습니다');
    } catch { toast.error('삭제 실패'); }
  };

  const handleExport = async (fmt: 'pdf' | 'docx' | 'md') => {
    if (!selectedDoc) return;
    setExporting(fmt);
    try {
      if (fmt === 'md') downloadMd(selectedDoc.title, selectedDoc.content);
      else if (fmt === 'pdf' && previewRef.current) await downloadPdf(selectedDoc.title, previewRef.current);
      else if (fmt === 'docx') await downloadDocx(selectedDoc.title, selectedDoc.content);
      toast.success(`${fmt.toUpperCase()} 저장됨`);
    } catch { toast.error('내보내기 실패'); }
    finally { setExporting(null); }
  };

  // ── Attachment handlers ────────────────────────────────────
  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedDoc) return;
    setAttachUploading(true);
    try {
      await filesApi.upload(file, { documentId: selectedDoc.id, projectId: selectedDoc.projectId, module: 'docs', category: 'external' }, () => {});
      const updated = await filesApi.listByDocument(selectedDoc.id);
      setAttachments(updated);
      toast.success(`${file.name} 첨부됨`);
    } catch { toast.error('첨부 실패'); }
    finally { setAttachUploading(false); if (attachInputRef.current) attachInputRef.current.value = ''; }
  };

  const handleDeleteAttachment = async (id: string) => {
    if (!confirm('첨부 파일을 삭제하시겠습니까?')) return;
    try {
      await filesApi.delete(id);
      setAttachments(prev => prev.filter(f => f.id !== id));
      toast.success('삭제됨');
    } catch { toast.error('삭제 실패'); }
  };

  // ── Embedded media deletion ────────────────────────────────
  const handleImageDelete = useCallback((src: string) => {
    const esc = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mdImg = new RegExp(`!\\[([^\\]]*)\\]\\(${esc}\\)`, 'g');
    const htmlImg = new RegExp(`<img[^>]*?src="${esc}"[^>]*?>`, 'g');
    setEditContent(prev => prev.replace(mdImg, '').replace(htmlImg, ''));
  }, []);

  const handlePdfDelete = useCallback((fileId: string, _name: string) => {
    const pdfToken = new RegExp(`\\[pdf:${fileId}:[^\\]]*\\]`, 'g');
    setEditContent(prev => prev.replace(pdfToken, ''));
  }, []);

  const navDoc = (dir: -1 | 1) => {
    const idx = filteredDocs.findIndex(d => d.id === selectedId);
    const next = filteredDocs[idx + dir];
    if (next) selectDoc(next);
  };

  const curIdx = filteredDocs.findIndex(d => d.id === selectedId);

  return (
    <div className="notion-layout-embedded">
      {/* ── Sidebar ── */}
      <aside className="notion-sidebar">
        <div className="notion-sidebar-top">
          <div style={{ fontSize: '0.7rem', color: '#91918e', textTransform: 'uppercase', letterSpacing: '0.07em' }}>문서</div>
        </div>

        <div className="notion-sidebar-search">
          <input
            className="input input-sm"
            placeholder="문서 검색..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <button className="notion-new-btn" onClick={() => setShowNewDoc(true)} title="새 문서">＋</button>
        </div>

        {showNewDoc && (
          <div className="notion-new-inline">
            <input
              autoFocus
              className="input input-sm"
              placeholder="문서 제목..."
              value={newDocTitle}
              onChange={e => setNewDocTitle(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleCreate();
                if (e.key === 'Escape') { setShowNewDoc(false); setNewDocTitle(''); }
              }}
            />
            <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>
              <button className="btn btn-primary btn-sm" onClick={handleCreate}>만들기</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowNewDoc(false)}><Icon icon="mdi:close" width={14} /></button>
            </div>
          </div>
        )}

        <nav className="notion-doc-list">
          {loading && <div className="notion-empty">불러오는 중...</div>}
          {!loading && filteredDocs.length === 0 && <div className="notion-empty">문서가 없습니다</div>}
          {filteredDocs.map(doc => (
            <div key={doc.id} className={`notion-doc-item ${selectedId === doc.id ? 'notion-doc-item--active' : ''}`}>
              <button className="notion-doc-item-btn" onClick={() => selectDoc(doc)}>
                <span className="notion-doc-icon"><Icon icon="mdi:file-document-outline" width={15} /></span>
                <span className="notion-doc-name">{doc.title}</span>
              </button>
              {canDelete(doc.authorId) && (
                <button className="notion-doc-del" onClick={e => { e.stopPropagation(); handleDelete(doc); }}><Icon icon="mdi:trash-can-outline" width={14} /></button>
              )}
            </div>
          ))}
        </nav>

        {/* ── Extra docs panel (sidebar bottom) ── */}
        <div className="notion-extra-panel">
          <div className="notion-extra-header">
            <Icon icon="mdi:folder-open-outline" width={13} style={{ color: '#91918e' }} />
            <span>외부 문서</span>
            {selectedDoc && (
              <button
                className="notion-extra-add"
                onClick={() => attachInputRef.current?.click()}
                disabled={attachUploading}
                title="파일 추가"
              >
                {attachUploading
                  ? <Icon icon="mdi:loading" width={13} style={{ animation: 'spin 1s linear infinite' }} />
                  : <Icon icon="mdi:plus" width={13} />}
              </button>
            )}
          </div>
          <input
            ref={attachInputRef}
            type="file"
            style={{ display: 'none' }}
            accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.ppt,.zip,.hwp,.csv,.txt"
            onChange={handleAttachFile}
          />
          {!selectedDoc ? (
            <p className="notion-extra-empty">문서를 선택하세요</p>
          ) : (() => {
            const docFiles = attachments.filter(
              f => !f.mimeType.startsWith('image/') && !f.mimeType.startsWith('video/')
            );
            return docFiles.length === 0 ? (
              <p className="notion-extra-empty">PDF, Word, 한글(HWP), ZIP 등<br />파일을 추가할 수 있습니다</p>
            ) : (
              <div className="notion-extra-list">
                {docFiles.map(f => (
                  <div key={f.id} className="notion-extra-item">
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="notion-extra-item-link">
                      <Icon icon={getFileIcon(f.mimeType)} width={18} style={{ color: getFileIconColor(f.mimeType), flexShrink: 0 }} />
                      <div className="notion-extra-item-text">
                        <span className="notion-extra-item-name">{f.originalName}</span>
                        <span className="notion-extra-item-size">{formatSize(f.size)}</span>
                      </div>
                    </a>
                    <button
                      className="notion-extra-item-del"
                      onClick={() => handleDeleteAttachment(f.id)}
                      title="삭제"
                    >
                      <Icon icon="mdi:close" width={11} />
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </aside>

      {/* ── Main doc area ── */}
      <div className="notion-content">
        {!selectedDoc ? (
          <div className="notion-welcome">
            <h2>문서를 선택하거나 만드세요</h2>
            <button className="btn btn-primary" onClick={() => setShowNewDoc(true)}>+ 새 문서</button>
          </div>
        ) : (
          <div className="notion-single-doc">
            {/* Top toolbar */}
            <div className="notion-doc-topbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button className="notion-nav-btn" disabled={curIdx <= 0} onClick={() => navDoc(-1)} title="이전 문서">‹</button>
                <span style={{ fontSize: '0.78rem', color: '#91918e' }}>{curIdx + 1} / {filteredDocs.length}</span>
                <button className="notion-nav-btn" disabled={curIdx >= filteredDocs.length - 1} onClick={() => navDoc(1)} title="다음 문서">›</button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {/* Mode toggle */}
                <div className="notion-mode-toggle">
                  <button className={`notion-mode-btn ${mode === 'preview' ? 'notion-mode-btn--active' : ''}`} onClick={() => setMode('preview')}>미리보기</button>
                  <button className={`notion-mode-btn ${mode === 'edit' ? 'notion-mode-btn--active' : ''}`} onClick={() => startEdit(selectedDoc)}>편집</button>
                </div>

                {mode === 'edit' && (
                  <>
                    <button className="btn btn-ghost btn-sm" onClick={() => setMode('preview')}>취소</button>
                    <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
                      {saving ? '저장 중...' : '저장'}
                    </button>
                  </>
                )}

                <ExportMenu onExport={handleExport} exporting={exporting} />
              </div>
            </div>

            {/* ── EDIT MODE: full-width split (left editor, right preview) ── */}
            {mode === 'edit' && (
              <div className="docs-edit-split">
                {/* Left: title + textarea */}
                <div className="docs-edit-left">
                  <div className="docs-edit-label">편집</div>
                  <div style={{ padding: '20px 28px 0' }}>
                    <input
                      className="notion-title-input"
                      value={editTitle}
                      onChange={e => setEditTitle(e.target.value)}
                      placeholder="제목 없음"
                    />
                  </div>
                  <div style={{ flex: 1, overflow: 'auto', padding: '12px 28px 20px' }}>
                    <SlashEditor
                      value={editContent}
                      onChange={setEditContent}
                      documentId={selectedDoc.id}
                      projectId={selectedDoc.projectId}
                      splitless
                      module="docs"
                      category="internal"
                    />
                  </div>
                </div>

                {/* Right: rendered preview */}
                <div className="docs-edit-right">
                  <div className="docs-edit-label">미리보기</div>
                  <div className="docs-edit-preview" ref={previewRef}>
                    <h1 className="notion-page-title" style={{ cursor: 'default' }}>
                      {editTitle || '제목 없음'}
                    </h1>
                    <div className="notion-page-meta" style={{ marginBottom: 24 }}>
                      <span>{new Date(selectedDoc.updatedAt).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} 업데이트</span>
                    </div>
                    <div className="notion-prose prose">
                      {editContent ? (
                        <DocRenderer
                          content={editContent}
                          onImageDelete={handleImageDelete}
                          onPdfDelete={handlePdfDelete}
                          onTableEdit={(_, newContent) => setEditContent(newContent)}
                        />
                      ) : (
                        <p style={{ color: '#c4c4c0', fontStyle: 'italic' }}>내용을 입력하면 여기에 미리보기가 표시됩니다...</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── PREVIEW MODE: comfortable reading layout ── */}
            {mode === 'preview' && (
              <div className="notion-doc-body">
                {inlineTitleEdit ? (
                  <input
                    autoFocus
                    className="notion-title-input"
                    value={selectedDoc.title}
                    onBlur={e => handleTitleSave(selectedDoc, e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      if (e.key === 'Escape') setInlineTitleEdit(false);
                    }}
                  />
                ) : (
                  <h1
                    className="notion-page-title"
                    onClick={() => { setInlineTitleEdit(true); }}
                    title="클릭하여 제목 편집"
                  >
                    {selectedDoc.title || '제목 없음'}
                  </h1>
                )}

                <div className="notion-page-meta">
                  <span>{new Date(selectedDoc.updatedAt).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })} 업데이트</span>
                </div>

                <div className="notion-prose prose" ref={previewRef}>
                  {selectedDoc.content ? (
                    <DocRenderer content={selectedDoc.content} />
                  ) : (
                    <p className="notion-empty-body" onClick={() => startEdit(selectedDoc)}>
                      내용을 입력하려면 클릭하세요...
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Doc navigation footer */}
            <div className="notion-doc-footer">
              {curIdx > 0 && (
                <button className="notion-footer-nav notion-footer-nav--prev" onClick={() => navDoc(-1)}>
                  ← {filteredDocs[curIdx - 1]?.title}
                </button>
              )}
              <div style={{ flex: 1 }} />
              {curIdx < filteredDocs.length - 1 && (
                <button className="notion-footer-nav notion-footer-nav--next" onClick={() => navDoc(1)}>
                  {filteredDocs[curIdx + 1]?.title} →
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ExportMenu({ onExport, exporting }: { onExport: (f: 'pdf' | 'docx' | 'md') => void; exporting: string | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div style={{ position: 'relative' }} ref={ref}>
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen(o => !o)} disabled={!!exporting}>
        {exporting ? '내보내는 중...' : '↓ 내보내기'}
      </button>
      {open && (
        <div className="notion-export-menu">
          {[
            { fmt: 'pdf',  icon: 'mdi:file-pdf-box',          label: 'PDF' },
            { fmt: 'docx', icon: 'mdi:file-word-outline',      label: 'Word (.docx)' },
            { fmt: 'md',   icon: 'mdi:language-markdown-outline', label: 'Markdown (.md)' },
          ].map(({ fmt, icon, label }) => (
            <button key={fmt} className="notion-export-item" onClick={() => { setOpen(false); onExport(fmt as any); }}>
              <Icon icon={icon} width={15} /> {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
