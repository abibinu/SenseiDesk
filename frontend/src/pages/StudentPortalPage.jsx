import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Award,
  Bell,
  BellOff,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Download,
  MessageSquarePlus,
  QrCode,
  Send,
  User,
} from 'lucide-react';
import api from '../api/axios';
import { extractApiError } from '../utils/apiError';
import DojoIdCardModal from '../components/DojoIdCardModal';
import StudentAlertsBanner from '../components/StudentAlertsBanner';
import { notifyUnseenItems } from '../utils/browserNotifications';
import { buildStudentAlerts } from '../utils/studentAlerts';
import {
  getCurrentPushSubscription,
  isWebPushSupported,
  subscribeToWebPush,
  unsubscribeFromWebPush,
} from '../utils/webPush';

function formatInr(amount) {
  return `₹${Number(amount ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const SUGGESTION_CATEGORIES = ['Training', 'Schedule', 'Facility', 'Other'];

function feeStatusClass(status) {
  switch (status) {
    case 'Paid':
      return 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400';
    case 'Overdue':
      return 'border-dojo-crimson/60 bg-dojo-crimson/15 text-dojo-crimson';
    default:
      return 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass';
  }
}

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

function formatSuggestionDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StudentPortalPage() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [idCardOpen, setIdCardOpen] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState('');
  const pushSupported = isWebPushSupported();
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionForm, setSuggestionForm] = useState({
    category: 'Training',
    subject: '',
    message: '',
  });
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);
  const [suggestionSuccess, setSuggestionSuccess] = useState('');

  useEffect(() => {
    if (!pushSupported) return;
    getCurrentPushSubscription()
      .then((sub) => setPushSubscribed(Boolean(sub)))
      .catch(() => setPushSubscribed(false));
  }, [pushSupported]);

  async function handleTogglePush() {
    if (!pushSupported || pushBusy) return;
    setPushBusy(true);
    setError('');
    try {
      if (pushSubscribed) {
        await unsubscribeFromWebPush(api);
        setPushSubscribed(false);
      } else {
        const res = await subscribeToWebPush(api);
        if (res.status === 'subscribed') {
          setPushSubscribed(true);
        } else {
          setError('Browser notification permission was not granted.');
        }
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Unable to update push notifications.');
    } finally {
      setPushBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    api
      .get('/api/portal/dashboard')
      .then(({ data }) => {
        if (!active) return;
        setDashboard(data);
        notifyUnseenItems([], buildStudentAlerts(data));
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Failed to load student portal.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function loadSuggestions() {
    setSuggestionsLoading(true);
    setError('');
    try {
      const { data } = await api.get('/api/suggestions/mine');
      setSuggestions(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load your suggestions.');
    } finally {
      setSuggestionsLoading(false);
    }
  }

  async function handleSubmitSuggestion(e) {
    e.preventDefault();
    const subject = suggestionForm.subject.trim();
    const message = suggestionForm.message.trim();
    if (!subject || !message) {
      setError('Subject and message are required.');
      return;
    }

    setSubmittingSuggestion(true);
    setError('');
    setSuggestionSuccess('');
    try {
      const { data } = await api.post('/api/suggestions', {
        category: suggestionForm.category,
        subject,
        message,
      });
      setSuggestions((prev) => [data, ...prev]);
      setSuggestionForm({ category: 'Training', subject: '', message: '' });
      setSuggestionSuccess('Your suggestion has been submitted to your instructor.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit suggestion.');
    } finally {
      setSubmittingSuggestion(false);
    }
  }

  async function handleDownloadReceipt(fee, format) {
    const key = `receipt:${fee.id}:${format}`;
    setDownloadingKey(key);
    setError('');
    try {
      const response = await api.get(`/api/fees/${fee.id}/receipt`, {
        params: { format },
        responseType: 'blob',
      });
      const fileName = `SIMAA_Receipt_${fee.receiptNumber || fee.id}.${format}`;
      triggerBlobDownload(response.data, fileName);
    } catch (err) {
      setError(await extractApiError(err, 'Unable to download receipt.'));
    } finally {
      setDownloadingKey('');
    }
  }

  async function handleDownloadCertificate(promo) {
    const key = `cert:${promo.resultId}`;
    setDownloadingKey(key);
    setError('');
    try {
      const response = await api.get(`/api/grading/results/${promo.resultId}/certificate`, {
        responseType: 'blob',
      });
      const fileName = `${promo.certificateNumber || promo.resultId}.pdf`;
      triggerBlobDownload(response.data, fileName);
    } catch (err) {
      setError(await extractApiError(err, 'Unable to download certificate.'));
    } finally {
      setDownloadingKey('');
    }
  }

  if (loading) {
    return (
      <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
        Loading your dojo portal...
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 p-4 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
      >
        <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
        <span>{error || 'Student profile could not be loaded.'}</span>
      </div>
    );
  }

  const { profile, eligibility, attendanceSummary, fees, promotions } = dashboard;
  const alerts = buildStudentAlerts(dashboard);
  const classPct = eligibility.minClassesRequired
    ? Math.min(100, Math.round((eligibility.classesAttended / eligibility.minClassesRequired) * 100))
    : 100;
  const monthPct = eligibility.minMonthsRequired
    ? Math.min(100, Math.round((eligibility.monthsCompleted / eligibility.minMonthsRequired) * 100))
    : 100;

  return (
    <div className="space-y-6">
      {/* Top Profile Banner */}
      <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span
            className="w-3.5 h-12 rounded-sm border border-dojo-border shrink-0"
            style={{ backgroundColor: profile.currentBeltColorHex }}
          />
          <div className="min-w-0">
            <p className="text-xs font-mono text-dojo-brass">{profile.dojoIdCode}</p>
            <h1 className="text-xl sm:text-2xl font-bold text-dojo-text truncate">
              {profile.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-dojo-muted">
              {profile.branchName} · Current Belt:{' '}
              <span className="text-dojo-brass font-medium">{profile.currentBeltName}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-1.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!pushSupported || pushBusy || (typeof Notification !== 'undefined' && Notification.permission === 'denied')}
            title={
              !pushSupported
                ? 'Push notifications require HTTPS (or localhost) in a supported browser'
                : typeof Notification !== 'undefined' && Notification.permission === 'denied'
                ? 'Notifications are blocked in your browser settings'
                : pushSubscribed
                ? 'Click to disable push notifications'
                : 'Enable background push notifications'
            }
            onClick={handleTogglePush}
            className={[
              'min-h-11 px-3.5 inline-flex items-center justify-center gap-2 rounded-md border text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
              pushSubscribed
                ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/20'
                : 'bg-dojo-elevated border-dojo-border text-dojo-text hover:border-dojo-brass',
            ].join(' ')}
          >
            {pushSubscribed ? (
              <Bell className="w-4 h-4 shrink-0" />
            ) : (
              <BellOff className="w-4 h-4 shrink-0 text-dojo-muted" />
            )}
            <span>
              {pushBusy
                ? 'Updating...'
                : pushSubscribed
                ? 'Notifications Enabled'
                : 'Enable Push Notifications'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIdCardOpen(true)}
            className="min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-sm font-semibold text-dojo-brass hover:bg-dojo-brass/10 cursor-pointer shrink-0"
          >
            <QrCode className="w-4 h-4" />
            <span>QR Dojo ID Card</span>
          </button>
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

      <StudentAlertsBanner alerts={alerts} />

      {/* 5 Mobile-First Tabs */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 border-b border-dojo-border pb-3">
        {[
          { id: 'overview', label: 'Overview & Dojo ID', short: 'Overview', icon: User },
          { id: 'syllabus', label: 'Belt Syllabus', short: 'Syllabus', icon: BookOpen },
          { id: 'attendance', label: 'Attendance History', short: 'Attendance', icon: CalendarCheck },
          { id: 'fees', label: 'Fees & Certificates', short: 'Fees & Certs', icon: CreditCard },
          { id: 'suggestions', label: 'Suggestions', short: 'Suggestions', icon: MessageSquarePlus },
        ].map((tab, idx, arr) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          const isLastOdd = idx === arr.length - 1 && arr.length % 2 === 1;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSuggestionSuccess('');
                if (tab.id === 'suggestions') {
                  loadSuggestions();
                }
              }}
              className={[
                'min-h-11 px-3 sm:px-4 inline-flex items-center justify-center gap-2 rounded-md border text-xs sm:text-sm font-medium cursor-pointer',
                isLastOdd ? 'col-span-2 sm:col-span-1' : '',
                active
                  ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
                  : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
              ].join(' ')}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">{tab.short}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & DOJO ID */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-dojo-text">Next Belt Eligibility</h2>
              {eligibility.nextBeltName ? (
                <span
                  className={[
                    'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-xs font-mono',
                    eligibility.isEligible
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                      : 'border-dojo-border bg-dojo-elevated text-dojo-brass',
                  ].join(' ')}
                >
                  {eligibility.isEligible && <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{eligibility.isEligible ? 'Eligible' : 'In Progress'}</span>
                </span>
              ) : null}
            </div>

            {eligibility.nextBeltName ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-6 rounded-sm border border-dojo-border"
                    style={{ backgroundColor: eligibility.nextBeltColorHex }}
                  />
                  <span className="text-sm font-medium text-dojo-text">
                    Target Rank: <strong className="text-dojo-brass">{eligibility.nextBeltName}</strong>
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-dojo-muted">Classes Attended</span>
                    <span className="font-mono tabular-nums text-dojo-text">
                      {eligibility.classesAttended} / {eligibility.minClassesRequired}
                    </span>
                  </div>
                  <div className="h-2.5 rounded bg-dojo-bg border border-dojo-border overflow-hidden">
                    <div
                      className="h-full bg-dojo-brass"
                      style={{ width: `${classPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-dojo-muted">Months Elapsed</span>
                    <span className="font-mono tabular-nums text-dojo-text">
                      {eligibility.monthsCompleted} / {eligibility.minMonthsRequired}
                    </span>
                  </div>
                  <div className="h-2.5 rounded bg-dojo-bg border border-dojo-border overflow-hidden">
                    <div
                      className="h-full bg-dojo-crimson"
                      style={{ width: `${monthPct}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-dojo-muted">
                You are at the highest configured belt rank in the academy.
              </p>
            )}
          </section>

          <section className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-dojo-text">Student Details</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-dojo-muted">Dojo ID</dt>
                <dd className="font-mono tabular-nums text-dojo-brass mt-0.5">{profile.dojoIdCode}</dd>
              </div>
              <div>
                <dt className="text-xs text-dojo-muted">Branch</dt>
                <dd className="text-dojo-text mt-0.5">{profile.branchName}</dd>
              </div>
              <div>
                <dt className="text-xs text-dojo-muted">Joined Date</dt>
                <dd className="font-mono tabular-nums text-dojo-text mt-0.5">{profile.joinedDate}</dd>
              </div>
              <div>
                <dt className="text-xs text-dojo-muted">Last Promotion</dt>
                <dd className="font-mono tabular-nums text-dojo-text mt-0.5">
                  {profile.lastBeltPromotionDate || 'Initial Rank'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-dojo-muted">Parent Phone</dt>
                <dd className="font-mono tabular-nums text-dojo-text mt-0.5">
                  {profile.parentPhone || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-dojo-muted">Emergency Contact</dt>
                <dd className="font-mono tabular-nums text-dojo-text mt-0.5">
                  {profile.emergencyContact || '—'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {/* TAB 2: BELT SYLLABUS */}
      {activeTab === 'syllabus' && (
        <section className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
          <div className="border-b border-dojo-border pb-3">
            <h2 className="text-base font-semibold text-dojo-text">
              {eligibility.nextBeltName
                ? `${eligibility.nextBeltName} Grading Syllabus`
                : `${profile.currentBeltName} Syllabus`}
            </h2>
            <p className="text-xs text-dojo-muted mt-0.5">
              Required Kihon, Kata, and Kumite techniques for your next grading examination.
            </p>
          </div>

          {eligibility.syllabusMarkdown ? (
            <div className="overflow-x-auto space-y-3 text-sm text-dojo-text leading-relaxed [&_h1]:text-lg [&_h1]:font-bold [&_h1]:text-dojo-brass [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-dojo-brass [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-dojo-brass [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_strong]:text-dojo-brass [&_table]:w-full [&_table]:border-collapse [&_table]:border [&_table]:border-dojo-border [&_table]:text-xs [&_table]:sm:text-sm [&_thead]:bg-dojo-elevated [&_th]:border [&_th]:border-dojo-border [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-dojo-brass [&_td]:border [&_td]:border-dojo-border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top">
              <Markdown remarkPlugins={[remarkGfm]}>{eligibility.syllabusMarkdown}</Markdown>
            </div>
          ) : (
            <p className="text-sm text-dojo-muted">
              No syllabus details have been published for this belt rank yet.
            </p>
          )}
        </section>
      )}

      {/* TAB 3: ATTENDANCE HISTORY */}
      {activeTab === 'attendance' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4">
              <p className="text-xs text-dojo-muted">Present</p>
              <p className="text-2xl font-mono tabular-nums font-bold text-emerald-400 mt-1">
                {attendanceSummary.presentCount}
              </p>
            </div>
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4">
              <p className="text-xs text-dojo-muted">Late</p>
              <p className="text-2xl font-mono tabular-nums font-bold text-dojo-brass mt-1">
                {attendanceSummary.lateCount}
              </p>
            </div>
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4">
              <p className="text-xs text-dojo-muted">Absent</p>
              <p className="text-2xl font-mono tabular-nums font-bold text-dojo-crimson mt-1">
                {attendanceSummary.absentCount}
              </p>
            </div>
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4">
              <p className="text-xs text-dojo-muted">Attendance Rate</p>
              <p className="text-2xl font-mono tabular-nums font-bold text-dojo-text mt-1">
                {attendanceSummary.attendanceRatePercent}%
              </p>
            </div>
          </div>

          <section className="bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-dojo-border">
              <h2 className="text-sm font-semibold text-dojo-text">Recent Class Log</h2>
            </div>
            {attendanceSummary.recentRecords.length === 0 ? (
              <p className="p-4 text-sm text-dojo-muted">No attendance records yet.</p>
            ) : (
              <div className="divide-y divide-dojo-border">
                {attendanceSummary.recentRecords.map((rec) => (
                  <div key={rec.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="font-mono tabular-nums text-sm text-dojo-text">
                      {rec.attendanceDate}
                    </span>
                    <span
                      className={[
                        'px-2.5 py-0.5 rounded border text-xs font-mono',
                        rec.status === 'Present'
                          ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-400'
                          : rec.status === 'Late'
                          ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                          : 'border-dojo-crimson/50 bg-dojo-crimson/10 text-dojo-crimson',
                      ].join(' ')}
                    >
                      {rec.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: FEES & CERTIFICATES */}
      {activeTab === 'fees' && (
        <div className="space-y-5">
          {/* Fees */}
          <section className="bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-dojo-border">
              <h2 className="text-sm font-semibold text-dojo-text">Fee Records &amp; Receipts</h2>
            </div>
            {fees.length === 0 ? (
              <p className="p-4 text-sm text-dojo-muted">No fee records found.</p>
            ) : (
              <div className="divide-y divide-dojo-border">
                {fees.map((fee) => (
                  <div
                    key={fee.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-dojo-text">{fee.feeType}</span>
                        {fee.billingMonth && (
                          <span className="text-xs font-mono tabular-nums text-dojo-muted">
                            ({fee.billingMonth})
                          </span>
                        )}
                        <span
                          className={[
                            'px-2 py-0.5 rounded border text-xs font-mono',
                            feeStatusClass(fee.status),
                          ].join(' ')}
                        >
                          {fee.status}
                        </span>
                      </div>
                      <p className="text-xs font-mono tabular-nums text-dojo-muted">
                        <span className="text-dojo-text font-semibold">{formatInr(fee.amount)}</span> ·
                        Due: {fee.dueDate}
                        {fee.receiptNumber ? ` · ${fee.receiptNumber}` : ''}
                      </p>
                    </div>

                    {fee.status === 'Paid' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={downloadingKey === `receipt:${fee.id}:pdf`}
                          onClick={() => handleDownloadReceipt(fee, 'pdf')}
                          className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-xs font-medium text-dojo-brass hover:bg-dojo-brass/10 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{downloadingKey === `receipt:${fee.id}:pdf` ? '...' : 'PDF'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={downloadingKey === `receipt:${fee.id}:png`}
                          onClick={() => handleDownloadReceipt(fee, 'png')}
                          className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{downloadingKey === `receipt:${fee.id}:png` ? '...' : 'PNG'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Certificates */}
          <section className="bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-dojo-border">
              <h2 className="text-sm font-semibold text-dojo-text">Belt Promotion Certificates</h2>
            </div>
            {promotions.length === 0 ? (
              <p className="p-4 text-sm text-dojo-muted">
                No passed belt grading certificates yet.
              </p>
            ) : (
              <div className="divide-y divide-dojo-border">
                {promotions.map((promo) => (
                  <div
                    key={promo.resultId}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="w-3 h-9 rounded-sm border border-dojo-border shrink-0"
                        style={{ backgroundColor: promo.promotedBeltColorHex }}
                      />
                      <div>
                        <p className="text-sm font-semibold text-dojo-text flex items-center gap-1.5">
                          <Award className="w-4 h-4 text-dojo-brass shrink-0" />
                          <span>{promo.promotedBeltName}</span>
                        </p>
                        <p className="text-xs font-mono tabular-nums text-dojo-muted">
                          {promo.examTitle} · {promo.examDate}
                          {promo.certificateNumber ? ` · ${promo.certificateNumber}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={downloadingKey === `cert:${promo.resultId}`}
                      onClick={() => handleDownloadCertificate(promo)}
                      className="min-h-11 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-xs font-semibold text-dojo-brass hover:bg-dojo-brass/10 cursor-pointer shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingKey === `cert:${promo.resultId}`
                          ? 'Downloading...'
                          : 'Download Certificate'}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 5: SUGGESTIONS & FEEDBACK */}
      {activeTab === 'suggestions' && (
        <div className="space-y-5">
          <section className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
            <div className="border-b border-dojo-border pb-3">
              <h2 className="text-base font-semibold text-dojo-text">Send a Suggestion</h2>
              <p className="text-xs text-dojo-muted mt-0.5">
                Share feedback about training, class schedules, dojo facilities, or anything else directly with your instructors.
              </p>
            </div>

            {suggestionSuccess && (
              <div
                role="status"
                className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-brass bg-dojo-elevated text-sm text-dojo-brass"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{suggestionSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSubmitSuggestion} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="suggestion-category" className="block text-sm font-medium text-dojo-text">
                    Category
                  </label>
                  <select
                    id="suggestion-category"
                    value={suggestionForm.category}
                    onChange={(e) => setSuggestionForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    {SUGGESTION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="suggestion-subject" className="block text-sm font-medium text-dojo-text">
                    Subject
                  </label>
                  <input
                    id="suggestion-subject"
                    type="text"
                    maxLength={120}
                    required
                    value={suggestionForm.subject}
                    onChange={(e) => setSuggestionForm((prev) => ({ ...prev, subject: e.target.value }))}
                    placeholder="Brief title for your feedback"
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="suggestion-message" className="block text-sm font-medium text-dojo-text">
                    Message
                  </label>
                  <span className="text-xs font-mono tabular-nums text-dojo-muted">
                    {suggestionForm.message.length} / 1500
                  </span>
                </div>
                <textarea
                  id="suggestion-message"
                  rows={4}
                  maxLength={1500}
                  required
                  value={suggestionForm.message}
                  onChange={(e) => setSuggestionForm((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Write your suggestion or feedback..."
                  className="w-full p-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingSuggestion}
                  className="min-h-11 px-5 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-50 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>{submittingSuggestion ? 'Submitting...' : 'Submit Suggestion'}</span>
                </button>
              </div>
            </form>
          </section>

          <section className="bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-dojo-border flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-dojo-text">Your Submitted Suggestions</h2>
              <span className="text-xs font-mono tabular-nums text-dojo-muted">
                {suggestions.length} total
              </span>
            </div>

            {suggestionsLoading ? (
              <p className="p-5 text-sm text-dojo-muted text-center">Loading suggestions...</p>
            ) : suggestions.length === 0 ? (
              <p className="p-5 text-sm text-dojo-muted text-center">
                You haven&apos;t submitted any suggestions yet.
              </p>
            ) : (
              <div className="divide-y divide-dojo-border">
                {suggestions.map((item) => (
                  <article key={item.id} className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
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
                        <h3 className="text-base font-semibold text-dojo-text">{item.subject}</h3>
                      </div>

                      <span className="text-xs font-mono tabular-nums text-dojo-muted whitespace-nowrap">
                        {formatSuggestionDate(item.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm text-dojo-text whitespace-pre-line leading-relaxed">
                      {item.message}
                    </p>

                    {item.instructorReply && (
                      <div className="rounded-md border border-dojo-brass/40 bg-dojo-elevated p-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-dojo-brass">
                            Instructor Reply{item.repliedByName ? ` · ${item.repliedByName}` : ''}
                          </span>
                          {item.repliedAt && (
                            <span className="font-mono tabular-nums text-dojo-muted">
                              {formatSuggestionDate(item.repliedAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-dojo-text whitespace-pre-line leading-relaxed">
                          {item.instructorReply}
                        </p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* QR Dojo ID Modal */}
      {idCardOpen && (
        <DojoIdCardModal
          student={profile}
          onClose={() => setIdCardOpen(false)}
        />
      )}
    </div>
  );
}
