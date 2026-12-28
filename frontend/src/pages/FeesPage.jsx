import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  Download,
  IndianRupee,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { extractApiError } from '../utils/apiError';
import { useAuth } from '../hooks/useAuth';
import {
  dispatchWhatsAppNotification,
  feeReceiptTemplate,
  feeReminderTemplate,
} from '../utils/whatsapp';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const FEE_TYPES = ['Monthly', 'Admission', 'BeltExam', 'Tournament', 'Other'];
const STATUS_OPTIONS = ['Paid', 'Pending', 'Overdue'];
const PAYMENT_METHODS = ['Cash', 'UPI'];

function getPreviousMonthString() {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function formatInr(amount) {
  return `₹${Number(amount ?? 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function FeesPage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const instructorBranches = user?.assignedBranches || [];
  const canSelectBranch = isAdmin || instructorBranches.length > 1;

  const [branches, setBranches] = useState([]);
  const availableBranches = isAdmin ? branches : instructorBranches;
  const [students, setStudents] = useState([]);

  // Filters
  const [billingMonth, setBillingMonth] = useState(getPreviousMonthString);
  const [branchFilter, setBranchFilter] = useState('');
  const [feeTypeFilter, setFeeTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // Data
  const [fees, setFees] = useState([]);
  const [summary, setSummary] = useState({
    totalCollected: 0,
    totalPending: 0,
    totalOverdue: 0,
    paidCount: 0,
    pendingCount: 0,
    overdueCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Generate Monthly Modal
  const [genOpen, setGenOpen] = useState(false);
  const [genForm, setGenForm] = useState(() => {
    const [yearPart, monthPart] = getPreviousMonthString().split('-');
    return {
      year: yearPart,
      month: String(Number(monthPart)),
      branchId: '',
    };
  });
  const [genError, setGenError] = useState('');
  const [generating, setGenerating] = useState(false);

  // Add Custom Fee Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    studentId: '',
    feeType: 'BeltExam',
    billingMonth: getPreviousMonthString(),
    amount: '600',
    dueDate: getTodayDateString(),
    remarks: '',
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit Fee Modal
  const [editingFee, setEditingFee] = useState(null);
  const [editForm, setEditForm] = useState({
    amount: '',
    dueDate: '',
    remarks: '',
  });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Mark Paid Modal
  const [payingFee, setPayingFee] = useState(null);
  const [payForm, setPayForm] = useState({
    paymentMethod: 'Cash',
    remarks: '',
  });
  const [payError, setPayError] = useState('');
  const [processingPay, setProcessingPay] = useState(false);

  const [downloadingKey, setDownloadingKey] = useState(null);
  const [confirmDeleteFee, setConfirmDeleteFee] = useState(null);
  const [deletingFee, setDeletingFee] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadLookups() {
      try {
        const studentPromise = api.get('/api/students', { params: { isActive: true } });
        const branchPromise = isAdmin
          ? api.get('/api/branches', { params: { includeInactive: false } })
          : Promise.resolve({ data: [] });

        const [studentRes, branchRes] = await Promise.all([studentPromise, branchPromise]);
        if (active) {
          setStudents(studentRes.data);
          setBranches(branchRes.data);
        }
      } catch {
        // Non-blocking lookup
      }
    }

    loadLookups();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const buildFilterParams = useCallback(() => {
    const params = {};
    if (canSelectBranch && branchFilter) params.branchId = branchFilter;
    if (billingMonth) params.billingMonth = billingMonth;
    if (feeTypeFilter) params.feeType = feeTypeFilter;
    if (statusFilter) params.status = statusFilter;
    if (search.trim()) params.search = search.trim();
    return params;
  }, [canSelectBranch, branchFilter, billingMonth, feeTypeFilter, statusFilter, search]);

  const buildSummaryParams = useCallback(() => {
    const params = {};
    if (canSelectBranch && branchFilter) params.branchId = branchFilter;
    if (billingMonth) params.billingMonth = billingMonth;
    return params;
  }, [canSelectBranch, branchFilter, billingMonth]);

  const refreshFees = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [feesRes, summaryRes] = await Promise.all([
        api.get('/api/fees', { params: buildFilterParams() }),
        api.get('/api/fees/summary', { params: buildSummaryParams() }),
      ]);
      setFees(feesRes.data);
      setSummary(summaryRes.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to load fee records.'
      );
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams, buildSummaryParams]);

  useEffect(() => {
    let active = true;

    async function loadFees() {
      try {
        const [feesRes, summaryRes] = await Promise.all([
          api.get('/api/fees', { params: buildFilterParams() }),
          api.get('/api/fees/summary', { params: buildSummaryParams() }),
        ]);
        if (active) {
          setFees(feesRes.data);
          setSummary(summaryRes.data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load fee records.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadFees();
    return () => {
      active = false;
    };
  }, [buildFilterParams, buildSummaryParams]);

  function openGenerateModal() {
    const [yearPart, monthPart] = getPreviousMonthString().split('-');
    setGenForm({
      year: yearPart,
      month: String(Number(monthPart)),
      branchId: branchFilter || availableBranches[0]?.id || user?.branchId || '',
    });
    setGenError('');
    setGenOpen(true);
  }

  async function handleGenerateMonthly(event) {
    event.preventDefault();
    setGenError('');
    setSuccessMessage('');

    const year = Number(genForm.year);
    const month = Number(genForm.month);
    if (!year || month < 1 || month > 12) {
      setGenError('Please select a valid month and year.');
      return;
    }

    const targetBranchId = genForm.branchId || availableBranches[0]?.id || user?.branchId;
    if (!targetBranchId) {
      setGenError('Please select a specific branch.');
      return;
    }

    setGenerating(true);
    try {
      const { data } = await api.post('/api/fees/generate-monthly', {
        year,
        month,
        branchId: targetBranchId,
      });

      setGenOpen(false);
      setBillingMonth(data.billingMonth);
      setSuccessMessage(
        `Generated ${data.created} monthly fee${data.created === 1 ? '' : 's'} for ${data.billingMonth} (${data.skipped} skipped).`
      );
      await refreshFees();
    } catch (err) {
      setGenError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to generate monthly fees.'
      );
    } finally {
      setGenerating(false);
    }
  }

  function openCreateModal() {
    setCreateForm({
      studentId: students[0]?.id || '',
      feeType: 'BeltExam',
      billingMonth: billingMonth || getPreviousMonthString(),
      amount: '600',
      dueDate: getTodayDateString(),
      remarks: '',
    });
    setCreateError('');
    setCreateOpen(true);
  }

  async function handleCreateFee(event) {
    event.preventDefault();
    setCreateError('');
    setSuccessMessage('');

    const amount = Number(createForm.amount);
    if (!createForm.studentId || Number.isNaN(amount) || amount <= 0 || !createForm.dueDate) {
      setCreateError('Student, positive amount, and due date are required.');
      return;
    }

    setCreating(true);
    try {
      await api.post('/api/fees', {
        studentId: createForm.studentId,
        feeType: createForm.feeType,
        billingMonth: createForm.feeType === 'Monthly' ? createForm.billingMonth : null,
        amount,
        dueDate: createForm.dueDate,
        remarks: createForm.remarks.trim() || null,
      });
      setCreateOpen(false);
      setSuccessMessage('Created fee record.');
      await refreshFees();
    } catch (err) {
      setCreateError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to create fee record.'
      );
    } finally {
      setCreating(false);
    }
  }

  function openEditModal(fee) {
    setEditingFee(fee);
    setEditForm({
      amount: String(fee.amount),
      dueDate: fee.dueDate,
      remarks: fee.remarks || '',
    });
    setEditError('');
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editingFee) return;

    setEditError('');
    setSuccessMessage('');

    const amount = Number(editForm.amount);
    if (Number.isNaN(amount) || amount <= 0 || !editForm.dueDate) {
      setEditError('Positive amount and due date are required.');
      return;
    }

    setSavingEdit(true);
    try {
      await api.put(`/api/fees/${editingFee.id}`, {
        amount,
        dueDate: editForm.dueDate,
        remarks: editForm.remarks.trim() || null,
      });
      setEditingFee(null);
      setSuccessMessage('Updated fee record.');
      await refreshFees();
    } catch (err) {
      setEditError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to update fee record.'
      );
    } finally {
      setSavingEdit(false);
    }
  }

  function openPayModal(fee) {
    setPayingFee(fee);
    setPayForm({
      paymentMethod: 'Cash',
      remarks: fee.remarks || '',
    });
    setPayError('');
  }

  async function handleConfirmPay(event) {
    event.preventDefault();
    if (!payingFee) return;

    setPayError('');
    setSuccessMessage('');
    setProcessingPay(true);

    try {
      const { data } = await api.patch(`/api/fees/${payingFee.id}/pay`, {
        paymentMethod: payForm.paymentMethod,
        remarks: payForm.remarks.trim() || null,
      });
      setPayingFee(null);
      setSuccessMessage(
        `Payment recorded for ${data.studentName} (${data.receiptNumber}).`
      );
      await refreshFees();
    } catch (err) {
      setPayError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to record payment.'
      );
    } finally {
      setProcessingPay(false);
    }
  }

  async function handleDownloadReceipt(fee, format) {
    const key = `${fee.id}:${format}`;
    setDownloadingKey(key);
    setError('');
    try {
      const response = await api.get(`/api/fees/${fee.id}/receipt`, {
        params: { format },
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `SIMAA_Receipt_${fee.receiptNumber || 'Receipt'}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(
        await extractApiError(err, `Failed to download receipt ${format.toUpperCase()}.`)
      );
    } finally {
      setDownloadingKey(null);
    }
  }

  async function handleDeleteFee() {
    if (!confirmDeleteFee) return;
    setDeletingFee(true);
    setError('');
    setSuccessMessage('');

    try {
      await api.delete(`/api/fees/${confirmDeleteFee.id}`);
      const deletedName = confirmDeleteFee.studentName;
      setConfirmDeleteFee(null);
      setSuccessMessage(`Deleted fee record for ${deletedName}.`);
      await refreshFees();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to delete fee record.'
      );
    } finally {
      setDeletingFee(false);
    }
  }

  function statusBadgeClass(status) {
    if (status === 'Paid') {
      return 'border-dojo-brass/60 bg-dojo-elevated text-dojo-brass';
    }
    if (status === 'Overdue') {
      return 'border-dojo-crimson bg-dojo-crimson/10 text-dojo-crimson';
    }
    return 'border-dojo-border bg-dojo-bg text-dojo-text';
  }

  return (
    <div className="space-y-6">
      {/* Header & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-dojo-brass">
            <CreditCard className="w-5 h-5 shrink-0" />
            <h2 className="text-xl font-bold text-dojo-text">Fees &amp; Receipts</h2>
          </div>
          <p className="text-sm text-dojo-muted">
            Generate monthly tuition dues, record payments, and issue SIMAA PDF receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openGenerateModal}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-sm font-medium text-dojo-brass hover:bg-dojo-brass/10 cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4 shrink-0" />
            <span>Generate Monthly</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Custom Fee</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-dojo-muted">
            Total Collected ({summary.paidCount})
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-dojo-brass">
            {formatInr(summary.totalCollected)}
          </p>
        </div>

        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-dojo-muted">
            Total Pending ({summary.pendingCount})
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-dojo-text">
            {formatInr(summary.totalPending)}
          </p>
        </div>

        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-dojo-muted">
            Total Overdue ({summary.overdueCount})
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-dojo-crimson">
            {formatInr(summary.totalOverdue)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="month"
          aria-label="Billing month"
          value={billingMonth}
          onChange={(e) => {
            setLoading(true);
            setBillingMonth(e.target.value);
          }}
          className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
        />

        {canSelectBranch && (
          <select
            aria-label="Filter by branch"
            value={branchFilter}
            onChange={(e) => {
              setLoading(true);
              setBranchFilter(e.target.value);
            }}
            className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
          >
            <option value="">All Branches</option>
            {availableBranches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by fee type"
          value={feeTypeFilter}
          onChange={(e) => {
            setLoading(true);
            setFeeTypeFilter(e.target.value);
          }}
          className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
        >
          <option value="">All Fee Types</option>
          {FEE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setLoading(true);
            setStatusFilter(e.target.value);
          }}
          className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-4 h-4 text-dojo-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setLoading(true);
              setSearch(e.target.value);
            }}
            placeholder="Student or Dojo ID..."
            className="w-full min-h-11 pl-9 pr-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
          />
        </div>
      </div>

      {/* Feedback */}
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

      {/* Ledger */}
      {loading ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          Loading fee ledger...
        </div>
      ) : fees.length === 0 ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center space-y-3">
          <p className="text-sm text-dojo-muted">No fee records match the selected filters.</p>
          <button
            type="button"
            onClick={openGenerateModal}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-brass hover:border-dojo-brass cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Generate Monthly Fees</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-dojo-border bg-dojo-elevated text-xs font-mono uppercase tracking-wider text-dojo-muted">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Fee / Month</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dojo-border text-sm">
                {fees.map((fee) => (
                  <tr key={fee.id} className="hover:bg-dojo-elevated/50 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-dojo-text">{fee.studentName}</p>
                      <p className="text-xs font-mono text-dojo-brass">{fee.dojoIdCode}</p>
                    </td>
                    <td className="py-3 px-4 text-dojo-muted">{fee.branchName}</td>
                    <td className="py-3 px-4">
                      <span className="text-dojo-text font-medium">{fee.feeType}</span>
                      {fee.billingMonth && (
                        <span className="ml-2 text-xs font-mono text-dojo-muted">
                          {fee.billingMonth}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums font-semibold text-dojo-text">
                      {formatInr(fee.amount)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-dojo-muted">
                      {fee.dueDate}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={[
                            'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono',
                            statusBadgeClass(fee.status),
                          ].join(' ')}
                        >
                          {fee.status}
                        </span>
                        {fee.status === 'Paid' && fee.paymentMethod && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-xs font-mono text-dojo-muted">
                            {fee.paymentMethod}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        {fee.status === 'Paid' ? (
                          <>
                            <button
                              type="button"
                              disabled={downloadingKey === `${fee.id}:pdf`}
                              onClick={() => handleDownloadReceipt(fee, 'pdf')}
                              className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-xs font-medium text-dojo-brass hover:bg-dojo-brass/10 disabled:opacity-50 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{downloadingKey === `${fee.id}:pdf` ? '...' : 'PDF'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={downloadingKey === `${fee.id}:png`}
                              onClick={() => handleDownloadReceipt(fee, 'png')}
                              className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass disabled:opacity-50 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>{downloadingKey === `${fee.id}:png` ? '...' : 'PNG'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={!fee.parentPhone}
                              title={
                                fee.parentPhone
                                  ? `Send receipt confirmation via WhatsApp (${fee.parentPhone})`
                                  : 'No parent phone number saved'
                              }
                              onClick={() =>
                                dispatchWhatsAppNotification(api, {
                                  studentId: fee.studentId,
                                  phone: fee.parentPhone,
                                  category: 'FeeReceipt',
                                  message: feeReceiptTemplate(
                                    fee.studentName,
                                    fee.receiptNumber || fee.id,
                                    fee.amount,
                                    fee.billingMonth
                                      ? `${fee.feeType} (${fee.billingMonth})`
                                      : fee.feeType,
                                    fee.branchName
                                  ),
                                })
                              }
                              className="min-h-11 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-emerald-500/50 text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={!fee.parentPhone}
                              title={
                                fee.parentPhone
                                  ? `Send fee reminder via WhatsApp (${fee.parentPhone})`
                                  : 'No parent phone number saved'
                              }
                              onClick={() =>
                                dispatchWhatsAppNotification(api, {
                                  studentId: fee.studentId,
                                  phone: fee.parentPhone,
                                  category: 'FeeReminder',
                                  message: feeReminderTemplate(
                                    fee.studentName,
                                    fee.amount,
                                    fee.billingMonth
                                      ? `${fee.feeType} (${fee.billingMonth})`
                                      : fee.feeType,
                                    fee.dueDate,
                                    fee.branchName
                                  ),
                                })
                              }
                              className="min-h-11 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-emerald-500/50 text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>Remind</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(fee)}
                              className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openPayModal(fee)}
                              className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-xs font-semibold text-dojo-text cursor-pointer"
                            >
                              <IndianRupee className="w-3.5 h-3.5" />
                              <span>Mark Paid</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={fee.status === 'Paid'}
                          title={
                            fee.status === 'Paid'
                              ? 'Paid fees cannot be deleted to preserve receipt audit trail'
                              : `Delete fee for ${fee.studentName}`
                          }
                          onClick={() => setConfirmDeleteFee(fee)}
                          aria-label={`Delete fee for ${fee.studentName}`}
                          className="min-h-11 min-w-11 px-2.5 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson hover:border-dojo-crimson disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="lg:hidden space-y-3">
            {fees.map((fee) => (
              <div
                key={fee.id}
                className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-dojo-brass">{fee.dojoIdCode}</p>
                    <h3 className="text-base font-semibold text-dojo-text">
                      {fee.studentName}
                    </h3>
                    <p className="text-xs text-dojo-muted">
                      {fee.branchName} · {fee.feeType}
                      {fee.billingMonth ? ` (${fee.billingMonth})` : ''}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={[
                        'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono',
                        statusBadgeClass(fee.status),
                      ].join(' ')}
                    >
                      {fee.status}
                    </span>
                    {fee.status === 'Paid' && fee.paymentMethod && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-xs font-mono text-dojo-muted">
                        {fee.paymentMethod}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <span className="font-mono tabular-nums text-base font-bold text-dojo-text">
                    {formatInr(fee.amount)}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-dojo-muted">
                    Due: {fee.dueDate}
                  </span>
                </div>

                {fee.status === 'Paid' ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-dojo-border">
                    <span className="text-xs font-mono text-dojo-brass truncate">
                      {fee.receiptNumber}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={downloadingKey === `${fee.id}:pdf`}
                        onClick={() => handleDownloadReceipt(fee, 'pdf')}
                        className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-xs font-medium text-dojo-brass hover:bg-dojo-brass/10 disabled:opacity-50 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{downloadingKey === `${fee.id}:pdf` ? '...' : 'PDF'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={downloadingKey === `${fee.id}:png`}
                        onClick={() => handleDownloadReceipt(fee, 'png')}
                        className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass disabled:opacity-50 cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        <span>{downloadingKey === `${fee.id}:png` ? '...' : 'PNG'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!fee.parentPhone}
                        title={
                          fee.parentPhone
                            ? `Send receipt confirmation via WhatsApp`
                            : 'No parent phone number saved'
                        }
                        onClick={() =>
                          dispatchWhatsAppNotification(api, {
                            studentId: fee.studentId,
                            phone: fee.parentPhone,
                            category: 'FeeReceipt',
                            message: feeReceiptTemplate(
                              fee.studentName,
                              fee.receiptNumber || fee.id,
                              fee.amount,
                              fee.billingMonth
                                ? `${fee.feeType} (${fee.billingMonth})`
                                : fee.feeType,
                              fee.branchName
                            ),
                          })
                        }
                        className="min-h-11 min-w-11 px-2.5 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled
                        title="Paid fees cannot be deleted to preserve receipt audit trail"
                        aria-label={`Delete fee for ${fee.studentName}`}
                        className="min-h-11 min-w-11 px-2.5 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson opacity-40 cursor-not-allowed"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-dojo-border">
                    <button
                      type="button"
                      disabled={!fee.parentPhone}
                      title={
                        fee.parentPhone
                          ? `Send fee reminder via WhatsApp`
                          : 'No parent phone number saved'
                      }
                      onClick={() =>
                        dispatchWhatsAppNotification(api, {
                          studentId: fee.studentId,
                          phone: fee.parentPhone,
                          category: 'FeeReminder',
                          message: feeReminderTemplate(
                            fee.studentName,
                            fee.amount,
                            fee.billingMonth
                              ? `${fee.feeType} (${fee.billingMonth})`
                              : fee.feeType,
                            fee.dueDate,
                            fee.branchName
                          ),
                        })
                      }
                      className="min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-emerald-500/50 text-sm font-medium text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Remind</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(fee)}
                      className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openPayModal(fee)}
                      className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                    >
                      <IndianRupee className="w-4 h-4" />
                      <span>Mark Paid</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteFee(fee)}
                      aria-label={`Delete fee for ${fee.studentName}`}
                      className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson hover:border-dojo-crimson cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* Generate Monthly Fees Modal */}
      {genOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gen-monthly-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="gen-monthly-title" className="text-base font-semibold text-dojo-text">
                Generate Monthly Fees
              </h3>
              <button
                type="button"
                onClick={() => !generating && setGenOpen(false)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGenerateMonthly} className="p-5 space-y-4">
              {genError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{genError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="gen-month" className="block text-sm font-medium text-dojo-text">
                    Month (1–12)
                  </label>
                  <select
                    id="gen-month"
                    value={genForm.month}
                    onChange={(e) => setGenForm({ ...genForm, month: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                      <option key={m} value={m}>
                        {String(m).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="gen-year" className="block text-sm font-medium text-dojo-text">
                    Year
                  </label>
                  <input
                    id="gen-year"
                    type="number"
                    min="2020"
                    max="2100"
                    value={genForm.year}
                    onChange={(e) => setGenForm({ ...genForm, year: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                  />
                </div>
              </div>

              {canSelectBranch && (
                <div className="space-y-1.5">
                  <label htmlFor="gen-branch" className="block text-sm font-medium text-dojo-text">
                    Target Branch
                  </label>
                  <select
                    id="gen-branch"
                    value={genForm.branchId}
                    onChange={(e) => setGenForm({ ...genForm, branchId: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                    required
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
                </div>
              )}

              <p className="text-xs text-dojo-muted">
                Generates Pending monthly fees for the selected training month using that branch&apos;s Default Monthly Fee, with Due Date set to the 10th of the following collection month.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                <button
                  type="button"
                  onClick={() => setGenOpen(false)}
                  disabled={generating}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {generating ? 'Generating...' : 'Generate Dues'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Custom Fee Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-fee-title"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="create-fee-title" className="text-base font-semibold text-dojo-text">
                Add Custom Fee
              </h3>
              <button
                type="button"
                onClick={() => !creating && setCreateOpen(false)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateFee} className="p-5 space-y-4" noValidate>
              {createError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="create-fee-student" className="block text-sm font-medium text-dojo-text">
                  Student
                </label>
                <select
                  id="create-fee-student"
                  value={createForm.studentId}
                  onChange={(e) => setCreateForm({ ...createForm, studentId: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                >
                  {students.length === 0 ? (
                    <option value="">No active students</option>
                  ) : (
                    students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.dojoIdCode}) — {s.branchName}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="create-fee-type" className="block text-sm font-medium text-dojo-text">
                    Fee Type
                  </label>
                  <select
                    id="create-fee-type"
                    value={createForm.feeType}
                    onChange={(e) => setCreateForm({ ...createForm, feeType: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    {FEE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                {createForm.feeType === 'Monthly' && (
                  <div className="space-y-1.5">
                    <label htmlFor="create-fee-month" className="block text-sm font-medium text-dojo-text">
                      Billing Month
                    </label>
                    <input
                      id="create-fee-month"
                      type="month"
                      value={createForm.billingMonth}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, billingMonth: e.target.value })
                      }
                      className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="create-fee-amount" className="block text-sm font-medium text-dojo-text">
                    Amount (₹)
                  </label>
                  <input
                    id="create-fee-amount"
                    type="number"
                    min="1"
                    step="0.01"
                    value={createForm.amount}
                    onChange={(e) => setCreateForm({ ...createForm, amount: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono tabular-nums text-dojo-text focus:outline-none focus:border-dojo-brass"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="create-fee-due" className="block text-sm font-medium text-dojo-text">
                    Due Date
                  </label>
                  <input
                    id="create-fee-due"
                    type="date"
                    value={createForm.dueDate}
                    onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="create-fee-remarks" className="block text-sm font-medium text-dojo-text">
                  Remarks (Optional)
                </label>
                <input
                  id="create-fee-remarks"
                  type="text"
                  value={createForm.remarks}
                  onChange={(e) => setCreateForm({ ...createForm, remarks: e.target.value })}
                  placeholder="e.g., Kyu Grading Exam Fee"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  disabled={creating}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || students.length === 0}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {creating ? 'Saving...' : 'Create Fee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Unpaid Fee Modal */}
      {editingFee && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-fee-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="edit-fee-title" className="text-base font-semibold text-dojo-text">
                Edit Fee ({editingFee.studentName})
              </h3>
              <button
                type="button"
                onClick={() => !savingEdit && setEditingFee(null)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4" noValidate>
              {editError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="edit-fee-amount" className="block text-sm font-medium text-dojo-text">
                  Amount (₹)
                </label>
                <input
                  id="edit-fee-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  value={editForm.amount}
                  onChange={(e) => setEditForm({ ...editForm, amount: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono tabular-nums text-dojo-text focus:outline-none focus:border-dojo-brass"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-fee-due" className="block text-sm font-medium text-dojo-text">
                  Due Date
                </label>
                <input
                  id="edit-fee-due"
                  type="date"
                  value={editForm.dueDate}
                  onChange={(e) => setEditForm({ ...editForm, dueDate: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit-fee-remarks" className="block text-sm font-medium text-dojo-text">
                  Remarks
                </label>
                <input
                  id="edit-fee-remarks"
                  type="text"
                  value={editForm.remarks}
                  onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                <button
                  type="button"
                  onClick={() => setEditingFee(null)}
                  disabled={savingEdit}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mark Paid Modal */}
      {payingFee && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-fee-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="pay-fee-title" className="text-base font-semibold text-dojo-text">
                Record Payment
              </h3>
              <button
                type="button"
                onClick={() => !processingPay && setPayingFee(null)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmPay} className="p-5 space-y-4">
              <div className="p-3 rounded-md bg-dojo-bg border border-dojo-border space-y-1">
                <p className="text-sm font-semibold text-dojo-text">{payingFee.studentName}</p>
                <p className="text-xs font-mono text-dojo-brass">
                  {payingFee.dojoIdCode} · {payingFee.feeType}
                  {payingFee.billingMonth ? ` (${payingFee.billingMonth})` : ''}
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-dojo-text pt-1">
                  {formatInr(payingFee.amount)}
                </p>
              </div>

              {payError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{payError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block text-sm font-medium text-dojo-text">
                  Payment Method
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPayForm({ ...payForm, paymentMethod: method })}
                      className={[
                        'min-h-11 px-2 rounded-md text-xs sm:text-sm font-medium border cursor-pointer',
                        payForm.paymentMethod === method
                          ? 'bg-dojo-brass/15 border-dojo-brass text-dojo-brass font-semibold'
                          : 'bg-dojo-elevated border-dojo-border text-dojo-muted hover:text-dojo-text',
                      ].join(' ')}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="pay-remarks" className="block text-sm font-medium text-dojo-text">
                  Remarks (Optional)
                </label>
                <input
                  id="pay-remarks"
                  type="text"
                  value={payForm.remarks}
                  onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })}
                  placeholder="UPI ref or cash note"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                <button
                  type="button"
                  onClick={() => setPayingFee(null)}
                  disabled={processingPay}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingPay}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {processingPay ? 'Recording...' : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Delete Fee Confirmation Modal */}
      {confirmDeleteFee && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-fee-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
            <h3 id="delete-fee-title" className="text-base font-semibold text-dojo-text">
              Delete Fee Record
            </h3>
            <p className="text-sm text-dojo-muted">
              Are you sure you want to delete this{' '}
              <span className="text-dojo-text font-semibold">{confirmDeleteFee.status}</span>{' '}
              fee record ({formatInr(confirmDeleteFee.amount)}) for{' '}
              <span className="text-dojo-text font-semibold">{confirmDeleteFee.studentName}</span>
              {confirmDeleteFee.receiptNumber && (
                <>
                  {' '}
                  (Receipt <span className="font-mono text-dojo-brass">{confirmDeleteFee.receiptNumber}</span>)
                </>
              )}
              ?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
              <button
                type="button"
                onClick={() => setConfirmDeleteFee(null)}
                disabled={deletingFee}
                className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteFee}
                disabled={deletingFee}
                className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
              >
                {deletingFee ? 'Deleting...' : 'Delete Fee'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
