
import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../components/ui/Modal';
import AdminVerificationModal from '../components/ui/AdminVerificationModal';
import VoidSelectionModal from '../components/ui/VoidSelectionModal';
import { useAppContext } from '../context/AppContext';
import { discountOptions } from '../data/mockData';
import { BrowserMultiFormatReader } from '@zxing/library';

function TransactionManagementPage() {
  const barcodeRef = useRef(null);
  const printRef = useRef(null);
  const receiptSeqRef = useRef(1);
  const videoRef = useRef(null);
  const codeReaderRef = useRef(null);
  const lastScannedBarcodeRef = useRef(null);
  const lastScannedTimeRef = useRef(0);
  const [isScannerActive, setIsScannerActive] = useState(true);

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
    loadTransactionHistory,
    mostSoldProducts,
    removeTransactionItem,
    transactionItems,
    transactionHistory,
    transactionHistoryError,
    transactionHistoryLoading,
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
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [inventorySearch, setInventorySearch] = useState('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [historySortKey, setHistorySortKey] = useState('createdAt');
  const [historySortDirection, setHistorySortDirection] = useState('desc');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyRowsPerPage, setHistoryRowsPerPage] = useState(5);

  const [activeTab, setActiveTab] = useState('pos');
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [verificationModalTitle, setVerificationModalTitle] = useState('Admin Verification');
  const [showVerificationReason, setShowVerificationReason] = useState(false);
  const [verificationReasonLabel, setVerificationReasonLabel] = useState('Reason');
  const [isVoidSelectionModalOpen, setIsVoidSelectionModalOpen] = useState(false);
  const [pendingVoidItems, setPendingVoidItems] = useState([]);

  const filteredInventory = useMemo(() => {
    return inventory.filter((product) =>
      [product.name, product.barcode, product.category]
        .join(' ')
        .toLowerCase()
        .includes(inventorySearch.toLowerCase())
    );
  }, [inventory, inventorySearch]);

  const filteredTransactionHistory = useMemo(() => {
    return transactionHistory.filter((record) => {
      const matchesSearch = [
        record.receiptNumber,
        record.customerName,
        record.cashierName,
        record.discountType
      ]
        .join(' ')
        .toLowerCase()
        .includes(historySearch.toLowerCase());

      const matchesPayment =
        paymentFilter === 'all' ||
        (paymentFilter === 'exact' && record.paymentAmount === record.totalAmount) ||
        (paymentFilter === 'change' && record.paymentAmount > record.totalAmount) ||
        (paymentFilter === 'balance' && record.paymentAmount < record.totalAmount);

      return matchesSearch && matchesPayment;
    });
  }, [historySearch, paymentFilter, transactionHistory]);

  const sortedTransactionHistory = useMemo(() => {
    const valueForSort = (record) => {
      if (['itemCount', 'totalAmount', 'paymentAmount'].includes(historySortKey)) {
        return Number(record[historySortKey] ?? 0);
      }

      if (historySortKey === 'createdAt') {
        return new Date(record.createdAt || 0).getTime();
      }

      return String(record[historySortKey] ?? '').toLowerCase();
    };

    return [...filteredTransactionHistory].sort((left, right) => {
      const leftValue = valueForSort(left);
      const rightValue = valueForSort(right);

      if (leftValue === rightValue) {
        return 0;
      }

      const result = leftValue > rightValue ? 1 : -1;
      return historySortDirection === 'asc' ? result : result * -1;
    });
  }, [filteredTransactionHistory, historySortDirection, historySortKey]);

  const historyTotalPages = Math.max(
    1,
    Math.ceil(sortedTransactionHistory.length / historyRowsPerPage)
  );

  const paginatedTransactionHistory = useMemo(() => {
    const start = (historyPage - 1) * historyRowsPerPage;
    return sortedTransactionHistory.slice(start, start + historyRowsPerPage);
  }, [historyPage, historyRowsPerPage, sortedTransactionHistory]);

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
    const datePart = now.toISOString().replace(/\D/g, '').slice(0, 14);
    const seq = String(receiptSeqRef.current++).padStart(4, '0');
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    return `OR-${datePart}-${seq}-${rand}`;
  };

  const activeReceipt = printReceiptData || lastReceipt;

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
        reasonLabel: 'Reason for Voiding'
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

  const handleScan = (barcode) => {
    const now = Date.now();
    if (
      lastScannedBarcodeRef.current === barcode &&
      now - lastScannedTimeRef.current < 1500
    ) {
      return;
    }

    const result = addTransactionItem(barcode);
    setStatus(result.message);

    if (result.success) {
      lastScannedBarcodeRef.current = barcode;
      lastScannedTimeRef.current = now;
      playBeep();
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

  const handleHistorySort = (key) => {
    if (historySortKey === key) {
      setHistorySortDirection((previous) => (previous === 'asc' ? 'desc' : 'asc'));
      return;
    }

    setHistorySortKey(key);
    setHistorySortDirection('asc');
  };

  useEffect(() => {
    setHistoryPage(1);
  }, [historyRowsPerPage, historySearch, historySortDirection, historySortKey, paymentFilter]);

  useEffect(() => {
    if (historyPage > historyTotalPages) {
      setHistoryPage(historyTotalPages);
    }
  }, [historyPage, historyTotalPages]);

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

  useEffect(() => {
    let scanController = null;
    let mounted = true;

    const startScanner = async () => {
      if (!isScannerActive || !videoRef.current || !mounted) return;

      try {
        if (codeReaderRef.current) {
          codeReaderRef.current.reset();
        }

        codeReaderRef.current = new BrowserMultiFormatReader();

        scanController = await codeReaderRef.current.decodeFromVideoDevice(
          undefined,
          videoRef.current,
          (result, err) => {
            if (result && result.text) {
              handleScan(result.text);
            }
          }
        );
      } catch (err) {
        console.error('Scanner error:', err);
      }
    };

    if (isScannerActive && videoRef.current) {
      const timer = setTimeout(() => {
        startScanner();
      }, 500);

      return () => {
        clearTimeout(timer);
      };
    }

    return () => {
      mounted = false;
      if (scanController) {
        scanController?.stop?.();
      }
      if (codeReaderRef.current) {
        codeReaderRef.current.reset();
      }
    };
  }, [isScannerActive, videoRef.current]);

  return (
    <div className="min-h-screen bg-slate-100">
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

      <div className="no-print p-3">
        <div className="rounded-[1.75rem] bg-white p-4 shadow-sm mb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                className="rounded-2xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
                onClick={() => window.location.href = '/dashboard'}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.location.href = '/dashboard'; } }}
                type="button"
                aria-label="Back to dashboard"
              >
                ← Back
              </button>
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-cyan-600">Pharmacy POS</p>
                <h1 className="text-lg font-semibold text-slate-900">Transaction Management</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">
                {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className="text-xs text-slate-600">
                {currentUser?.name || currentUser?.role || 'Staff'}
              </span>
              <div className="flex gap-2" role="tablist" aria-label="Transaction management tabs">
                <button
                  className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition ${
                    activeTab === 'pos'
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  } focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2`}
                  onClick={() => setActiveTab('pos')}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActiveTab('pos'); } }}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'pos'}
                  aria-controls="pos-panel"
                >
                  POS
                </button>
                <button
                  className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition ${
                    activeTab === 'history'
                      ? 'bg-cyan-600 text-white'
                      : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  } focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2`}
                  onClick={() => { setActiveTab('history'); loadTransactionHistory(); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActiveTab('history'); loadTransactionHistory(); } }}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'history'}
                  aria-controls="history-panel"
                >
                  History
                </button>
              </div>
            </div>
          </div>
        </div>

        {status && (
          <div 
            className={`mb-3 rounded-[1.75rem] px-3 py-2 text-xs ${
              status.toLowerCase().includes('success') || status.toLowerCase().includes('complete')
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
            role="status"
            aria-live="polite"
          >
            {status}
          </div>
        )}

        {activeTab === 'pos' && (
          <div 
            id="pos-panel" 
            className="grid gap-3" 
            style={{ gridTemplateColumns: 'minmax(0, 1fr) 18rem' }} 
            role="tabpanel" 
            aria-labelledby="pos-tab"
          >
            <div className="space-y-3">
              <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="md:col-span-2">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-600">Customer</label>
                      <input
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                        onChange={(event) => updateCheckoutField('customerName', event.target.value)}
                        value={checkout.customerName}
                        placeholder="Walk-in"
                      />
                    </div>
                  </div>
                  <button
                    className="rounded-2xl bg-cyan-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
                    onClick={() => { clearTransaction(); setStatus(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); clearTransaction(); setStatus(''); } }}
                    type="button"
                    aria-label="Start new transaction"
                  >
                    New
                  </button>
                </div>
              </div>

              <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="relative">
                    <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-600">Search Products</label>
                    <input
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                      onChange={(event) => setInventorySearch(event.target.value)}
                      onFocus={() => setIsSearchDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setIsSearchDropdownOpen(false), 200)}
                      placeholder="Search products..."
                      value={inventorySearch}
                    />
                    {isSearchDropdownOpen && (
                      <div 
                        className="absolute z-10 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg max-h-48 overflow-y-auto"
                        role="listbox"
                        aria-label="Product search results"
                      >
                        {(() => {
                          let displayProducts = [];
                          if (inventorySearch.trim()) {
                            displayProducts = filteredInventory;
                          } else {
                            displayProducts = mostSoldProducts.length > 0 
                              ? mostSoldProducts 
                              : inventory.slice(0, 10);
                          }
                          
                          return (
                            inventoryLoading ? (
                              <div className="p-2 text-center text-slate-500 text-xs" role="status">Loading...</div>
                            ) : displayProducts.length === 0 ? (
                              <div className="p-2 text-center text-slate-400 text-xs" role="status">No products</div>
                            ) : (
                              displayProducts.map((product, index) => (
                                <button
                                  key={product.id}
                                  className="w-full px-3 py-2 text-left hover:bg-cyan-50 hover:text-cyan-800 flex justify-between items-center border-b border-slate-100 last:border-0 text-xs transition focus:outline-none focus:bg-cyan-50 focus:text-cyan-800"
                                  onClick={() => handleScan(product.barcode)}
                                  onKeyDown={(e) => { 
                                    if (e.key === 'Enter' || e.key === ' ') { 
                                      e.preventDefault(); 
                                      handleScan(product.barcode); 
                                    } 
                                  }}
                                  type="button"
                                  role="option"
                                  aria-selected={false}
                                  tabIndex={0}
                                >
                                  <span className="font-medium truncate pr-2">{product.name}</span>
                                  <span className="shrink-0 font-semibold">{money(product.price)}</span>
                                </button>
                              ))
                            )
                          );
                        })()}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-600">Scanner</label>
                    <div className="relative h-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      <video ref={videoRef} className="w-full h-full object-cover" playsInline />
                      <div className="absolute inset-0 border-2 border-cyan-500 rounded-xl pointer-events-none opacity-50" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-[1.75rem] bg-white p-4 shadow-sm flex flex-col min-h-[280px]">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900">Cart</h3>
                  <span className="text-xs text-slate-500">{transactionItems.length} item{transactionItems.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex-1 overflow-y-auto mt-2 space-y-1.5">
                  {transactionItems.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-xs">
                      No items in cart
                    </div>
                  ) : (
                    transactionItems.map((item) => {
                      const { qty, unitPrice, lineTotal } = getLineTotals(item);
                      return (
                        <div key={item.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50">
                          <div className="flex-1">
                            <p className="font-medium text-slate-900 text-xs">{item.name}</p>
                            <p className="text-[10px] text-slate-500">{money(unitPrice)} each</p>
                          </div>
                          <input
                            className="w-12 rounded-xl border border-slate-200 bg-white px-1.5 py-1.5 text-center text-xs outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                            type="number"
                            value={qty}
                            min="1"
                            onChange={(e) => updateTransactionQuantity(item.id, parseInt(e.target.value, 10) || 1)}
                          />
                          <span className="w-20 text-right font-semibold text-slate-900 text-xs">{money(lineTotal)}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-[1.75rem] bg-white p-4 shadow-sm flex flex-col">
              <h3 className="text-xs font-semibold text-slate-900 mb-3">Payment</h3>
              
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-600">Discount</label>
                  <select
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                    onChange={(event) => updateCheckoutField('discountType', event.target.value)}
                    value={checkout.discountType}
                  >
                    {discountOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-600">Payment</label>
                  <input
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                    min="0"
                    onChange={(event) => updateCheckoutField('paymentAmount', event.target.value)}
                    placeholder="0.00"
                    step="0.01"
                    type="number"
                    value={checkout.paymentAmount}
                  />
                </div>
              </div>

              <div className="mt-auto pt-4 space-y-1.5">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-medium">{money(transactionTotals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Tax</span>
                  <span>0.00</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>Total</span>
                  <span>{money(transactionTotals.total)}</span>
                </div>
                {transactionTotals.change > 0 && (
                  <div className="flex justify-between text-xs font-semibold text-emerald-700">
                    <span>Change</span>
                    <span>{money(transactionTotals.change)}</span>
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-2">
                <button
                  className="rounded-2xl bg-cyan-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
                  onClick={handleCheckout}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCheckout(); } }}
                  type="button"
                  aria-label="Confirm checkout"
                >
                  Confirm
                </button>
                <button
                    className="rounded-2xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2"
                    onClick={() => setIsVoidSelectionModalOpen(true)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsVoidSelectionModalOpen(true); } }}
                    type="button"
                    aria-label="Void transaction"
                  >
                    Void
                  </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div 
            id="history-panel" 
            className="rounded-[1.75rem] bg-white p-4 shadow-sm" 
            role="tabpanel" 
            aria-labelledby="history-tab"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">History</h3>
                <p className="text-xs text-slate-500">View past transactions</p>
              </div>
              <button
                className="rounded-2xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
                onClick={() => loadTransactionHistory()}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); loadTransactionHistory(); } }}
                type="button"
                aria-label="Refresh transaction history"
              >
                Refresh
              </button>
            </div>

            <div className="grid gap-2 md:grid-cols-2 mb-4">
              <input
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                onChange={(event) => setHistorySearch(event.target.value)}
                placeholder="Search..."
                value={historySearch}
              />
              <select
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                onChange={(event) => setPaymentFilter(event.target.value)}
                value={paymentFilter}
              >
                <option value="all">All</option>
                <option value="exact">Exact</option>
                <option value="change">Change</option>
                <option value="balance">Balance</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-[1.75rem] border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold sm:px-4">Receipt</th>
                    <th className="px-3 py-2 font-semibold sm:px-4">Customer</th>
                    <th className="px-3 py-2 font-semibold sm:px-4 hidden md:table-cell">Cashier</th>
                    <th className="px-3 py-2 font-semibold sm:px-4 text-right">Total</th>
                    <th className="px-3 py-2 font-semibold sm:px-4 hidden lg:table-cell">Date</th>
                    <th className="px-3 py-2 font-semibold sm:px-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedTransactionHistory.map((record) => (
                    <tr key={record.id} className="hover:bg-slate-50 transition">
                      <td className="px-3 py-2 font-mono text-[10px] text-slate-500 sm:px-4">{record.receiptNumber}</td>
                      <td className="px-3 py-2 text-slate-600 sm:px-4">{record.customerName}</td>
                      <td className="px-3 py-2 text-slate-600 sm:px-4 hidden md:table-cell">{record.cashierName}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900 sm:px-4 text-right">{money(record.totalAmount)}</td>
                      <td className="px-3 py-2 text-slate-600 sm:px-4 hidden lg:table-cell">
                        {record.createdAt ? new Date(record.createdAt).toLocaleString() : '-'}
                      </td>
                      <td className="px-3 py-2 sm:px-4">
                        <button
                          className="rounded-2xl border border-cyan-200 px-2 py-1.5 text-[10px] font-medium text-cyan-700 transition hover:bg-cyan-50 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
                          onClick={() => setSelectedTransaction(record)}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedTransaction(record); } }}
                          type="button"
                          aria-label={`View transaction ${record.receiptNumber}`}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                Page {historyPage} of {historyTotalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  className="rounded-2xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
                  disabled={historyPage === 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && historyPage !== 1) { e.preventDefault(); setHistoryPage((p) => Math.max(1, p - 1)); } }}
                  type="button"
                  aria-label="Previous page"
                >
                  Previous
                </button>
                <button
                  className="rounded-2xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
                  disabled={historyPage === historyTotalPages}
                  onClick={() => setHistoryPage((p) => Math.min(historyTotalPages, p + 1))}
                  onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && historyPage !== historyTotalPages) { e.preventDefault(); setHistoryPage((p) => Math.min(historyTotalPages, p + 1)); } }}
                  type="button"
                  aria-label="Next page"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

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

      <Modal
        isOpen={isCheckoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        title="Confirm Checkout"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Review the totals before posting this sale and updating inventory stock.
          </p>
          <div className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700 sm:grid-cols-2">
            <div>Customer: {checkout.customerName || 'Walk-in Customer'}</div>
            <div>Items: {transactionTotals.itemCount}</div>
            <div>Total Due: PHP {money(transactionTotals.total)}</div>
            <div>Payment: PHP {money(checkout.paymentAmount)}</div>
            <div>Discount: {checkout.discountType}</div>
            <div>Change: PHP {money(transactionTotals.change)}</div>
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button
              className="rounded-2xl bg-cyan-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-cyan-700"
              onClick={handleConfirmCheckout}
              type="button"
            >
              Confirm Checkout
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(selectedTransaction)}
        onClose={() => setSelectedTransaction(null)}
        title="Transaction Details"
      >
        <div className="grid gap-4 text-sm text-slate-700 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-900">Receipt</p>
            <p className="mt-2">{selectedTransaction?.receiptNumber || '-'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-900">Customer</p>
            <p className="mt-2">{selectedTransaction?.customerName || '-'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-900">Cashier</p>
            <p className="mt-2">{selectedTransaction?.cashierName || '-'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-900">Date</p>
            <p className="mt-2">
              {selectedTransaction?.createdAt
                ? new Date(selectedTransaction.createdAt).toLocaleString()
                : '-'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4 sm:col-span-2">
            <p className="font-bold text-slate-900">Totals</p>
            <p className="mt-2">Subtotal: PHP {money(selectedTransaction?.subtotal)}</p>
            <p>Discount: PHP {money(selectedTransaction?.discountAmount)}</p>
            <p>Total: PHP {money(selectedTransaction?.totalAmount)}</p>
            <p>Payment: PHP {money(selectedTransaction?.paymentAmount)}</p>
            <p>Change: PHP {money(selectedTransaction?.change)}</p>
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

export default TransactionManagementPage;
