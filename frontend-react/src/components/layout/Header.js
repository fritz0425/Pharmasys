import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';

function Header({ title, onToggleSidebar }) {
  const navigate = useNavigate();
  const { currentUser, logout } = useAppContext();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4 lg:px-5 xl:px-6">
        <div className="flex items-center gap-3">
          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 text-sm text-slate-600 lg:hidden"
            onClick={onToggleSidebar}
            type="button"
          >
            Menu
          </button>
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-600">PharmaSys</p>
            <h2 className="mt-0.5 text-xl font-semibold text-slate-900 sm:text-2xl">{title}</h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-right md:block">
            <p className="text-xs uppercase tracking-wide text-slate-500">Current Session</p>
            <p className="text-sm font-semibold text-slate-900">
              {currentUser?.role === 'admin' ? 'Admin Control Center' : 'Staff POS Session'}
            </p>
          </div>
          <button
            className="inline-flex items-center justify-center rounded-2xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            onClick={handleLogout}
            type="button"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>
  );
}

export default Header;
