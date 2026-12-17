import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext.jsx';
import Spinner from './Spinner.jsx';

const TAB_FOR_TYPE = { expiring_soon: 'expiring', expired: 'expired' };
const DOT = { expiring_soon: 'bg-orange-500', expired: 'bg-red-500' };

const when = (iso) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function NotificationBell() {
  const { notifications, unreadCount, loading, refresh, markRead, markAllRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  // Close on outside click / Escape
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open) refresh();
    setOpen((o) => !o);
  };

  const onSelect = async (n) => {
    setOpen(false);
    markRead(n.id).catch(() => {});
    navigate(`/groceries?tab=${TAB_FOR_TYPE[n.type]}`);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={toggle}
        className="relative rounded-md p-2 text-slate-600 hover:bg-slate-100"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-20 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Reminders</h2>
            {loading ? (
              <Spinner className="h-4 w-4 text-slate-400" />
            ) : (
              unreadCount > 0 && (
                <button onClick={markAllRead} className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
                </button>
              )
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No reminders. Everything is fresh! 🥬</p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => onSelect(n)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 ${n.read ? 'opacity-60' : ''}`}
                  >
                    <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${DOT[n.type]}`} />
                    <span className="min-w-0">
                      <span className={`block text-sm ${n.read ? 'text-slate-600' : 'font-medium text-slate-900'}`}>{n.message}</span>
                      <span className="text-xs text-slate-400">{when(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
