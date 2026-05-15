import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { notificationsApi, type Notification } from '../api/notifications';
import { toast } from 'react-toastify';

import { API_BASE, WS_BASE } from '../api/baseUrl';
const BASE_URL = API_BASE;
const WS_URL = `${WS_BASE}/ws/notifications`;
const RECONNECT_DELAY_MS = 3000;

function isTokenExpiredOrStale(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    // Refresh if expired or expiring within the next 60 seconds
    return (payload.exp - Date.now() / 1000) < 60;
  } catch {
    return true;
  }
}

async function getFreshToken(): Promise<string | null> {
  let token = localStorage.getItem('accessToken');
  if (!token) return null;

  if (isTokenExpiredOrStale(token)) {
    const refreshToken = localStorage.getItem('refreshToken');
    if (!refreshToken) return null;
    try {
      const { data } = await axios.post(
        `${BASE_URL}/auth/refresh`,
        { refreshToken }
      );
      const tokens = data.data.tokens;
      localStorage.setItem('accessToken', tokens.accessToken);
      localStorage.setItem('refreshToken', tokens.refreshToken);
      token = tokens.accessToken;
    } catch {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      window.location.href = '/login';
      return null;
    }
  }
  return token;
}

export function useNotifications() {
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const wsRef               = useRef<WebSocket | null>(null);
  const reconnectTimer      = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef          = useRef(true);

  const load = useCallback(async () => {
    try {
      const data = await notificationsApi.list();
      if (!mountedRef.current) return;
      setNotifs(data.items);
      setUnread(data.unread);
    } catch {}
  }, []);

  const connect = useCallback(async () => {
    const token = await getFreshToken();
    if (!token || !mountedRef.current) return;

    const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;

    ws.onopen = () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'notification' && msg.payload) {
          const n: Notification = {
            id:        msg.payload.id,
            type:      msg.payload.type,
            title:     msg.payload.title,
            message:   msg.payload.message,
            isRead:    false,
            actionURL: msg.payload.actionURL,
            createdAt: msg.payload.createdAt ?? new Date().toISOString(),
          };
          if (!mountedRef.current) return;
          setNotifs(prev => [n, ...prev]);
          setUnread(prev => prev + 1);
          toast.info(n.title, {
            autoClose: 5000,
            onClick: () => { if (n.actionURL) window.location.href = n.actionURL; },
          });
        }
      } catch {}
    };

    ws.onclose = () => {
      if (!mountedRef.current) return;
      reconnectTimer.current = setTimeout(() => {
        if (mountedRef.current) connect();
      }, RECONNECT_DELAY_MS);
    };

    ws.onerror = () => { ws.close(); };
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();
    connect();

    return () => {
      mountedRef.current = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [load, connect]);

  const markRead = useCallback(async (n: Notification) => {
    if (!n.isRead) await notificationsApi.markRead(n.id);
    setNotifs(prev => prev.map(x => x.id === n.id ? { ...x, isRead: true } : x));
    setUnread(prev => Math.max(0, prev - 1));
    return n.actionURL;
  }, []);

  const markAllRead = useCallback(async () => {
    await notificationsApi.markAllRead();
    setNotifs(prev => prev.map(n => ({ ...n, isRead: true })));
    setUnread(0);
  }, []);

  return { notifs, unread, markRead, markAllRead, reload: load };
}
