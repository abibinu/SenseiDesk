import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Megaphone,
  MessageCircle,
  MessageSquareText,
  Pin,
  Play,
  Plus,
  RefreshCw,
  Save,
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
import { isWebPushSupported, subscribeToWebPush } from '../utils/webPush';

const CATEGORIES = ['General', 'Exam', 'Tournament', 'Holiday'];
const LOG_CATEGORIES = ['AbsenteeAlert', 'FeeReminder', 'FeeReceipt', 'BeltExam', 'Notice', 'Custom'];
const LOG_CHANNELS = ['WhatsApp', 'Email', 'WebPush'];
const SUGGESTION_STATUSES = ['Open', 'Reviewed', 'Resolved'];
const SUGGESTION_CATEGORIES = ['Training', 'Schedule', 'Facility', 'Other'];
const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const POSTER_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor'];
const LOG_VIEWER_ROLES = ['ChiefInstructor', 'BranchInstructor'];

function suggestionStatusClass(status) {
  switch (status) {
    case 'Resolved':
      return 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400';
    case 'Reviewed':
      return 'border-dojo-brass/60 bg-dojo-elevated text-dojo-brass';
    default:
      return 'border-dojo-crimson/60 bg-dojo-crimson/15 text-dojo-crimson';
  }
}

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

