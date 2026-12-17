import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Pencil, Trash2, Undo2, Ban, CalendarDays } from 'lucide-react';
import toast from 'react-hot-toast';
import StatusBadge, { expiryText } from './StatusBadge.jsx';
import { setGroceryStatus, deleteGrocery } from '../api/groceries.js';
import { getErrorMessage } from '../api/client.js';
import { useNotifications } from '../context/NotificationContext.jsx';

const BORDER = {
  fresh: 'border-l-green-500',
  expiring_soon: 'border-l-orange-500',
  expired: 'border-l-red-500',
};

const formatDate = (ymd) =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function ActionButton({ icon: Icon, label, onClick, disabled, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 ${className}`}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </button>
  );
}

export default function GroceryCard({ item, categoryLabel, onChanged }) {
  const [busy, setBusy] = useState(false);
  const { refresh: refreshReminders } = useNotifications();
  const active = item.status === 'active';

  const run = async (fn, message) => {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      onChanged();
      refreshReminders(); // keep the bell count in step
    } catch (err) {
      toast.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  const onDelete = () => {
    if (!window.confirm(`Delete "${item.name}"? This can't be undone.`)) return;
    run(() => deleteGrocery(item.id), `${item.name} deleted`);
  };

  return (
    <article className={`flex flex-col rounded-xl border border-slate-200 border-l-4 bg-white p-4 shadow-sm ${active ? BORDER[item.expiryStatus] : 'border-l-slate-300 opacity-80'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">{item.name}</h3>
          <p className="text-sm text-slate-500">
            {item.quantity} {item.unit} · {categoryLabel(item.category)}
          </p>
        </div>
        {active ? (
          <StatusBadge expiryStatus={item.expiryStatus} />
        ) : (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-600">{item.status}</span>
        )}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-600">
        <CalendarDays className="h-4 w-4 text-slate-400" />
        {formatDate(item.expiryDate)}
        {active && <span className="text-slate-400">· {expiryText(item.daysLeft)}</span>}
      </p>
      {item.notes && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.notes}</p>}
      <div className="h-4" />

      <div className="mt-auto flex flex-wrap gap-1 border-t border-slate-100 pt-3">
        {/* mt-auto pins actions to the bottom so cards in a row line up */}
        {active ? (
          <>
            <ActionButton icon={Check} label="Used" className="text-green-700" disabled={busy}
              onClick={() => run(() => setGroceryStatus(item.id, 'used'), `${item.name} marked as used`)} />
            <ActionButton icon={Ban} label="Discard" className="text-orange-700" disabled={busy}
              onClick={() => run(() => setGroceryStatus(item.id, 'discarded'), `${item.name} discarded`)} />
            <Link to={`/groceries/${item.id}/edit`} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100">
              <Pencil className="h-3.5 w-3.5" /> Edit
            </Link>
          </>
        ) : (
          <ActionButton icon={Undo2} label="Restore" className="text-brand-700" disabled={busy}
            onClick={() => run(() => setGroceryStatus(item.id, 'active'), `${item.name} restored`)} />
        )}
        <ActionButton icon={Trash2} label="Delete" className="ml-auto text-red-600" disabled={busy} onClick={onDelete} />
      </div>
    </article>
  );
}
