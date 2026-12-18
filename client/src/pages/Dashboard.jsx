import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ShoppingBasket, Package, Leaf, Clock, AlertOctagon, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getSummary } from '../api/expiry.js';
import { getErrorMessage } from '../api/client.js';
import { expiryText } from '../components/StatusBadge.jsx';
import { FullPageSpinner } from '../components/Spinner.jsx';

const CARDS = [
  { key: 'total', label: 'Total items', icon: Package, tab: '', style: 'bg-slate-100 text-slate-700' },
  { key: 'fresh', label: 'Fresh', icon: Leaf, tab: '', style: 'bg-green-100 text-green-700' },
  { key: 'expiringSoon', label: 'Expiring soon', icon: Clock, tab: 'expiring', style: 'bg-orange-100 text-orange-700' },
  { key: 'expired', label: 'Expired', icon: AlertOctagon, tab: 'expired', style: 'bg-red-100 text-red-700' },
];

function ActionCard({ to, icon: Icon, title, text }) {
  return (
    <Link to={to} className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-500 hover:shadow">
      <span className="rounded-xl bg-brand-100 p-3 text-brand-700"><Icon className="h-6 w-6" /></span>
      <span>
        <span className="block font-semibold text-slate-900">{title}</span>
        <span className="text-sm text-slate-500">{text}</span>
      </span>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getSummary().then(setSummary).catch((err) => setError(getErrorMessage(err)));
  }, []);

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Hi, {user.name} 👋</h1>
      <p className="mt-2 text-slate-500">Here's what's in your kitchen today.</p>

      {!user.hasSecurityAnswer && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-800">
          <span>Set your security question so you can reset your password if you forget it.</span>
          <Link to="/settings#security-question" className="font-medium underline">Set it now</Link>
        </div>
      )}

      {error && <p className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {!summary && !error && <FullPageSpinner />}

      {summary && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {CARDS.map(({ key, label, icon: Icon, tab, style }) => (
              <Link
                key={key}
                to={tab ? `/groceries?tab=${tab}` : '/groceries'}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow"
              >
                <span className={`inline-flex rounded-lg p-2 ${style}`}><Icon className="h-5 w-5" /></span>
                <p className="mt-3 text-3xl font-bold text-slate-900">{summary[key]}</p>
                <p className="text-sm text-slate-500">{label}</p>
              </Link>
            ))}
          </div>

          {summary.total === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <ShoppingBasket className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-3 text-slate-600">Your pantry is empty. Add your groceries to start tracking expiry dates.</p>
              <Link to="/groceries/new" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
                <Plus className="h-4 w-4" /> Add your first item
              </Link>
            </div>
          ) : (
            summary.expiringSoonItems.length > 0 && (
              <div className="mt-8 rounded-2xl border border-orange-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">Use these first</h2>
                  <div className="flex items-center gap-4">
                    <Link to="/groceries?tab=expiring" className="text-sm font-medium text-brand-600 hover:underline">See all</Link>
                    <Link to="/recipes?go=1" className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700">
                      <Sparkles className="h-4 w-4" /> Get recipes
                    </Link>
                  </div>
                </div>
                <ul className="mt-4 divide-y divide-slate-100">
                  {summary.expiringSoonItems.map((i) => (
                    <li key={i.id} className="flex items-center justify-between py-2 text-sm">
                      <span className="font-medium text-slate-800">{i.name}</span>
                      <span className="text-orange-700">{expiryText(i.daysLeft)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}
        </>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <ActionCard to="/groceries/new" icon={Plus} title="Add item" text="Log groceries you just bought" />
        <ActionCard to="/groceries" icon={ShoppingBasket} title="View groceries" text="See what's fresh, expiring or expired" />
        <ActionCard to="/recipes?go=1" icon={Sparkles} title="Get recipes" text="AI ideas using what expires first" />
      </div>
    </section>
  );
}
