import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Icon } from '@iconify/react';
import { reportsApi } from '../api/reports';
import { reportTemplatesApi } from '../api/reportTemplates';
import type { Report, ReportPeriod, ReportTemplate } from '../types';
import type { RootState } from '../store/store';
import { DocRenderer } from '../components/Document/DocRenderer';
import { SlashEditor } from '../components/Document/SlashEditor';
import { toast } from 'react-toastify';
import { format, startOfWeek, endOfWeek } from 'date-fns';
import { useAuth } from '../hooks/useAuth';
import { useRole } from '../hooks/useRole';
import { UserAvatar } from '../components/User/UserCard';

// ── Template helpers ──────────────────────────────────────────
function applyTemplate(tpl: ReportTemplate, title: string, weekStart: Date, carry: string): string {
  return tpl.content
    .replace(/{제목}/g,             title || tpl.name)
    .replace(/{이전_다음주_계획}/g, carry || '-')
    .replace(/{날짜}/g,             format(new Date(), 'yyyy년 M월 d일'))
    .replace(/{주간범위}/g,         `${format(weekStart, 'M월 d일')}–${format(endOfWeek(weekStart, { weekStartsOn: 1 }), 'M월 d일')}`)
    .replace(/{월}/g,               format(new Date(), 'yyyy년 M월'));
}

