import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';
import Header from './Header';

const navigation = {
  admin: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Transactions', path: '/transactions' },
    { label: 'Inventory', path: '/inventory' },
    { label: 'Users', path: '/users' },
    { label: 'Transaction Reset', path: '/transaction-reset' },
    { label: 'Audit Logs', path: '/audit-logs' },
    { label: 'Session Logs', path: '/session-logs' }
  ],
  staff: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Transactions', path: '/transactions' },
    { label: 'Products', path: '/products' }
  ]
};

const pageTitles = {
  '/dashboard': 'Operations Dashboard',
  '/transactions': 'Transaction Management',
  '/products': 'Products',
  '/inventory': 'Inventory Management',
  '/users': 'User Management',
  '/transaction-reset': 'Transaction Reset Management',
  '/audit-logs': 'Audit Logs',
  '/session-logs': 'Session Logs',
  '/profile': 'User Profile'
};

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useAppContext();

  const [isSidebarOpen, setSidebarOpen] = useState(true);
  const [isDesktop, setIsDesktop] = useState(false);

  const navItems = useMemo(
    () => navigation[currentUser?.role] || navigation.staff,
    [currentUser?.role]
  );

  const title = pageTitles[location.pathname] || 'PharmaSys';

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 1024px)');

    const updateMode = () => {
      const desktop = mediaQuery.matches;
      setIsDesktop(desktop);
      setSidebarOpen(desktop);
    };

    updateMode();

    const handleChange = () => updateMode();

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleChange);
    } else {
      mediaQuery.addListener(handleChange);
    }

    return () => {
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener('change', handleChange);
      } else {
        mediaQuery.removeListener(handleChange);
      }
    };
  }, []);

  useEffect(() => {
    setSidebarOpen(isDesktop);
  }, [location.pathname, isDesktop]);

  const handleOpenSidebar = () => setSidebarOpen(true);
  const handleCloseSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="flex min-h-screen">
        <aside
          onMouseEnter={() => {
            if (isDesktop) setSidebarOpen(true);
          }}
          onMouseLeave={() => {
            if (isDesktop) setSidebarOpen(false);
          }}
          className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-950 px-4 py-5 text-white shadow-2xl transition-transform duration-300 ease-in-out lg:w-[17rem] ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h1 className="mt-1 text-xl font-semibold lg:text-2xl">PharmaSys</h1>
              </div>

              <button
                className="rounded-full border border-white/15 px-3 py-1 text-sm text-slate-200 hover:bg-white/10 lg:hidden"
                onClick={handleCloseSidebar}
                type="button"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 sidebar-scrollable">
              <button
                className="mt-5 w-full rounded-3xl bg-white/5 p-3.5 text-left hover:bg-white/10 transition focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                onClick={() => {
                  navigate('/profile');
                  handleCloseSidebar();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate('/profile');
                    handleCloseSidebar();
                  }
                }}
                type="button"
                aria-label="View user profile"
              >
                <p className="text-sm text-slate-300">Signed in as</p>
                <p className="mt-1 text-base font-semibold lg:text-lg">{currentUser?.name}</p>
                <p className="mt-2 inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-200">
                  {currentUser?.role}
                </p>
              </button>

              <nav className="mt-6 flex flex-col gap-1.5">
                {navItems.map((item) => (
                  <NavLink
                    key={item.path}
                    className={({ isActive }) =>
                      `rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                        isActive
                          ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-400/20'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`
                    }
                    onClick={handleCloseSidebar}
                    to={item.path}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="mt-6 mb-4 rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-500/20 to-cyan-400/10 p-3.5">
                <p className="text-sm font-semibold text-white">Workflow Ready</p>
                <p className="mt-2 text-sm leading-5 text-slate-300">
                  Optimized for pharmacy cashiers and inventory workflows.
                </p>
              </div>
            </div>
          </div>
        </aside>

        {!isSidebarOpen && isDesktop ? (
          <button
            aria-label="Open sidebar"
            className="fixed left-0 top-1/2 z-30 flex h-24 w-4 -translate-y-1/2 items-center justify-center rounded-r-full bg-slate-950/90 text-white shadow-lg hover:w-6"
            onMouseEnter={handleOpenSidebar}
            onFocus={handleOpenSidebar}
            onClick={handleOpenSidebar}
            type="button"
          >
            <span className="text-[10px] font-bold">›</span>
          </button>
        ) : null}

        {isSidebarOpen && !isDesktop ? (
          <button
            aria-label="Close sidebar overlay"
            className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
            onClick={handleCloseSidebar}
            type="button"
          />
        ) : null}

        <div
          className={`flex min-h-screen flex-1 flex-col transition-[padding] duration-300 ease-in-out ${
            isDesktop && isSidebarOpen ? 'lg:pl-[17rem]' : 'lg:pl-0'
          }`}
        >
          <Header
            onToggleSidebar={() =>
              setSidebarOpen((previous) => !previous)
            }
            title={title}
          />

          <main className="flex-1 p-3 sm:p-4 lg:p-5 xl:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

export default AppShell;
