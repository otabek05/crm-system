import { useEffect, useRef, useState, useCallback } from 'react';
import { Icon } from '@iconify/react';
import { filesApi } from '../../api/files';
import { DocRenderer } from './DocRenderer';
import { toast } from 'react-toastify';

interface Props {
  value: string;
  onChange: (v: string) => void;
  documentId?: string;
  projectId?: string;
  placeholder?: string;
  /** When true, renders only the textarea — parent handles the split layout */
  splitless?: boolean;
  /** Storage module context: "docs" | "maintenance" (default "docs") */
  module?: string;
  /** Storage category: "internal" | "external" (default "internal" for embedded media) */
  category?: string;
}

const COMMANDS = [
  { id: 'image',   icon: 'mdi:image-outline',         label: '이미지',    desc: '이미지 파일 삽입',  accept: 'image/*' },
  { id: 'pdf',     icon: 'mdi:file-pdf-box',           label: 'PDF',       desc: 'PDF 파일 삽입',    accept: 'application/pdf' },
  { id: 'video',   icon: 'mdi:video-outline',          label: '동영상',    desc: '동영상 파일 삽입', accept: 'video/*' },
  { id: 'draw',    icon: 'mdi:draw',                   label: '그리기',    desc: '도형 / 그림판 열기' },
  { id: 'h1',      icon: 'mdi:format-header-1',        label: '제목 1',    desc: '# 큰 제목' },
  { id: 'h2',      icon: 'mdi:format-header-2',        label: '제목 2',    desc: '## 중간 제목' },
  { id: 'h3',      icon: 'mdi:format-header-3',        label: '제목 3',    desc: '### 작은 제목' },
  { id: 'bullet',  icon: 'mdi:format-list-bulleted',   label: '불릿 목록', desc: '- 항목' },
  { id: 'number',  icon: 'mdi:format-list-numbered',   label: '번호 목록', desc: '1. 항목' },
  { id: 'quote',   icon: 'mdi:format-quote-open',      label: '인용',      desc: '> 인용문' },
  { id: 'code',    icon: 'mdi:code-tags',              label: '코드 블록', desc: '```코드```' },
  { id: 'divider', icon: 'mdi:minus',                  label: '구분선',    desc: '수평선 삽입' },
  { id: 'table',   icon: 'mdi:table-plus',             label: '표',        desc: '마크다운 표 삽입' },
];

const TEMPLATES: Record<string, string> = {
  h1: '# ', h2: '## ', h3: '### ',
  bullet: '- ', number: '1. ',
  quote: '> ',
  code: '```\n\n```',
  divider: '\n---\n',
  table: '| 열 1 | 열 2 | 열 3 |\n|------|------|------|\n| 내용 | 내용 | 내용 |',
};

