import { Link } from 'react-router-dom';
import { Plus, ShoppingBasket } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

// Counts, reminders and the expiring-soon list arrive in Phase 4.
export default function Dashboard() {
  const { user } = useAuth();
  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Hi, {user.name} 👋</h1>
      <p className="mt-2 text-slate-500">What's in your kitchen today?</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link to="/groceries/new" className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-500 hover:shadow">
          <span className="rounded-xl bg-brand-100 p-3 text-brand-700"><Plus className="h-6 w-6" /></span>
          <span>
            <span className="block font-semibold text-slate-900">Add item</span>
            <span className="text-sm text-slate-500">Log groceries you just bought</span>
          </span>
        </Link>
        <Link to="/groceries" className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-500 hover:shadow">
          <span className="rounded-xl bg-brand-100 p-3 text-brand-700"><ShoppingBasket className="h-6 w-6" /></span>
          <span>
            <span className="block font-semibold text-slate-900">View groceries</span>
            <span className="text-sm text-slate-500">See what's fresh, expiring or expired</span>
          </span>
        </Link>
      </div>
    </section>
  );
}