function extractNextWeekPlan(content: string): string {
  const lines = content.split('\n');
  const idx = lines.findIndex(l => l.includes('다음 주 계획'));
  if (idx === -1) return '';
  const out: string[] = [];
  for (let i = idx + 1; i < lines.length; i++) {
    if (/^#{1,3}\s/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

function weekLabel(r: Report) {
  if (r.weekStart && r.weekEnd)
    return `${format(new Date(r.weekStart), 'M월 d일')} – ${format(new Date(r.weekEnd), 'M월 d일')}`;
  return format(new Date(r.createdAt), 'yyyy년 M월 d일');
}

const PERIOD_TABS: { key: ReportPeriod | 'all'; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'weekly', label: '주간' },
  { key: 'monthly', label: '월간' },
  { key: 'custom', label: '기타' },
];

// ── Template manager modal ────────────────────────────────────
function TemplateManager({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [editing, setEditing]     = useState<ReportTemplate | null>(null);
  const [form, setForm]           = useState({ name: '', icon: '', desc: '', content: '' });
  const [saving, setSaving]       = useState(false);

  useEffect(() => { reportTemplatesApi.list().then(setTemplates).catch(() => {}); }, []);

  const startEdit = (t: ReportTemplate) => {
    setEditing(t);
    setForm({ name: t.name, icon: t.icon, desc: t.desc, content: t.content });
  };
  const startNew = () => {
    setEditing({ id: '', name: '', icon: '', desc: '', content: '', isDefault: false, createdBy: '', createdAt: '', updatedAt: '' });
    setForm({ name: '', icon: '', desc: '', content: '' });
  };

  const save = async () => {
    if (!form.name.trim() || !form.content.trim()) return;
    setSaving(true);
    try {
      if (editing?.id) {
        const t = await reportTemplatesApi.update(editing.id, form);
        setTemplates(prev => prev.map(x => x.id === t.id ? t : x));
      } else {
        const t = await reportTemplatesApi.create(form);
        setTemplates(prev => [...prev, t]);
      }
      toast.success('저장되었습니다');
      setEditing(null);
      onSaved();
    } catch (e: any) {
      toast.error(e?.response?.data?.error ?? '저장 실패');
    } finally { setSaving(false); }
  };

  const del = async (t: ReportTemplate) => {
    if (t.isDefault) { toast.error('기본 템플릿은 삭제할 수 없습니다'); return; }
    if (!confirm('이 템플릿을 삭제하시겠습니까?')) return;
    try {
      await reportTemplatesApi.delete(t.id);
      setTemplates(prev => prev.filter(x => x.id !== t.id));
      if (editing?.id === t.id) setEditing(null);
      toast.success('삭제되었습니다');
      onSaved();
    } catch { toast.error('삭제 실패'); }
  };

  const defaults = templates.filter(t => t.isDefault);
  const custom   = templates.filter(t => !t.isDefault);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width: 720, maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <h2 className="modal-title">보고서 템플릿 관리</h2>
          <button className="modal-close" onClick={onClose}><Icon icon="mdi:close" width={20} /></button>
        </div>
        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Left list */}
          <div style={{ width: 230, borderRight: '1px solid #e5e7eb', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '10px 10px 6px' }}>
              <button className="btn btn-primary btn-sm" style={{ width: '100%' }} onClick={startNew}>
                <Icon icon="mdi:plus" width={14} /> 새 템플릿 만들기
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '0 6px 8px' }}>
              {/* Default templates */}
              {defaults.length > 0 && (
                <>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '8px 6px 4px' }}>기본 제공</div>
                  {defaults.map(t => (
                    <div key={t.id}
                      className={`tpl-mgr-item ${editing?.id === t.id ? 'tpl-mgr-item--active' : ''}`}
                      onClick={() => startEdit(t)}
                      style={{ opacity: 0.75 }}
                    >
                      <span>{t.icon}</span>
                      <span style={{ flex: 1, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
                      <Icon icon="mdi:lock-outline" width={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
                    </div>
                  ))}
                </>
              )}

              {/* Custom templates */}
              {custom.length > 0 && (
                <>
                  <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '8px 6px 4px' }}>커스텀</div>
                  {custom.map(t => (
                    <div key={t.id}
                      className={`tpl-mgr-item ${editing?.id === t.id ? 'tpl-mgr-item--active' : ''}`}
                      onClick={() => startEdit(t)}
                    >
                      <span>{t.icon}</span>
                      <span style={{ flex: 1, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
                      <button className="tpl-mgr-del" onClick={e => { e.stopPropagation(); del(t); }}>
                        <Icon icon="mdi:close" width={12} />
                      </button>
                    </div>
                  ))}
                </>
              )}

              {custom.length === 0 && defaults.length === 0 && (
                <div style={{ fontSize: '0.82rem', color: '#94a3b8', padding: '12px 6px' }}>템플릿이 없습니다</div>
              )}
            </div>
          </div>

          {/* Right editor */}
          <div style={{ flex: 1, padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {editing ? (
              <>
                {editing.isDefault && (
                  <div style={{ background: '#fefce8', border: '1px solid #fde68a', borderRadius: 6, padding: '8px 12px', fontSize: '0.82rem', color: '#92400e', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Icon icon="mdi:lock-outline" width={14} />
                    기본 템플릿은 읽기 전용입니다. 복사하여 커스텀 템플릿으로 만드세요.
                    <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto', fontSize: '0.78rem' }}
                      onClick={() => {
                        setEditing({ id: '', name: editing.name + ' (복사)', icon: editing.icon, desc: editing.desc, content: editing.content, isDefault: false, createdBy: '', createdAt: '', updatedAt: '' });
                        setForm({ name: editing.name + ' (복사)', icon: editing.icon, desc: editing.desc, content: editing.content });
                      }}>
                      복사하여 편집
                    </button>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <div className="field" style={{ width: 64 }}>
                    <label>아이콘</label>
                    <input className="input" value={form.icon} disabled={editing.isDefault}
                      onChange={e => setForm(p => ({ ...p, icon: e.target.value }))}
                      style={{ textAlign: 'center', fontSize: '1.2rem' }} />
                  </div>
                  <div className="field" style={{ flex: 1 }}>
                    <label>이름 *</label>
                    <input className="input" value={form.name} disabled={editing.isDefault}
                      onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                      placeholder="예: 분기 보고서" />
                  </div>
                </div>
                <div className="field">
                  <label>설명</label>
                  <input className="input" value={form.desc} disabled={editing.isDefault}
                    onChange={e => setForm(p => ({ ...p, desc: e.target.value }))} placeholder="짧은 설명" />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label>
                    내용 (마크다운)
                    {!editing.isDefault && (
                      <span style={{ fontWeight: 400, color: '#3b82f6', fontSize: '0.75rem', marginLeft: 8 }}>
                        변수: {'{제목}'} {'{날짜}'} {'{주간범위}'} {'{월}'} {'{이전_다음주_계획}'}
                      </span>
                    )}
                  </label>
                  <textarea className="input" rows={16} value={form.content} disabled={editing.isDefault}
                    onChange={e => setForm(p => ({ ...p, content: e.target.value }))}
                    style={{ fontFamily: 'monospace', fontSize: '0.8rem', resize: 'vertical' }} />
                </div>
                {!editing.isDefault && (
                  <div className="modal-actions">
                    <button className="btn btn-ghost" onClick={() => setEditing(null)}>취소</button>
                    <button className="btn btn-primary" onClick={save} disabled={saving || !form.name.trim()}>
                      {saving ? '저장 중...' : '저장'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div style={{ color: '#94a3b8', fontSize: '0.85rem', padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <Icon icon="mdi:file-document-outline" width={40} style={{ color: '#e2e8f0' }} />
                <span>← 왼쪽에서 템플릿을 선택하거나 새로 만드세요</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────
export function MyReportsPage() {
  const projects    = useSelector((s: RootState) => s.projects.items);
  const { user }    = useAuth();
  const { isAdmin } = useRole();

  const [reports, setReports]           = useState<Report[]>([]);
  const [selected, setSelected]         = useState<Report | null>(null);
  const [editing, setEditing]           = useState(false);
  const [content, setContent]           = useState('');
  const [dirty, setDirty]               = useState(false);
  const [saving, setSaving]             = useState(false);
  const [periodFilter, setPeriodFilter] = useState<ReportPeriod | 'all'>('all');
  const [authorFilter, setAuthorFilter] = useState<'all' | 'mine'>('mine');
  const [showCreate, setShowCreate]     = useState(false);
  const [showTplMgr, setShowTplMgr]     = useState(false);
  const [templates, setTemplates]       = useState<ReportTemplate[]>([]);
  const [tplId, setTplId]               = useState('');

  // create form state
  const [cfTitle, setCfTitle]   = useState('');
  const [cfPeriod, setCfPeriod] = useState<ReportPeriod>('weekly');
  const [cfProject, setCfProject] = useState('');
  const [cfStart, setCfStart]   = useState(format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd'T'HH:mm"));
  const [cfEnd, setCfEnd]       = useState(format(endOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd'T'HH:mm"));

  useEffect(() => { loadTemplates(); }, []);
  useEffect(() => { loadReports(); }, [periodFilter, authorFilter]);

  const loadTemplates = async () => {
    try {
      const tpls = await reportTemplatesApi.list();
      setTemplates(tpls);
      if (tpls.length > 0 && !tplId) setTplId(tpls[0].id);
    } catch {}
  };

  const loadReports = async () => {
    try {
      const period = periodFilter === 'all' ? undefined : periodFilter;
      let data: Report[];
      if (isAdmin && authorFilter === 'all') {
        data = await reportsApi.list({ period });
      } else {
        data = await reportsApi.list({ period });
      }
      setReports(data);
    } catch {}
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const tpl = templates.find(t => t.id === tplId) ?? templates[0];
    if (!tpl) return;
    let carry = '';
    const isWeeklyTpl = tpl.name.includes('주간') || tpl.content.includes('{이전_다음주_계획}');
    if (isWeeklyTpl) {
      const latest = reports.find(r => r.period === 'weekly');
      if (latest) carry = extractNextWeekPlan(latest.content);
    }
    const body = applyTemplate(tpl, cfTitle, new Date(cfStart), carry);
    try {
      const report = await reportsApi.create({
        title: cfTitle || tpl.name,
        content: body,
        projectId: cfProject || undefined,
        period: cfPeriod,
        weekStart: cfPeriod === 'weekly' ? new Date(cfStart).toISOString() : undefined,
        weekEnd:   cfPeriod === 'weekly' ? new Date(cfEnd).toISOString()   : undefined,
      });
      toast.success('보고서가 생성되었습니다');
      setShowCreate(false);
      setCfTitle('');
      setReports(prev => [report, ...prev]);
      setSelected(report); setContent(report.content); setEditing(true);
    } catch { toast.error('보고서 생성 실패'); }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await reportsApi.update(selected.id, { content });
      setSelected(updated);
      setReports(prev => prev.map(r => r.id === updated.id ? updated : r));
      toast.success('저장되었습니다'); setEditing(false); setDirty(false);
    } catch { toast.error('저장 실패'); }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('이 보고서를 삭제하시겠습니까?')) return;
    await reportsApi.delete(id);
    setReports(prev => prev.filter(r => r.id !== id));
    if (selected?.id === id) { setSelected(null); setEditing(false); }
    toast.success('삭제되었습니다');
  };

  const selectReport = (r: Report) => {
    setSelected(r); setContent(r.content); setEditing(false); setDirty(false); setShowCreate(false);
  };

  const projectName = (id?: string) => projects.find(p => p.id === id)?.name;

  return (
    <div className="myreports-page">
      {showTplMgr && (
        <TemplateManager onClose={() => setShowTplMgr(false)} onSaved={loadTemplates} />
      )}

      {/* ── Sidebar ── */}
      <aside className="myreports-sidebar">
        <div className="myreports-sidebar-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Icon icon="mdi:file-chart-outline" width={18} />
            <span className="myreports-sidebar-title">업무 보고서</span>
          </div>
          <div style={{ display: 'flex', gap: 2 }}>
            <button className="myreports-new-btn" onClick={() => setShowTplMgr(true)} title="템플릿 관리">
              <Icon icon="mdi:cog-outline" width={16} />
            </button>
            <button className="myreports-new-btn" onClick={() => { setShowCreate(true); setSelected(null); }} title="새 보고서">
              <Icon icon="mdi:plus" width={18} />
            </button>
          </div>
        </div>

        {/* Admin-only: view all vs mine */}
        {isAdmin && (
          <div style={{ padding: '0 12px 4px' }}>
            <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: 6, padding: 2 }}>
              {(['mine', 'all'] as const).map(v => (
                <button key={v}
                  style={{ flex: 1, fontSize: '0.76rem', padding: '4px 0', borderRadius: 5, fontWeight: 600,
                    background: authorFilter === v ? '#fff' : 'transparent',
                    color: authorFilter === v ? '#1e293b' : '#64748b',
                    boxShadow: authorFilter === v ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    border: 'none', cursor: 'pointer', transition: 'all 0.15s' }}
                  onClick={() => setAuthorFilter(v)}
                >
                  {v === 'mine' ? '내 보고서' : '전체 직원'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Period filter */}
        <div className="period-tabs" style={{ padding: '4px 8px 8px' }}>
          {PERIOD_TABS.map(t => (
            <button key={t.key}
              className={`period-tab ${periodFilter === t.key ? 'period-tab--active' : ''}`}
              onClick={() => setPeriodFilter(t.key)}
            >{t.label}</button>
          ))}
        </div>

        <nav className="myreports-list">
          {reports.length === 0 && <div className="myreports-empty-list">보고서가 없습니다</div>}
          {reports.map(r => (
            <div key={r.id} className={`myreports-item ${selected?.id === r.id ? 'myreports-item--active' : ''}`}>
              <button className="myreports-item-btn" onClick={() => selectReport(r)}>
                <Icon icon="mdi:file-chart-outline" width={15} style={{ flexShrink: 0, color: '#64748b' }} />
                <div className="myreports-item-text">
                  <span className="myreports-item-title">{r.title}</span>
                  <div className="myreports-item-meta">
                    {weekLabel(r)}
                    {isAdmin && authorFilter === 'all' && (
                      <UserAvatar userId={r.authorId} size={14} />
                    )}
                    {projectName(r.projectId) && (
                      <span className="myreports-item-proj"> · {projectName(r.projectId)}</span>
                    )}
                  </div>
                </div>
              </button>
              {(r.authorId === user?.id || isAdmin) && (
                <button className="myreports-item-del" onClick={e => { e.stopPropagation(); handleDelete(r.id); }}>
                  <Icon icon="mdi:close" width={13} />
                </button>
              )}
            </div>
          ))}
        </nav>
      </aside>

      {/* ── Main area ── */}
      <div className="myreports-main">
        {!selected && !showCreate && (
          <div className="myreports-welcome">
            <Icon icon="mdi:file-chart-outline" width={48} style={{ color: '#cbd5e1' }} />
            <h2>업무 보고서</h2>
            <p>주간·월간 업무 현황을 기록하고 팀과 공유하세요</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                <Icon icon="mdi:plus" width={16} /> 새 보고서 작성
              </button>
              <button className="btn btn-ghost" onClick={() => setShowTplMgr(true)}>
                <Icon icon="mdi:cog-outline" width={16} /> 템플릿 관리
              </button>
            </div>
          </div>
        )}

        {/* ── Create form ── */}
        {showCreate && (
          <div className="myreports-create">
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 20 }}>새 보고서</h2>

            {/* Template picker */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <div className="report-templates-label">템플릿 선택</div>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowTplMgr(true)}>
                  <Icon icon="mdi:cog-outline" width={14} /> 템플릿 관리
                </button>
              </div>
              <div className="report-template-grid">
                {templates.map(t => (
                  <button key={t.id} type="button"
                    className={`report-tpl-card ${tplId === t.id ? 'report-tpl-card--active' : ''}`}
                    onClick={() => setTplId(t.id)}
                  >
                    <span className="report-tpl-icon">{t.icon}</span>
                    <span className="report-tpl-label">{t.name}</span>
                    <span className="report-tpl-desc">{t.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <form className="myreports-create-form" onSubmit={handleCreate}>
              <div className="field">
                <label>제목 <span style={{ fontWeight: 400, color: '#94a3b8' }}>(비워두면 템플릿 이름 사용)</span></label>
                <input className="input" value={cfTitle} onChange={e => setCfTitle(e.target.value)}
                  placeholder={templates.find(t => t.id === tplId)?.name ?? ''} />
              </div>
              <div className="field">
                <label>기간 유형</label>
                <select className="input" value={cfPeriod} onChange={e => setCfPeriod(e.target.value as ReportPeriod)}>
                  <option value="weekly">주간</option>
                  <option value="monthly">월간</option>
                  <option value="custom">기타</option>
                </select>
              </div>
              {cfPeriod === 'weekly' && (
                <div style={{ display: 'flex', gap: 12 }}>
                  <div className="field" style={{ flex: 1 }}>
                    <label>시작일</label>
                    <input type="datetime-local" className="input" value={cfStart} onChange={e => setCfStart(e.target.value)} />
                  </div>
                  <div className="field" style={{ flex: 1 }}>
                    <label>종료일</label>
                    <input type="datetime-local" className="input" value={cfEnd} onChange={e => setCfEnd(e.target.value)} />
                  </div>
                </div>
              )}
              <div className="field">
                <label>프로젝트 연결 <span style={{ fontWeight: 400, color: '#94a3b8' }}>(선택)</span></label>
                <select className="input" value={cfProject} onChange={e => setCfProject(e.target.value)}>
                  <option value="">없음 (개인 보고서)</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="modal-actions" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>취소</button>
                <button type="submit" className="btn btn-primary" disabled={templates.length === 0}>
                  <Icon icon="mdi:pencil-outline" width={15} /> 만들고 편집하기
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ── Report editor / viewer ── */}
        {selected && !showCreate && (
          <div className="myreports-editor">
            <div className="myreports-editor-header">
              <div>
                <h1 className="myreports-editor-title">{selected.title}</h1>
                <div className="myreports-editor-meta">
                  <span className={`badge badge--${selected.period}`}>{selected.period}</span>
                  <span>{weekLabel(selected)}</span>
                  {isAdmin && <UserAvatar userId={selected.authorId} size={18} />}
                  {projectName(selected.projectId) && (
                    <span className="myreports-proj-badge">
                      <Icon icon="mdi:folder-outline" width={13} />
                      {projectName(selected.projectId)}
                    </span>
                  )}
                </div>
              </div>
              <div className="toolbar-actions">
                {editing ? (
                  <>
                    <button className="btn btn-sm btn-ghost" onClick={() => { setEditing(false); setContent(selected.content); }}>취소</button>
                    <button className="btn btn-sm btn-primary" onClick={handleSave} disabled={saving}>
                      {saving ? '저장 중...' : '저장'}
                    </button>
                  </>
                ) : (
                  <>
                    {dirty && (selected.authorId === user?.id || isAdmin) && (
                      <>
                        <button className="btn btn-sm btn-ghost" onClick={() => { setContent(selected.content); setDirty(false); }}>취소</button>
                        <button className="btn btn-sm btn-primary" onClick={handleSave} disabled={saving}>
                          {saving ? '저장 중...' : '저장'}
                        </button>
                      </>
                    )}
                    {!dirty && (selected.authorId === user?.id || isAdmin) && (
                      <button className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>
                        <Icon icon="mdi:pencil-outline" width={14} /> 편집
                      </button>
                    )}
                    {!dirty && (selected.authorId === user?.id || isAdmin) && (
                      <button className="btn btn-sm btn-ghost" style={{ color: '#ef4444' }} onClick={() => handleDelete(selected.id)}>
                        <Icon icon="mdi:trash-can-outline" width={14} /> 삭제
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {editing ? (
              /* ── Split: editor (left) + live preview (right) ── */
              <div className="docs-edit-split">
                <div className="docs-edit-left">
                  <div className="docs-edit-label">편집 — <span style={{ fontWeight: 400 }}>/ 를 입력하면 표·이미지·제목 등을 삽입할 수 있습니다</span></div>
                  <div style={{ flex: 1, overflowY: 'auto', padding: '12px 28px 24px' }}>
                    <SlashEditor
                      value={content}
                      onChange={setContent}
                      splitless
                      module="docs"
                      category="internal"
                      placeholder="보고서 내용을 작성하세요..."
                    />
                  </div>
                </div>
                <div className="docs-edit-right">
                  <div className="docs-edit-label">미리보기</div>
                  <div className="docs-edit-preview">
                    {content ? (
                      <DocRenderer
                        content={content}
                        onTableEdit={(_, newMd) => setContent(newMd)}
                      />
                    ) : (
                      <p style={{ color: '#c4c4c0', fontStyle: 'italic' }}>내용을 입력하면 여기에 미리보기가 표시됩니다...</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* ── View mode: full-width rendered (tables editable) ── */
              <div className="report-view-body">
                <DocRenderer
                  content={content}
                  onTableEdit={(_, newMd) => { setContent(newMd); setDirty(true); }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
