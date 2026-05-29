import { useEffect, useState } from 'react';
import { fetchSessionLogs } from '../api/sessionLogs';

const getSessionStatus = (session) => {
  if (session.revokedAt) {
    return {
      label: 'Revoked',
      classes: 'text-rose-600 bg-rose-50'
    };
  }

  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    return {
      label: 'Expired',
      classes: 'text-slate-600 bg-slate-100'
    };
  }

  return {
    label: 'Active',
    classes: 'text-emerald-600 bg-emerald-50'
  };
};

function SessionLogsPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadSessions = async () => {
      try {
        setLoading(true);
        const data = await fetchSessionLogs();
        setSessions(data);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load session logs');
      } finally {
        setLoading(false);
      }
    };

    loadSessions();
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) {
      return 'N/A';
    }

    return new Date(dateStr).toLocaleString();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Session Logs</h1>
        <p className="mt-1 text-sm text-slate-600">Track logins, active sessions, and recent device activity</p>
      </div>

      {loading && (
        <div className="py-10 text-center">
          <p className="text-slate-600">Loading session logs...</p>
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
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    User
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Role
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Device / Browser
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-6">
                    Last Used
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sessions.map((session) => {
                  const status = getSessionStatus(session);

                  return (
                    <tr key={session.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 sm:px-6">
                        {formatDate(session.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 sm:px-6">
                        <div className="font-medium text-slate-900">{session.name || 'N/A'}</div>
                        <div className="text-slate-500">{session.email || 'N/A'}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 sm:px-6">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.classes}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm capitalize text-slate-600 sm:px-6">
                        {session.role || 'N/A'}
                      </td>
                      <td className="max-w-xs px-4 py-3 text-sm text-slate-700 sm:px-6" title={session.userAgent || 'N/A'}>
                        <div className="truncate">{session.userAgent || 'N/A'}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 sm:px-6">
                        {formatDate(session.lastUsedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {sessions.length === 0 && (
            <div className="py-10 text-center text-slate-500">
              No session logs found.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SessionLogsPage;
