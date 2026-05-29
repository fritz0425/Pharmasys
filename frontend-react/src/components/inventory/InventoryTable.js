import StatusBadge from '../ui/StatusBadge';

const columns = [
  { key: 'barcode', label: 'Barcode' },
  { key: 'name', label: 'Product Name' },
  { key: 'category', label: 'Category' },
  { key: 'price', label: 'Price' },
  { key: 'stock', label: 'Stock' },
  { key: 'expirationDate', label: 'Expiration' }
];

function InventoryTable({
  onDelete,
  onEdit,
  onRestore,
  onSort,
  onStockMovement,
  onViewHistory,
  onViewDetails,
  products,
  sortDirection,
  sortKey,
  isAdmin = false
}) {
  const getSortMarker = (key) => {
    if (sortKey !== key) {
      return 'Sort';
    }

    return sortDirection === 'asc' ? 'Asc' : 'Desc';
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
              <th className="px-4 py-3 font-semibold sm:px-5">Status</th>
              <th className="px-4 py-3 font-semibold sm:px-5">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!products.length ? (
              <tr>
                <td className="px-4 py-8 text-center text-sm text-slate-500 sm:px-5" colSpan={8}>
                  No inventory records match the current search, filters, and archive view.
                </td>
              </tr>
            ) : null}
            {products.map((product) => {
              const lowStock = product.stock <= 10;
              const isArchived = Boolean(product.isArchived);

              return (
                <tr key={product.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 sm:px-5">{product.barcode}</td>
                  <td className="px-4 py-3 sm:px-5">
                    <div className="font-semibold text-slate-900">{product.name}</div>
                    <div className="mt-1">
                      <StatusBadge tone={lowStock ? 'warning' : 'success'}>
                        {lowStock ? 'Low Stock' : 'Available'}
                      </StatusBadge>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 sm:px-5">{product.category}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900 sm:px-5">
                    PHP {product.price.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-slate-600 sm:px-5">{product.stock}</td>
                  <td className="px-4 py-3 text-slate-600 sm:px-5">{product.expirationDate}</td>
                  <td className="px-4 py-3 sm:px-5">
                    <StatusBadge tone={isArchived ? 'warning' : 'info'}>
                      {isArchived ? 'Archived' : 'Active'}
                    </StatusBadge>
                  </td>
                  <td className="px-4 py-3 sm:px-5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded-2xl border border-blue-200 px-3 py-1.5 text-sm font-medium text-blue-700 transition hover:bg-blue-50"
                        onClick={() => onViewDetails(product)}
                        type="button"
                      >
                        View Details
                      </button>
                      {isAdmin && !isArchived ? (
                        <>
                          <button
                            className="rounded-2xl border border-cyan-200 px-3 py-1.5 text-sm font-medium text-cyan-700 transition hover:bg-cyan-50"
                            onClick={() => onEdit(product)}
                            type="button"
                          >
                            Edit
                          </button>
                          <button
                            className="rounded-2xl border border-emerald-200 px-3 py-1.5 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50"
                            onClick={() => onStockMovement(product)}
                            type="button"
                          >
                            Stock
                          </button>
                          <button
                            className="rounded-2xl border border-amber-200 px-3 py-1.5 text-sm font-medium text-amber-700 transition hover:bg-amber-50"
                            onClick={() => onDelete(product)}
                            type="button"
                          >
                            Archive
                          </button>
                        </>
                      ) : null}
                      {isAdmin && isArchived ? (
                        <button
                          className="rounded-2xl border border-emerald-200 px-3 py-1.5 text-sm font-medium text-emerald-700 transition hover:bg-emerald-50"
                          onClick={() => onRestore(product)}
                          type="button"
                        >
                          Restore
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default InventoryTable;
