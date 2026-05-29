import { useEffect, useMemo, useRef, useState } from 'react';
import FormField from '../components/forms/FormField';
import InventoryTable from '../components/inventory/InventoryTable';
import Modal from '../components/ui/Modal';
import StatCard from '../components/ui/StatCard';
import { useAppContext } from '../context/AppContext';
import { BrowserMultiFormatReader } from '@zxing/library';
import { fetchProductSalesHistory } from '../api/products';

const initialForm = {
  barcode: '',
  name: '',
  category: '',
  price: '',
  stock: '',
  expirationDate: ''
};

const initialMovementForm = {
  type: 'inbound',
  quantity: '',
  supplier: '',
  purpose: '',
  notes: '',
  transactionDate: new Date().toISOString().split('T')[0]
};

function InventoryPage() {
  const {
    addInventoryItem,
    archivedInventory,
    archivedInventoryLoading,
    deleteInventoryItem,
    inventory,
    inventoryError,
    inventoryLoading,
    restoreInventoryItem,
    updateInventoryItem,
    addStockMovement,
    loadStockMovements,
    stockMovements,
    currentUser
  } = useAppContext();

  const isAdmin = currentUser?.role === 'admin';

  const videoRef = useRef(null);
  const codeReaderRef = useRef(null);
  const lastScannedBarcodeRef = useRef(null);
  const lastScannedTimeRef = useRef(0);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [recordStatus, setRecordStatus] = useState('active');
  const [sortKey, setSortKey] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [isModalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState('');
  const [isScannerActive, setIsScannerActive] = useState(true);
  const [isMovementModalOpen, setMovementModalOpen] = useState(false);
  const [movementProduct, setMovementProduct] = useState(null);
  const [movementForm, setMovementForm] = useState(initialMovementForm);
  const [isHistoryModalOpen, setHistoryModalOpen] = useState(false);
  const [historyProduct, setHistoryProduct] = useState(null);
  const [isDetailsModalOpen, setDetailsModalOpen] = useState(false);
  const [detailsProduct, setDetailsProduct] = useState(null);
  const [productSalesHistory, setProductSalesHistory] = useState([]);
  const [productSalesLoading, setProductSalesLoading] = useState(false);

  const allInventory = useMemo(() => [...inventory, ...archivedInventory], [archivedInventory, inventory]);
  const activeInventory = useMemo(
    () => allInventory.filter((item) => !item.isArchived),
    [allInventory]
  );
  const categories = useMemo(
    () => ['all', ...new Set(allInventory.map((item) => item.category).filter(Boolean))],
    [allInventory]
  );

  const filteredProducts = useMemo(() => {
    return allInventory.filter((product) => {
      const matchesSearch = [product.name, product.barcode, product.category]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesCategory = category === 'all' || product.category === category;
      const matchesStatus =
        recordStatus === 'all' ||
        (recordStatus === 'active' && !product.isArchived) ||
        (recordStatus === 'archived' && product.isArchived);
      const matchesStock =
        stockFilter === 'all' ||
        (stockFilter === 'low' && !product.isArchived && product.stock <= 10) ||
        (stockFilter === 'healthy' && !product.isArchived && product.stock > 10) ||
        (stockFilter === 'archived' && product.isArchived);

      return matchesSearch && matchesCategory && matchesStatus && matchesStock;
    });
  }, [allInventory, category, recordStatus, search, stockFilter]);

  const sortedProducts = useMemo(() => {
    const valueForSort = (product) => {
      if (sortKey === 'price' || sortKey === 'stock') {
        return Number(product[sortKey] ?? 0);
      }

      if (sortKey === 'expirationDate') {
        return new Date(product.expirationDate || 0).getTime();
      }

      if (sortKey === 'isArchived') {
        return product.isArchived ? 1 : 0;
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
  }, [category, recordStatus, rowsPerPage, search, sortDirection, sortKey, stockFilter]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const playBeep = () => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 1000;
    oscillator.type = 'square';

    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.1);
  };

  useEffect(() => {
    if (!isModalOpen || !isScannerActive) {
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
      }
      return;
    }

    let isMounted = true;

    const startScanner = async () => {
      try {
        if (!codeReaderRef.current) {
          codeReaderRef.current = new BrowserMultiFormatReader();
        }

        const controls = await codeReaderRef.current.decodeFromVideoDevice(
          undefined,
          videoRef.current,
          (result, error) => {
            if (!isMounted) return;

            if (result) {
              const now = Date.now();
              if (
                lastScannedBarcodeRef.current === result.text &&
                now - lastScannedTimeRef.current < 1500
              ) {
                return;
              }

              lastScannedBarcodeRef.current = result.text;
              lastScannedTimeRef.current = now;
              playBeep();

              setForm((prev) => ({ ...prev, barcode: result.text }));
            }

            if (error && error.name !== 'NotFoundException') {
              console.error('Scanner error:', error);
            }
          }
        );

        return () => {
          if (controls) {
            controls.stop();
          }
        };
      } catch (err) {
        console.error('Failed to start scanner:', err);
      }
    };

    const cleanup = startScanner();

    return () => {
      isMounted = false;
      cleanup.then((fn) => fn && fn());
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
      }
    };
  }, [isModalOpen, isScannerActive]);

  const resetModal = () => {
    setEditingProduct(null);
    setForm(initialForm);
    setModalOpen(false);
    lastScannedBarcodeRef.current = null;
    lastScannedTimeRef.current = 0;
  };

  const resetMovementModal = () => {
    setMovementProduct(null);
    setMovementForm(initialMovementForm);
    setMovementModalOpen(false);
  };

  const resetHistoryModal = () => {
    setHistoryProduct(null);
    setHistoryModalOpen(false);
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setForm(initialForm);
    setIsScannerActive(true);
    setModalOpen(true);
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setForm({
      barcode: product.barcode,
      name: product.name,
      category: product.category,
      price: product.price,
      stock: product.stock,
      expirationDate: product.expirationDate
    });
    setIsScannerActive(false);
    setModalOpen(true);
  };

  const handleStockMovement = (product) => {
    setMovementProduct(product);
    setMovementForm({
      ...initialMovementForm,
      transactionDate: new Date().toISOString().split('T')[0]
    });
    setMovementModalOpen(true);
  };

  const handleViewHistory = async (product) => {
    setHistoryProduct(product);
    await loadStockMovements(product.id);
    setHistoryModalOpen(true);
  };

  const handleViewDetails = async (product) => {
    setDetailsProduct(product);
    setProductSalesLoading(true);
    setProductSalesHistory([]);
    await loadStockMovements(product.id);
    try {
      const history = await fetchProductSalesHistory(product.id);
      setProductSalesHistory(history);
    } catch (err) {
      console.error('Failed to load product sales history', err);
    } finally {
      setProductSalesLoading(false);
    }
    setDetailsModalOpen(true);
  };

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDirection((previous) => (previous === 'asc' ? 'desc' : 'asc'));
      return;
    }

    setSortKey(key);
    setSortDirection('asc');
  };

  const handleDelete = (product) => {
    setPendingAction({
      type: 'archive',
      product
    });
  };

  const handleRestore = (product) => {
    setPendingAction({
      type: 'restore',
      product
    });
  };

  const handleConfirmAction = async () => {
    if (!pendingAction?.product) {
      return;
    }

    const action =
      pendingAction.type === 'archive'
        ? deleteInventoryItem(pendingAction.product.id)
        : restoreInventoryItem(pendingAction.product.id);
    const result = await action;

    setStatus(
      result.success
        ? pendingAction.type === 'archive'
          ? 'Product archived successfully.'
          : 'Product restored successfully.'
        : result.message
    );
    setPendingAction(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const validation = editingProduct
      ? !form.barcode || !form.name || !form.category || !form.price || !form.expirationDate
      : !form.barcode || !form.name || !form.category || !form.price || !form.stock || !form.expirationDate;

    if (validation) {
      setStatus('Complete all product fields before saving.');
      return;
    }

    if (!editingProduct) {
      const normalizedName = form.name.trim().toLowerCase();
      const duplicateExists = allInventory.some(p => 
        (p.name || '').trim().toLowerCase() === normalizedName
      );

      if (duplicateExists) {
        setStatus('Product name already exists in inventory. Please use a different name.');
        return;
      }
    }

    if (editingProduct) {
      const result = await updateInventoryItem(editingProduct.id, form);
      if (!result.success) {
        setStatus(result.message);
        return;
      }

      setStatus('Product inventory updated successfully.');
      resetModal();
      return;
    }

    const result = await addInventoryItem(form);
    if (!result.success) {
      setStatus(result.message);
      return;
    }

    setStatus('Product added successfully.');
    resetModal();
  };

  const handleMovementSubmit = async (event) => {
    event.preventDefault();

    if (!movementForm.quantity || Number(movementForm.quantity) <= 0) {
      setStatus('Quantity must be a positive number.');
      return;
    }

    if (movementForm.type === 'inbound' && !movementForm.supplier) {
      setStatus('Supplier is required for inbound transactions.');
      return;
    }

    if (movementForm.type === 'outbound' && !movementForm.purpose) {
      setStatus('Purpose is required for outbound transactions.');
      return;
    }

    const result = await addStockMovement({
      productId: movementProduct.id,
      type: movementForm.type,
      quantity: Number(movementForm.quantity),
      supplier: movementForm.supplier || null,
      purpose: movementForm.purpose || null,
      notes: movementForm.notes || null,
      transactionDate: movementForm.transactionDate
    });

    setStatus(result.success ? 'Stock movement recorded successfully.' : result.message);
    resetMovementModal();
  };

  return (
    <div className="space-y-4">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          accent="cyan"
          detail="Active products available for sale."
          label="Active Products"
          value={activeInventory.length}
        />
        <StatCard
          accent="emerald"
          detail="Products preserved in the archive."
          label="Archived Products"
          value={archivedInventory.length}
        />
        <StatCard
          accent="amber"
          detail="Items that need restocking soon."
          label="Low Stock"
          value={activeInventory.filter((item) => item.stock <= 10).length}
        />
        <StatCard
          accent="blue"
          detail="Filtered results in the inventory table."
          label="Visible Results"
          value={sortedProducts.length}
        />
      </section>

      <section className="rounded-[1.75rem] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-600">Admin Workspace</p>
            <h3 className="mt-1.5 text-xl font-semibold text-slate-900 sm:text-2xl">
              Inventory Control Center
            </h3>
            <p className="mt-1.5 text-sm text-slate-500">
              Manage products using inbound/outbound stock movements for full traceability.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <button
                className="rounded-2xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                onClick={handleOpenAdd}
                type="button"
              >
                Add Product by Barcode
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[1.25fr_0.8fr_0.8fr]">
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
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Stock Health</span>
            <select
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setStockFilter(event.target.value)}
              value={stockFilter}
            >
              <option value="all">All Products</option>
              <option value="healthy">Healthy Stock</option>
              <option value="low">Low Stock</option>
              <option value="archived">Archived Records</option>
            </select>
          </label>
        </div>

        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:max-w-[42rem]">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Record Status</span>
            <select
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setRecordStatus(event.target.value)}
              value={recordStatus}
            >
              <option value="active">Active Only</option>
              <option value="archived">Archived Only</option>
              <option value="all">Active and Archived</option>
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

        {inventoryLoading || archivedInventoryLoading ? (
          <p className="mt-4 rounded-2xl bg-cyan-50 px-4 py-3 text-sm text-cyan-700">
            Syncing active and archived inventory from backend API...
          </p>
        ) : null}
        {inventoryError ? (
          <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
            {inventoryError}
          </p>
        ) : null}
        {status ? (
          <p className={`mt-4 rounded-2xl px-4 py-3 text-sm ${
            status.toLowerCase().includes('already exists') || 
            status.toLowerCase().includes('complete all') || 
            status.toLowerCase().includes('unable to') || 
            status.toLowerCase().includes('insufficient') || 
            status.toLowerCase().includes('not found')
              ? 'bg-red-50 text-red-700' 
              : 'bg-emerald-50 text-emerald-700'
          }`}>
            {status}
          </p>
        ) : null}
      </section>

      <section className="space-y-3">
        <InventoryTable
          onDelete={handleDelete}
          onEdit={handleEdit}
          onRestore={handleRestore}
          onSort={handleSort}
          onStockMovement={handleStockMovement}
          onViewHistory={handleViewHistory}
          onViewDetails={handleViewDetails}
          products={paginatedProducts}
          sortDirection={sortDirection}
          sortKey={sortKey}
          isAdmin={isAdmin}
        />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.75rem] border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm sm:px-5">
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
      </section>

      <Modal
        isOpen={isModalOpen}
        onClose={resetModal}
        title={editingProduct ? 'Edit Inventory Item' : 'Add Inventory Item'}
      >
        <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSubmit}>
          <div className="md:col-span-2">
            <div className="flex flex-col gap-2.5">
              <label className="text-sm font-medium text-slate-700">Barcode</label>
              <div className="relative w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 transition focus-within:border-cyan-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-cyan-100">
                {!editingProduct && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <div className="relative h-10 w-16 overflow-hidden rounded-lg bg-slate-100 sm:h-12 sm:w-20">
                      <video ref={videoRef} className="w-full h-full object-cover" playsInline />
                      <div className="absolute inset-0 border-2 border-cyan-500 rounded-lg pointer-events-none" />
                    </div>
                  </div>
                )}
                <input
                  className="w-full bg-transparent pr-20 text-sm text-slate-900 outline-none sm:pr-24"
                  onChange={(event) => setForm((previous) => ({ ...previous, barcode: event.target.value }))}
                  placeholder="Scan or enter barcode"
                  value={form.barcode}
                />
              </div>
            </div>
          </div>

          <FormField
            label="Product Name"
            onChange={(event) => setForm((previous) => ({ ...previous, name: event.target.value }))}
            placeholder="Enter product name"
            value={form.name}
          />
          <FormField
            label="Category"
            onChange={(event) => setForm((previous) => ({ ...previous, category: event.target.value }))}
            placeholder="Medicine category"
            value={form.category}
          />
          <FormField
            label="Price"
            onChange={(event) => setForm((previous) => ({ ...previous, price: event.target.value }))}
            placeholder="0.00"
            type="number"
            value={form.price}
          />
          {!editingProduct && (
            <FormField
              label="Initial Stock Quantity"
              onChange={(event) => setForm((previous) => ({ ...previous, stock: event.target.value }))}
              placeholder="0"
              type="number"
              value={form.stock}
            />
          )}
          {editingProduct && (
            <div className="rounded-2xl bg-slate-50 p-3.5">
              <p className="text-xs text-slate-500">Current Stock</p>
              <p className="text-xl font-semibold text-slate-900">{editingProduct.stock}</p>
              <p className="mt-1 text-xs text-slate-400">Use stock movement buttons to modify inventory</p>
            </div>
          )}
          <FormField
            label="Expiration Date"
            onChange={(event) =>
              setForm((previous) => ({ ...previous, expirationDate: event.target.value }))
            }
            type="date"
            value={form.expirationDate}
          />
          <div className="flex flex-wrap justify-end gap-3 md:col-span-2">
            <button
              className="rounded-2xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700"
              type="submit"
            >
              {editingProduct ? 'Save Changes' : 'Add Product'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isMovementModalOpen}
        onClose={resetMovementModal}
        title={`Stock Movement for ${movementProduct?.name}`}
      >
        <form className="grid gap-4" onSubmit={handleMovementSubmit}>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Current Stock</p>
            <p className="text-xl font-semibold text-slate-900">{movementProduct?.stock}</p>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Transaction Type</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMovementForm(prev => ({ ...prev, type: 'inbound' }))}
                className={`flex-1 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                  movementForm.type === 'inbound'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Inbound (Stock In)
              </button>
              <button
                type="button"
                onClick={() => setMovementForm(prev => ({ ...prev, type: 'outbound' }))}
                className={`flex-1 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                  movementForm.type === 'outbound'
                    ? 'bg-amber-600 text-white'
                    : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                Outbound (Stock Out)
              </button>
            </div>
          </label>

          <FormField
            label="Quantity"
            onChange={(event) => setMovementForm(prev => ({ ...prev, quantity: event.target.value }))}
            placeholder="Enter quantity"
            type="number"
            value={movementForm.quantity}
          />

          {movementForm.type === 'inbound' && (
            <FormField
              label="Supplier"
              onChange={(event) => setMovementForm(prev => ({ ...prev, supplier: event.target.value }))}
              placeholder="Enter supplier name"
              value={movementForm.supplier}
            />
          )}

          {movementForm.type === 'outbound' && (
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">Purpose</span>
              <select
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                onChange={(event) => setMovementForm(prev => ({ ...prev, purpose: event.target.value }))}
                value={movementForm.purpose}
              >
                <option value="">Select purpose</option>
                <option value="order_fulfillment">Order Fulfillment</option>
                <option value="damage">Damage / Spoilage</option>
                <option value="return">Customer Return</option>
                <option value="internal_use">Internal Use</option>
                <option value="other">Other</option>
              </select>
            </label>
          )}

          <FormField
            label="Notes (Optional)"
            onChange={(event) => setMovementForm(prev => ({ ...prev, notes: event.target.value }))}
            placeholder="Add any additional notes"
            value={movementForm.notes}
          />

          <FormField
            label="Transaction Date"
            onChange={(event) => setMovementForm(prev => ({ ...prev, transactionDate: event.target.value }))}
            type="date"
            value={movementForm.transactionDate}
          />

          <div className="flex flex-wrap justify-end gap-3">
            <button
              className={`rounded-2xl px-4 py-2.5 text-sm font-semibold text-white transition ${
                movementForm.type === 'inbound' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-amber-600 hover:bg-amber-700'
              }`}
              type="submit"
            >
              Record {movementForm.type === 'inbound' ? 'Inbound' : 'Outbound'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isHistoryModalOpen}
        onClose={resetHistoryModal}
        title={`Stock History for ${historyProduct?.name}`}
      >
        <div className="space-y-3">
          {stockMovements.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No stock movements recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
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
      </Modal>

      <Modal
        isOpen={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title={pendingAction?.type === 'archive' ? 'Archive Product' : 'Restore Product'}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {pendingAction?.type === 'archive'
              ? `Archive ${pendingAction?.product?.name} to preserve historical data while removing it from active sales?`
              : `Restore ${pendingAction?.product?.name} back into the active inventory list?`}
          </p>
          <div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Barcode: {pendingAction?.product?.barcode || '-'}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              className={`rounded-2xl px-4 py-2.5 text-sm font-semibold text-white transition ${
                pendingAction?.type === 'archive'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
              onClick={handleConfirmAction}
              type="button"
            >
              {pendingAction?.type === 'archive' ? 'Confirm Archive' : 'Confirm Restore'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isDetailsModalOpen}
        onClose={() => setDetailsModalOpen(false)}
        title={`Product Details - ${detailsProduct?.name}`}
      >
        <div className="space-y-5">
          {/* Product Overview */}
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

          {/* Sales History */}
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

          {/* Stock Movements */}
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

export default InventoryPage;
