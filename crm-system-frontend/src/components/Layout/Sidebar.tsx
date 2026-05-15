import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { useAuth } from '../../hooks/useAuth';
import { useRole } from '../../hooks/useRole';
import { orgApi, type Organization } from '../../api/org';

export function Sidebar() {
  const { user, logout } = useAuth();
  const { isAdmin } = useRole();
  const navigate = useNavigate();
  const [org, setOrg] = useState<Organization | null>(null);

  useEffect(() => { orgApi.get().then(setOrg).catch(() => {}); }, []);

  const handleLogout = () => { logout(); navigate('/login'); };

  const navItems = [
    { to: '/dashboard', label: '조직 개요', icon: 'mdi:view-dashboard-outline' },
    { to: '/workspace', label: '프로젝트', icon: 'mdi:folder-multiple-outline' },
    { to: '/calendar', label: '캘린더', icon: 'mdi:calendar-month-outline' },
    { to: '/reports', label: '업무 보고서', icon: 'mdi:file-chart-outline' },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div
          className="sidebar-org-logo"
          style={{ background: org?.color ?? '#3b82f6' }}
          title={org?.name}
        >
          {org?.name?.[0]?.toUpperCase() ?? '◈'}
        </div>
        <span className="brand-name">{org?.name ?? '대륙 PM'}</span>
      </div>

      <nav className="sidebar-nav">
        {navItems.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
          >
            <Icon icon={item.icon} width={20} height={20} className="nav-icon" />
            <span className="nav-label">{item.label}</span>
          </NavLink>
        ))}

        {isAdmin && (
          <>
            <div className="nav-divider" />
            <div className="nav-section-label">관리</div>
            <NavLink to="/admin" className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}>
              <Icon icon="mdi:shield-account-outline" width={20} height={20} className="nav-icon" />
              <span className="nav-label">관리자 패널</span>
            </NavLink>
          </>
        )}
      </nav>

      <div className="sidebar-footer">
        <NavLink to="/settings" className="sidebar-footer-settings" title="설정">
          <div className="sidebar-avatar">{user?.name?.[0]?.toUpperCase()}</div>
          <div className="user-details">
            <span className="user-name">{user?.name}</span>
            <span className="user-email">{user?.email}</span>
          </div>
        </NavLink>
        <div style={{ display: 'flex', gap: 4 }}>
          <NavLink to="/settings" className="btn-logout" title="설정">
            <Icon icon="mdi:cog-outline" width={18} height={18} />
          </NavLink>
          <button onClick={handleLogout} className="btn-logout" title="로그아웃">
            <Icon icon="mdi:logout-variant" width={18} height={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}
