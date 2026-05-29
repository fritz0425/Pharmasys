import { useEffect, useState } from 'react';
import { getTodayTransactionSummary, getResetLogs, manualResetTransactions } from '../api/transactionReset';

const getStatusColor = (status) => {
  return status === 'success' ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50';
};

const getResetTypeColor = (resetType) => {
  return resetType === 'automatic' ? 'text-blue-600 bg-blue-50' : 'text-violet-600 bg-violet-50';
};

function TransactionResetManagementPage() {
  const [summary, setSummary] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [summaryData, logsData] = await Promise.all([
        getTodayTransactionSummary(),
        getResetLogs()
      ]);
      setSummary(summaryData.data);
      setLogs(logsData.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleReset = async () => {
    try {
      setResetting(true);
      await manualResetTransactions();
      setShowConfirm(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reset transactions');
    } finally {
      setResetting(false);
    }
  };

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP'
    }).format(amount);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Transaction Reset Management</h1>
        <p className="mt-1 text-sm text-slate-600">Manage daily transaction reset operations</p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-rose-700">{error}</p>
        </div>
      )}

      {!loading && summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-sm font-medium text-slate-600">Today's Transactions</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{summary.transactionCount}</div>
          </div>
          <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-sm font-medium text-slate-600">Total Sales</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{formatCurrency(summary.totalAmount)}</div>
          </div>
          <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-sm font-medium text-slate-600">Items Sold</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{summary.totalItemsSold}</div>
          </div>
        </div>
      )}

      <div className="rounded-[1.75rem] border border-amber-200 bg-amber-50 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-amber-900">Manual Transaction Reset</h3>
            <p className="mt-1 text-sm text-amber-700">
              This will archive all current non-archived transactions. This action cannot be undone.
            </p>
          </div>
          <button
            onClick={() => setShowConfirm(true)}
            disabled={resetting}
            className="inline-flex items-center justify-center rounded-full bg-rose-600 px-6 py-3 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
          >
            {resetting ? 'Resetting...' : 'Reset Transactions'}
          </button>
        </div>
      </div>

      {!loading && !error && (
        <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-lg font-semibold text-slate-900">Reset Logs</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Transactions
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    User
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Message
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 sm:px-6">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 sm:px-6">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getResetTypeColor(log.resetType)}`}>
                        {log.resetType}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 sm:px-6">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusColor(log.status)}`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-900 sm:px-6">
                      {log.transactionCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 sm:px-6">
                      {log.userName || 'System'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700 sm:px-6">
                      {log.message || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {logs.length === 0 && (
            <div className="py-10 text-center text-slate-500">
              No reset logs found.
            </div>
          )}
        </div>
      )}

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-md rounded-[1.75rem] bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Confirm Transaction Reset</h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to reset all transactions? This will archive all current non-archived transactions and this action cannot be undone.
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="flex-1 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleReset}
                disabled={resetting}
                className="flex-1 rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {resetting ? 'Resetting...' : 'Yes, Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TransactionResetManagementPage;
