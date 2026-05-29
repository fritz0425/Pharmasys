import { useEffect, useMemo, useState } from 'react';
import TransactionHistoryTable from '../components/transactions/TransactionHistoryTable';
import Modal from '../components/ui/Modal';
import { useAppContext } from '../context/AppContext';

function TransactionHistoryPage() {
  const {
    loadTransactionHistory,
    transactionHistory,
    transactionHistoryError,
    transactionHistoryLoading
  } = useAppContext();

  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [historySearch, setHistorySearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [historySortKey, setHistorySortKey] = useState('createdAt');
  const [historySortDirection, setHistorySortDirection] = useState('desc');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyRowsPerPage, setHistoryRowsPerPage] = useState(5);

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

  const money = (value) => Number(value ?? 0).toFixed(2);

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

  return (
    <div className="space-y-4">
      <section className="space-y-4 rounded-[1.75rem] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-600">
              Records
            </p>
            <h3 className="mt-1 text-lg font-semibold text-slate-900 sm:text-xl">Transaction History</h3>
            <p className="mt-1 text-sm text-slate-500">
              Search, filter, sort, and paginate completed transactions from the backend.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              onClick={() => loadTransactionHistory()}
              type="button"
            >
              Refresh History
            </button>
            <button
              onClick={() => window.print()}
              className="rounded-2xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-400 print:hidden"
            >
              Print Report
            </button>
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-[1.2fr_0.8fr_0.6fr]">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Search history</span>
            <input
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setHistorySearch(event.target.value)}
              placeholder="Search receipt, customer, cashier, or discount"
              value={historySearch}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Payment status</span>
            <select
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setPaymentFilter(event.target.value)}
              value={paymentFilter}
            >
              <option value="all">All Transactions</option>
              <option value="exact">Exact Paid</option>
              <option value="change">With Change</option>
              <option value="balance">Pending Balance</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Rows per page</span>
            <select
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              onChange={(event) => setHistoryRowsPerPage(Number(event.target.value))}
              value={historyRowsPerPage}
            >
              {[5, 10, 15].map((size) => (
                <option key={size} value={size}>
                  {size} rows
                </option>
              ))}
            </select>
          </label>
        </div>

        {transactionHistoryLoading ? (
          <p className="rounded-2xl bg-cyan-50 px-4 py-3 text-sm text-cyan-700">
            Loading transaction history from backend API...
          </p>
        ) : null}
        {transactionHistoryError ? (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-700">
            {transactionHistoryError}
          </p>
        ) : null}

        <TransactionHistoryTable
          onSort={handleHistorySort}
          onView={setSelectedTransaction}
          records={paginatedTransactionHistory}
          sortDirection={historySortDirection}
          sortKey={historySortKey}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[1.75rem] border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 sm:px-5">
          <p>
            Showing {paginatedTransactionHistory.length ? (historyPage - 1) * historyRowsPerPage + 1 : 0}-
            {Math.min(historyPage * historyRowsPerPage, sortedTransactionHistory.length)} of{' '}
            {sortedTransactionHistory.length} records
          </p>
          <div className="flex items-center gap-2">
            <button
              className="rounded-2xl border border-slate-200 px-4 py-2 font-medium transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
              disabled={historyPage === 1}
              onClick={() => setHistoryPage((previous) => Math.max(1, previous - 1))}
              type="button"
            >
              Previous
            </button>
            <span className="min-w-24 text-center">
              Page {historyPage} of {historyTotalPages}
            </span>
            <button
              className="rounded-2xl border border-slate-200 px-4 py-2 font-medium transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
              disabled={historyPage === historyTotalPages}
              onClick={() => setHistoryPage((previous) => Math.min(historyTotalPages, previous + 1))}
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <Modal
        isOpen={Boolean(selectedTransaction)}
        onClose={() => setSelectedTransaction(null)}
        title="Transaction Details"
      >
        <div className="grid gap-3 text-sm text-slate-700 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="font-semibold text-slate-900">Receipt</p>
            <p className="mt-2">{selectedTransaction?.receiptNumber || '-'}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="font-semibold text-slate-900">Customer</p>
            <p className="mt-2">{selectedTransaction?.customerName || '-'}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="font-semibold text-slate-900">Cashier</p>
            <p className="mt-2">{selectedTransaction?.cashierName || '-'}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="font-semibold text-slate-900">Date</p>
            <p className="mt-2">
              {selectedTransaction?.createdAt
                ? new Date(selectedTransaction.createdAt).toLocaleString()
                : '-'}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="font-semibold text-slate-900">Totals</p>
            <p className="mt-2">Subtotal: PHP {money(selectedTransaction?.subtotal)}</p>
            <p>Total: PHP {money(selectedTransaction?.totalAmount)}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="font-semibold text-slate-900">Payment</p>
            <p className="mt-2">Paid: PHP {money(selectedTransaction?.paymentAmount)}</p>
            <p>Change: PHP {money(selectedTransaction?.changeAmount)}</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5 sm:col-span-2">
            <p className="font-semibold text-slate-900">Notes</p>
            <p className="mt-2">{selectedTransaction?.notes || 'No notes provided.'}</p>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default TransactionHistoryPage;
