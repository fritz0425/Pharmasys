function StatCard({ label, value, detail, accent = 'cyan' }) {
  const accentClasses = {
    cyan: 'from-cyan-500/15 to-cyan-400/5 text-cyan-700',
    emerald: 'from-emerald-500/15 to-emerald-400/5 text-emerald-700',
    blue: 'from-blue-500/15 to-blue-400/5 text-blue-700',
    amber: 'from-amber-500/15 to-amber-400/5 text-amber-700'
  };

  return (
    <article className="rounded-3xl border border-white/70 bg-white p-4 shadow-sm shadow-slate-200/70">
      <div className={`rounded-2xl bg-gradient-to-br p-3.5 sm:p-4 ${accentClasses[accent] || accentClasses.cyan}`}>
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <p className="mt-2 text-2xl font-semibold text-slate-950 sm:text-[1.75rem]">{value}</p>
      </div>
      {detail ? <p className="mt-3 text-sm leading-5 text-slate-500">{detail}</p> : null}
    </article>
  );
}

export default StatCard;
