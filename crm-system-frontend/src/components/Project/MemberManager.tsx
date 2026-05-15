import { useState } from 'react';
import { projectsApi } from '../../api/projects';
import { Icon } from '@iconify/react';
import { api, unwrap } from '../../api/client';
import type { ApiResponse } from '../../api/client';
import type { Project, MemberRole, User } from '../../types';
import { UserCard } from '../User/UserCard';
import { toast } from 'react-toastify';

interface Props {
  project: Project;
  onUpdated: () => void;
}

const ROLES: MemberRole[] = ['editor', 'viewer'];
const ROLE_KO: Record<string, string> = { owner: '소유자', editor: '편집자', viewer: '뷰어' };

export function MemberManager({ project, onUpdated }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingRole, setAddingRole] = useState<Record<string, MemberRole>>({});

  const searchUsers = async (q: string) => {
    setQuery(q);
    if (q.length < 2) { setResults([]); return; }
    setSearching(true);
    try {
      const data = await unwrap(await api.get<ApiResponse<User[]>>(`/users/search?q=${encodeURIComponent(q)}`));
      // Filter out already-members
      const memberIds = new Set(project.members.map((m) => m.userId));
      setResults(data.filter((u) => !memberIds.has(u.id)));
    } finally {
      setSearching(false);
    }
  };

  const addMember = async (userId: string) => {
    const role = addingRole[userId] ?? 'editor';
    try {
      await projectsApi.addMember(project.id, userId, role);
      toast.success('멤버가 추가되었습니다');
      setResults((prev) => prev.filter((u) => u.id !== userId));
      setQuery('');
      onUpdated();
    } catch {
      toast.error('멤버 추가 실패');
    }
  };

  const removeMember = async (userId: string) => {
    try {
      await projectsApi.removeMember(project.id, userId);
      toast.success('멤버가 제거되었습니다');
      onUpdated();
    } catch {
      toast.error('멤버 제거 실패');
    }
  };

  const updateRole = async (userId: string, role: MemberRole) => {
    try {
      await projectsApi.updateMemberRole(project.id, userId, role);
      toast.success('역할이 변경되었습니다');
      onUpdated();
    } catch {
      toast.error('역할 변경 실패');
    }
  };

  return (
    <div className="member-manager">
      <h3 className="member-manager-title">멤버 ({project.members.length}명)</h3>

      {/* Add member search */}
      <div className="member-search-wrap">
        <div className="member-search-row">
          <input
            className="input input-sm"
            placeholder="이름 또는 이메일로 사용자 검색..."
            value={query}
            onChange={(e) => searchUsers(e.target.value)}
            style={{ flex: 1 }}
          />
          {searching && <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>⟳</span>}
        </div>

        {results.length > 0 && (
          <div className="member-search-results">
            {results.map((u) => (
              <div key={u.id} className="member-search-item">
                <div className="user-avatar" style={{ width: 28, height: 28, fontSize: '0.75rem' }}>
                  {u.name[0].toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{u.name}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{u.email}</div>
                </div>
                <select
                  className="input input-sm"
                  style={{ width: 90 }}
                  value={addingRole[u.id] ?? 'editor'}
                  onChange={(e) => setAddingRole((r) => ({ ...r, [u.id]: e.target.value as MemberRole }))}
                >
                  {ROLES.map((r) => <option key={r} value={r}>{ROLE_KO[r]}</option>)}
                </select>
                <button className="btn btn-primary btn-sm" onClick={() => addMember(u.id)}>
                  추가
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Current member list */}
      <div className="member-list">
        {project.members.map((m) => (
          <div key={m.userId} className="member-row">
            <UserCard userId={m.userId} showEmail size="sm" />
            {m.role === 'owner' ? (
              <span className="badge badge--published">소유자</span>
            ) : (
              <>
                <select
                  className="input input-sm"
                  style={{ width: 90 }}
                  defaultValue={m.role}
                  onChange={(e) => updateRole(m.userId, e.target.value as MemberRole)}
                >
                  {ROLES.map((r) => <option key={r} value={r}>{ROLE_KO[r]}</option>)}
                </select>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ color: '#ef4444' }}
                  onClick={() => removeMember(m.userId)}
                  title="멤버 제거"
                >
                  <Icon icon="mdi:close" width={14} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