function formatLogTimestamp(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NoticesPage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const isStudent = user?.role === 'Student';
  const canPost = user && POSTER_ROLES.includes(user.role);
  const canViewLogs = user && LOG_VIEWER_ROLES.includes(user.role);
  const assignedBranches = useMemo(
    () => user?.assignedBranches || [],
    [user?.assignedBranches]
  );

  const [activeTab, setActiveTab] = useState('notices');
  const [notices, setNotices] = useState([]);
  const [studentAlerts, setStudentAlerts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [logs, setLogs] = useState([]);
  const [logCategoryFilter, setLogCategoryFilter] = useState('');
  const [logChannelFilter, setLogChannelFilter] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [runningReminders, setRunningReminders] = useState(false);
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
  const pushSupported = isWebPushSupported();

  const [suggestions, setSuggestions] = useState([]);
  const [openSuggestionsCount, setOpenSuggestionsCount] = useState(0);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestionStatusFilter, setSuggestionStatusFilter] = useState('');
  const [suggestionCategoryFilter, setSuggestionCategoryFilter] = useState('');
  const [suggestionBranchFilter, setSuggestionBranchFilter] = useState('');
  const [expandedSuggestionId, setExpandedSuggestionId] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [savingReplyId, setSavingReplyId] = useState(null);

  const refreshNotices = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/api/notices');
      setNotices(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load notices.');
    }
  }, []);

  const fetchLogs = useCallback(async (categoryOverride, channelOverride) => {
    if (!canViewLogs) return;
    setLoadingLogs(true);
    try {
      const cat = categoryOverride !== undefined ? categoryOverride : logCategoryFilter;
      const chan = channelOverride !== undefined ? channelOverride : logChannelFilter;
      const { data } = await api.get('/api/notifications/logs', {
        params: {
          ...(cat ? { category: cat } : {}),
          ...(chan ? { channel: chan } : {}),
          limit: 50,
        },
      });
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load notification log.');
    } finally {
      setLoadingLogs(false);
    }
  }, [canViewLogs, logCategoryFilter, logChannelFilter]);

  const fetchSuggestions = useCallback(async (statusOverride, categoryOverride, branchOverride) => {
    if (!canViewLogs) return;
    setLoadingSuggestions(true);
    try {
      const status = statusOverride !== undefined ? statusOverride : suggestionStatusFilter;
      const category = categoryOverride !== undefined ? categoryOverride : suggestionCategoryFilter;
      const branchId = branchOverride !== undefined ? branchOverride : suggestionBranchFilter;
      const { data } = await api.get('/api/suggestions', {
        params: {
          ...(status ? { status } : {}),
          ...(category ? { category } : {}),
          ...(isAdmin && branchId ? { branchId } : {}),
        },
      });
      const list = Array.isArray(data) ? data : [];
      setSuggestions(list);
      if (!status && !category && !branchId) {
        setOpenSuggestionsCount(list.filter((s) => s.status === 'Open').length);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load suggestions.');
    } finally {
      setLoadingSuggestions(false);
    }
  }, [canViewLogs, isAdmin, suggestionStatusFilter, suggestionCategoryFilter, suggestionBranchFilter]);

  function toggleRespondPanel(item) {
    if (expandedSuggestionId === item.id) {
      setExpandedSuggestionId(null);
      return;
    }
    setExpandedSuggestionId(item.id);
    setReplyDrafts((prev) => ({
      ...prev,
      [item.id]: prev[item.id] ?? {
        status: item.status === 'Open' ? 'Reviewed' : item.status,
        instructorReply: item.instructorReply || '',
      },
    }));
  }

  async function handleSaveReply(item) {
    const draft = replyDrafts[item.id];
    if (!draft) return;

    setSavingReplyId(item.id);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await api.patch(`/api/suggestions/${item.id}/respond`, {
        status: draft.status,
        instructorReply: draft.instructorReply.trim() || null,
      });

      const wasOpen = item.status === 'Open';
      const isNowOpen = data.status === 'Open';
      if (wasOpen && !isNowOpen) {
        setOpenSuggestionsCount((c) => Math.max(0, c - 1));
      } else if (!wasOpen && isNowOpen) {
        setOpenSuggestionsCount((c) => c + 1);
      }

      setSuggestions((prev) => {
        const updated = prev.map((s) => (s.id === data.id ? data : s));
        if (suggestionStatusFilter && data.status !== suggestionStatusFilter) {
          return updated.filter((s) => s.id !== data.id);
        }
        return updated.sort((a, b) => {
          const openDiff = Number(b.status === 'Open') - Number(a.status === 'Open');
          if (openDiff !== 0) return openDiff;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
      });
      setExpandedSuggestionId(null);
      setSuccessMessage('Reply saved and student suggestion updated.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save reply.');
    } finally {
      setSavingReplyId(null);
    }
  }

  async function handleRunReminders() {
    if (!isAdmin || runningReminders) return;
    setRunningReminders(true);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await api.post('/api/notifications/run-reminders');
      setSuccessMessage(
        `Auto-reminders complete: ${data.emailsSent} email(s) sent, ${data.pushSent} push notification(s) sent, ${data.skipped} skipped (no email/push subscription).`
      );
      await fetchLogs();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to run automated reminders.');
    } finally {
      setRunningReminders(false);
    }
  }

  useEffect(() => {
    let active = true;
    const branchPromise = isAdmin
      ? api.get('/api/branches', { params: { includeInactive: false } }).catch(() => ({ data: [] }))
      : Promise.resolve({ data: assignedBranches });
    const portalPromise = isStudent
      ? api.get('/api/portal/dashboard').catch(() => ({ data: null }))
      : Promise.resolve({ data: null });
    const suggestionsPromise = canViewLogs
      ? api.get('/api/suggestions').catch(() => ({ data: [] }))
      : Promise.resolve({ data: [] });

    Promise.all([api.get('/api/notices'), branchPromise, portalPromise, suggestionsPromise])
      .then(([nRes, bRes, pRes, sRes]) => {
        if (!active) return;
        const noticeList = Array.isArray(nRes.data) ? nRes.data : [];
        setNotices(noticeList);
        const branchList = Array.isArray(bRes.data) ? bRes.data : [];
        setBranches(branchList);
        const suggestionList = Array.isArray(sRes.data) ? sRes.data : [];
        setSuggestions(suggestionList);
        setOpenSuggestionsCount(suggestionList.filter((s) => s.status === 'Open').length);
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
  }, [isAdmin, isStudent, canViewLogs, assignedBranches]);

  async function handleEnableNotifications() {
    setError('');
    setSuccessMessage('');
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    if (result !== 'granted') return;

    await notifyUnseenItems(notices, studentAlerts);

    if (!pushSupported) {
      setError('Browser alerts allowed, but background Web Push requires HTTPS (or localhost) in a supported browser.');
      return;
    }

    try {
      const res = await subscribeToWebPush(api);
      if (res?.status === 'subscribed') {
        setSuccessMessage('Push notifications enabled for new notices and alerts.');
      } else {
        setError('Unable to enable background push notifications.');
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Unable to enable background push notifications.');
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

        <div className="flex flex-col items-start sm:items-end gap-1.5">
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
        {!pushSupported && (
          <p className="text-xs text-dojo-muted">
            Push notifications require HTTPS (or localhost) in a supported browser.
          </p>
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

      {canViewLogs && (
        <div className="flex flex-wrap items-center gap-2 border-b border-dojo-border pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('notices')}
            className={[
              'min-h-11 px-4 rounded-md border text-sm font-medium cursor-pointer',
              activeTab === 'notices'
                ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
                : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
            ].join(' ')}
          >
            Notice Board
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('logs');
              fetchLogs();
            }}
            className={[
              'min-h-11 px-4 inline-flex items-center gap-2 rounded-md border text-sm font-medium cursor-pointer',
              activeTab === 'logs'
                ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
                : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
            ].join(' ')}
          >
            <MessageCircle className="w-4 h-4" />
            <span>Notification Log</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('suggestions');
              fetchSuggestions();
            }}
            className={[
              'min-h-11 px-4 inline-flex items-center gap-2 rounded-md border text-sm font-medium cursor-pointer',
              activeTab === 'suggestions'
                ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
                : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
            ].join(' ')}
          >
            <MessageSquareText className="w-4 h-4" />
            <span>Suggestions</span>
            {openSuggestionsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full border border-dojo-brass/60 bg-dojo-brass/15 text-[11px] font-mono tabular-nums text-dojo-brass leading-none">
                {openSuggestionsCount}
              </span>
            )}
          </button>
        </div>
      )}

      {activeTab === 'suggestions' && canViewLogs ? (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-dojo-surface border border-dojo-border rounded-lg p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {['', ...SUGGESTION_STATUSES].map((st) => {
                const label = st || 'All';
                const active = suggestionStatusFilter === st;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setSuggestionStatusFilter(st);
                      fetchSuggestions(st, suggestionCategoryFilter, suggestionBranchFilter);
                    }}
                    className={[
                      'min-h-11 px-3.5 rounded-md border text-xs sm:text-sm font-medium cursor-pointer',
                      active
                        ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
                        : 'bg-dojo-bg border-dojo-border text-dojo-muted hover:text-dojo-text',
                    ].join(' ')}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <select
                  aria-label="Filter suggestions by branch"
                  value={suggestionBranchFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSuggestionBranchFilter(next);
                    fetchSuggestions(suggestionStatusFilter, suggestionCategoryFilter, next);
                  }}
                  className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                >
                  <option value="">All Branches</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Filter suggestions by category"
                value={suggestionCategoryFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setSuggestionCategoryFilter(next);
                  fetchSuggestions(suggestionStatusFilter, next, suggestionBranchFilter);
                }}
                className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
              >
                <option value="">All Categories</option>
                {SUGGESTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={loadingSuggestions}
                onClick={() => fetchSuggestions()}
                className="min-h-11 px-3.5 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-dojo-brass" />
                <span>{loadingSuggestions ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {loadingSuggestions ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              Loading suggestions...
            </div>
          ) : suggestions.length === 0 ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              No student suggestions match the current filter.
            </div>
          ) : (
            <div className="space-y-3">
              {suggestions.map((item) => {
                const expanded = expandedSuggestionId === item.id;
                const draft = replyDrafts[item.id] || {
                  status: item.status === 'Open' ? 'Reviewed' : item.status,
                  instructorReply: item.instructorReply || '',
                };

                return (
                  <article
                    key={item.id}
                    className={[
                      'bg-dojo-surface border rounded-lg p-5 space-y-3',
                      item.status === 'Open' ? 'border-dojo-brass/50' : 'border-dojo-border',
                    ].join(' ')}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-dojo-text">
                            {item.studentName}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-dojo-brass">
                            {item.dojoIdCode}
                          </span>
                          <span className="px-2 py-0.5 rounded border border-dojo-border bg-dojo-bg text-[11px] font-mono text-dojo-muted">
                            {item.branchName}
                          </span>
                          <span className="px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-[11px] font-mono text-dojo-brass">
                            {item.category}
                          </span>
                          <span
                            className={[
                              'px-2 py-0.5 rounded border text-[11px] font-mono',
                              suggestionStatusClass(item.status),
                            ].join(' ')}
                          >
                            {item.status}
                          </span>
                        </div>

                        <h2 className="text-base sm:text-lg font-bold text-dojo-text">
                          {item.subject}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-dojo-muted whitespace-nowrap">
                          {formatLogTimestamp(item.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleRespondPanel(item)}
                          className="min-h-11 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-xs sm:text-sm font-medium text-dojo-brass hover:bg-dojo-brass/10 cursor-pointer"
                        >
                          <span>{expanded ? 'Hide' : 'Respond'}</span>
                          {expanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-dojo-text whitespace-pre-line leading-relaxed">
                      {item.message}
                    </p>

                    {item.instructorReply && !expanded && (
                      <div className="rounded-md border border-dojo-border bg-dojo-elevated p-3.5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-dojo-brass">
                            Reply by {item.repliedByName || 'Instructor'}
                          </span>
                          {item.repliedAt && (
                            <span className="font-mono tabular-nums text-dojo-muted">
                              {formatLogTimestamp(item.repliedAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-dojo-text whitespace-pre-line leading-relaxed">
                          {item.instructorReply}
                        </p>
                      </div>
                    )}

                    {expanded && (
                      <div className="rounded-md border border-dojo-border bg-dojo-elevated p-4 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                          <label
                            htmlFor={`status-${item.id}`}
                            className="text-xs font-medium text-dojo-muted shrink-0"
                          >
                            Update Status
                          </label>
                          <select
                            id={`status-${item.id}`}
                            value={draft.status}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, status: e.target.value },
                              }))
                            }
                            className="min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass sm:w-48"
                          >
                            {SUGGESTION_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={`reply-${item.id}`}
                              className="text-xs font-medium text-dojo-muted"
                            >
                              Instructor Reply (optional)
                            </label>
                            <span className="text-xs font-mono tabular-nums text-dojo-muted">
                              {draft.instructorReply.length} / 1500
                            </span>
                          </div>
                          <textarea
                            id={`reply-${item.id}`}
                            rows={3}
                            maxLength={1500}
                            value={draft.instructorReply}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, instructorReply: e.target.value },
                              }))
                            }
                            placeholder="Write your reply to the student..."
                            className="w-full p-3 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                          />
                        </div>

                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            disabled={savingReplyId === item.id}
                            onClick={() => setExpandedSuggestionId(null)}
                            className="min-h-11 px-4 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingReplyId === item.id}
                            onClick={() => handleSaveReply(item)}
                            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-50 text-sm font-semibold text-dojo-text cursor-pointer"
                          >
                            <Save className="w-4 h-4" />
                            <span>{savingReplyId === item.id ? 'Saving...' : 'Save Reply'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : activeTab === 'logs' && canViewLogs ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-dojo-surface border border-dojo-border rounded-lg p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter notification logs by channel"
                value={logChannelFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setLogChannelFilter(next);
                  fetchLogs(logCategoryFilter, next);
                }}
                className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
              >
                <option value="">All Channels</option>
                {LOG_CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter notification logs by category"
                value={logCategoryFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setLogCategoryFilter(next);
                  fetchLogs(next, logChannelFilter);
                }}
                className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
              >
                <option value="">All Categories</option>
                {LOG_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  disabled={runningReminders}
                  onClick={handleRunReminders}
                  className="min-h-11 px-3.5 inline-flex items-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-50 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>{runningReminders ? 'Running...' : 'Run Auto-Reminders Now'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={loadingLogs}
                onClick={() => fetchLogs()}
                className="min-h-11 px-3.5 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-dojo-brass" />
                <span>{loadingLogs ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {loadingLogs ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              Loading notification logs...
            </div>
          ) : logs.length === 0 ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              No notifications logged yet.
            </div>
          ) : (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-dojo-border bg-dojo-elevated text-xs font-mono uppercase text-dojo-muted">
                      <th className="py-3 px-2.5">Student</th>
                      <th className="py-3 px-2.5">Channel</th>
                      <th className="py-3 px-2.5">Category</th>
                      <th className="py-3 px-2.5">Recipient</th>
                      <th className="py-3 px-2.5">Message</th>
                      <th className="py-3 px-2.5">Status / By</th>
                      <th className="py-3 px-2.5 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dojo-border">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-dojo-elevated/40">
                        <td className="py-3 px-2.5">
                          <div className="font-medium text-dojo-text whitespace-nowrap">
                            {log.studentName}
                          </div>
                          <div className="text-[11px] font-mono text-dojo-brass whitespace-nowrap">
                            {log.dojoIdCode} · {log.branchName}
                          </div>
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <span
                            className={[
                              'px-2 py-0.5 rounded border text-xs font-mono',
                              log.channel === 'Email'
                                ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                                : log.channel === 'WebPush'
                                ? 'border-sky-500/50 bg-sky-500/10 text-sky-400'
                                : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400',
                            ].join(' ')}
                          >
                            {log.channel}
                          </span>
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-xs font-mono text-dojo-brass">
                            {log.category}
                          </span>
                        </td>
                        <td
                          className="py-3 px-2.5 font-mono tabular-nums text-xs text-dojo-text max-w-[150px] truncate"
                          title={log.recipientPhone}
                        >
                          {log.recipientPhone}
                        </td>
                        <td
                          className="py-3 px-2.5 text-xs text-dojo-muted max-w-[190px] truncate"
                          title={log.messagePreview}
                        >
                          {log.messagePreview}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={[
                                'px-2 py-0.5 rounded border text-[11px] font-mono',
                                log.status === 'Failed'
                                  ? 'border-dojo-crimson/60 bg-dojo-crimson/15 text-dojo-crimson'
                                  : 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400',
                              ].join(' ')}
                            >
                              {log.status || 'Sent'}
                            </span>
                            <span className="text-xs text-dojo-muted truncate max-w-[90px]" title={log.sentByName}>
                              {log.sentByName}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-2.5 text-right font-mono tabular-nums text-xs text-dojo-muted whitespace-nowrap">
                          {formatLogTimestamp(log.sentAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : loading ? (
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
