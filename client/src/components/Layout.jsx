import { Link, NavLink, Outlet } from 'react-router-dom';
import { Leaf } from 'lucide-react';

const navClass = ({ isActive }) =>
  `px-3 py-2 rounded-md text-sm font-medium ${
    isActive ? 'bg-brand-100 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
  }`;

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <nav className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg text-brand-700">
            <Leaf className="h-6 w-6" /> FreshBite AI
          </Link>
          <div className="flex gap-1">
            <NavLink to="/login" className={navClass}>Login</NavLink>
            <NavLink to="/register" className={navClass}>Register</NavLink>
          </div>
        </nav>
      </header>
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      <footer className="py-4 text-center text-xs text-slate-400">
        FreshBite AI · Smart Kitchen & Food Waste Reducer
      </footer>
    </div>
  );
}
