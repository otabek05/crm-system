import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { User } from '../types';

// Module-level cache shared across all hook instances
const cache: Record<string, User> = {};
const listeners: Record<string, Set<(u: User) => void>> = {};
const pending: Set<string> = new Set();
let batchTimer: ReturnType<typeof setTimeout> | null = null;
const batchQueue: Set<string> = new Set();

function notify(userId: string, user: User) {
  listeners[userId]?.forEach(fn => fn(user));
}

function flushBatch() {
  if (batchQueue.size === 0) return;
  const ids = [...batchQueue];
  batchQueue.clear();
  batchTimer = null;

  api.get<{ data: User[] }>('/users/batch', { params: { ids: ids.join(',') } })
    .then(r => {
      (r.data.data ?? []).forEach(u => {
        cache[u.id] = u;
        pending.delete(u.id);
        notify(u.id, u);
      });
    })
    .catch(() => ids.forEach(id => pending.delete(id)));
}

function scheduleLoad(userId: string) {
  if (cache[userId] || pending.has(userId)) return;
  pending.add(userId);
  batchQueue.add(userId);
  if (!batchTimer) batchTimer = setTimeout(flushBatch, 20);
}

function subscribe(userId: string, fn: (u: User) => void) {
  if (!listeners[userId]) listeners[userId] = new Set();
  listeners[userId].add(fn);
  return () => listeners[userId]?.delete(fn);
}

/** Returns a single user by ID, fetched lazily and cached globally. */
export function useUser(userId: string | undefined): User | null {
  const [user, setUser] = useState<User | null>(userId ? cache[userId] ?? null : null);

  useEffect(() => {
    if (!userId) return;
    if (cache[userId]) { setUser(cache[userId]); return; }
    const unsub = subscribe(userId, u => setUser(u));
    scheduleLoad(userId);
    return () => { unsub(); };
  }, [userId]);

  return user;
}

/** Preload multiple user IDs at once. */
export function preloadUsers(ids: string[]) {
  ids.forEach(id => { if (id && !cache[id]) scheduleLoad(id); });
}
