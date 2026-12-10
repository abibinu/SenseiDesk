import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Megaphone,
  Pin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import api from '../api/axios';
import StudentAlertsBanner from '../components/StudentAlertsBanner';
import { useAuth } from '../hooks/useAuth';
import {
  getNotificationPermission,
  notifyUnseenItems,
  requestNotificationPermission,
} from '../utils/browserNotifications';
import { buildStudentAlerts } from '../utils/studentAlerts';

const CATEGORIES = ['General', 'Exam', 'Tournament', 'Holiday'];
const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const POSTER_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor'];

function categoryBadgeClass(category) {
  switch (category) {
    case 'Exam':
      return 'border-dojo-brass/60 bg-dojo-elevated text-dojo-brass';
    case 'Tournament':
      return 'border-dojo-crimson/60 bg-dojo-crimson/15 text-dojo-crimson';
    case 'Holiday':
      return 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400';
    default:
      return 'border-dojo-border bg-dojo-elevated text-dojo-muted';
  }
}

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function NoticesPage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const isStudent = user?.role === 'Student';
  const canPost = user && POSTER_ROLES.includes(user.role);
  const assignedBranches = useMemo(
    () => user?.assignedBranches || [],
    [user?.assignedBranches]
  );

  const [notices, setNotices] = useState([]);
  const [studentAlerts, setStudentAlerts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    category: 'General',
    branchId: '',
    isPinned: false,
  });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [notifPermission, setNotifPermission] = useState(getNotificationPermission);

  const refreshNotices = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/api/notices');
      setNotices(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load notices.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const branchPromise = isAdmin
      ? api.get('/api/branches', { params: { includeInactive: false } }).catch(() => ({ data: [] }))
      : Promise.resolve({ data: assignedBranches });
    const portalPromise = isStudent
      ? api.get('/api/portal/dashboard').catch(() => ({ data: null }))
      : Promise.resolve({ data: null });

    Promise.all([api.get('/api/notices'), branchPromise, portalPromise])
      .then(([nRes, bRes, pRes]) => {
        if (!active) return;
        const noticeList = Array.isArray(nRes.data) ? nRes.data : [];
        setNotices(noticeList);
        const branchList = Array.isArray(bRes.data) ? bRes.data : [];
        setBranches(branchList);
        const computedAlerts = pRes.data ? buildStudentAlerts(pRes.data) : [];
        if (pRes.data) {
          setStudentAlerts(computedAlerts);
        }
        notifyUnseenItems(noticeList, computedAlerts);
        if (!isAdmin && branchList.length > 0) {
          setForm((prev) => ({ ...prev, branchId: prev.branchId || branchList[0].id }));
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Failed to load notices.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdmin, isStudent, assignedBranches]);

  async function handleEnableNotifications() {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      await notifyUnseenItems(notices, studentAlerts);
      setSuccessMessage('Browser notifications enabled while SenseiDesk is open.');
    }
  }

  function openPostModal() {
    setError('');
    setForm({
      title: '',
      content: '',
      category: 'General',
      branchId: isAdmin ? '' : branches[0]?.id || '',
      isPinned: false,
    });
    setModalOpen(true);
  }

  async function handlePostNotice(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      setError('Title and content are required.');
      return;
    }

    if (!isAdmin && !form.branchId) {
      setError('Please select your branch.');
      return;
    }

    setSaving(true);
    setError('');
    setSuccessMessage('');
    try {
      await api.post('/api/notices', {
        title: form.title.trim(),
        content: form.content.trim(),
        category: form.category,
        branchId: form.branchId || null,
        isPinned: form.isPinned,
      });
      setModalOpen(false);
      await refreshNotices();
      setSuccessMessage('Notice published.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to publish notice.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteNotice(id) {
    setDeletingId(id);
    setError('');
    setSuccessMessage('');
    try {
      await api.delete(`/api/notices/${id}`);
      await refreshNotices();
      setSuccessMessage('Notice deleted.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete notice.');
    } finally {
      setDeletingId(null);
    }
  }

  function canDeleteNotice(notice) {
    if (!canPost) return false;
    if (isAdmin) return true;
    return Boolean(notice.branchId && assignedBranches.some((b) => b.id === notice.branchId));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-dojo-brass">
            <Megaphone className="w-5 h-5 shrink-0" />
            <h1 className="text-2xl font-bold text-dojo-text">Academy Notice Board</h1>
          </div>
          <p className="text-sm text-dojo-muted mt-1">
            Official dojo announcements, grading schedules, tournament circulars, and holiday alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              disabled={notifPermission === 'granted' || notifPermission === 'denied'}
              onClick={handleEnableNotifications}
              className={[
                'min-h-11 px-3.5 inline-flex items-center justify-center gap-2 rounded-md border text-xs sm:text-sm font-medium',
                notifPermission === 'granted'
                  ? 'bg-dojo-elevated border-dojo-brass/50 text-dojo-brass cursor-default'
                  : notifPermission === 'denied'
                  ? 'bg-dojo-surface border-dojo-border text-dojo-muted opacity-60 cursor-not-allowed'
                  : 'bg-dojo-surface border-dojo-border text-dojo-text hover:border-dojo-brass cursor-pointer',
              ].join(' ')}
            >
              <Bell className="w-4 h-4 shrink-0" />
              <span>
                {notifPermission === 'granted'
                  ? 'Alerts Active'
                  : notifPermission === 'denied'
                  ? 'Alerts Blocked'
                  : 'Enable Alerts'}
              </span>
            </button>
          )}

          {canPost && (
            <button
              type="button"
              onClick={openPostModal}
              className="min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Post Notice</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
        >
          <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-brass bg-dojo-surface text-sm text-dojo-brass"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMessage}</span>
        </div>
      )}

      {isStudent && <StudentAlertsBanner alerts={studentAlerts} />}

      {loading ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          Loading notices...
        </div>
      ) : notices.length === 0 ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          No announcements posted yet.
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => (
            <article
              key={notice.id}
              className={[
                'bg-dojo-surface border rounded-lg p-5 space-y-3',
                notice.isPinned ? 'border-dojo-brass/60' : 'border-dojo-border',
              ].join(' ')}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {notice.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-dojo-brass bg-dojo-elevated text-[11px] font-mono text-dojo-brass">
                        <Pin className="w-3 h-3" />
                        <span>Pinned</span>
                      </span>
                    )}
                    <span
                      className={[
                        'inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-mono',
                        categoryBadgeClass(notice.category),
                      ].join(' ')}
                    >
                      {notice.category}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded border border-dojo-border bg-dojo-bg text-[11px] font-mono text-dojo-muted">
                      {notice.branchName || 'Academy-Wide'}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-dojo-text">{notice.title}</h2>
                </div>

                {canDeleteNotice(notice) && (
                  <button
                    type="button"
                    disabled={deletingId === notice.id}
                    onClick={() => handleDeleteNotice(notice.id)}
                    aria-label={`Delete ${notice.title}`}
                    className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson hover:border-dojo-crimson cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <p className="text-sm text-dojo-text whitespace-pre-line leading-relaxed">
                {notice.content}
              </p>

              <div className="pt-2 border-t border-dojo-border flex flex-wrap items-center justify-between gap-2 text-xs text-dojo-muted">
                <span>Posted by {notice.createdByName}</span>
                <span className="font-mono tabular-nums">{formatDateTime(notice.createdAt)}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Post Notice Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Post Notice</h3>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePostNotice} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Title</label>
                <input
                  type="text"
                  maxLength={150}
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Winter Belt Grading Schedule"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Category</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Target Scope</label>
                  <select
                    value={form.branchId}
                    onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    {isAdmin && <option value="">Academy-Wide (All Branches)</option>}
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Content</label>
                <textarea
                  rows={4}
                  maxLength={4000}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Write the full announcement details..."
                  className="w-full p-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm text-dojo-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPinned}
                  onChange={(e) => setForm({ ...form, isPinned: e.target.checked })}
                  className="w-4 h-4 accent-dojo-brass"
                />
                <span>Pin this notice to the top</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
