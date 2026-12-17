import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import {
  syncNotifications,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../api/expiry.js';

const NotificationContext = createContext(null);

const LIST_LIMIT = 20;

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  // Bring today's reminders up to date, then reload the list (docs/ARCHITECTURE.md §8).
  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      await syncNotifications();
      const data = await listNotifications({ limit: LIST_LIMIT });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // The bell is not critical; keep the last known state.
    } finally {
      setLoading(false);
    }
  }, [user]);

  // On login / page load
  useEffect(() => {
    if (user) refresh();
    else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user, refresh]);

  const markRead = useCallback(async (id) => {
    const target = notifications.find((n) => n.id === id);
    if (!target || target.read) return;
    await markNotificationRead(id);
    setNotifications((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  }, [notifications]);

  const markAllRead = useCallback(async () => {
    await markAllNotificationsRead();
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  }, []);

  const value = useMemo(
    () => ({ notifications, unreadCount, loading, refresh, markRead, markAllRead }),
    [notifications, unreadCount, loading, refresh, markRead, markAllRead],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationProvider>');
  return ctx;
}
