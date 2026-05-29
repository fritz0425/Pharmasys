import { Link } from 'react-router-dom';

function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-6 text-white sm:py-8">
      <div className="max-w-xl rounded-[1.75rem] bg-white/10 p-6 text-center backdrop-blur sm:p-8">
        <p className="text-[11px] uppercase tracking-[0.32em] text-cyan-300">Page Not Found</p>
        <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">404</h1>
        <p className="mt-3 text-sm leading-6 text-slate-200">
          The page you requested is not available in PharmaSys.
        </p>
        <Link
          className="mt-6 inline-flex rounded-2xl bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
          to="/"
        >
          Go Back Home
        </Link>
      </div>
    </div>
  );
}

export default NotFoundPage;
