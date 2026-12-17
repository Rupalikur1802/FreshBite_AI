import { useEffect, useState } from 'react';
import { getHealth } from '../api/system.js';
import { getErrorMessage } from '../api/client.js';

function StatusPill({ label, value, ok }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3">
      <span className="text-slate-600">{label}</span>
      <span
        className={`rounded-full px-3 py-1 text-sm font-medium ${
          ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default function Home() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  return (
    <section className="mx-auto max-w-xl text-center">
      <h1 className="text-3xl font-bold text-slate-900">FreshBite AI</h1>
      <p className="mt-2 text-slate-600">
        Track your groceries, catch items before they expire, and cook with what you already have.
      </p>

      <div className="mt-8 space-y-3 text-left">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">System status</h2>
        {!health && !error && <p className="text-slate-500">Checking...</p>}
        {error && <StatusPill label="Server" value={error} ok={false} />}
        {health && (
          <>
            <StatusPill label="Server" value={health.status} ok={health.status === 'ok'} />
            <StatusPill label="Database" value={health.db} ok={health.db === 'connected'} />
          </>
        )}
      </div>
    </section>
  );
}
