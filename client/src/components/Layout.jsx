import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Leaf, LogOut, Settings as SettingsIcon, LayoutDashboard, ShoppingBasket, ChefHat } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import NotificationBell from './NotificationBell.jsx';
import ExpiryAlertModal from './ExpiryAlertModal.jsx';

const navClass = ({ isActive }) =>
  `inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium ${
    isActive ? 'bg-brand-100 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
  }`;

function UserNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex items-center gap-1">
      <NavLink to="/dashboard" className={navClass}>
        <LayoutDashboard className="h-4 w-4" /> <span className="hidden sm:inline">Dashboard</span>
      </NavLink>
      <NavLink to="/groceries" className={navClass}>
        <ShoppingBasket className="h-4 w-4" /> <span className="hidden sm:inline">Groceries</span>
      </NavLink>
      <NavLink to="/recipes" className={navClass}>
        <ChefHat className="h-4 w-4" /> <span className="hidden sm:inline">Recipes</span>
      </NavLink>
      <NavLink to="/settings" className={navClass}>
        <SettingsIcon className="h-4 w-4" /> <span className="hidden sm:inline">Settings</span>
      </NavLink>
      <NotificationBell />
      <span className="mx-2 hidden text-sm text-slate-500 md:inline">{user.name}</span>
      <button onClick={onLogout} className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
        <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Logout</span>
      </button>
    </div>
  );
}

export default function Layout() {
  const { user, loading } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <nav className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2 font-bold text-lg text-brand-700">
            <Leaf className="h-6 w-6" /> FreshBite AI
          </Link>
          {!loading &&
            (user ? (
              <UserNav />
            ) : (
              <div className="flex gap-1">
                <NavLink to="/login" className={navClass}>Login</NavLink>
                <NavLink to="/register" className={navClass}>Register</NavLink>
              </div>
            ))}
        </nav>
      </header>
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      {user && <ExpiryAlertModal />}
      <footer className="py-4 text-center text-xs text-slate-400">
        FreshBite AI · Smart Kitchen & Food Waste Reducer
      </footer>
    </div>
  );
}
