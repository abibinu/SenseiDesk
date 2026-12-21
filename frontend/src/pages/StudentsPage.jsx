import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  QrCode,
  Search,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';
import DojoIdCardModal from '../components/DojoIdCardModal';
import { isValidPhoneNumber } from '../utils/validation';
import { dispatchWhatsAppNotification } from '../utils/whatsapp';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_FORM = {
  branchId: '',
  currentBeltRankId: '',
  fullName: '',
  dateOfBirth: '',
  gender: 'Male',
  weightKg: '',
  parentPhone: '',
  emergencyContact: '',
  medicalNotes: '',
  joinedDate: getTodayDateString(),
};

export default function StudentsPage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const instructorBranches = user?.assignedBranches || [];
  const canSelectBranch = isAdmin || instructorBranches.length > 1;

  const [students, setStudents] = useState([]);
  const [branches, setBranches] = useState([]);
  const availableBranches = isAdmin ? branches : instructorBranches;
  const [belts, setBelts] = useState([]);

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [beltFilter, setBeltFilter] = useState('');
  const [activeOnly, setActiveOnly] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [idCardStudent, setIdCardStudent] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [portalStudent, setPortalStudent] = useState(null);
  const [portalForm, setPortalForm] = useState({ email: '', password: '' });
  const [portalError, setPortalError] = useState('');
  const [savingPortal, setSavingPortal] = useState(false);
  const [waStudent, setWaStudent] = useState(null);
  const [waMessage, setWaMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadLookups() {
      try {
        const beltPromise = api.get('/api/belts');
        const branchPromise = isAdmin
          ? api.get('/api/branches', { params: { includeInactive: false } })
          : Promise.resolve({ data: [] });

        const [beltRes, branchRes] = await Promise.all([beltPromise, branchPromise]);
        if (active) {
          setBelts(beltRes.data);
          setBranches(branchRes.data);
        }
      } catch {
        // Lookup errors are surfaced when creating/filtering if needed.
      }
    }

    loadLookups();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const buildQueryParams = useCallback(() => {
    const params = {};
    if (canSelectBranch && branchFilter) params.branchId = branchFilter;
    if (beltFilter) params.beltRankId = beltFilter;
    if (search.trim()) params.search = search.trim();
    if (activeOnly) params.isActive = true;
    return params;
  }, [canSelectBranch, branchFilter, beltFilter, search, activeOnly]);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/api/students', { params: buildQueryParams() });
      setStudents(data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to load students.'
      );
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    let active = true;

    async function loadStudents() {
      try {
        const { data } = await api.get('/api/students', { params: buildQueryParams() });
        if (active) {
          setStudents(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load students.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadStudents();
    return () => {
      active = false;
    };
  }, [buildQueryParams]);

  function openCreateModal() {
    setEditingStudent(null);
    setForm({
      ...EMPTY_FORM,
      branchId: availableBranches[0]?.id || user?.branchId || '',
      currentBeltRankId: belts[0]?.id ? String(belts[0].id) : '',
      joinedDate: getTodayDateString(),
    });
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(student) {
    setEditingStudent(student);
    setForm({
      branchId: student.branchId,
      currentBeltRankId: String(student.currentBeltRankId),
      fullName: student.fullName,
      dateOfBirth: student.dateOfBirth,
      gender: student.gender,
      weightKg: String(student.weightKg),
      parentPhone: student.parentPhone,
      emergencyContact: student.emergencyContact,
      medicalNotes: student.medicalNotes || '',
      joinedDate: student.joinedDate,
    });
    setFormError('');
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingStudent(null);
    setFormError('');
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');

    const targetBranchId = canSelectBranch
      ? form.branchId
      : availableBranches[0]?.id || user?.branchId || form.branchId;

    if (
      !targetBranchId ||
      !form.currentBeltRankId ||
      !form.fullName.trim() ||
      !form.dateOfBirth ||
      !form.weightKg ||
      !form.parentPhone.trim() ||
      !form.emergencyContact.trim()
    ) {
      setFormError('Please fill in all required student fields.');
      return;
    }

    if (!isValidPhoneNumber(form.parentPhone)) {
      setFormError('Please enter a valid parent phone number (10–15 digits, optional + prefix, no letters).');
      return;
    }

    if (!isValidPhoneNumber(form.emergencyContact)) {
      setFormError('Please enter a valid emergency contact number (10–15 digits, optional + prefix, no letters).');
      return;
    }

    const payload = {
      branchId: targetBranchId,
      currentBeltRankId: Number(form.currentBeltRankId),
      fullName: form.fullName.trim(),
      dateOfBirth: form.dateOfBirth,
      gender: form.gender,
      weightKg: Number(form.weightKg),
      parentPhone: form.parentPhone.trim(),
      emergencyContact: form.emergencyContact.trim(),
      medicalNotes: form.medicalNotes.trim() || null,
      joinedDate: form.joinedDate || getTodayDateString(),
    };

    setSaving(true);
    try {
      if (editingStudent) {
        await api.put(`/api/students/${editingStudent.id}`, payload);
      } else {
        await api.post('/api/students', payload);
      }
      setModalOpen(false);
      setEditingStudent(null);
      await fetchStudents();
    } catch (err) {
      setFormError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to save student.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(student) {
    setTogglingId(student.id);
    setError('');
    try {
      await api.patch(`/api/students/${student.id}/status`, {
        isActive: !student.isActive,
      });
      await fetchStudents();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to update student status.'
      );
    } finally {
      setTogglingId(null);
    }
  }

  function openPortalModal(student) {
    setPortalStudent(student);
    setPortalForm({
      email: student.hasPortalAccount ? student.portalEmail || '' : '',
      password: '',
    });
    setPortalError('');
  }

  async function handleCreatePortalAccount(event) {
    event.preventDefault();
    if (!portalStudent) return;

    const isEditing = Boolean(portalStudent.hasPortalAccount);

    if (!portalForm.email.trim()) {
      setPortalError('Please enter a valid email address.');
      return;
    }

    if (!isEditing && portalForm.password.length < 6) {
      setPortalError('Please enter a temporary password (min 6 characters).');
      return;
    }

    if (isEditing && portalForm.password && portalForm.password.length < 6) {
      setPortalError('New password must be at least 6 characters.');
      return;
    }

    setSavingPortal(true);
    setPortalError('');
    try {
      if (isEditing) {
        await api.put(`/api/students/${portalStudent.id}/portal-account`, {
          email: portalForm.email.trim(),
          password: portalForm.password.trim() || null,
        });
      } else {
        await api.post(`/api/students/${portalStudent.id}/portal-account`, {
          email: portalForm.email.trim(),
          password: portalForm.password,
        });
      }
      setPortalStudent(null);
      await fetchStudents();
    } catch (err) {
      setPortalError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to save student portal login.'
      );
    } finally {
      setSavingPortal(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-dojo-brass">
            <Users className="w-5 h-5 shrink-0" />
            <h2 className="text-xl font-bold text-dojo-text">Student Directory</h2>
          </div>
          <p className="text-sm text-dojo-muted">
            Enroll students, manage belt profiles, and issue QR Dojo ID cards.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Add Student</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-dojo-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setLoading(true);
              setSearch(e.target.value);
            }}
            placeholder="Search name, Dojo ID, phone..."
            className="w-full min-h-11 pl-9 pr-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
          />
        </div>

        {canSelectBranch && (
          <select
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
          value={beltFilter}
          onChange={(e) => {
            setLoading(true);
            setBeltFilter(e.target.value);
          }}
          className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
        >
          <option value="">All Belt Ranks</option>
          {belts.map((belt) => (
            <option key={belt.id} value={belt.id}>
              {belt.name}
            </option>
          ))}
        </select>

        <label className="min-h-11 px-3 flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer select-none">
          <input
            type="checkbox"
            checked={activeOnly}
            onChange={(e) => {
              setLoading(true);
              setActiveOnly(e.target.checked);
            }}
            className="accent-dojo-brass w-4 h-4"
          />
          <span>Active Students Only</span>
        </label>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
        >
          <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          Loading students...
        </div>
      ) : students.length === 0 ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center space-y-3">
          <p className="text-sm text-dojo-muted">No matching students found.</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Enroll Student</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-dojo-surface border border-dojo-border rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-dojo-border bg-dojo-elevated text-xs font-mono uppercase tracking-wider text-dojo-muted">
                  <th className="py-3 px-3">Dojo ID</th>
                  <th className="py-3 px-3">Name</th>
                  <th className="py-3 px-3">Branch</th>
                  <th className="py-3 px-3">Current Belt</th>
                  <th className="py-3 px-3">Parent Phone</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dojo-border text-sm">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-dojo-elevated/50 transition-colors">
                    <td className="py-3 px-3 font-mono text-dojo-brass whitespace-nowrap">
                      {student.dojoIdCode}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-dojo-text whitespace-nowrap">
                        {student.fullName}
                      </div>
                      {student.hasPortalAccount && student.portalEmail && (
                        <div className="text-[11px] font-mono text-dojo-brass mt-0.5 whitespace-nowrap">
                          {student.portalEmail}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-dojo-muted whitespace-nowrap">
                      {student.branchName}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-dojo-border bg-dojo-elevated text-xs font-medium text-dojo-text">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-dojo-border shrink-0"
                          style={{ backgroundColor: student.currentBeltColorHex }}
                        />
                        <span>{student.currentBeltName}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-dojo-text whitespace-nowrap">
                      {student.parentPhone}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={[
                          'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono',
                          student.isActive
                            ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                            : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                        ].join(' ')}
                      >
                        {student.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openPortalModal(student)}
                          title={
                            student.hasPortalAccount
                              ? `Edit portal login (${student.portalEmail})`
                              : 'Create portal login'
                          }
                          className={[
                            'min-h-11 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border text-xs font-medium cursor-pointer',
                            student.hasPortalAccount
                              ? 'border-dojo-brass/50 text-dojo-brass hover:border-dojo-brass'
                              : 'border-dojo-border text-dojo-brass hover:border-dojo-brass',
                          ].join(' ')}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>{student.hasPortalAccount ? 'Edit Login' : 'Portal'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!student.parentPhone}
                          title={
                            student.parentPhone
                              ? `Send WhatsApp message to ${student.parentPhone}`
                              : 'No parent phone number saved'
                          }
                          aria-label={`WhatsApp ${student.fullName}`}
                          onClick={() => {
                            setWaStudent(student);
                            setWaMessage(
                              `Namaste! This is from SenseiDesk (${student.branchName}) regarding ${student.fullName}. `
                            );
                          }}
                          className="min-h-11 min-w-11 px-2.5 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-emerald-400 hover:border-emerald-500/60 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setIdCardStudent(student)}
                          className="min-h-11 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-brass hover:border-dojo-brass cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>ID Card</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(student)}
                          className="min-h-11 px-2.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === student.id}
                          onClick={() => handleToggleStatus(student)}
                          title={student.isActive ? 'Deactivate student' : 'Reactivate student'}
                          aria-label={
                            student.isActive
                              ? `Deactivate ${student.fullName}`
                              : `Reactivate ${student.fullName}`
                          }
                          className="min-h-11 min-w-11 px-2.5 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-muted hover:text-dojo-text hover:border-dojo-brass disabled:opacity-50 cursor-pointer"
                        >
                          {student.isActive ? (
                            <UserX className="w-4 h-4 text-dojo-crimson" />
                          ) : (
                            <UserCheck className="w-4 h-4 text-dojo-brass" />
                          )}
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
            {students.map((student) => (
              <div
                key={student.id}
                className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-dojo-brass">
                      {student.dojoIdCode}
                    </p>
                    <h3 className="text-base font-semibold text-dojo-text">
                      {student.fullName}
                    </h3>
                    <p className="text-xs text-dojo-muted">{student.branchName}</p>
                    {student.hasPortalAccount && student.portalEmail && (
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-mono text-dojo-brass break-all">
                        <KeyRound className="w-3 h-3 shrink-0" />
                        <span>{student.portalEmail}</span>
                      </p>
                    )}
                  </div>
                  <span
                    className={[
                      'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono shrink-0',
                      student.isActive
                        ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                        : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                    ].join(' ')}
                  >
                    {student.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-dojo-border bg-dojo-elevated text-xs font-medium text-dojo-text">
                    <span
                      className="w-2.5 h-2.5 rounded-sm border border-dojo-border shrink-0"
                      style={{ backgroundColor: student.currentBeltColorHex }}
                    />
                    <span>{student.currentBeltName}</span>
                  </span>
                  {student.parentPhone && (
                    <a
                      href={`tel:${student.parentPhone}`}
                      className="inline-flex items-center gap-1.5 font-mono text-xs text-dojo-text hover:text-dojo-brass"
                    >
                      <Phone className="w-3.5 h-3.5 text-dojo-brass" />
                      <span>{student.parentPhone}</span>
                    </a>
                  )}
                </div>

                <div className="pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openPortalModal(student)}
                    className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-brass hover:border-dojo-brass cursor-pointer"
                  >
                    {student.hasPortalAccount ? (
                      <>
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Login</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Portal Login</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={!student.parentPhone}
                    onClick={() => {
                      setWaStudent(student);
                      setWaMessage(
                        `Namaste! This is from SenseiDesk (${student.branchName}) regarding ${student.fullName}. `
                      );
                    }}
                    className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-emerald-500/50 text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-dojo-border">
                  <button
                    type="button"
                    onClick={() => setIdCardStudent(student)}
                    className="min-h-11 px-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-brass hover:border-dojo-brass cursor-pointer"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>ID Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(student)}
                    className="min-h-11 px-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={togglingId === student.id}
                    onClick={() => handleToggleStatus(student)}
                    className="min-h-11 px-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-muted hover:text-dojo-text hover:border-dojo-brass disabled:opacity-50 cursor-pointer"
                  >
                    {student.isActive ? (
                      <>
                        <UserX className="w-4 h-4 text-dojo-crimson" />
                        <span>Off</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-4 h-4 text-dojo-brass" />
                        <span>On</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
        >
          <div className="w-full max-w-2xl bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="student-modal-title" className="text-base font-semibold text-dojo-text">
                {editingStudent ? `Edit Student (${editingStudent.dojoIdCode})` : 'Enroll New Student'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4" noValidate>
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="student-name" className="block text-sm font-medium text-dojo-text">
                    Full Name
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    maxLength={120}
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g., Arjun Nair"
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>

                {canSelectBranch && (
                  <div className="space-y-1.5">
                    <label htmlFor="student-branch" className="block text-sm font-medium text-dojo-text">
                      Branch
                    </label>
                    <select
                      id="student-branch"
                      value={form.branchId}
                      onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                      className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                      required
                    >
                      <option value="">Select branch</option>
                      {availableBranches.map((branch) => (
                        <option key={branch.id} value={branch.id}>
                          {branch.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="student-belt" className="block text-sm font-medium text-dojo-text">
                    Current Belt Rank
                  </label>
                  <select
                    id="student-belt"
                    value={form.currentBeltRankId}
                    onChange={(e) => setForm({ ...form, currentBeltRankId: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                    required
                  >
                    <option value="">Select belt rank</option>
                    {belts.map((belt) => (
                      <option key={belt.id} value={belt.id}>
                        {belt.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="student-dob" className="block text-sm font-medium text-dojo-text">
                    Date of Birth
                  </label>
                  <input
                    id="student-dob"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="student-gender" className="block text-sm font-medium text-dojo-text">
                    Gender
                  </label>
                  <select
                    id="student-gender"
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="student-weight" className="block text-sm font-medium text-dojo-text">
                    Weight (kg)
                  </label>
                  <input
                    id="student-weight"
                    type="number"
                    step="0.1"
                    min="5"
                    max="300"
                    value={form.weightKg}
                    onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                    placeholder="e.g., 42.5"
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="student-joined" className="block text-sm font-medium text-dojo-text">
                    Joined Date
                  </label>
                  <input
                    id="student-joined"
                    type="date"
                    value={form.joinedDate}
                    onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="student-parent-phone" className="block text-sm font-medium text-dojo-text">
                    Parent Phone
                  </label>
                  <input
                    id="student-parent-phone"
                    type="tel"
                    maxLength={20}
                    value={form.parentPhone}
                    onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="student-emergency" className="block text-sm font-medium text-dojo-text">
                    Emergency Contact
                  </label>
                  <input
                    id="student-emergency"
                    type="tel"
                    maxLength={20}
                    value={form.emergencyContact}
                    onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                    placeholder="+91 98765 00000"
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="student-medical" className="block text-sm font-medium text-dojo-text">
                    Medical Notes (Optional)
                  </label>
                  <textarea
                    id="student-medical"
                    rows={2}
                    value={form.medicalNotes}
                    onChange={(e) => setForm({ ...form, medicalNotes: e.target.value })}
                    placeholder="Allergies, asthma, or prior injuries"
                    className="w-full p-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Enroll Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Digital Dojo ID Card Modal */}
      {idCardStudent && (
        <DojoIdCardModal
          student={idCardStudent}
          onClose={() => setIdCardStudent(null)}
        />
      )}

      {/* Provision Student Portal Login Modal */}
      {portalStudent && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-dojo-text">
                  {portalStudent.hasPortalAccount ? 'Edit Portal Login' : 'Create Portal Login'}
                </h3>
                <p className="text-xs font-mono text-dojo-brass mt-0.5">
                  {portalStudent.fullName} · {portalStudent.dojoIdCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !savingPortal && setPortalStudent(null)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePortalAccount} className="p-5 space-y-4" noValidate>
              {portalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{portalError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="portal-email" className="block text-sm font-medium text-dojo-text">
                  Student / Parent Email
                </label>
                <input
                  id="portal-email"
                  type="email"
                  value={portalForm.email}
                  onChange={(e) => setPortalForm({ ...portalForm, email: e.target.value })}
                  placeholder="e.g., student@senseidesk.local"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="portal-password"
                  className="block text-sm font-medium text-dojo-text"
                >
                  {portalStudent.hasPortalAccount
                    ? 'New Password (Optional)'
                    : 'Temporary Password'}
                </label>
                <input
                  id="portal-password"
                  type="password"
                  value={portalForm.password}
                  onChange={(e) => setPortalForm({ ...portalForm, password: e.target.value })}
                  placeholder={
                    portalStudent.hasPortalAccount
                      ? 'Leave blank to keep current password'
                      : 'Minimum 6 characters'
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required={!portalStudent.hasPortalAccount}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingPortal}
                  onClick={() => setPortalStudent(null)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPortal}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingPortal
                    ? 'Saving...'
                    : portalStudent.hasPortalAccount
                    ? 'Save Login'
                    : 'Create Login'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Custom WhatsApp Message Modal */}
      {waStudent && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-dojo-text">Send WhatsApp Message</h3>
                <p className="text-xs font-mono text-dojo-brass mt-0.5">
                  {waStudent.fullName} · {waStudent.parentPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaStudent(null)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!waMessage.trim()) return;
                dispatchWhatsAppNotification(api, {
                  studentId: waStudent.id,
                  phone: waStudent.parentPhone,
                  category: 'Custom',
                  message: waMessage.trim(),
                });
                setWaStudent(null);
              }}
              className="p-5 space-y-4"
            >
              <div className="space-y-1.5">
                <label htmlFor="wa-custom-msg" className="block text-sm font-medium text-dojo-text">
                  Message
                </label>
                <textarea
                  id="wa-custom-msg"
                  rows={4}
                  maxLength={900}
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  className="w-full p-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setWaStudent(null)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Open WhatsApp</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
