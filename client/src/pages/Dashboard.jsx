import { useAuth } from '../context/AuthContext.jsx';

// Pantry overview arrives in Phases 3–4.
export default function Dashboard() {
  const { user } = useAuth();
  return (
    <section>
      <h1 className="text-2xl font-bold text-slate-900">Hi, {user.name} 👋</h1>
      <p className="mt-2 text-slate-500">Your pantry overview will appear here.</p>
    </section>
  );
}
