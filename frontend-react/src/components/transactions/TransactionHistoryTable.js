import StatusBadge from '../ui/StatusBadge';

const columns = [
  { key: 'receiptNumber', label: 'Receipt' },
  { key: 'customerName', label: 'Customer' },
  { key: 'cashierName', label: 'Cashier' },
  { key: 'itemCount', label: 'Items' },
  { key: 'totalAmount', label: 'Total' },
  { key: 'paymentAmount', label: 'Paid' },
  { key: 'createdAt', label: 'Date' }
];

function TransactionHistoryTable({
  onSort,
  onView,
  records,
  sortDirection,
  sortKey
}) {
  const getSortMarker = (key) => {
    if (sortKey !== key) {
      return 'Sort';
    }

    return sortDirection === 'asc' ? 'Asc' : 'Desc';
  };

  const getPaymentTone = (record) => {
    if (record.paymentAmount > record.totalAmount) {
      return 'success';
    }

    if (record.paymentAmount === record.totalAmount) {
      return 'info';
    }

    return 'warning';
  };

  const getPaymentLabel = (record) => {
    if (record.paymentAmount > record.totalAmount) {
      return 'With Change';
    }

    if (record.paymentAmount === record.totalAmount) {
      return 'Exact Paid';
    }

    return 'Pending Balance';
  };

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              {columns.map((column) => (
                <th className="px-4 py-3 font-semibold sm:px-5" key={column.key}>
                  <button
                    className="inline-flex items-center gap-2 text-left transition hover:text-slate-700"
                    onClick={() => onSort(column.key)}
                    type="button"
                  >
                    <span>{column.label}</span>
                    <span className="text-[11px] uppercase tracking-[0.2em] text-slate-400">
                      {getSortMarker(column.key)}
                    </span>
                  </button>
                </th>
              ))}
              <th className="px-4 py-3 font-semibold sm:px-5">Payment Status</th>
              <th className="px-4 py-3 font-semibold sm:px-5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!records.length ? (
              <tr>
                <td className="px-4 py-8 text-center text-sm text-slate-500 sm:px-5" colSpan={9}>
                  No transaction records match the current filters.
                </td>
              </tr>
            ) : null}
            {records.map((record) => (
              <tr key={record.id}>
                <td className="px-4 py-3 font-mono text-xs text-slate-500 sm:px-5">{record.receiptNumber}</td>
                <td className="px-4 py-3 font-semibold text-slate-900 sm:px-5">{record.customerName}</td>
                <td className="px-4 py-3 text-slate-600 sm:px-5">{record.cashierName || '-'}</td>
                <td className="px-4 py-3 text-slate-600 sm:px-5">{record.itemCount}</td>
                <td className="px-4 py-3 font-semibold text-slate-900 sm:px-5">
                  PHP {record.totalAmount.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-slate-600 sm:px-5">PHP {record.paymentAmount.toFixed(2)}</td>
                <td className="px-4 py-3 text-slate-600 sm:px-5">
                  {new Date(record.createdAt).toLocaleString()}
                </td>
                <td className="px-4 py-3 sm:px-5">
                  <StatusBadge tone={getPaymentTone(record)}>{getPaymentLabel(record)}</StatusBadge>
                </td>
                <td className="px-4 py-3 sm:px-5">
                  <button
                    className="rounded-2xl border border-cyan-200 px-3 py-1.5 text-sm font-medium text-cyan-700 transition hover:bg-cyan-50"
                    onClick={() => onView(record)}
                    type="button"
                  >
                    View
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default TransactionHistoryTable;
