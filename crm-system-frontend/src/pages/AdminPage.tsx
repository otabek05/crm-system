import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import { adminApi } from '../api/admin';
import type { User } from '../types';
import { toast } from 'react-toastify';
import { useRole } from '../hooks/useRole';
import { Navigate } from 'react-router-dom';

type RoleOption = 'admin' | 'user' | 'employee';

const ROLE_LABELS: Record<string, string> = { admin: '관리자', user: '직원', employee: '직원' };
const ROLE_COLORS: Record<string, string> = { admin: '#7c3aed', user: '#2563eb', employee: '#2563eb' };

const EMPTY_FORM = {
  name: '', email: '', password: '', role: 'user' as RoleOption,
  occupation: '', department: '', phone: '', bio: '',
};

function avatarColor(name: string) {
  const colors = ['#2563eb','#7c3aed','#db2777','#059669','#d97706','#dc2626','#0891b2'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffffffff;
  return colors[Math.abs(h) % colors.length];
}

export function AdminPage() {
  const { isAdmin } = useRole();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [editForm, setEditForm] = useState({ name: '', occupation: '', department: '', phone: '', bio: '' });
  const [saving, setSaving] = useState(false);

  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  useEffect(() => { loadUsers(); }, []);

  const loadUsers = async () => {
    setLoading(true);
    try { setUsers(await adminApi.listUsers()); }
    finally { setLoading(false); }
  };

  const handleCreate = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      toast.error('이름, 이메일, 비밀번호를 입력하세요');
      return;
    }
    setSaving(true);
    try {
      const user = await adminApi.createUser(form);
      setUsers(prev => [...prev, user]);
      toast.success(`${user.name} 계정이 생성되었습니다`);
      setShowCreate(false);
      setForm({ ...EMPTY_FORM });
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? '계정 생성 실패');
    } finally { setSaving(false); }
  };

  const handleEdit = async () => {
    if (!editTarget) return;
    setSaving(true);
    try {
      const updated = await adminApi.updateUser(editTarget.id, editForm);
      setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
      toast.success('정보가 업데이트되었습니다');
      setEditTarget(null);
    } catch { toast.error('업데이트 실패'); }
    finally { setSaving(false); }
  };

  const handleRoleChange = async (userId: string, role: RoleOption) => {
    try {
      const updated = await adminApi.updateRole(userId, role);
      setUsers(prev => prev.map(u => u.id === userId ? updated : u));
      toast.success('역할이 변경되었습니다');
    } catch { toast.error('역할 변경 실패'); }
  };

  const handleDelete = async (userId: string, name: string) => {
    if (!confirm(`"${name}" 계정을 정지하시겠습니까?`)) return;
    try {
      await adminApi.deleteUser(userId);
      setUsers(prev => prev.filter(u => u.id !== userId));
      toast.success('계정이 정지되었습니다');
    } catch { toast.error('처리 실패'); }
  };

  const openEdit = (u: User) => {
    setEditTarget(u);
    setEditForm({ name: u.name, occupation: u.occupation ?? '', department: u.department ?? '', phone: u.phone ?? '', bio: u.bio ?? '' });
  };

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    (u.department ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (u.occupation ?? '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="admin-page">
      <div className="admin-page-header">
        <div>
          <h1>직원 관리</h1>
          <p className="page-subtitle">{users.length}명의 구성원</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Icon icon="mdi:account-plus" width={18} /> 직원 추가
        </button>
      </div>

      <div className="admin-search-row">
        <Icon icon="mdi:magnify" width={16} style={{ color: '#9ca3af', flexShrink: 0 }} />
        <input
          className="input input-sm"
          placeholder="이름, 이메일, 부서, 직책 검색..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ flex: 1 }}
        />
      </div>

      {loading ? (
        <div className="loading">불러오는 중...</div>
      ) : (
        <div className="admin-cards">
          {filtered.map(u => (
            <div key={u.id} className="admin-card">
              <div className="admin-card-header">
                <div className="admin-card-avatar" style={{ background: avatarColor(u.name) }}>
                  {u.name[0]?.toUpperCase()}
                </div>
                <div className="admin-card-info">
                  <div className="admin-card-name">{u.name}</div>
                  <div className="admin-card-email">{u.email}</div>
                  {u.occupation && <div className="admin-card-occ">{u.occupation}{u.department ? ` · ${u.department}` : ''}</div>}
                </div>
                <span className="admin-role-badge" style={{ background: (ROLE_COLORS[u.role] ?? '#2563eb') + '18', color: ROLE_COLORS[u.role] ?? '#2563eb' }}>
                  {ROLE_LABELS[u.role] ?? u.role}
                </span>
              </div>

              {(u.phone || u.bio) && (
                <div className="admin-card-meta">
                  {u.phone && <span><Icon icon="mdi:phone-outline" width={13} /> {u.phone}</span>}
                  {u.bio && <span style={{ color: '#64748b', fontSize: '0.78rem', fontStyle: 'italic' }}>{u.bio.slice(0, 60)}{u.bio.length > 60 ? '…' : ''}</span>}
                </div>
              )}

              <div className="admin-card-actions">
                <select
                  className="input input-sm"
                  style={{ flex: 1 }}
                  value={u.role === 'employee' ? 'user' : u.role}
                  onChange={e => handleRoleChange(u.id, e.target.value as RoleOption)}
                >
                  <option value="user">직원</option>
                  <option value="admin">관리자</option>
                </select>
                <button className="btn btn-ghost btn-sm" onClick={() => openEdit(u)}>
                  <Icon icon="mdi:pencil-outline" width={14} /> 편집
                </button>
                <button className="btn btn-ghost btn-sm" style={{ color: '#ef4444' }} onClick={() => handleDelete(u.id, u.name)}>
                  정지
                </button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1/-1' }}>
              <Icon icon="mdi:account-search-outline" width={40} style={{ color: '#9ca3af' }} />
              <p>검색 결과가 없습니다</p>
            </div>
          )}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">직원 계정 만들기</h2>
              <button className="modal-close" onClick={() => setShowCreate(false)}><Icon icon="mdi:close" width={20} /></button>
            </div>
            <div className="modal-form">
              <div className="field-row">
                <div className="field">
                  <label>이름 *</label>
                  <input className="input" placeholder="홍길동" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
                </div>
                <div className="field">
                  <label>이메일 *</label>
                  <input className="input" type="email" placeholder="hong@company.com" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>직책</label>
                  <input className="input" placeholder="예: 선임 개발자" value={form.occupation} onChange={e => setForm(f => ({ ...f, occupation: e.target.value }))} />
                </div>
                <div className="field">
                  <label>부서</label>
                  <input className="input" placeholder="예: 개발팀" value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>전화번호</label>
                  <input className="input" placeholder="010-0000-0000" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
                </div>
                <div className="field">
                  <label>역할</label>
                  <select className="input" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value as RoleOption }))}>
                    <option value="user">직원</option>
                    <option value="admin">관리자</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>초기 비밀번호 *</label>
                <input className="input" type="password" placeholder="최소 4자" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
              </div>
              <div className="field">
                <label>소개 (선택)</label>
                <textarea className="input" rows={2} placeholder="간단한 소개..." value={form.bio} onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} />
              </div>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => { setShowCreate(false); setForm({ ...EMPTY_FORM }); }}>취소</button>
                <button className="btn btn-primary" onClick={handleCreate} disabled={saving}>
                  {saving ? '생성 중...' : '계정 만들기'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editTarget && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setEditTarget(null)}>
          <div className="modal">
            <div className="modal-header">
              <h2 className="modal-title">정보 편집 — {editTarget.name}</h2>
              <button className="modal-close" onClick={() => setEditTarget(null)}><Icon icon="mdi:close" width={20} /></button>
            </div>
            <div className="modal-form">
              <div className="field">
                <label>이름</label>
                <input className="input" value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>직책</label>
                  <input className="input" placeholder="예: 선임 개발자" value={editForm.occupation} onChange={e => setEditForm(f => ({ ...f, occupation: e.target.value }))} />
                </div>
                <div className="field">
                  <label>부서</label>
                  <input className="input" placeholder="예: 개발팀" value={editForm.department} onChange={e => setEditForm(f => ({ ...f, department: e.target.value }))} />
                </div>
              </div>
              <div className="field">
                <label>전화번호</label>
                <input className="input" placeholder="010-0000-0000" value={editForm.phone} onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))} />
              </div>
              <div className="field">
                <label>소개</label>
                <textarea className="input" rows={3} value={editForm.bio} onChange={e => setEditForm(f => ({ ...f, bio: e.target.value }))} />
              </div>
              <div className="modal-actions">
                <button className="btn btn-ghost" onClick={() => setEditTarget(null)}>취소</button>
                <button className="btn btn-primary" onClick={handleEdit} disabled={saving}>
                  {saving ? '저장 중...' : '저장'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
