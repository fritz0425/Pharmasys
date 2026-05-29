import { useEffect, useState } from 'react';
import { fetchSecurityLogs } from '../api/securityLogs';

const getStatusColor = (status) => {
  switch (status) {
    case 'success':
      return 'text-emerald-600 bg-emerald-50';
    case 'failure':
      return 'text-rose-600 bg-rose-50';
    case 'warning':
      return 'text-amber-600 bg-amber-50';
    case 'info':
    default:
      return 'text-blue-600 bg-blue-50';
  }
};

function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadLogs = async () => {
      try {
        setLoading(true);
        const data = await fetchSecurityLogs();
        setLogs(data);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load audit logs');
      } finally {
        setLoading(false);
      }
    };
    loadLogs();
  }, []);

  const formatDate = (dateStr) => {
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Audit Logs</h1>
        <p className="mt-1 text-sm text-slate-600">Track all user actions and system changes</p>
      </div>

      {loading && (
        <div className="py-10 text-center">
          <p className="text-slate-600">Loading audit logs...</p>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <p className="text-rose-700">{error}</p>
        </div>
      )}

      {!loading && !error && (
        <div className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Event
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    User
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Device / Browser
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
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-900 sm:px-6">
                      {log.eventType}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 sm:px-6">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getStatusColor(log.status)}`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 sm:px-6">
                      {log.email || 'N/A'}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-sm text-slate-700 sm:px-6" title={log.userAgent}>
                      {log.userAgent || 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-700 sm:px-6">
                      {log.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {logs.length === 0 && (
            <div className="py-10 text-center text-slate-500">
              No audit logs found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AuditLogsPage;
