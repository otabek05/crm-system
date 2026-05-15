import { useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import React from 'react';

const LANG_LABELS: Record<string, string> = {
  bash: 'Bash', sh: 'Shell', shell: 'Shell', zsh: 'Zsh',
  json: 'JSON', json5: 'JSON5',
  go: 'Go', golang: 'Go',
  c: 'C', cpp: 'C++', 'c++': 'C++', csharp: 'C#', 'c#': 'C#',
  python: 'Python', py: 'Python',
  javascript: 'JavaScript', js: 'JavaScript',
  typescript: 'TypeScript', ts: 'TypeScript',
  jsx: 'JSX', tsx: 'TSX',
  sql: 'SQL', mysql: 'MySQL', postgresql: 'PostgreSQL', postgres: 'PostgreSQL',
  yaml: 'YAML', yml: 'YAML',
  toml: 'TOML', ini: 'INI', env: 'ENV',
  dockerfile: 'Dockerfile', docker: 'Dockerfile',
  html: 'HTML', xml: 'XML', css: 'CSS', scss: 'SCSS', less: 'Less',
  rust: 'Rust', java: 'Java', kotlin: 'Kotlin', swift: 'Swift',
  php: 'PHP', ruby: 'Ruby', rb: 'Ruby',
  markdown: 'Markdown', md: 'Markdown',
  diff: 'Diff', patch: 'Patch',
  nginx: 'Nginx', apache: 'Apache',
  plaintext: 'Text', text: 'Text', txt: 'Text',
};

const LANG_COLORS: Record<string, string> = {
  bash: '#ea580c', sh: '#ea580c', shell: '#ea580c', zsh: '#ea580c',
  json: '#b45309', json5: '#b45309',
  go: '#0891b2', golang: '#0891b2',
  c: '#1d4ed8', cpp: '#4f46e5', csharp: '#7c3aed',
  python: '#059669',
  javascript: '#b45309', js: '#b45309',
  typescript: '#1d4ed8', ts: '#1d4ed8',
  jsx: '#2563eb', tsx: '#2563eb',
  sql: '#be185d', mysql: '#be185d', postgresql: '#be185d', postgres: '#be185d',
  yaml: '#6d28d9', yml: '#6d28d9',
  rust: '#c2410c',
  java: '#dc2626', kotlin: '#7c3aed',
  html: '#c2410c', css: '#1d4ed8', scss: '#be185d',
  dockerfile: '#0891b2', docker: '#0891b2',
  diff: '#047857',
};

export function CodeBlock({ children, ...props }: React.ComponentPropsWithoutRef<'pre'>) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const codeEl = React.Children.toArray(children).find(
    c => React.isValidElement(c) && (c as React.ReactElement).type === 'code'
  ) as React.ReactElement<{ className?: string }> | undefined;

  const rawClass = codeEl?.props?.className ?? '';
  const langMatch = rawClass.match(/language-(\w+)/);
  const lang = langMatch?.[1]?.toLowerCase() ?? null;
  const label = lang ? (LANG_LABELS[lang] ?? lang.toUpperCase()) : null;
  const color = lang ? (LANG_COLORS[lang] ?? '#6b7280') : null;

  const copy = async () => {
    const text = preRef.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="code-block-wrap">
      <div className="code-block-header">
        {label && color ? (
          <span className="code-lang-badge" style={{ color, background: color + '14' }}>
            {label}
          </span>
        ) : (
          <span className="code-lang-badge code-lang-badge--plain">코드</span>
        )}
        <button className="code-copy-btn" onClick={copy} title="코드 복사">
          {copied ? (
            <><Icon icon="mdi:check" width={13} style={{ color: '#16a34a' }} /> 복사됨</>
          ) : (
            <><Icon icon="mdi:content-copy" width={13} /> 복사</>
          )}
        </button>
      </div>
      <pre {...props} ref={preRef} className="code-block-pre">
        {children}
      </pre>
    </div>
  );
}
