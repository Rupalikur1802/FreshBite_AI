import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Sparkles, ChefHat, ShoppingBasket, Search } from 'lucide-react';
import RecipeCard, { DIET_LABELS } from '../components/RecipeCard.jsx';
import Button from '../components/Button.jsx';
import { FullPageSpinner } from '../components/Spinner.jsx';
import { inputClass } from '../components/FormInput.jsx';
import { suggestRecipes, listRecipes, searchRecipes } from '../api/recipes.js';
import { getSummary } from '../api/expiry.js';
import { getErrorMessage } from '../api/client.js';
import { expiryText } from '../components/StatusBadge.jsx';

const TABS = [
  { key: 'suggest', label: 'Suggestions' },
  { key: 'saved', label: 'Saved' },
  { key: 'history', label: 'History' },
];

const TIME_OPTIONS = [
  { value: '', label: 'Any time' },
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '1 hour' },
];

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-sm transition ${
        active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-300 text-slate-600 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  );
}

function SuggestPanel() {
  const [params, setParams] = useSearchParams();
  const [count, setCount] = useState('3');
  const [dietTags, setDietTags] = useState([]);
  const [maxTime, setMaxTime] = useState('');
  const [expiring, setExpiring] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null); // { message, code }
  const [loading, setLoading] = useState(false);
  const autoRan = useRef(false);

  useEffect(() => {
    getSummary().then((s) => setExpiring(s.expiringSoonItems)).catch(() => {});
  }, []);

  const toggleDiet = (t) => setDietTags((d) => (d.includes(t) ? d.filter((x) => x !== t) : [...d, t]));

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await suggestRecipes({
        count: Number(count),
        dietTags,
        ...(maxTime && { maxCookTimeMinutes: Number(maxTime) }),
      });
      setResult(data);
    } catch (err) {
      setError({ message: getErrorMessage(err), code: err?.response?.data?.error?.code });
    } finally {
      setLoading(false);
    }
  }, [count, dietTags, maxTime]);

  // "Get recipes" buttons elsewhere link here with ?go=1 to start straight away (once).
  useEffect(() => {
    if (params.get('go') === '1' && !autoRan.current) {
      autoRan.current = true;
      setParams((p) => {
        const n = new URLSearchParams(p);
        n.delete('go');
        return n;
      }, { replace: true });
      generate();
    }
  }, [params, setParams, generate]);

  const updateRecipe = (r) => setResult((res) => ({ ...res, recipes: res.recipes.map((x) => (x.id === r.id ? r : x)) }));
  const removeRecipe = (id) => setResult((res) => ({ ...res, recipes: res.recipes.filter((x) => x.id !== id) }));

  return (
    <>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {expiring.length > 0 ? (
          <div className="mb-4 text-sm">
            <span className="font-medium text-slate-700">Using first: </span>
            {expiring.map((i) => (
              <span key={i.id} className="mr-2 mt-1 inline-block rounded-full bg-orange-100 px-2.5 py-0.5 text-xs font-medium text-orange-800">
                {i.name} · {expiryText(i.daysLeft).replace('Expires ', '')}
              </span>
            ))}
          </div>
        ) : (
          <p className="mb-4 text-sm text-slate-500">Nothing is expiring soon. Recipes will use whatever is in your pantry.</p>
        )}

        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="count" className="mb-1 block text-xs font-medium text-slate-600">Recipes</label>
            <select id="count" value={count} onChange={(e) => setCount(e.target.value)} className={inputClass()}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="time" className="mb-1 block text-xs font-medium text-slate-600">Max cooking time</label>
            <select id="time" value={maxTime} onChange={(e) => setMaxTime(e.target.value)} className={inputClass()}>
              {TIME_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-600">Diet</span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(DIET_LABELS).map(([k, label]) => (
                <Chip key={k} active={dietTags.includes(k)} onClick={() => toggleDiet(k)}>{label}</Chip>
              ))}
            </div>
          </div>
          <Button onClick={generate} loading={loading} className="ml-auto">
            <Sparkles className="h-4 w-4" /> {result ? 'Try again' : 'Get recipes'}
          </Button>
        </div>
      </div>

      {loading && (
        <div className="py-16 text-center text-slate-500">
          <ChefHat className="mx-auto h-10 w-10 animate-bounce text-brand-600" />
          <p className="mt-3">Cooking up ideas from your pantry…</p>
        </div>
      )}

      {!loading && error && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error.message}
          {error.code === 'EMPTY_PANTRY' && (
            <Link to="/groceries/new" className="ml-2 inline-flex items-center gap-1 font-medium underline">
              <ShoppingBasket className="h-4 w-4" /> Add groceries
            </Link>
          )}
        </div>
      )}

      {!loading && result?.fallback && (
        <div className="mt-6 rounded-xl border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
          The AI is unavailable right now. Here are matching recipes you already have.
        </div>
      )}

      {!loading && result && (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {result.recipes.map((r, idx) => (
            <RecipeCard key={r.id} recipe={r} defaultOpen={idx === 0 && result.recipes.length === 1} onChange={updateRecipe} onDelete={removeRecipe} />
          ))}
        </div>
      )}

      {!loading && !result && !error && (
        <div className="py-16 text-center text-slate-500">
          <Sparkles className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3">Click <span className="font-medium text-slate-700">Get recipes</span> to turn your groceries into meal ideas.</p>
        </div>
      )}
    </>
  );
}

