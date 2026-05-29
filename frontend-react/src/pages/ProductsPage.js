import { useEffect, useMemo, useState } from 'react';
import FormField from '../components/forms/FormField';
import Modal from '../components/ui/Modal';
import StatCard from '../components/ui/StatCard';
import { useAppContext } from '../context/AppContext';
import { fetchProductSalesHistory, getExpirationAlerts, getProductBatches, resolveExpirationAlert } from '../api/products';

function ProductsPage() {
    const { inventory, inventoryLoading, inventoryError, loadStockMovements, stockMovements } = useAppContext();

    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('all');
    const [sortKey, setSortKey] = useState('name');
    const [sortDirection, setSortDirection] = useState('asc');
    const [currentPage, setCurrentPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(5);
    const [isDetailsModalOpen, setDetailsModalOpen] = useState(false);
    const [detailsProduct, setDetailsProduct] = useState(null);
    const [productSalesHistory, setProductSalesHistory] = useState([]);
    const [productSalesLoading, setProductSalesLoading] = useState(false);
    const [expirationAlerts, setExpirationAlerts] = useState([]);
    const [alertsLoading, setAlertsLoading] = useState(false);
    const [productBatches, setProductBatches] = useState([]);

  const activeInventory = useMemo(
    () => inventory.filter((item) => !item.isArchived),
    [inventory]
  );
  const categories = useMemo(
    () => ['all', ...new Set(activeInventory.map((item) => item.category).filter(Boolean))],
    [activeInventory]
  );

  const filteredProducts = useMemo(() => {
    return activeInventory.filter((product) => {
      const matchesSearch = [product.name, product.barcode, product.category]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesCategory = category === 'all' || product.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [activeInventory, category, search]);

  const sortedProducts = useMemo(() => {
    const valueForSort = (product) => {
      if (sortKey === 'price' || sortKey === 'stock') {
        return Number(product[sortKey] ?? 0);
      }
      return String(product[sortKey] ?? '').toLowerCase();
    };

    return [...filteredProducts].sort((left, right) => {
      const leftValue = valueForSort(left);
      const rightValue = valueForSort(right);

      if (leftValue === rightValue) {
        return 0;
      }

      const result = leftValue > rightValue ? 1 : -1;
      return sortDirection === 'asc' ? result : result * -1;
    });
  }, [filteredProducts, sortDirection, sortKey]);

  const totalPages = Math.max(1, Math.ceil(sortedProducts.length / rowsPerPage));
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * rowsPerPage;
    return sortedProducts.slice(start, start + rowsPerPage);
  }, [currentPage, rowsPerPage, sortedProducts]);

  useEffect(() => {
        setCurrentPage(1);
    }, [category, rowsPerPage, search, sortDirection, sortKey]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // Load expiration alerts on page mount
    useEffect(() => {
        const loadAlerts = async () => {
            setAlertsLoading(true);
            try {
                const alerts = await getExpirationAlerts();
                setExpirationAlerts(alerts);
            } catch (err) {
                console.error('Failed to load expiration alerts', err);
            } finally {
                setAlertsLoading(false);
            }
        };
        loadAlerts();
    }, []);

    const handleSort = (key) => {
        if (sortKey === key) {
            setSortDirection((previous) => (previous === 'asc' ? 'desc' : 'asc'));
            return;
        }

        setSortKey(key);
        setSortDirection('asc');
    };

  const handleViewDetails = async (product) => {
        setDetailsProduct(product);
        setProductSalesLoading(true);
        setProductSalesHistory([]);
        setProductBatches([]);
        await loadStockMovements(product.id);
        try {
            const [history, batches] = await Promise.all([
                fetchProductSalesHistory(product.id),
                getProductBatches(product.id)
            ]);
            setProductSalesHistory(history);
            setProductBatches(batches);
        } catch (err) {
            console.error('Failed to load product details', err);
        } finally {
            setProductSalesLoading(false);
        }
        setDetailsModalOpen(true);
    };

    const handleResolveAlert = async (alertId) => {
        try {
            await resolveExpirationAlert(alertId);
            // Refresh alerts
            const alerts = await getExpirationAlerts();
            setExpirationAlerts(alerts);
        } catch (err) {
            console.error('Failed to resolve alert', err);
        }
    };

  return (
        <div className="space-y-6">
            <div>
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Products</h1>
                <p className="mt-1 text-sm text-slate-600">Browse available products and view details</p>
            </div>

            {/* Expiration Alerts */}
            {!alertsLoading && expirationAlerts.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <h2 className="text-lg font-semibold text-slate-900 mb-3">Expiration Alerts</h2>
                    <div className="space-y-2">
                        {expirationAlerts.map(alert => (
                            <div key={alert.id}
                                 className={`flex items-center justify-between rounded-xl p-3 ${alert.alert_type === 'critical' ? 'bg-red-50 border border-red-200' : 'bg-yellow-50 border border-yellow-200'}`}>
                                <div>
                                    <div className="font-medium text-slate-900">
                                        {alert.product_name} (Barcode: {alert.barcode})
                                    </div>
                                    <div className="text-sm text-slate-600">
                                        Batch #{alert.batch_number} - {alert.days_until_expiration} days until expiration
                                    </div>
                                    <div className="text-xs text-slate-500">
                                        Expires: {new Date(alert.expiration_date).toLocaleDateString()}
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleResolveAlert(alert.id)}
                                    className={`px-3 py-1.5 rounded-xl text-sm font-medium transition ${alert.alert_type === 'critical' ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-yellow-600 text-white hover:bg-yellow-700'}`}
                                >
                                    Mark as Resolved
                                </button>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            <section className="grid gap-4 md:grid-cols-3">
                <StatCard
                    accent="cyan"
                    detail="Active products available for sale"
                    label="Active Products"
                    value={activeInventory.length}
                />
            </section>

      <section className="rounded-[1.75rem] bg-white p-4 shadow-sm sm:p-5">
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Search Products</span>
            <input
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search barcode, product name, or category"
              value={search}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Category</span>
            <select
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setCategory(event.target.value)}
              value={category}
            >
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item === 'all' ? 'All Categories' : item}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Rows Per Page</span>
            <select
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setRowsPerPage(Number(event.target.value))}
              value={rowsPerPage}
            >
              {[5, 10, 15].map((size) => (
                <option key={size} value={size}>
                  {size} rows
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="space-y-3">
        <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold sm:px-5" key="barcode">
                    <button
                      className="inline-flex items-center gap-2 text-left transition hover:text-slate-700"
                      onClick={() => handleSort('barcode')}
                      type="button"
                    >
                      <span>Barcode</span>
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold sm:px-5" key="name">
                    <button
                      className="inline-flex items-center gap-2 text-left transition hover:text-slate-700"
                      onClick={() => handleSort('name')}
                      type="button"
                    >
                      <span>Product Name</span>
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold sm:px-5" key="category">
                    <button
                      className="inline-flex items-center gap-2 text-left transition hover:text-slate-700"
                      onClick={() => handleSort('category')}
                      type="button"
                    >
                      <span>Category</span>
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold sm:px-5" key="price">
                    <button
                      className="inline-flex items-center gap-2 text-left transition hover:text-slate-700"
                      onClick={() => handleSort('price')}
                      type="button"
                    >
                      <span>Price</span>
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold sm:px-5" key="stock">
                    <button
                      className="inline-flex items-center gap-2 text-left transition hover:text-slate-700"
                      onClick={() => handleSort('stock')}
                      type="button"
                    >
                      <span>Stock</span>
                    </button>
                  </th>
                  <th className="px-4 py-3 font-semibold sm:px-5" key="controls">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!paginatedProducts.length ? (
                  <tr>
                    <td className="px-4 py-8 text-center text-sm text-slate-500 sm:px-5" colSpan={6}>
                      No products found.
                    </td>
                  </tr>
                ) : null}
                {paginatedProducts.map((product) => (
                  <tr key={product.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 sm:px-5">{product.barcode}</td>
                    <td className="px-4 py-3 sm:px-5">
                      <div className="font-semibold text-slate-900">{product.name}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 sm:px-5">{product.category}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900 sm:px-5">
                      PHP {Number(product.price || 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 sm:px-5">{product.stock}</td>
                    <td className="px-4 py-3 sm:px-5">
                      <button
                        className="rounded-2xl border border-blue-200 px-3 py-1.5 text-sm font-medium text-blue-700 transition hover:bg-blue-50"
                        onClick={() => handleViewDetails(product)}
                        type="button"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-slate-600 sm:px-5">
            <p>
              Showing {paginatedProducts.length ? (currentPage - 1) * rowsPerPage + 1 : 0}-
              {Math.min(currentPage * rowsPerPage, sortedProducts.length)} of {sortedProducts.length}{' '}
              records
            </p>
            <div className="flex items-center gap-2">
              <button
                className="rounded-2xl border border-slate-200 px-4 py-2 font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((previous) => Math.max(1, previous - 1))}
                type="button"
              >
                Previous
              </button>
              <span className="min-w-24 text-center">
                  Page {currentPage} of {totalPages}
                </span>
              <button
                className="rounded-2xl border border-slate-200 px-4 py-2 font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((previous) => Math.min(totalPages, previous + 1))}
                type="button"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </section>

      <Modal
        isOpen={isDetailsModalOpen}
        onClose={() => setDetailsModalOpen(false)}
        title={`Product Details - ${detailsProduct?.name}`}
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-medium text-slate-500">Product Name</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">{detailsProduct?.name}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-medium text-slate-500">Category</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">{detailsProduct?.category}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-medium text-slate-500">Barcode</div>
              <div className="mt-1 text-lg font-mono text-slate-900">{detailsProduct?.barcode}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-medium text-slate-500">Price</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">PHP {Number(detailsProduct?.price || 0).toFixed(2)}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-medium text-slate-500">Current Stock</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">{detailsProduct?.stock}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="text-sm font-medium text-slate-500">Expiration Date</div>
              <div className="mt-1 text-lg font-semibold text-slate-900">{detailsProduct?.expirationDate}</div>
            </div>
          </div>

          <div>
            <h4 className="text-base font-semibold text-slate-900">Product Batches (FIFO)</h4>
            {productBatches.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No batches recorded yet.</p>
            ) : (
              <div className="mt-3 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Batch #</th>
                      <th className="px-4 py-2 text-left font-medium">Receipt Date</th>
                      <th className="px-4 py-2 text-left font-medium">Expiration Date</th>
                      <th className="px-4 py-2 text-left font-medium">Received</th>
                      <th className="px-4 py-2 text-left font-medium">Remaining</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productBatches.map((batch) => (
                      <tr key={batch.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2 text-slate-600">{batch.batch_number || 'N/A'}</td>
                        <td className="px-4 py-2 text-slate-600">{new Date(batch.receipt_date).toLocaleDateString()}</td>
                        <td className="px-4 py-2 text-slate-600">{new Date(batch.expiration_date).toLocaleDateString()}</td>
                        <td className="px-4 py-2 text-slate-900">{batch.quantity_received}</td>
                        <td className="px-4 py-2 font-semibold text-slate-900">{batch.quantity_remaining}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h4 className="text-base font-semibold text-slate-900">Recent Sales History</h4>
            {productSalesLoading ? (
              <p className="mt-3 text-sm text-slate-500">Loading sales history...</p>
            ) : productSalesHistory.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No sales history found for this product.</p>
            ) : (
              <div className="mt-3 max-h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-4 py-2 text-left font-medium">Date</th>
                      <th className="px-4 py-2 text-left font-medium">Receipt</th>
                      <th className="px-4 py-2 text-left font-medium">Customer</th>
                      <th className="px-4 py-2 text-left font-medium">Qty</th>
                      <th className="px-4 py-2 text-left font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productSalesHistory.map((sale) => (
                      <tr key={sale.transactionId} className="hover:bg-slate-50">
                        <td className="px-4 py-2 text-slate-600">
                          {new Date(sale.transactionDate).toLocaleString()}
                        </td>
                        <td className="px-4 py-2 font-mono text-slate-600">{sale.receiptNumber}</td>
                        <td className="px-4 py-2 text-slate-600">{sale.customerName}</td>
                        <td className="px-4 py-2 text-slate-900">{sale.quantitySold}</td>
                        <td className="px-4 py-2 font-semibold text-slate-900">
                          PHP {Number(sale.lineTotal || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h4 className="text-base font-semibold text-slate-900">Stock Movement History</h4>
            {stockMovements.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No stock movements recorded yet.</p>
            ) : (
              <div className="mt-3 max-h-64 overflow-y-auto space-y-2">
                {stockMovements.map((movement) => (
                  <div key={movement.id} className="rounded-2xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        movement.type === 'inbound'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-amber-100 text-amber-700'
                      }`}>
                        {movement.type === 'inbound' ? 'Inbound' : 'Outbound'}
                      </span>
                      <span className="text-xl font-semibold text-slate-900">
                        {movement.type === 'inbound' ? '+' : '-'}{movement.quantity}
                      </span>
                    </div>
                    {movement.supplier && (
                      <p className="mt-2 text-sm text-slate-600">Supplier: {movement.supplier}</p>
                    )}
                    {movement.purpose && (
                      <p className="mt-2 text-sm text-slate-600">
                      Purpose: {movement.purpose.replace('_', ' ').charAt(0).toUpperCase() + movement.purpose.slice(1)}
                    </p>
                    )}
                    {movement.notes && (
                      <p className="mt-2 text-sm text-slate-500">{movement.notes}</p>
                    )}
                    <p className="mt-2 text-xs text-slate-400">
                      {new Date(movement.createdAt || movement.transactionDate).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default ProductsPage;
