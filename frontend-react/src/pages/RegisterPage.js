import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FormField from '../components/forms/FormField';
import { useAppContext } from '../context/AppContext';

function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAppContext();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {};
    if (!form.name.trim()) {
      nextErrors.name = 'Full name is required.';
    }
    if (!form.email.trim()) {
      nextErrors.email = 'Email is required.';
    }
    if (form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }
    if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      return;
    }

    const result = await register({
      name: form.name,
      email: form.email,
      password: form.password
    });

    if (!result.success) {
      setStatus(result.message);
      return;
    }

    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-6 sm:py-8">
      <div className="mx-auto grid max-w-6xl gap-5 lg:grid-cols-2 lg:items-center">
        <section className="rounded-[1.75rem] bg-gradient-to-br from-cyan-500 via-blue-600 to-emerald-500 p-6 text-white shadow-2xl sm:p-8">
          <p className="text-[11px] uppercase tracking-[0.32em] text-cyan-100">Create Account</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">Join the PharmaSys workspace.</h1>
          <p className="mt-3 text-sm leading-6 text-cyan-50/90">
            Register a secure account for pharmacy operations, staff checkout, and admin oversight in one responsive system.
          </p>
          <div className="mt-5 space-y-3 rounded-[1.75rem] border border-white/20 bg-slate-950/20 p-4 text-sm text-cyan-50">
            <p>Create staff or admin-ready access with the same compact workflow used throughout the app.</p>
            <p>Keep authentication, transaction handling, and inventory management aligned across screen sizes.</p>
            <p>Use your work email so roles and activity logs remain tied to the correct pharmacy account.</p>
          </div>
        </section>

        <section className="rounded-[1.75rem] bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
          <div className="mx-auto max-w-md">
            <p className="text-[11px] uppercase tracking-[0.32em] text-cyan-600">Registration</p>
            <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">
              Create a new PharmaSys account
            </h2>
          </div>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <FormField
              error={errors.name}
              label="Full Name"
              onChange={(event) =>
                setForm((previous) => ({ ...previous, name: event.target.value }))
              }
              placeholder="Enter your full name"
              value={form.name}
            />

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

            <div className="grid gap-4 md:grid-cols-2">
              <FormField
                error={errors.password}
                label="Password"
                onChange={(event) =>
                  setForm((previous) => ({ ...previous, password: event.target.value }))
                }
                placeholder="Create a password"
                type="password"
                value={form.password}
              />
              <FormField
                error={errors.confirmPassword}
                label="Confirm Password"
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    confirmPassword: event.target.value
                  }))
                }
                placeholder="Repeat your password"
                type="password"
                value={form.confirmPassword}
              />
            </div>

            {status ? (
              <p className="rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-600">{status}</p>
            ) : null}

            <button
              className="w-full rounded-2xl bg-cyan-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-700"
              type="submit"
            >
              Create Account
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            Already registered?{' '}
            <Link className="font-semibold text-cyan-700 hover:text-cyan-800" to="/login">
              Back to login
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default RegisterPage;
