function FormField({ error, label, ...props }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>
      <input
        className={`w-full rounded-2xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-4 focus:ring-cyan-100 ${
          error ? 'border-rose-300' : 'border-slate-200'
        }`}
        {...props}
      />
      {error ? <span className="mt-1.5 block text-sm text-rose-600">{error}</span> : null}
    </label>
  );
}

export default FormField;
