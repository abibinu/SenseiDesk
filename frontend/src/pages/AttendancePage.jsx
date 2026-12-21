import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  MessageCircle,
  Phone,
  RotateCcw,
  Save,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import { absenteeAlertTemplate, dispatchWhatsAppNotification } from '../utils/whatsapp';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const STATUS_OPTIONS = ['Present', 'Absent', 'Late'];

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

export default function AttendancePage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const instructorBranches = user?.assignedBranches || [];
  const canSelectBranch = isAdmin || instructorBranches.length > 1;

  const [branches, setBranches] = useState([]);
  const availableBranches = isAdmin ? branches : instructorBranches;
  const [selectedBranchId, setSelectedBranchId] = useState(() =>
    isAdmin ? '' : instructorBranches[0]?.id || user?.branchId || ''
  );
  const [selectedDate, setSelectedDate] = useState(getTodayDateString);
  const [activeTab, setActiveTab] = useState('sheet');

  const [sheet, setSheet] = useState([]);
  const [statusMap, setStatusMap] = useState({});
  const [alerts, setAlerts] = useState([]);

  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [hasSavedRecords, setHasSavedRecords] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;

    async function loadBranches() {
      try {
        const { data } = await api.get('/api/branches', {
          params: { includeInactive: false },
        });
        if (active) {
          setBranches(data);
          if (data.length > 0) {
            setSelectedBranchId((prev) => prev || data[0].id);
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load branches.'
          );
        }
      }
    }

    loadBranches();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const effectiveBranchId = canSelectBranch
    ? selectedBranchId
    : instructorBranches[0]?.id || user?.branchId || '';

  useEffect(() => {
    if (!effectiveBranchId) return;
    let active = true;

    async function loadAttendanceData() {
      try {
        const [sheetRes, alertsRes] = await Promise.all([
          api.get('/api/attendance', {
            params: { branchId: effectiveBranchId, date: selectedDate },
          }),
          api.get('/api/attendance/absentee-alerts', {
            params: { branchId: effectiveBranchId, threshold: 3 },
          }),
        ]);

        if (!active) return;

        setSheet(sheetRes.data);
        const initialMap = {};
        let anySaved = false;
        for (const item of sheetRes.data) {
          if (item.status) {
            anySaved = true;
          }
          initialMap[item.studentId] = item.status || 'Present';
        }
        setStatusMap(initialMap);
        setHasSavedRecords(anySaved);
        setIsDirty(false);
        setConfirmReset(false);
        setAlerts(alertsRes.data);
        setError('');
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load attendance data.'
          );
        }
      } finally {
        if (active) {
          setLoadingSheet(false);
        }
      }
    }

    loadAttendanceData();
    return () => {
      active = false;
    };
  }, [effectiveBranchId, selectedDate]);

  const refreshAlerts = useCallback(async () => {
    if (!effectiveBranchId) return;
    try {
      const { data } = await api.get('/api/attendance/absentee-alerts', {
        params: { branchId: effectiveBranchId, threshold: 3 },
      });
      setAlerts(data);
    } catch {
      // Non-blocking alert refresh
    }
  }, [effectiveBranchId]);

  function handleSetStatus(studentId, status) {
    setSaveMessage('');
    setConfirmReset(false);
    setIsDirty(true);
    setStatusMap((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  }

  function handleMarkAllPresent() {
    setSaveMessage('');
    setConfirmReset(false);
    setIsDirty(true);
    const nextMap = {};
    for (const item of sheet) {
      nextMap[item.studentId] = 'Present';
    }
    setStatusMap(nextMap);
  }

  async function handleSaveAttendance() {
    if (!effectiveBranchId || sheet.length === 0) return;

    setSaving(true);
    setError('');
    setSaveMessage('');

    try {
      const entries = sheet.map((item) => ({
        studentId: item.studentId,
        status: statusMap[item.studentId] || 'Present',
      }));

      const { data } = await api.post('/api/attendance/bulk', {
        branchId: effectiveBranchId,
        attendanceDate: selectedDate,
        entries,
      });

      setHasSavedRecords(true);
      setIsDirty(false);
      setConfirmReset(false);
      setSaveMessage(
        `Saved attendance for ${data.recordsSaved} student${data.recordsSaved === 1 ? '' : 's'} on ${data.attendanceDate}.`
      );
      await refreshAlerts();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to save attendance.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleResetAttendance() {
    if (!effectiveBranchId || resetting) return;
    setResetting(true);
    setError('');
    setSaveMessage('');

    try {
      const { data } = await api.delete('/api/attendance', {
        params: { branchId: effectiveBranchId, date: selectedDate },
      });

      const resetMap = {};
      for (const item of sheet) {
        resetMap[item.studentId] = 'Present';
      }
      setStatusMap(resetMap);
      setHasSavedRecords(false);
      setIsDirty(false);
      setConfirmReset(false);
      setSaveMessage(
        `Deleted ${data.deletedCount ?? 0} saved attendance record${data.deletedCount === 1 ? '' : 's'} for ${selectedDate}.`
      );
      await refreshAlerts();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to reset attendance.'
      );
    } finally {
      setResetting(false);
    }
  }

  function statusButtonClass(current, option) {
    const isSelected = current === option;
    if (!isSelected) {
      return 'min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-xs sm:text-sm font-medium text-dojo-muted hover:text-dojo-text hover:border-dojo-brass cursor-pointer transition-colors';
    }

    if (option === 'Absent') {
      return 'min-h-11 px-3 rounded-md bg-dojo-crimson border border-dojo-crimson text-xs sm:text-sm font-semibold text-dojo-text cursor-pointer';
    }

    if (option === 'Late') {
      return 'min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-brass text-xs sm:text-sm font-semibold text-dojo-brass cursor-pointer';
    }

    return 'min-h-11 px-3 rounded-md bg-dojo-brass/15 border border-dojo-brass text-xs sm:text-sm font-semibold text-dojo-brass cursor-pointer';
  }

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-dojo-brass">
            <CalendarCheck className="w-5 h-5 shrink-0" />
            <h2 className="text-xl font-bold text-dojo-text">Daily Attendance</h2>
          </div>
          <p className="text-sm text-dojo-muted">
            One-tap dojo floor roll call and consecutive absentee follow-up.
          </p>
        </div>

        {/* Branch & Date Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {canSelectBranch && (
            <select
              aria-label="Select branch"
              value={selectedBranchId}
              onChange={(e) => {
                setLoadingSheet(true);
                setSaveMessage('');
                setSelectedBranchId(e.target.value);
              }}
              className="min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
            >
              {availableBranches.length === 0 ? (
                <option value="">No active branches</option>
              ) : (
                availableBranches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))
              )}
            </select>
          )}

          <input
            type="date"
            aria-label="Attendance date"
            value={selectedDate}
            onChange={(e) => {
              setLoadingSheet(true);
              setSaveMessage('');
              setSelectedDate(e.target.value);
            }}
            className="min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
          />
        </div>
      </div>

      {/* Absentee Alert Banner */}
      {alerts.length > 0 && activeTab !== 'alerts' && (
        <div className="bg-dojo-surface border border-dojo-crimson rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-dojo-crimson shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-dojo-text">
                {alerts.length} student{alerts.length === 1 ? '' : 's'} with 3+ consecutive absences
              </p>
              <p className="text-xs text-dojo-muted">
                Follow up with parents directly from the Absentee Alerts tab.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-crimson text-xs font-semibold text-dojo-text hover:bg-dojo-crimson transition-colors cursor-pointer self-start sm:self-auto"
          >
            View Alerts ({alerts.length})
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-dojo-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('sheet')}
          className={[
            'min-h-11 px-4 rounded-md text-sm font-medium border transition-colors cursor-pointer',
            activeTab === 'sheet'
              ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
              : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
          ].join(' ')}
        >
          Roll Call ({sheet.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={[
            'min-h-11 px-4 rounded-md text-sm font-medium border transition-colors cursor-pointer inline-flex items-center gap-2',
            activeTab === 'alerts'
              ? 'bg-dojo-elevated border-dojo-crimson text-dojo-text'
              : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
          ].join(' ')}
        >
          <span>Absentee Alerts</span>
          <span
            className={[
              'px-2 py-0.5 rounded text-xs font-mono',
              alerts.length > 0
                ? 'bg-dojo-crimson text-dojo-text'
                : 'bg-dojo-bg text-dojo-muted border border-dojo-border',
            ].join(' ')}
          >
            {alerts.length}
          </span>
        </button>
      </div>

      {/* Error & Success Feedback */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
        >
          <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {saveMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-brass bg-dojo-surface text-sm text-dojo-brass"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* Tab Content */}
      {!effectiveBranchId ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          Select or create an active branch to record attendance.
        </div>
      ) : activeTab === 'sheet' ? (
        loadingSheet ? (
          <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
            Loading daily roll call...
          </div>
        ) : sheet.length === 0 ? (
          <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
            No active students enrolled in this branch.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono text-dojo-muted">
                Date: <span className="text-dojo-text">{selectedDate}</span>
              </p>
              <button
                type="button"
                onClick={handleMarkAllPresent}
                className="min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-xs font-medium text-dojo-brass hover:border-dojo-brass cursor-pointer"
              >
                Mark All Present
              </button>
            </div>

            {sheet.map((student) => {
              const currentStatus = statusMap[student.studentId] || 'Present';
              return (
                <div
                  key={student.studentId}
                  className="bg-dojo-surface border border-dojo-border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-2.5 h-10 rounded-sm border border-dojo-border shrink-0"
                      style={{ backgroundColor: student.currentBeltColorHex }}
                      title={student.currentBeltName}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-dojo-brass">
                        {student.dojoIdCode}
                      </p>
                      <p className="text-base font-semibold text-dojo-text truncate">
                        {student.fullName}
                      </p>
                      <p className="text-xs text-dojo-muted">
                        {student.currentBeltName}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:w-auto w-full shrink-0">
                    {STATUS_OPTIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => handleSetStatus(student.studentId, option)}
                        className={statusButtonClass(currentStatus, option)}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Sticky Save Bar */}
            <div className="sticky bottom-4 z-20 bg-dojo-elevated border border-dojo-border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-dojo-muted">
                {hasSavedRecords && !isDirty ? (
                  <>
                    Saved <span className="font-mono text-dojo-brass">{sheet.length}</span> record{sheet.length === 1 ? '' : 's'} for <span className="font-mono text-dojo-text">{selectedDate}</span>
                  </>
                ) : (
                  <>
                    Ready to {hasSavedRecords ? 'update' : 'save'}{' '}
                    <span className="font-mono text-dojo-text">{sheet.length}</span> record{sheet.length === 1 ? '' : 's'}
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-2 ml-auto">
                {hasSavedRecords && (
                  confirmReset ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetAttendance}
                        disabled={resetting}
                        className="min-h-11 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-crimson/15 border border-dojo-crimson text-xs sm:text-sm font-semibold text-dojo-crimson hover:bg-dojo-crimson/25 disabled:opacity-60 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4 shrink-0" />
                        <span>{resetting ? 'Deleting...' : 'Confirm Reset'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        disabled={resetting}
                        className="min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-xs sm:text-sm font-medium text-dojo-muted hover:text-dojo-text cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      disabled={saving || resetting}
                      title="Delete saved attendance records for this branch and date"
                      className="min-h-11 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-surface border border-dojo-border text-xs sm:text-sm font-medium text-dojo-muted hover:text-dojo-crimson hover:border-dojo-crimson/60 disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      <span>Reset</span>
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={handleSaveAttendance}
                  disabled={saving || resetting || (hasSavedRecords && !isDirty)}
                  className={[
                    'min-h-11 px-5 inline-flex items-center gap-2 rounded-md text-sm font-semibold transition-colors',
                    hasSavedRecords && !isDirty
                      ? 'bg-emerald-500/15 border border-emerald-500/50 text-emerald-400 cursor-default'
                      : 'bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-dojo-text cursor-pointer',
                  ].join(' ')}
                >
                  {hasSavedRecords && !isDirty ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 shrink-0" />
                      <span>
                        {saving
                          ? 'Saving...'
                          : hasSavedRecords
                          ? 'Update Attendance'
                          : 'Save Attendance'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )
      ) : alerts.length === 0 ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          No students have 3 or more consecutive absences in this branch.
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.studentId}
              className="bg-dojo-surface border border-dojo-crimson/60 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono text-dojo-brass">
                    {alert.dojoIdCode}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-dojo-crimson text-xs font-mono text-dojo-text">
                    {alert.consecutiveAbsences} missed in a row
                  </span>
                </div>
                <h3 className="text-base font-semibold text-dojo-text">
                  {alert.fullName}
                </h3>
                <p className="text-xs text-dojo-muted">
                  Last absent:{' '}
                  <span className="font-mono text-dojo-text">{alert.lastAbsentDate}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={!alert.parentPhone}
                  title={
                    alert.parentPhone
                      ? `Send WhatsApp alert to ${alert.parentPhone}`
                      : 'No parent phone number saved'
                  }
                  onClick={() =>
                    dispatchWhatsAppNotification(api, {
                      studentId: alert.studentId,
                      phone: alert.parentPhone,
                      category: 'AbsenteeAlert',
                      message: absenteeAlertTemplate(
                        alert.fullName,
                        alert.consecutiveAbsences,
                        alert.branchName
                      ),
                    })
                  }
                  className="min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-elevated border border-emerald-500/60 text-sm font-medium text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp</span>
                </button>

                {alert.parentPhone && (
                  <a
                    href={`tel:${alert.parentPhone}`}
                    className="min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-sm font-mono text-dojo-brass hover:bg-dojo-brass/10 transition-colors shrink-0"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>Call {alert.parentPhone}</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