export function SlashEditor({ value, onChange, documentId, projectId, placeholder, splitless, module = 'docs', category = 'internal' }: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [menu, setMenu] = useState<{ filter: string; slashStart: number; top: number; left: number } | null>(null);
  const [menuIdx, setMenuIdx] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [showDraw, setShowDraw] = useState(false);
  const [tablePicker, setTablePicker] = useState<{ top: number; left: number; slashStart: number; curPos: number } | null>(null);
  const [tableHover, setTableHover] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const pendingCmd = useRef<string | null>(null);
  const [Excalidraw, setExcalidraw] = useState<any>(null);
  const excalidrawRef = useRef<any>(null);

  useEffect(() => {
    import('@excalidraw/excalidraw').then(mod => setExcalidraw(() => mod.Excalidraw));
  }, []);

  const resize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 300)}px`;
  }, []);
  useEffect(() => { resize(); }, [value]);

  const filteredCommands = menu
    ? COMMANDS.filter(c =>
        c.label.toLowerCase().includes(menu.filter.toLowerCase()) ||
        c.id.toLowerCase().includes(menu.filter.toLowerCase())
      )
    : [];

  const detectSlash = useCallback((text: string, pos: number) => {
    const textBefore = text.slice(0, pos);
    const lastNl = textBefore.lastIndexOf('\n');
    const lineText = textBefore.slice(lastNl + 1);
    const slashIdx = lineText.lastIndexOf('/');
    const lineNumber = textBefore.split('\n').length - 1;

    if (slashIdx >= 0 && (slashIdx === 0 || lineText[slashIdx - 1] === ' ')) {
      const filter = lineText.slice(slashIdx + 1);
      const globalSlash = (lastNl + 1) + slashIdx;
      const ta = textareaRef.current;
      const rect = ta?.getBoundingClientRect();
      const lineH = parseFloat(getComputedStyle(ta!).lineHeight) || 29;
      const paddingTop = parseFloat(getComputedStyle(ta!).paddingTop) || 14;
      const rawTop = (rect?.top ?? 0) + paddingTop + (lineNumber + 1) * lineH - (ta?.scrollTop ?? 0);
      const top = rawTop + lineH < window.innerHeight ? rawTop : rawTop - 300;
      setMenu({ filter, slashStart: globalSlash, top, left: (rect?.left ?? 0) + 14 });
      setMenuIdx(0);
    } else {
      setMenu(null);
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onChange(e.target.value);
    detectSlash(e.target.value, e.target.selectionStart);
  };

  const applyCommand = (cmd: typeof COMMANDS[number]) => {
    if (menu === null) return;
    const curPos = menu.slashStart + 1 + menu.filter.length;

    if (cmd.id === 'draw') {
      onChange(value.slice(0, menu.slashStart) + value.slice(curPos));
      setMenu(null);
      setShowDraw(true);
      return;
    }

    if (cmd.id === 'table') {
      onChange(value.slice(0, menu.slashStart) + value.slice(curPos));
      setTablePicker({ top: menu.top, left: menu.left, slashStart: menu.slashStart, curPos: menu.slashStart });
      setTableHover({ r: 2, c: 2 });
      setMenu(null);
      return;
    }

    if (cmd.id === 'image' || cmd.id === 'pdf' || cmd.id === 'video') {
      onChange(value.slice(0, menu.slashStart) + value.slice(curPos));
      pendingCmd.current = cmd.id;
      setMenu(null);
      if (fileInputRef.current) {
        fileInputRef.current.accept = cmd.accept ?? '*/*';
        fileInputRef.current.value = '';
        fileInputRef.current.click();
      }
      return;
    }

    const tpl = TEMPLATES[cmd.id] ?? '';
    onChange(value.slice(0, menu.slashStart) + tpl + value.slice(curPos));
    setMenu(null);
    setTimeout(() => {
      const ta = textareaRef.current;
      if (ta) {
        const c = menu.slashStart + tpl.length;
        ta.selectionStart = c; ta.selectionEnd = c; ta.focus();
      }
    }, 10);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!menu || filteredCommands.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setMenuIdx(i => (i + 1) % filteredCommands.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setMenuIdx(i => (i - 1 + filteredCommands.length) % filteredCommands.length); }
    else if (e.key === 'Enter') { e.preventDefault(); applyCommand(filteredCommands[menuIdx]); }
    else if (e.key === 'Escape') { setMenu(null); }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const cmdId = pendingCmd.current;
    if (!file || !cmdId) return;
    setUploading(true);
    try {
      const record = await filesApi.upload(file, { documentId, projectId, module, category }, () => {});
      let token = '';
      if (cmdId === 'image') token = `\n![${record.originalName}](${record.url})\n`;
      else if (cmdId === 'pdf') token = `\n[pdf:${record.id}:${record.originalName}]\n`;
      else if (cmdId === 'video') token = `\n<video src="${record.url}" controls style="max-width:100%;border-radius:8px"></video>\n`;
      const ta = textareaRef.current;
      const pos = ta?.selectionStart ?? value.length;
      onChange(value.slice(0, pos) + token + value.slice(pos));
      toast.success(`${record.originalName} 삽입됨`);
    } catch { toast.error('파일 업로드 실패'); }
    finally { setUploading(false); pendingCmd.current = null; }
  };

  const handleSaveDraw = async () => {
    if (!excalidrawRef.current) return;
    try {
      const { exportToBlob } = await import('@excalidraw/excalidraw');
      const elements = excalidrawRef.current.getSceneElements?.() ?? [];
      const appState = excalidrawRef.current.getAppState?.() ?? {};
      const blob = await exportToBlob({ elements, appState, files: null, mimeType: 'image/png' });
      const file = new File([blob], `drawing-${Date.now()}.png`, { type: 'image/png' });
      const record = await filesApi.upload(file, { documentId, projectId, module, category }, () => {});
      onChange(value + `\n![그림](${record.url})\n`);
      setShowDraw(false);
      toast.success('그림이 삽입되었습니다');
    } catch { toast.error('그림 저장 실패'); }
  };

  const handleImageResize = useCallback((src: string, newWidth: number) => {
    const esc = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const md = new RegExp(`!\\[([^\\]]*)\\]\\(${esc}\\)`, 'g');
    const img = new RegExp(`<img([^>]*?)src="${esc}"([^>]*?)>`, 'g');
    onChange(
      value
        .replace(md, `<img src="${src}" width="${newWidth}" alt="$1" style="border-radius:6px">`)
        .replace(img, `<img$1src="${src}"$2 width="${newWidth}">`)
    );
  }, [value, onChange]);

  const insertTable = (rows: number, cols: number) => {
    if (!tablePicker) return;
    const colNames = Array.from({ length: cols }, (_, i) => `열 ${i + 1}`);
    const sep = Array(cols).fill('------');
    const dataRow = Array(cols).fill('내용');
    const tableLines = [
      `| ${colNames.join(' | ')} |`,
      `| ${sep.join(' | ')} |`,
      ...Array.from({ length: rows }, () => `| ${dataRow.join(' | ')} |`),
    ];
    const token = '\n' + tableLines.join('\n') + '\n';
    const pos = tablePicker.curPos;
    onChange(value.slice(0, pos) + token + value.slice(pos));
    setTablePicker(null);
    setTimeout(() => textareaRef.current?.focus(), 10);
  };

  // ── Shared: file input + slash popup + draw modal ─────────────────
  const sharedOverlays = (
    <>
      <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFileSelected} />

      {menu && filteredCommands.length > 0 && (
        <div className="slash-menu" style={{ position: 'fixed', top: menu.top, left: menu.left, zIndex: 9999 }}>
          <div className="slash-menu-hint">명령어 선택 (↑↓ Enter)</div>
          {filteredCommands.map((cmd, i) => (
            <button
              key={cmd.id}
              className={`slash-menu-item ${i === menuIdx ? 'slash-menu-item--active' : ''}`}
              onMouseDown={e => { e.preventDefault(); applyCommand(cmd); }}
              onMouseEnter={() => setMenuIdx(i)}
            >
              <span className="slash-menu-icon"><Icon icon={cmd.icon} width={16} /></span>
              <span className="slash-menu-label">{cmd.label}</span>
              <span className="slash-menu-desc">{cmd.desc}</span>
            </button>
          ))}
        </div>
      )}

      {tablePicker && (
        <div
          className="table-picker"
          style={{ position: 'fixed', top: tablePicker.top, left: tablePicker.left, zIndex: 9999 }}
          onMouseLeave={() => setTableHover({ r: 0, c: 0 })}
        >
          <div className="table-picker-hint">{tableHover.r > 0 ? `${tableHover.r}행 × ${tableHover.c}열` : '표 크기 선택'}</div>
          <div className="table-picker-grid">
            {Array.from({ length: 6 }, (_, r) =>
              Array.from({ length: 6 }, (_, c) => (
                <div
                  key={`${r}-${c}`}
                  className={`table-picker-cell ${r < tableHover.r && c < tableHover.c ? 'table-picker-cell--active' : ''}`}
                  onMouseEnter={() => setTableHover({ r: r + 1, c: c + 1 })}
                  onClick={() => insertTable(tableHover.r, tableHover.c)}
                />
              ))
            )}
          </div>
        </div>
      )}

      {showDraw && (
        <div className="draw-modal-overlay">
          <div className="draw-modal">
            <div className="draw-modal-bar">
              <Icon icon="mdi:draw" width={18} style={{ marginRight: 6 }} />
              <span style={{ fontWeight: 700, fontSize: '1rem' }}>그리기</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowDraw(false)}>취소</button>
                <button className="btn btn-primary btn-sm" onClick={handleSaveDraw}>문서에 삽입</button>
              </div>
            </div>
            <div className="draw-canvas">
              {Excalidraw
                ? <Excalidraw ref={excalidrawRef} UIOptions={{ canvasActions: { export: false, loadScene: false } }} />
                : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#64748b' }}>그리기 도구 로딩 중...</div>
              }
            </div>
          </div>
        </div>
      )}
    </>
  );

  // ── Splitless mode: just the textarea (parent owns the right-side preview) ──
  if (splitless) return (
    <div style={{ position: 'relative' }}>
      {sharedOverlays}
      {uploading && <div style={{ padding: '4px 0', color: '#64748b', fontSize: '0.82rem' }}>⟳ 업로드 중...</div>}
      <textarea
        ref={textareaRef}
        className="slash-textarea"
        style={{ width: '100%', minHeight: 400 }}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder ?? '내용 입력... / 를 입력하면 명령어를 사용할 수 있습니다.'}
        spellCheck={false}
      />
    </div>
  );

  // ── Full split mode: editor left | preview right ──
  return (
    <div className="split-editor">
      {sharedOverlays}

      <div className="split-editor-left" style={{ position: 'relative' }}>
        <div className="split-editor-label">편집</div>
        {uploading && <div style={{ padding: '4px 12px', color: '#64748b', fontSize: '0.82rem' }}>⟳ 업로드 중...</div>}
        <textarea
          ref={textareaRef}
          className="slash-textarea"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder ?? '내용 입력... / 를 입력하면 명령어를 사용할 수 있습니다.'}
          spellCheck={false}
        />
      </div>

      <div className="split-editor-right">
        <div className="split-editor-label">미리보기</div>
        <div className="split-editor-preview prose">
          {value
            ? <DocRenderer content={value} onImageResize={handleImageResize} />
            : <p style={{ color: '#c4c4c0', fontStyle: 'italic' }}>내용을 입력하면 여기에 미리보기가 표시됩니다...</p>
          }
        </div>
      </div>
    </div>
  );
}
