import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { GlobalSearch } from '../GlobalSearch';
import { AiJobBanner } from '../AiJobBanner';
import { useAuth } from '../../contexts/AuthContext';

const NAV: { to: string; label: string; end?: boolean; permission?: string }[] = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/leads', label: 'Leads', permission: 'leads:read' },
  { to: '/clients', label: 'Clients', permission: 'clients:read' },
  { to: '/deals', label: 'Deals', permission: 'deals:read' },
  { to: '/tasks', label: 'Tasks', permission: 'tasks:read' },
  { to: '/review', label: 'Review', permission: 'tasks:read' },
  { to: '/intelligence', label: 'Intelligence', permission: 'clients:read' },
  { to: '/users', label: 'Users', permission: 'users:read' },
  { to: '/sales', label: 'Sales', permission: 'sales:read' },
];

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'block rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive
      ? 'bg-white/10 text-white'
      : 'text-neutral-400 hover:bg-white/5 hover:text-neutral-200',
  ].join(' ');

export default function AppLayout() {
  const navigate = useNavigate();
  const { user, setUser, can } = useAuth();

  function logout() {
    localStorage.removeItem('mm_token');
    setUser(null);
    navigate('/login', { replace: true });
  }

  const visibleNav = NAV.filter(
    (item) => !item.permission || can(item.permission),
  );

  return (
    <div className="flex min-h-screen w-full bg-mm-bg font-sans">
      <aside className="flex w-56 shrink-0 flex-col bg-mm-sidebar lg:w-64">
        <div className="border-b border-white/10 px-5 py-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-neutral-500">
            Internal workspace
          </p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">Mind Melt</h1>
          <p className="mt-0.5 text-sm text-neutral-500">CRM · Tokyo</p>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 p-3">
          {visibleNav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end ?? false} className={navLinkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 border-t border-white/10 px-5 py-4">
          {user && (
            <div className="text-xs text-neutral-500">
              <p className="font-medium text-neutral-300">{user.name}</p>
              <p>{user.role.replace('_', ' ')}</p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="text-xs text-neutral-500 transition-colors hover:text-neutral-300"
          >
            Sign out
          </button>
          <a
            href="https://mindmelt.jp"
            target="_blank"
            rel="noreferrer"
            className="text-xs text-neutral-500 transition-colors hover:text-neutral-300"
          >
            mindmelt.jp ↗
          </a>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-mm-border bg-mm-surface/95 backdrop-blur supports-[backdrop-filter]:bg-mm-surface/80">
          <div className="flex items-center gap-4 px-6 py-3 lg:px-8">
            <GlobalSearch variant="header" className="flex-1 max-w-2xl" />
          </div>
          <AiJobBanner />
        </header>

        <main className="min-w-0 flex-1 overflow-auto">
          <div className="p-6 lg:p-8 xl:p-10">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
