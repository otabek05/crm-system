import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Icon } from '@iconify/react';
import type { RootState, AppDispatch } from '../../store/store';
import { toggleSidebar } from '../../store/slices/uiSlice';
import { documentsApi } from '../../api/documents';
import type { NotifType } from '../../api/notifications';
import type { Document } from '../../types';
import { useNotifications } from '../../hooks/useNotifications';

const NOTIF_ICONS: Record<NotifType, string> = {
  new_issue:          'mdi:bug-outline',
  issue_comment:      'mdi:comment-text-outline',
  new_task:           'mdi:checkbox-marked-circle-outline',
  task_assigned:      'mdi:account-check-outline',
  new_calendar_event: 'mdi:calendar-plus',
  new_document:       'mdi:file-document-plus-outline',
  new_member:         'mdi:account-plus-outline',
  general:            'mdi:bell-outline',
};

export function TopBar() {
  const dispatch = useDispatch<AppDispatch>();
  const sidebarOpen = useSelector((s: RootState) => s.ui.sidebarOpen);
  const navigate = useNavigate();

  const { notifs, unread, markRead, markAllRead } = useNotifications();

  const [query, setQuery]     = useState('');
  const [results, setResults] = useState<Document[]>([]);
  const [searching, setSearching] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef  = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setResults([]);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    if (e.target.value.length < 2) { setResults([]); return; }
    setSearching(true);
    try {
      const data = await documentsApi.search(e.target.value);
      setResults(data);
    } finally { setSearching(false); }
  };

  const handleClickNotif = async (n: (typeof notifs)[0]) => {
    const url = await markRead(n);
    if (url) { navigate(url); setNotifOpen(false); }
  };

  return (
    <header className="topbar">
      <button
        className="topbar-icon-btn topbar-menu-btn"
        onClick={() => dispatch(toggleSidebar())}
        title={sidebarOpen ? '사이드바 닫기' : '사이드바 열기'}
      >
        <Icon icon={sidebarOpen ? 'mdi:menu-open' : 'mdi:menu'} width={22} />
      </button>

      <div className="topbar-search-wrap" ref={searchRef}>
        <Icon icon="mdi:magnify" width={18} className="topbar-search-icon" />
        <input
          type="search"
          className="topbar-search"
          placeholder="문서 검색..."
          value={query}
          onChange={handleSearch}
        />
        {searching && <Icon icon="mdi:loading" width={16} className="topbar-search-spin" />}
        {results.length > 0 && (
          <div className="search-dropdown">
            {results.map(doc => (
              <button
                key={doc.id}
                className="search-result-item"
                onClick={() => { navigate(`/workspace/${doc.projectId}/docs`); setQuery(''); setResults([]); }}
              >
                <Icon icon="mdi:file-document-outline" width={15} style={{ flexShrink: 0, color: '#64748b' }} />
                <span className="result-title">{doc.title}</span>
                <span className="result-status">{doc.status}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="topbar-actions">
        <div className="topbar-notif-wrap" ref={notifRef}>
          <button
            className={`topbar-icon-btn ${unread > 0 ? 'topbar-icon-btn--active' : ''}`}
            onClick={() => setNotifOpen(o => !o)}
            title="알림"
          >
            <Icon icon={unread > 0 ? 'mdi:bell-badge' : 'mdi:bell-outline'} width={22} />
            {unread > 0 && <span className="notif-dot">{unread > 9 ? '9+' : unread}</span>}
          </button>

          {notifOpen && (
            <div className="notif-panel">
              <div className="notif-panel-header">
                <span>알림</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {unread > 0 && (
                    <button className="notif-mark-all" onClick={markAllRead}>모두 읽음</button>
                  )}
                  <button
                    className="notif-settings-btn"
                    onClick={() => { navigate('/settings?tab=notifications'); setNotifOpen(false); }}
                    title="알림 설정"
                  >
                    <Icon icon="mdi:cog-outline" width={16} />
                  </button>
                </div>
              </div>
              <div className="notif-list">
                {notifs.length === 0 ? (
                  <div className="notif-empty">
                    <Icon icon="mdi:bell-off-outline" width={32} />
                    <span>새 알림이 없습니다</span>
                  </div>
                ) : (
                  notifs.map(n => (
                    <button
                      key={n.id}
                      className={`notif-item ${!n.isRead ? 'notif-item--unread' : ''}`}
                      onClick={() => handleClickNotif(n)}
                    >
                      <span className="notif-item-icon">
                        <Icon icon={NOTIF_ICONS[n.type ?? 'general']} width={16} />
                      </span>
                      <div className="notif-item-body">
                        <div className="notif-item-title">{n.title}</div>
                        <div className="notif-item-msg">{n.message}</div>
                        <div className="notif-item-time">
                          {new Date(n.createdAt).toLocaleString('ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
