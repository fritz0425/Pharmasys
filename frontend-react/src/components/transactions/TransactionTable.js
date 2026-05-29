import StatusBadge from '../ui/StatusBadge';

function TransactionTable({ items, onQuantityChange }) {
  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold sm:px-5">Product</th>
              <th className="px-4 py-3 font-semibold sm:px-5">Barcode</th>
              <th className="px-4 py-3 font-semibold sm:px-5">Qty</th>
              <th className="px-4 py-3 font-semibold sm:px-5">Price</th>
              <th className="px-4 py-3 font-semibold sm:px-5">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <tr key={item.barcode}>
                <td className="px-4 py-3 sm:px-5">
                  <div className="font-semibold text-slate-900">{item.name}</div>
                  <div className="mt-1">
                    <StatusBadge tone="info">Scanner Ready</StatusBadge>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500 sm:px-5">{item.barcode}</td>
                <td className="px-4 py-3 sm:px-5">
                  <div className="inline-flex items-center rounded-2xl border border-slate-200 bg-slate-50">
                    <button
                      className="px-3 py-1.5 text-base text-slate-700"
                      onClick={() => onQuantityChange(item.barcode, item.quantity - 1)}
                      type="button"
                    >
                      -
                    </button>
                    <span className="min-w-12 px-3 py-1.5 text-center font-semibold text-slate-900">
                      {item.quantity}
                    </span>
                    <button
                      className="px-3 py-1.5 text-base text-slate-700"
                      onClick={() => onQuantityChange(item.barcode, item.quantity + 1)}
                      type="button"
                    >
                      +
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-600 sm:px-5">PHP {item.price.toFixed(2)}</td>
                <td className="px-4 py-3 font-semibold text-slate-900 sm:px-5">
                  PHP {(item.quantity * item.price).toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TransactionTable;
