import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import FormField from '../components/forms/FormField';
import { useAppContext } from '../context/AppContext';

function LoginPage() {
  const maxFailedAttempts = 5;
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAppContext();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(null);
  const [lockedUntil, setLockedUntil] = useState(null);

  const nextPath = useMemo(() => location.state?.from || '/dashboard', [location.state]);
  const remainingAttempts =
    typeof failedAttempts === 'number'
      ? Math.max(maxFailedAttempts - failedAttempts, 0)
      : null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};

    if (!form.email.trim()) {
      nextErrors.email = 'Email is required.';
    }

    if (!form.password.trim()) {
      nextErrors.password = 'Password is required.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      return;
    }

    const result = await login(form);
    if (!result.success) {
      setStatus(result.message);
      setFailedAttempts(result.failedLoginAttempts);
      setLockedUntil(result.lockedUntil);
      return;
    }

    setFailedAttempts(null);
    setLockedUntil(null);
    navigate(nextPath, { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10 text-white">
      <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2 items-center">
        <section className="rounded-[2rem] bg-gradient-to-br from-cyan-500 via-blue-600 to-emerald-500 p-10 shadow-2xl">
          <p className="text-sm uppercase tracking-[0.45em] text-cyan-100">PharmaSys</p>
          <h1 className="mt-6 text-4xl font-semibold leading-tight lg:text-5xl">
            Pharmacy operations from login to checkout.
          </h1>
          <p className="mt-6 text-base leading-7 text-cyan-50/90">
      
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl bg-white/15 p-5 backdrop-blur">
              <p className="text-3xl font-semibold">POS</p>
              <p className="mt-2 text-sm text-cyan-50">
                Fast cashier layout with receipt printing support.
              </p>
            </div>
            <div className="rounded-3xl bg-white/15 p-5 backdrop-blur">
              <p className="text-3xl font-semibold">Stock</p>
              <p className="mt-2 text-sm text-cyan-50">
                Low-stock monitoring and barcode-first inventory updates.
              </p>
            </div>
            <div className="rounded-3xl bg-white/15 p-5 backdrop-blur">
              <p className="text-3xl font-semibold">Secure</p>
              <p className="mt-2 text-sm text-cyan-50">
                Role-aware access concept for staff and admin users.
              </p>
            </div>
          </div>
         
        </section>

        <section className="rounded-[2rem] bg-white p-10 text-slate-900 shadow-2xl">
          <div className="max-w-md mx-auto">
            <p className="text-sm uppercase tracking-[0.35em] text-cyan-600">Welcome Back</p>
            <h2 className="mt-3 text-3xl font-semibold">Sign in to PharmaSys</h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Sign in to the pharmacy management workspace.
            </p>
          </div>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
            <FormField
              error={errors.email}
              label="Email Address"
              onChange={(event) =>
                setForm((previous) => ({ ...previous, email: event.target.value }))
              }
              placeholder="name@pharmasys.com"
              type="email"
              value={form.email}
            />

            <FormField
              error={errors.password}
              label="Password"
              onChange={(event) =>
                setForm((previous) => ({ ...previous, password: event.target.value }))
              }
              placeholder="Enter your secure password"
              type="password"
              value={form.password}
            />

            {status ? (
              <div className="space-y-2">
                <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-600">{status}</p>
                {remainingAttempts !== null && !lockedUntil ? (
                  <p className="rounded-2xl bg-amber-50 px-4 py-2 text-xs text-amber-700">
                    You have <span className="font-semibold">{remainingAttempts}</span> attempts remaining
                  </p>
                ) : null}
                {lockedUntil ? (
                  <p className="rounded-2xl bg-orange-50 px-4 py-2 text-xs text-orange-700">
                    Locked until: <span className="font-semibold">{new Date(lockedUntil).toLocaleString()}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            <button
              className="w-full rounded-2xl bg-slate-950 px-4 py-4 text-sm font-semibold text-white transition hover:bg-slate-800"
              type="submit"
            >
              Enter Dashboard
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-500 text-center">
            Need access?{' '}
            <Link className="font-semibold text-cyan-700 hover:text-cyan-800" to="/register">
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default LoginPage;
