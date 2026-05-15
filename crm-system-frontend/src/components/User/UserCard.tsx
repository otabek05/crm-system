import { useUser } from '../../hooks/useUserCache';

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1',
];

function colorFor(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) & 0xffffffff;
  return COLORS[Math.abs(hash) % COLORS.length];
}

interface AvatarProps {
  userId: string;
  size?: number;
}

/** Just the avatar circle with first letter of name */
export function UserAvatar({ userId, size = 32 }: AvatarProps) {
  const user = useUser(userId);
  const letter = user?.name?.[0]?.toUpperCase() ?? userId.slice(-1).toUpperCase();
  return (
    <div
      style={{
        width: size, height: size, borderRadius: '50%',
        background: colorFor(userId), color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: size * 0.4, fontWeight: 700, flexShrink: 0,
        userSelect: 'none',
      }}
      title={user ? `${user.name} (${user.email})` : userId}
    >
      {letter}
    </div>
  );
}

interface CardProps {
  userId: string;
  showEmail?: boolean;
  size?: 'sm' | 'md';
}

/** Avatar + name + optional email */
export function UserCard({ userId, showEmail = true, size = 'md' }: CardProps) {
  const user = useUser(userId);
  const avatarSize = size === 'sm' ? 24 : 32;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: size === 'sm' ? 6 : 10 }}>
      <UserAvatar userId={userId} size={avatarSize} />
      <div style={{ minWidth: 0 }}>
        <div style={{
          fontSize: size === 'sm' ? '0.82rem' : '0.9rem',
          fontWeight: 600, color: '#1e293b',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {user?.name ?? '…'}
        </div>
        {showEmail && user?.email && (
          <div style={{
            fontSize: '0.75rem', color: '#64748b',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {user.email}
          </div>
        )}
      </div>
    </div>
  );
}

interface InlineProps {
  userId: string;
}

/** Compact inline badge: avatar + name only */
export function UserBadge({ userId }: InlineProps) {
  const user = useUser(userId);
  return (
    <span className="user-badge">
      <UserAvatar userId={userId} size={18} />
      <span>{user?.name ?? '…'}</span>
    </span>
  );
}

/** Name-only span — no avatar, for use next to a separately rendered avatar */
export function UserName({ userId }: { userId: string }) {
  const user = useUser(userId);
  return (
    <span style={{ fontWeight: 600, fontSize: '0.82rem', color: '#1e293b' }}>
      {user?.name ?? '…'}
    </span>
  );
}
