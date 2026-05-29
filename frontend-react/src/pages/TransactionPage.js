import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../components/ui/Modal';
import AdminVerificationModal from '../components/ui/AdminVerificationModal';
import VoidSelectionModal from '../components/ui/VoidSelectionModal';
import TransactionTable from '../components/transactions/TransactionTable';
import StatusBadge from '../components/ui/StatusBadge';
import { useAppContext } from '../context/AppContext';
import { discountOptions } from '../data/mockData';

function TransactionPage() {
  const barcodeRef = useRef(null);
  const printRef = useRef(null);
  const receiptSeqRef = useRef(1);

  const {
    addTransactionItem,
    checkout,
    checkoutTransaction,
    clearTransaction,
    currentUser,
    inventory,
    inventoryError,
    inventoryLoading,
    lastReceipt,
    removeTransactionItem,
    transactionItems,
    transactionTotals,
    updateCheckoutField,
    updateTransactionQuantity,
    voidTransaction
  } = useAppContext();

  const [scannerInput, setScannerInput] = useState('');
  const [status, setStatus] = useState('');
  const [shouldPrintReceipt, setShouldPrintReceipt] = useState(false);
  const [printReceiptData, setPrintReceiptData] = useState(null);
  const [isCheckoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [verificationModalTitle, setVerificationModalTitle] = useState('Admin Verification');
  const [showVerificationReason, setShowVerificationReason] = useState(false);
  const [verificationReasonLabel, setVerificationReasonLabel] = useState('Reason');
  const [isVoidSelectionModalOpen, setIsVoidSelectionModalOpen] = useState(false);
  const [pendingVoidItems, setPendingVoidItems] = useState([]);

  const quickScanProducts = useMemo(() => inventory.slice(0, 4), [inventory]);

  const toNumber = (value) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const money = (value) => Number(toNumber(value)).toFixed(2);

  const currentReceiptItems = lastReceipt?.items?.length ? lastReceipt.items : transactionItems;

  const getLineTotals = (item) => {
    const qty = toNumber(item?.quantity ?? item?.qty ?? 1);
    const unitPrice = toNumber(item?.unitPrice ?? item?.price ?? item?.amount ?? 0);
    const lineTotal = toNumber(
      item?.totalPrice ?? item?.total ?? item?.lineTotal ?? qty * unitPrice
    );

    return { qty, unitPrice, lineTotal };
  };

  const generateReceiptNo = () => {
    const now = new Date();
    const datePart = now.toISOString().replace(/\D/g, '').slice(0, 14); // YYYYMMDDHHMMSS
    const seq = String(receiptSeqRef.current++).padStart(4, '0');
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    return `OR-${datePart}-${seq}-${rand}`;
  };

  const activeReceipt = printReceiptData || lastReceipt;

  const handleVoidSelectionConfirm = (itemsToVoid) => {
    setPendingVoidItems(itemsToVoid);
    setIsVoidSelectionModalOpen(false);
    
    requireAdminVerification(
      (reason) => {
        // Reason is passed from AdminVerificationModal
        voidTransaction(itemsToVoid);
      },
      {
        title: 'Admin Verification: Void Transaction',
        showReason: true,
        reasonLabel: 'Reason for Clearing'
      }
    );
  };

  const requireAdminVerification = (action, options = {}) => {
    const { title = 'Admin Verification', showReason = false, reasonLabel = 'Reason' } = options;
    
    if (currentUser?.role === 'admin') {
      action();
    } else {
      setPendingAction(() => action);
      setVerificationModalTitle(title);
      setShowVerificationReason(showReason);
      setVerificationReasonLabel(reasonLabel);
      setIsVerificationModalOpen(true);
    }
  };

  const receiptItems = activeReceipt?.items?.length
    ? activeReceipt.items
    : currentReceiptItems;

  const receiptSubtotal = useMemo(() => {
    return receiptItems.reduce((sum, item) => sum + getLineTotals(item).lineTotal, 0);
  }, [receiptItems]);

  const receiptDiscountType =
    activeReceipt?.discountType || checkout.discountType || 'none';

  const receiptDiscountAmount = useMemo(() => {
    const fromReceipt = toNumber(activeReceipt?.discountAmount);
    if (fromReceipt > 0) return fromReceipt;

    const fromTotals = toNumber(transactionTotals?.discountAmount);
    if (fromTotals > 0) return fromTotals;

    return 0;
  }, [activeReceipt?.discountAmount, transactionTotals?.discountAmount]);

  const receiptTotal = useMemo(() => {
    const fromReceipt = toNumber(activeReceipt?.total);
    if (fromReceipt > 0) return fromReceipt;

    return Math.max(receiptSubtotal - receiptDiscountAmount, 0);
  }, [activeReceipt?.total, receiptSubtotal, receiptDiscountAmount]);

  const receiptPaymentAmount = useMemo(() => {
    const fromReceipt = toNumber(activeReceipt?.paymentAmount);
    if (fromReceipt > 0) return fromReceipt;

    const fromCheckout = toNumber(checkout.paymentAmount);
    if (fromCheckout > 0) return fromCheckout;

    return 0;
  }, [activeReceipt?.paymentAmount, checkout.paymentAmount]);

  const receiptChange = useMemo(() => {
    const fromReceipt = toNumber(activeReceipt?.change);
    if (fromReceipt !== 0) return fromReceipt;

    return Math.max(receiptPaymentAmount - receiptTotal, 0);
  }, [activeReceipt?.change, receiptPaymentAmount, receiptTotal]);

  const receiptBalance = useMemo(() => {
    const fromReceipt = toNumber(activeReceipt?.balance);
    if (fromReceipt > 0) return fromReceipt;

    return Math.max(receiptTotal - receiptPaymentAmount, 0);
  }, [activeReceipt?.balance, receiptTotal, receiptPaymentAmount]);

  const receiptNo =
    activeReceipt?.receiptNo ||
    activeReceipt?.id ||
    activeReceipt?.transactionNo ||
    '-';

  const receiptDate = activeReceipt?.createdAt
    ? new Date(activeReceipt.createdAt).toLocaleString()
    : new Date().toLocaleString();

  const receiptCustomerName =
    activeReceipt?.customerName || checkout.customerName || 'Walk-in Customer';

  const receiptCashierName =
    activeReceipt?.cashierName ||
    currentUser?.name ||
    currentUser?.email ||
    currentUser?.role ||
    '-';

  const receiptNote = activeReceipt?.note || checkout.note || '';
  const receiptPaymentMethod =
    activeReceipt?.paymentMethod || checkout.paymentMethod || '-';

  const handleScan = (barcode) => {
    const result = addTransactionItem(barcode);
    setStatus(result.message);

    if (result.success) {
      setScannerInput('');
      barcodeRef.current?.focus();
    }
  };

  const handleSubmitScan = (event) => {
    event.preventDefault();

    if (!scannerInput.trim()) {
      setStatus('Scan or enter a product barcode first.');
      return;
    }

    handleScan(scannerInput);
  };

  const handleCheckout = () => {
    if (!transactionItems.length) {
      setStatus('Add items before checking out.');
      return;
    }

    if (transactionTotals.payment < transactionTotals.total) {
      setStatus('Payment amount is lower than the total due.');
      return;
    }

    setCheckoutModalOpen(true);
  };

  const handleConfirmCheckout = async () => {
    const receiptNoForThisTransaction = generateReceiptNo();

    const checkoutSnapshot = {
      customerName: checkout.customerName,
      discountType: checkout.discountType,
      paymentAmount: toNumber(checkout.paymentAmount),
      note: checkout.note,
      paymentMethod: checkout.paymentMethod
    };

    const itemsSnapshot = currentReceiptItems.map((item) => ({ ...item }));
    const subtotalSnapshot = transactionTotals.subtotal;
    const discountAmountSnapshot = transactionTotals.discountAmount;
    const totalSnapshot = transactionTotals.total;
    const changeSnapshot =
      toNumber(checkout.paymentAmount) > 0
        ? Math.max(toNumber(checkout.paymentAmount) - toNumber(transactionTotals.total), 0)
        : transactionTotals.change;
    const balanceSnapshot =
      toNumber(transactionTotals.total) > toNumber(checkout.paymentAmount)
        ? Math.max(toNumber(transactionTotals.total) - toNumber(checkout.paymentAmount), 0)
        : 0;

    try {
      const result = await checkoutTransaction();

      setStatus(result?.message || 'Checkout complete.');

      if (result?.success) {
        setCheckoutModalOpen(false);
        setPrintReceiptData({
          receiptNo: result?.receiptNo || receiptNoForThisTransaction,
          createdAt: result?.createdAt || new Date().toISOString(),
          customerName: result?.customerName || checkoutSnapshot.customerName,
          cashierName:
            result?.cashierName ||
            currentUser?.name ||
            currentUser?.email ||
            currentUser?.role ||
            '-',
          discountType: result?.discountType || checkoutSnapshot.discountType,
          paymentMethod: result?.paymentMethod || checkoutSnapshot.paymentMethod || '-',
          note: result?.note || checkoutSnapshot.note || '',
          items: result?.items?.length ? result.items : itemsSnapshot,
          subtotal: toNumber(result?.subtotal ?? subtotalSnapshot),
          discountAmount: toNumber(result?.discountAmount ?? discountAmountSnapshot),
          total: toNumber(result?.total ?? totalSnapshot),
          paymentAmount: toNumber(result?.paymentAmount ?? checkoutSnapshot.paymentAmount),
          change: toNumber(result?.change ?? changeSnapshot),
          balance: toNumber(result?.balance ?? balanceSnapshot)
        });

        setShouldPrintReceipt(true);
      }
    } catch (error) {
      setStatus(error?.message || 'Checkout failed.');
    }
  };

  useEffect(() => {
    if (!shouldPrintReceipt || !printReceiptData) return;

    const afterPrint = () => {
      setShouldPrintReceipt(false);
      setPrintReceiptData(null);
    };

    window.addEventListener('afterprint', afterPrint);

    const timer = window.setTimeout(() => {
      window.focus();
      window.print();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, [shouldPrintReceipt, printReceiptData]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
      <style>{`
        .print-only {
          display: none;
        }

        @media print {
          @page {
            size: 80mm auto;
            margin: 0;
          }

          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          body * {
            visibility: hidden !important;
          }

          .print-only,
          .print-only * {
            visibility: visible !important;
          }

          .print-only {
            display: block !important;
            position: absolute;
            inset: 0 auto auto 0;
            width: 80mm;
          }

          .print-sheet {
            width: 80mm;
            margin: 0;
            padding: 3.5mm 4mm 5mm;
            font-size: 10px;
            line-height: 1.35;
            color: #000;
            background: #fff;
          }

          .print-divider {
            border-top: 1px dashed #000;
            margin: 5px 0;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <section className="space-y-4 no-print">
        <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-600">
                Staff POS
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl">
                Barcode Scanner Checkout
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Fast cashier workflow with scanner-ready input and compact POS layout.
              </p>
            </div>
            <StatusBadge tone="success">{currentUser?.role} mode</StatusBadge>
          </div>

          <form className="mt-3 flex flex-col gap-3 sm:flex-row" onSubmit={handleSubmitScan}>
            <div className="min-w-0 flex-1">
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="barcode">
                Scanner Input / Barcode Field
              </label>
              <input
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                id="barcode"
                onChange={(event) => setScannerInput(event.target.value)}
                placeholder="Scan barcode here"
                ref={barcodeRef}
                value={scannerInput}
              />
            </div>
            <button
              className="rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 sm:self-end"
              type="submit"
            >
              Add Item
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            {quickScanProducts.map((product) => (
              <button
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs text-slate-600 transition hover:border-cyan-200 hover:bg-cyan-50"
                key={product.id}
                onClick={() => handleScan(product.barcode)}
                type="button"
              >
                <span className="block font-semibold text-slate-900">{product.name}</span>
                <span className="block text-[11px] text-slate-500">{product.barcode}</span>
              </button>
            ))}
          </div>

          {inventoryLoading ? (
            <p className="mt-4 rounded-xl bg-cyan-50 px-3 py-2 text-sm text-cyan-700">
              Loading live inventory from backend API...
            </p>
          ) : null}

          {inventoryError ? (
            <p className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-700">
              {inventoryError}
            </p>
          ) : null}

          {status ? (
            <p className="mt-4 rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-600">
              {status}
            </p>
          ) : null}
        </div>

        <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-600">
                Transaction
              </p>
              <h3 className="mt-1 text-base font-semibold text-slate-900 sm:text-lg">Current Cart</h3>
            </div>
            <button
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              onClick={() => setIsVoidSelectionModalOpen(true)}
              type="button"
            >
              Clear Cart
            </button>
          </div>

          <TransactionTable
            items={transactionItems}
            onQuantityChange={updateTransactionQuantity}
          />

          {!transactionItems.length ? (
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-500">
              No items scanned yet. Start with the barcode field above or use a quick scan shortcut.
            </div>
          ) : null}
        </div>
      </section>

      <section className="space-y-4 no-print xl:sticky xl:top-4 xl:self-start">
        <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-600">
              Checkout
            </p>
            <h3 className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl">Customer Payment</h3>
          </div>

          <div className="mt-3 space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Customer Name
              </span>
              <input
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                onChange={(event) => updateCheckoutField('customerName', event.target.value)}
                value={checkout.customerName}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Discount</span>
              <select
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                onChange={(event) => updateCheckoutField('discountType', event.target.value)}
                value={checkout.discountType}
              >
                {discountOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Payment Amount
              </span>
              <input
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                min="0"
                onChange={(event) => updateCheckoutField('paymentAmount', event.target.value)}
                placeholder="0.00"
                step="0.01"
                type="number"
                value={checkout.paymentAmount}
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Notes</span>
              <textarea
                className="min-h-20 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                onChange={(event) => updateCheckoutField('note', event.target.value)}
                placeholder="Customer or prescription notes"
                value={checkout.note}
              />
            </label>
          </div>

          <div className="mt-3 space-y-2 rounded-2xl bg-slate-950 p-3.5 text-white">
            <div className="flex items-center justify-between text-sm text-slate-300">
              <span>Subtotal</span>
              <span>PHP {money(transactionTotals.subtotal)}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-300">
              <span>Discount</span>
              <span>- PHP {money(transactionTotals.discountAmount)}</span>
            </div>
            <div className="flex items-center justify-between text-base font-semibold">
              <span>Total Due</span>
              <span>PHP {money(transactionTotals.total)}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-300">
              <span>Paid</span>
              <span>PHP {money(checkout.paymentAmount)}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-300">
              <span>Change</span>
              <span>PHP {money(transactionTotals.change)}</span>
            </div>
            {transactionTotals.balance > 0 ? (
              <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-sm text-amber-200">
                Remaining balance: PHP {money(transactionTotals.balance)}
              </p>
            ) : null}
          </div>

          <div className="mt-3">
            <button
              className="w-full rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700"
              onClick={handleCheckout}
              type="button"
            >
              Complete Checkout
            </button>
          </div>
        </div>
      </section>

      <div className="print-only" aria-hidden="true" ref={printRef}>
        <div className="print-sheet">
          <div className="text-center">
            <div className="text-base font-bold">PharmaSys</div>
            <div className="text-xs">Official Receipt</div>
          </div>

          <div className="print-divider" />

          <div className="space-y-1">
            <div className="flex justify-between gap-2">
              <span>Receipt No:</span>
              <span className="text-right">{receiptNo}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Date:</span>
              <span className="text-right">{receiptDate}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Customer:</span>
              <span className="text-right">{receiptCustomerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Cashier:</span>
              <span className="text-right">{receiptCashierName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Discount:</span>
              <span className="text-right">{receiptDiscountType}</span>
            </div>
            {receiptPaymentMethod !== '-' ? (
              <div className="flex justify-between gap-2">
                <span>Payment Method:</span>
                <span className="text-right">{receiptPaymentMethod}</span>
              </div>
            ) : null}
            {receiptNote ? (
              <div className="flex justify-between gap-2">
                <span>Notes:</span>
                <span className="max-w-[52mm] text-right">{receiptNote}</span>
              </div>
            ) : null}
          </div>

          <div className="print-divider" />

          <div className="space-y-2">
            {receiptItems.length ? (
              receiptItems.map((item, index) => {
                const name = item?.name || item?.productName || item?.description || 'Item';
                const { qty, unitPrice, lineTotal } = getLineTotals(item);

                return (
                  <div key={item?.id || `${name}-${index}`}>
                    <div className="flex justify-between gap-3">
                      <span className="flex-1">{name}</span>
                      <span className="shrink-0">x{qty}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-[9px]">
                      <span>PHP {money(unitPrice)} each</span>
                      <span>PHP {money(lineTotal)}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center text-xs">No items found.</div>
            )}
          </div>

          <div className="print-divider" />

          <div className="space-y-1">
            <div className="flex justify-between gap-2">
              <span>Subtotal:</span>
              <span>PHP {money(receiptSubtotal)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Discount:</span>
              <span>- PHP {money(receiptDiscountAmount)}</span>
            </div>
            <div className="flex justify-between gap-2 font-bold">
              <span>Total:</span>
              <span>PHP {money(receiptTotal)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Paid:</span>
              <span>PHP {money(receiptPaymentAmount)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Change:</span>
              <span>PHP {money(receiptChange)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Balance:</span>
              <span>PHP {money(receiptBalance)}</span>
            </div>
          </div>

          <div className="print-divider" />

          <div className="text-center text-xs">Thank you for your purchase.</div>
        </div>
      </div>
      </div>

      <Modal
        isOpen={isCheckoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        title="Confirm Checkout"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Review the totals before posting this sale and updating inventory stock.
          </p>
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-3.5 text-sm text-slate-700 sm:grid-cols-2">
            <div>Customer: {checkout.customerName || 'Walk-in Customer'}</div>
            <div>Items: {transactionTotals.itemCount}</div>
            <div>Total Due: PHP {money(transactionTotals.total)}</div>
            <div>Payment: PHP {money(checkout.paymentAmount)}</div>
            <div>Discount: {checkout.discountType}</div>
            <div>Change: PHP {money(transactionTotals.change)}</div>
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={() => setCheckoutModalOpen(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="rounded-2xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700"
              onClick={handleConfirmCheckout}
              type="button"
            >
              Confirm Checkout
            </button>
          </div>
        </div>
      </Modal>

      <AdminVerificationModal
        isOpen={isVerificationModalOpen}
        onClose={() => {
          setIsVerificationModalOpen(false);
          setPendingAction(null);
        }}
        onVerified={(reason) => {
          if (pendingAction) {
            pendingAction(reason);
            setPendingAction(null);
          }
        }}
        title={verificationModalTitle}
        showReason={showVerificationReason}
        reasonLabel={verificationReasonLabel}
      />
      <VoidSelectionModal
        isOpen={isVoidSelectionModalOpen}
        onClose={() => setIsVoidSelectionModalOpen(false)}
        onConfirm={handleVoidSelectionConfirm}
      />
    </div>
  );
}

export default TransactionPage;
