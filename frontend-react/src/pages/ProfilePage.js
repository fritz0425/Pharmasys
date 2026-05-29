import { useState } from 'react';
import { useAppContext } from '../context/AppContext';

function ProfilePage() {
  const { currentUser } = useAppContext();
  
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState('');
  
  const [formData, setFormData] = useState({
    name: currentUser?.name || '',
    email: currentUser?.email || '',
    bio: '',
    contact: '',
    profilePicture: ''
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = async () => {
    setStatus('');
    setIsSaving(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 800));
      setStatus('success');
      setIsEditing(false);
    } catch (error) {
      setStatus('error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({
      name: currentUser?.name || '',
      email: currentUser?.email || '',
      bio: '',
      contact: '',
      profilePicture: ''
    });
    setIsEditing(false);
    setStatus('');
  };

  return (
    <div className="space-y-3">
      <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-cyan-600">User Profile</p>
            <h1 className="text-lg font-semibold text-slate-900">Your Account</h1>
          </div>
          {!isEditing ? (
            <button
              className="rounded-2xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2"
              onClick={() => setIsEditing(true)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsEditing(true); } }}
              type="button"
            >
              Edit Profile
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                className="rounded-2xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-500 focus:ring-offset-2"
                onClick={handleCancel}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCancel(); } }}
                type="button"
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                className="rounded-2xl bg-cyan-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={handleSave}
                onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !isSaving) { e.preventDefault(); handleSave(); } }}
                type="button"
                disabled={isSaving}
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>
        {status && (
          <div className={`mt-3 rounded-[1.75rem] px-3 py-2 text-xs ${
            status === 'success' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`} role="status" aria-live="polite">
            {status === 'success' ? 'Profile updated successfully!' : 'Failed to update profile. Please try again.'}
          </div>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <div className="flex items-center gap-4 pb-4 border-b border-slate-200">
            <div className="flex h-16 w-16 items-center justify-center rounded-[1.75rem] bg-gradient-to-br from-cyan-500 to-cyan-700 text-xl font-bold text-white">
              {formData.name ? formData.name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div>
              {isEditing ? (
                <input
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Your name"
                  aria-label="Display name"
                />
              ) : (
                <p className="text-base font-semibold text-slate-900">{formData.name}</p>
              )}
              <p className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 mt-2">
                {currentUser?.role}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600" htmlFor="profile-email">Email</label>
              {isEditing ? (
                <input
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                  type="email"
                  name="email"
                  id="profile-email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Email address"
                />
              ) : (
                <p className="mt-1.5 text-sm text-slate-800">{formData.email}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600" htmlFor="profile-contact">Contact</label>
              {isEditing ? (
                <input
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                  type="text"
                  name="contact"
                  id="profile-contact"
                  value={formData.contact}
                  onChange={handleChange}
                  placeholder="Phone number"
                />
              ) : (
                <p className="mt-1.5 text-sm text-slate-800">{formData.contact || '-'}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600" htmlFor="profile-bio">Bio</label>
              {isEditing ? (
                <textarea
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none transition focus:border-cyan-500 focus:bg-white focus:ring-4 focus:ring-cyan-100"
                  name="bio"
                  id="profile-bio"
                  value={formData.bio}
                  onChange={handleChange}
                  placeholder="Tell us about yourself"
                  rows={3}
                />
              ) : (
                <p className="mt-1.5 text-sm text-slate-800">{formData.bio || '-'}</p>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">User ID</label>
              <p className="mt-1.5 text-sm text-slate-800 font-mono">{currentUser?.id}</p>
            </div>
          </div>
        </div>

        <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-3">Account Status</h3>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
              <span className="text-xs text-slate-600">Account Active</span>
              <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                Yes
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
              <span className="text-xs text-slate-600">Session Active</span>
              <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                Active
              </span>
            </div>

            <div className="pt-2">
              <p className="text-[10px] text-slate-500">
                For account changes, please contact your system administrator.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-[1.75rem] bg-white p-4 shadow-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 mb-3">System Info</h3>
        
        <div className="grid gap-3 md:grid-cols-3">
          <div className="p-3 rounded-xl bg-slate-50">
            <p className="text-[10px] text-slate-600">System</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">PharmaSys</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50">
            <p className="text-[10px] text-slate-600">Version</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">1.0.0</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50">
            <p className="text-[10px] text-slate-600">Last Login</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">Now</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
