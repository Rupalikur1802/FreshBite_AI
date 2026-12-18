import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getSummary } from '../api/expiry.js';
import { expiryText } from './StatusBadge.jsx';
import Button from './Button.jsx';

// Today's date in the user's timezone, e.g. "2026-12-17"
const todayKey = (tz) => {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
};

const storageKey = (userId) => `freshbite:alert:${userId}`;

/**
 * Once-a-day pop-up after login (docs/ARCHITECTURE.md §8): if the user has items
 * expiring soon or expired, list them. "Shown today" is remembered in localStorage.
 */
export default function ExpiryAlertModal() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (!user) return undefined;
    const today = todayKey(user.timezone);
    if (localStorage.getItem(storageKey(user.id)) === today) return undefined;

    let alive = true;
    getSummary()
      .then((s) => {
        if (!alive) return;
        localStorage.setItem(storageKey(user.id), today);
        if (s.expiringSoon > 0 || s.expired > 0) setSummary(s);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  if (!summary) return null;

  const close = () => setSummary(null);
  const view = () => {
    close();
    navigate(`/groceries?tab=${summary.expiringSoon > 0 ? 'expiring' : 'expired'}`);
  };

  const headline = [
    summary.expiringSoon > 0 && `${summary.expiringSoon} item${summary.expiringSoon > 1 ? 's' : ''} expire within 3 days`,
    summary.expired > 0 && `${summary.expired} expired`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="expiry-alert-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-orange-100 p-2 text-orange-600"><AlertTriangle className="h-5 w-5" /></span>
            <div>
              <h2 id="expiry-alert-title" className="text-lg font-semibold text-slate-900">Use these soon!</h2>
              <p className="text-sm text-slate-500">{headline}</p>
            </div>
          </div>
          <button onClick={close} className="rounded-md p-1 text-slate-400 hover:bg-slate-100" aria-label="Dismiss">
            <X className="h-5 w-5" />
          </button>
        </div>

        <ul className="mt-5 space-y-2">
          {summary.expiringSoonItems.map((i) => (
            <li key={i.id} className="flex items-center justify-between rounded-lg bg-orange-50 px-3 py-2 text-sm">
              <span className="font-medium text-slate-800">{i.name}</span>
              <span className="text-orange-700">{expiryText(i.daysLeft)}</span>
            </li>
          ))}
          {summary.expiredItems.map((i) => (
            <li key={i.id} className="flex items-center justify-between rounded-lg bg-red-50 px-3 py-2 text-sm">
              <span className="font-medium text-slate-800">{i.name}</span>
              <span className="text-red-700">{expiryText(i.daysLeft)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" onClick={close}>Dismiss</Button>
          <Button variant="secondary" onClick={view}>View items</Button>
          <Button onClick={() => { close(); navigate('/recipes?go=1'); }}>Get recipes</Button>
        </div>
      </div>
    </div>
  );
}