function RecipeList({ saved }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setData(null);
    listRecipes({ ...(saved && { saved: true }), page, limit: 10 })
      .then(setData)
      .catch((err) => setError(getErrorMessage(err)));
  }, [saved, page]);

  if (error) return <p className="mt-6 text-sm text-red-600">{error}</p>;
  if (!data) return <FullPageSpinner />;
  if (!data.recipes.length) {
    return (
      <p className="py-16 text-center text-slate-500">
        {saved ? 'Tap the ♥ on a recipe to keep it here.' : 'Recipes you generate will appear here.'}
      </p>
    );
  }

  const update = (r) =>
    setData((d) => ({ ...d, recipes: saved && !r.isSaved ? d.recipes.filter((x) => x.id !== r.id) : d.recipes.map((x) => (x.id === r.id ? r : x)) }));
  const remove = (id) => setData((d) => ({ ...d, recipes: d.recipes.filter((x) => x.id !== id) }));

  return (
    <>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {data.recipes.map((r) => <RecipeCard key={r.id} recipe={r} onChange={update} onDelete={remove} />)}
      </div>
      {data.meta.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
          <span className="text-slate-600">Page {data.meta.page} of {data.meta.totalPages}</span>
          <Button variant="secondary" disabled={page >= data.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      )}
    </>
  );
}

const MODES = [
  { key: 'hybrid', label: 'Hybrid', title: 'Words + meaning (best results)' },
  { key: 'keyword', label: 'Keywords', title: 'Exact words only' },
  { key: 'semantic', label: 'Meaning', title: 'Similar meaning, even with different words' },
];

function RecipeSearch({ query, onQuery }) {
  const [text, setText] = useState(query);
  const [mode, setMode] = useState('hybrid');
  const [dietTags, setDietTags] = useState([]);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => setText(query), [query]);

  // Debounce typing → URL (?q=), so searches survive refresh/back.
  useEffect(() => {
    const t = setTimeout(() => onQuery(text.trim()), 400);
    return () => clearTimeout(t);
  }, [text, onQuery]);

  useEffect(() => {
    if (query.length < 2) {
      setResults(null);
      setError('');
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setError('');
    searchRecipes({ q: query, mode, dietTags })
      .then((r) => alive && setResults(r))
      .catch((err) => alive && setError(getErrorMessage(err)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [query, mode, dietTags]);

  const toggleDiet = (t) => setDietTags((d) => (d.includes(t) ? d.filter((x) => x !== t) : [...d, t]));
  const update = (r) => setResults((list) => list.map((x) => (x.id === r.id ? r : x)));
  const remove = (id) => setResults((list) => list.filter((x) => x.id !== id));

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='Search recipes, e.g. "spinach paneer" or "something light with greens"'
            className={`${inputClass()} pl-9`}
            aria-label="Search recipes"
          />
        </div>
        <div className="inline-flex rounded-lg border border-slate-300 p-0.5" role="group" aria-label="Search mode">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              title={m.title}
              onClick={() => setMode(m.key)}
              aria-pressed={mode === m.key}
              className={`rounded-md px-3 py-1.5 text-sm ${mode === m.key ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {query.length >= 2 && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.entries(DIET_LABELS).map(([k, label]) => (
              <Chip key={k} active={dietTags.includes(k)} onClick={() => toggleDiet(k)}>{label}</Chip>
            ))}
          </div>
          <h2 className="mt-5 text-sm font-semibold text-slate-700">
            Results for “{query}” {results && !loading && <span className="font-normal text-slate-400">· {results.length} found</span>}
          </h2>
          {loading && <FullPageSpinner />}
          {!loading && error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          {!loading && !error && results?.length === 0 && (
            <p className="py-10 text-center text-slate-500">No recipes match. Try other words, the “Meaning” mode, or generate new ideas below.</p>
          )}
          {!loading && results?.length > 0 && (
            <div className="mt-4 grid gap-5 lg:grid-cols-2">
              {results.map((r) => <RecipeCard key={r.id} recipe={r} onChange={update} onDelete={remove} />)}
            </div>
          )}
          <hr className="my-8 border-slate-200" />
        </>
      )}
    </div>
  );
}

export default function Recipes() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.key === params.get('tab'))?.key ?? 'suggest';
  const query = params.get('q') ?? '';

  const setQuery = useCallback(
    (q) =>
      setParams((p) => {
        if ((p.get('q') ?? '') === q) return p;
        const n = new URLSearchParams(p);
        if (q) n.set('q', q);
        else n.delete('q');
        return n;
      }, { replace: true }),
    [setParams],
  );

  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">AI Recipes</h1>
      <p className="mt-1 text-slate-500">Meal ideas from what you already have, using items that expire soon first.</p>

      <RecipeSearch query={query} onQuery={setQuery} />

      <div className="mt-6 mb-5 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setParams(() => {
              const n = new URLSearchParams();
              if (query) n.set('q', query);
              if (t.key !== 'suggest') n.set('tab', t.key);
              return n;
            })}
            className={`border-b-2 px-4 py-2 text-sm font-medium transition ${
              t.key === tab ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'suggest' && <SuggestPanel />}
      {tab === 'saved' && <RecipeList saved />}
      {tab === 'history' && <RecipeList />}
    </section>
  );
}
