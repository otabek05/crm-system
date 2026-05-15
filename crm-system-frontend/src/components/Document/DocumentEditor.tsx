import { useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as MonacoType from 'monaco-editor';
import type { Document } from '../../types';
import { filesApi } from '../../api/files';
import { toast } from 'react-toastify';
import { DocRenderer } from './DocRenderer';

interface Props {
  document?: Partial<Document>;
  onSave: (data: { title: string; content: string; changeDescription?: string }) => void;
  loading?: boolean;
}

const UPLOAD_ACCEPT: Record<string, string> = {
  image: 'image/*',
  pdf: 'application/pdf',
  video: 'video/*',
};

export function DocumentEditor({ document, onSave, loading }: Props) {
  const [title, setTitle] = useState(document?.title ?? '');
  const [content, setContent] = useState(document?.content ?? '');
  const [changeDesc, setChangeDesc] = useState('');
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTypeRef = useRef<string>('image');

  const handleEditorMount: OnMount = (editor) => {
    editorRef.current = editor;
  };

  const insertAtCursor = (text: string) => {
    const editor = editorRef.current;
    if (!editor) {
      setContent((c) => c + '\n' + text);
      return;
    }
    const selection = editor.getSelection();
    const op = {
      range: selection ?? { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 },
      text: '\n' + text + '\n',
      forceMoveMarkers: true,
    };
    editor.executeEdits('insert-media', [op]);
    editor.focus();
    setContent(editor.getValue());
  };

  const triggerUpload = (type: string) => {
    uploadTypeRef.current = type;
    if (fileInputRef.current) {
      fileInputRef.current.accept = UPLOAD_ACCEPT[type] ?? '*/*';
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(uploadTypeRef.current);
    try {
      const record = await filesApi.upload(
        file,
        { documentId: document?.id, projectId: document?.projectId },
        () => {}
      );

      let markdown = '';
      const url = record.url;
      const name = record.originalName;

      if (uploadTypeRef.current === 'image') {
        markdown = `![${name}](${url})`;
      } else if (uploadTypeRef.current === 'video') {
        markdown = `<video src="${url}" controls style="max-width:100%;border-radius:8px"></video>`;
      } else if (uploadTypeRef.current === 'pdf') {
        markdown = `[pdf:${record.id}:${name}]`;
      }

      insertAtCursor(markdown);
      toast.success(`${name} inserted`);
    } catch {
      toast.error('Upload failed');
    } finally {
      setUploading(null);
    }
  };

  return (
    <div className="doc-editor">
      <input ref={fileInputRef} type="file" style={{ display: 'none' }} onChange={handleFileSelected} />

      <div className="doc-editor-toolbar">
        <input
          className="doc-title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Document title..."
        />
        <div className="toolbar-actions">
          {/* Media upload buttons */}
          <div className="editor-media-btns">
            <button
              className="btn btn-ghost btn-sm editor-media-btn"
              onClick={() => triggerUpload('image')}
              disabled={!!uploading}
              title="Insert image"
            >
              <Icon icon={uploading === 'image' ? 'mdi:loading' : 'mdi:image-outline'} width={15} /> Image
            </button>
            <button
              className="btn btn-ghost btn-sm editor-media-btn"
              onClick={() => triggerUpload('pdf')}
              disabled={!!uploading}
              title="Insert PDF"
            >
              <Icon icon={uploading === 'pdf' ? 'mdi:loading' : 'mdi:file-pdf-box'} width={15} /> PDF
            </button>
            <button
              className="btn btn-ghost btn-sm editor-media-btn"
              onClick={() => triggerUpload('video')}
              disabled={!!uploading}
              title="Insert video"
            >
              <Icon icon={uploading === 'video' ? 'mdi:loading' : 'mdi:video-outline'} width={15} /> Video
            </button>
          </div>

          <div className="toolbar-divider" />

          <button
            className={`btn btn-sm ${!preview ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setPreview(false)}
          >
            Edit
          </button>
          <button
            className={`btn btn-sm ${preview ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setPreview(true)}
          >
            Preview
          </button>
          <input
            className="input input-sm"
            placeholder="Change note..."
            value={changeDesc}
            onChange={(e) => setChangeDesc(e.target.value)}
            style={{ width: 160 }}
          />
          <button
            className="btn btn-primary btn-sm"
            onClick={() => onSave({ title, content, changeDescription: changeDesc })}
            disabled={loading || !title}
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      <div className="doc-editor-body">
        {preview ? (
          <div className="doc-preview prose">
            <DocRenderer content={content || '*No content yet...*'} />
          </div>
        ) : (
          <Editor
            height="100%"
            defaultLanguage="markdown"
            value={content}
            onChange={(v) => setContent(v ?? '')}
            onMount={handleEditorMount}
            theme="vs-light"
            options={{
              wordWrap: 'on',
              minimap: { enabled: false },
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              fontSize: 14,
              fontFamily: 'monospace',
            }}
          />
        )}
      </div>
    </div>
  );
}
