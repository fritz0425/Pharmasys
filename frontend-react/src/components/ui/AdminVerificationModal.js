
import { useState, useEffect } from 'react';
import Modal from './Modal';
import { loginUser } from '../../api/auth';
import { useAppContext } from '../../context/AppContext';

function AdminVerificationModal({ 
  isOpen, 
  onClose, 
  onVerified, 
  title = 'Admin Verification',
  showReason = false,
  reasonLabel = 'Reason'
}) {
  const { currentUser } = useAppContext();
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setPassword('');
      setReason('');
      setError('');
    }
  }, [isOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Try to use current user's email
      const result = await loginUser({ email: currentUser?.email || '', password });
      if (result.role === 'admin') {
        onClose();
        onVerified(showReason ? reason : undefined);
      } else {
        setError('Only admin users can perform this action.');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid admin password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          This action requires admin verification. Please enter admin password to proceed.
        </p>

        {error && (
          <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          {showReason && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">{reasonLabel}</label>
              <textarea
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100 min-h-[100px]"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={`Enter ${reasonLabel.toLowerCase()}`}
                required
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Admin Password</label>
            <input
              type="password"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              required
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button
            type="button"
            className="rounded-2xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            onClick={() => {
              setPassword('');
              setReason('');
              setError('');
              onClose();
            }}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-2xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={loading}
          >
            {loading ? 'Verifying...' : 'Verify & Proceed'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default AdminVerificationModal;
