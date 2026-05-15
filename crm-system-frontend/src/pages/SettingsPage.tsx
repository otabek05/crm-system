import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '@iconify/react';
import { authApi } from '../api/auth';
import { notificationsApi } from '../api/notifications';
import type { NotifPrefs } from '../types';
import { toast } from 'react-toastify';

const NOTIF_ITEMS: { key: keyof Omit<NotifPrefs, 'enabled'>; label: string; icon: string }[] = [
  { key: 'newIssue',         label: '새 유지보수 이슈 등록',   icon: 'mdi:bug-outline' },
  { key: 'issueComment',     label: '이슈 댓글',             icon: 'mdi:comment-text-outline' },
  { key: 'newTask',          label: '새 작업 생성',           icon: 'mdi:checkbox-marked-circle-outline' },
  { key: 'taskAssigned',     label: '작업 할당',             icon: 'mdi:account-check-outline' },
  { key: 'newCalendarEvent', label: '새 일정 등록',           icon: 'mdi:calendar-plus' },
  { key: 'newDocument',      label: '새 문서 등록',           icon: 'mdi:file-document-plus-outline' },
  { key: 'newMember',        label: '새 멤버 합류',           icon: 'mdi:account-plus-outline' },
];

const DEFAULT_PREFS: NotifPrefs = {
  enabled: true,
  newIssue: true,
  issueComment: true,
  newTask: true,
  taskAssigned: true,
  newCalendarEvent: true,
  newDocument: false,
  newMember: true,
};

export function SettingsPage() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'profile' | 'notifications'>(
    searchParams.get('tab') === 'notifications' ? 'notifications' : 'profile'
  );

  // Profile
  const [name, setName]       = useState('');
  const [bio, setBio]         = useState('');
  const [saving, setSaving]   = useState(false);

  // Notifications
  const [prefs, setPrefs]           = useState<NotifPrefs>(DEFAULT_PREFS);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    authApi.me().then(user => {
      setName(user.name ?? '');
      setBio(user.bio ?? '');
      if (user.preferences?.notifications) {
        setPrefs(user.preferences.notifications);
      }
    }).catch(() => {});
  }, []);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      await authApi.updateMe({ name, bio });
      toast.success('프로필이 저장되었습니다');
    } catch {
      toast.error('저장 실패');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifs = async () => {
    setSavingPrefs(true);
    try {
      await notificationsApi.updatePreferences(prefs);
      toast.success('알림 설정이 저장되었습니다');
    } catch {
      toast.error('저장 실패');
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <div className="settings-page">
      <div className="settings-header">
        <Icon icon="mdi:cog-outline" width={22} />
        <h1>설정</h1>
      </div>

      <div className="settings-layout">
        <nav className="settings-nav">
          <button
            className={`settings-nav-item ${activeTab === 'profile' ? 'settings-nav-item--active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            <Icon icon="mdi:account-circle-outline" width={18} />
            프로필
          </button>
          <button
            className={`settings-nav-item ${activeTab === 'notifications' ? 'settings-nav-item--active' : ''}`}
            onClick={() => setActiveTab('notifications')}
          >
            <Icon icon="mdi:bell-outline" width={18} />
            알림 설정
          </button>
        </nav>

        <div className="settings-content">
          {activeTab === 'profile' && (
            <div className="settings-section">
              <h2>프로필 정보</h2>
              <div className="settings-field">
                <label>이름</label>
                <input
                  className="settings-input"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="이름을 입력하세요"
                />
              </div>
              <div className="settings-field">
                <label>자기소개</label>
                <textarea
                  className="settings-input settings-textarea"
                  value={bio}
                  onChange={e => setBio(e.target.value)}
                  placeholder="간단한 자기소개를 입력하세요"
                  rows={3}
                />
              </div>
              <button
                className="settings-save-btn"
                onClick={handleSaveProfile}
                disabled={saving}
              >
                <Icon icon={saving ? 'mdi:loading' : 'mdi:content-save-outline'} width={16} />
                {saving ? '저장 중...' : '저장'}
              </button>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="settings-section">
              <h2>알림 설정</h2>
              <p className="settings-desc">어떤 이벤트에 대해 알림을 받을지 선택하세요.</p>

              <div className="notif-settings-card">
                <label className="notif-settings-row notif-settings-master">
                  <div className="notif-settings-row-left">
                    <Icon icon="mdi:bell-outline" width={20} />
                    <div>
                      <div className="notif-settings-label">알림 전체 켜기/끄기</div>
                      <div className="notif-settings-sub">모든 알림을 일괄 제어합니다</div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    className="notif-toggle"
                    checked={prefs.enabled}
                    onChange={e => setPrefs(p => ({ ...p, enabled: e.target.checked }))}
                  />
                </label>

                <div className={`notif-settings-items ${!prefs.enabled ? 'notif-settings-items--disabled' : ''}`}>
                  {NOTIF_ITEMS.map(item => (
                    <label key={item.key} className="notif-settings-row">
                      <div className="notif-settings-row-left">
                        <Icon icon={item.icon} width={18} />
                        <span className="notif-settings-label">{item.label}</span>
                      </div>
                      <input
                        type="checkbox"
                        className="notif-toggle"
                        checked={prefs[item.key]}
                        disabled={!prefs.enabled}
                        onChange={e => setPrefs(p => ({ ...p, [item.key]: e.target.checked }))}
                      />
                    </label>
                  ))}
                </div>
              </div>

              <button
                className="settings-save-btn"
                onClick={handleSaveNotifs}
                disabled={savingPrefs}
              >
                <Icon icon={savingPrefs ? 'mdi:loading' : 'mdi:content-save-outline'} width={16} />
                {savingPrefs ? '저장 중...' : '저장'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
