import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, ShoppingBasket, ChevronLeft, ChevronRight } from 'lucide-react';
import GroceryCard from '../components/GroceryCard.jsx';
import { FullPageSpinner } from '../components/Spinner.jsx';
import { inputClass } from '../components/FormInput.jsx';
import { listGroceries } from '../api/groceries.js';
import { getErrorMessage } from '../api/client.js';
import { useGroceryMeta } from '../hooks/useGroceryMeta.js';

const TABS = [
  { key: 'all', label: 'All', query: { status: 'active' } },
  { key: 'expiring', label: 'Expiring soon', query: { status: 'active', expiryStatus: 'expiring_soon' } },
  { key: 'expired', label: 'Expired', query: { status: 'active', expiryStatus: 'expired' } },
  { key: 'inactive', label: 'Used / Discarded', query: { status: 'inactive' } },
];

const SORTS = [
  { key: 'expiry', label: 'Nearest expiry', query: { sort: 'expiryDate', order: 'asc' } },
  { key: 'name', label: 'Name (A–Z)', query: { sort: 'name', order: 'asc' } },
  { key: 'newest', label: 'Newest first', query: { sort: 'createdAt', order: 'desc' } },
];

const EMPTY = {
  all: 'No groceries yet. Add your first item!',
  expiring: 'Nothing is expiring in the next 3 days. 🎉',
  expired: 'No expired items. Nice work!',
  inactive: 'Items you mark as used or discarded will appear here.',
};

const PAGE_SIZE = 12;

export default function Groceries() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0];
  const sort = SORTS.find((s) => s.key === params.get('sort')) ?? SORTS[0];
  const category = params.get('category') ?? '';
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const { categories, categoryLabel } = useGroceryMeta();
  const [search, setSearch] = useState(q);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Update URL params (filters survive refresh / back). Changing a filter resets to page 1.
  const update = useCallback(
    (changes, { keepPage = false } = {}) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v === '' || v == null) next.delete(k);
          else next.set(k, v);
        }
        if (!keepPage) next.delete('page');
        return next;
      });
    },
    [setParams],
  );

  // Debounce the search box
  useEffect(() => {
    if (search === q) return undefined;
    const t = setTimeout(() => update({ q: search.trim() }), 300);
    return () => clearTimeout(t);
  }, [search, q, update]);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await listGroceries({
        ...tab.query,
        ...sort.query,
        ...(category && { category }),
        ...(q && { q }),
        page,
        limit: PAGE_SIZE,
      });
      setResult(res);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [tab, sort, category, q, page]);

  useEffect(() => {
    load();
  }, [load]);

  const { items = [], meta } = result ?? {};

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">My Groceries</h1>
        <Link to="/groceries/new" className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700">
          <Plus className="h-4 w-4" /> Add item
        </Link>
      </div>

      <div className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => update({ tab: t.key === 'all' ? '' : t.key })}
            className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition ${
              t.key === tab.key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search groceries..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass()} pl-9`}
            aria-label="Search groceries"
          />
        </div>
        <select value={category} onChange={(e) => update({ category: e.target.value })} className={inputClass()} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
        <select value={sort.key} onChange={(e) => update({ sort: e.target.value === 'expiry' ? '' : e.target.value })} className={inputClass()} aria-label="Sort">
          {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
      </div>

      {error && (
        <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error} <button onClick={load} className="ml-2 font-medium underline">Try again</button>
        </div>
      )}

      {!result && !error && <FullPageSpinner />}

      {result && items.length === 0 && (
        <div className="mt-12 text-center text-slate-500">
          <ShoppingBasket className="mx-auto h-12 w-12 text-slate-300" />
          <p className="mt-3">{q || category ? 'No items match your filters.' : EMPTY[tab.key]}</p>
          {tab.key === 'all' && !q && !category && (
            <Link to="/groceries/new" className="mt-4 inline-block font-medium text-brand-600 hover:underline">Add an item</Link>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <GroceryCard key={item.id} item={item} categoryLabel={categoryLabel} onChanged={load} />
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <nav className="mt-8 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
          <button
            disabled={page <= 1}
            onClick={() => update({ page: page - 1 }, { keepPage: true })}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-slate-600">Page {meta.page} of {meta.totalPages} · {meta.total} items</span>
          <button
            disabled={page >= meta.totalPages}
            onClick={() => update({ page: page + 1 }, { keepPage: true })}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </section>
  );
}
