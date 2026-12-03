import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Pencil,
  Plus,
  UserCheck,
  UserCog,
  UserX,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';

const EMPTY_FORM = {
  fullName: '',
  email: '',
  password: '',
  role: 'BranchInstructor',
  branchIds: [],
};

export default function StaffPage() {
  const { user: currentUser } = useAuth();

  const [staffList, setStaffList] = useState([]);
  const [branches, setBranches] = useState([]);

  const [roleFilter, setRoleFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [includeInactive, setIncludeInactive] = useState(true);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadBranches() {
      try {
        const { data } = await api.get('/api/branches', {
          params: { includeInactive: false },
        });
        if (active) {
          setBranches(data);
        }
      } catch {
        // Non-blocking lookup
      }
    }

    loadBranches();
    return () => {
      active = false;
    };
  }, []);

  const buildQueryParams = useCallback(() => {
    const params = { includeInactive };
    if (roleFilter) params.role = roleFilter;
    if (branchFilter) params.branchId = branchFilter;
    return params;
  }, [roleFilter, branchFilter, includeInactive]);

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/api/users', { params: buildQueryParams() });
      setStaffList(data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to load staff accounts.'
      );
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    let active = true;

    async function loadStaff() {
      try {
        const { data } = await api.get('/api/users', { params: buildQueryParams() });
        if (active) {
          setStaffList(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load staff accounts.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadStaff();
    return () => {
      active = false;
    };
  }, [buildQueryParams]);

  function openCreateModal() {
    setEditingStaff(null);
    setForm({
      fullName: '',
      email: '',
      password: '',
      role: 'BranchInstructor',
      branchIds: branches[0]?.id ? [branches[0].id] : [],
    });
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(staff) {
    setEditingStaff(staff);
    const existingIds =
      staff.branchIds && staff.branchIds.length > 0
        ? staff.branchIds
        : staff.branchId
          ? [staff.branchId]
          : [];
    setForm({
      fullName: staff.fullName,
      email: staff.email,
      password: '',
      role: staff.role,
      branchIds: existingIds,
    });
    setFormError('');
    setModalOpen(true);
  }

  function toggleBranchSelection(branchId) {
    setForm((prev) => {
      const exists = prev.branchIds.includes(branchId);
      return {
        ...prev,
        branchIds: exists
          ? prev.branchIds.filter((id) => id !== branchId)
          : [...prev.branchIds, branchId],
      };
    });
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingStaff(null);
    setFormError('');
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    if (!form.fullName.trim() || !form.email.trim()) {
      setFormError('Full name and email address are required.');
      return;
    }

    if (!editingStaff && form.password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }

    if (form.role === 'BranchInstructor' && form.branchIds.length === 0) {
      setFormError('Please assign at least one branch for BranchInstructor accounts.');
      return;
    }

    const branchIdsValue = form.role === 'BranchInstructor' ? form.branchIds : [];

    setSaving(true);
    try {
      if (editingStaff) {
        await api.put(`/api/users/${editingStaff.id}`, {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          role: form.role,
          branchIds: branchIdsValue,
        });
        setSuccessMessage(`Updated account for ${form.fullName.trim()}.`);
      } else {
        await api.post('/api/users', {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          branchIds: branchIdsValue,
        });
        setSuccessMessage(`Created ${form.role} account for ${form.fullName.trim()}.`);
      }

      setModalOpen(false);
      setEditingStaff(null);
      await fetchStaff();
    } catch (err) {
      setFormError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to save staff account.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(staff) {
    if (staff.id === currentUser?.id) return;

    setTogglingId(staff.id);
    setError('');
    setSuccessMessage('');

    try {
      await api.patch(`/api/users/${staff.id}/status`, {
        isActive: !staff.isActive,
      });
      setSuccessMessage(
        `${staff.fullName} has been ${staff.isActive ? 'deactivated' : 'reactivated'}.`
      );
      await fetchStaff();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to update staff status.'
      );
    } finally {
      setTogglingId(null);
    }
  }

  function openResetModal(staff) {
    setResetTarget(staff);
    setNewPassword('');
    setResetError('');
  }

  function closeResetModal() {
    if (resetting) return;
    setResetTarget(null);
    setNewPassword('');
    setResetError('');
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setResetError('');
    setSuccessMessage('');

    if (newPassword.length < 8) {
      setResetError('Temporary password must be at least 8 characters long.');
      return;
    }

    setResetting(true);
    try {
      await api.patch(`/api/users/${resetTarget.id}/reset-password`, {
        newPassword,
      });
      setSuccessMessage(`Temporary password updated for ${resetTarget.fullName}.`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setResetError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to reset password.'
      );
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-dojo-brass">
            <UserCog className="w-5 h-5 shrink-0" />
            <h2 className="text-xl font-bold text-dojo-text">Staff &amp; Instructors</h2>
          </div>
          <p className="text-sm text-dojo-muted">
            Manage Branch Instructors, Tournament Judges, branch assignments, and access.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Add Staff</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setLoading(true);
            setRoleFilter(e.target.value);
          }}
          className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
        >
          <option value="">All Roles</option>
          <option value="ChiefInstructor">ChiefInstructor</option>
          <option value="BranchInstructor">BranchInstructor</option>
          <option value="Judge">Judge</option>
        </select>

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
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>
              {branch.name}
            </option>
          ))}
        </select>

        <label className="min-h-11 px-3 flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => {
              setLoading(true);
              setIncludeInactive(e.target.checked);
            }}
            className="accent-dojo-brass w-4 h-4"
          />
          <span>Show Inactive</span>
        </label>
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

      {/* List */}
      {loading ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          Loading staff accounts...
        </div>
      ) : staffList.length === 0 ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center space-y-3">
          <p className="text-sm text-dojo-muted">No matching staff accounts found.</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Staff Account</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden lg:block bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-dojo-border bg-dojo-elevated text-xs font-mono uppercase tracking-wider text-dojo-muted">
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Assigned Branch</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dojo-border text-sm">
                {staffList.map((staff) => {
                  const isSelf = staff.id === currentUser?.id;
                  return (
                    <tr key={staff.id} className="hover:bg-dojo-elevated/50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-dojo-text">
                        {staff.fullName}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-mono text-dojo-muted">
                            (You)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-dojo-text">{staff.email}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded border border-dojo-brass/50 bg-dojo-elevated text-xs font-mono text-dojo-brass">
                          {staff.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-dojo-muted">
                        {staff.branchNames && staff.branchNames.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {staff.branchNames.map((name) => (
                              <span
                                key={name}
                                className="inline-flex items-center px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-xs text-dojo-text"
                              >
                                {name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          staff.branchName || 'All / Unassigned'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={[
                            'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono',
                            staff.isActive
                              ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                              : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                          ].join(' ')}
                        >
                          {staff.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(staff)}
                            className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openResetModal(staff)}
                            className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-brass hover:border-dojo-brass cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Reset Password</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || togglingId === staff.id}
                            onClick={() => handleToggleStatus(staff)}
                            title={isSelf ? 'You cannot deactivate your own account' : undefined}
                            className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-muted hover:text-dojo-text hover:border-dojo-brass disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {staff.isActive ? (
                              <>
                                <UserX className="w-3.5 h-3.5 text-dojo-crimson" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5 text-dojo-brass" />
                                <span>Reactivate</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="lg:hidden space-y-3">
            {staffList.map((staff) => {
              const isSelf = staff.id === currentUser?.id;
              return (
                <div
                  key={staff.id}
                  className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-dojo-text truncate">
                        {staff.fullName}
                        {isSelf && (
                          <span className="ml-2 text-xs font-mono text-dojo-muted">
                            (You)
                          </span>
                        )}
                      </h3>
                      <p className="text-xs font-mono text-dojo-muted truncate">
                        {staff.email}
                      </p>
                    </div>
                    <span
                      className={[
                        'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono shrink-0',
                        staff.isActive
                          ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                          : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                      ].join(' ')}
                    >
                      {staff.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded border border-dojo-brass/50 bg-dojo-elevated font-mono text-dojo-brass">
                      {staff.role}
                    </span>
                    <span className="text-dojo-muted">
                      {staff.branchName || 'All / Unassigned'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-dojo-border">
                    <button
                      type="button"
                      onClick={() => openEditModal(staff)}
                      className="min-h-11 px-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openResetModal(staff)}
                      className="min-h-11 px-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-brass hover:border-dojo-brass cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Reset</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSelf || togglingId === staff.id}
                      onClick={() => handleToggleStatus(staff)}
                      className="min-h-11 px-2 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-muted hover:text-dojo-text hover:border-dojo-brass disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {staff.isActive ? (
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
              );
            })}
          </div>
        </>
      )}

      {/* Add / Edit Staff Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-modal-title"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="staff-modal-title" className="text-base font-semibold text-dojo-text">
                {editingStaff ? 'Edit Staff Account' : 'Create Staff Account'}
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

              <div className="space-y-1.5">
                <label htmlFor="staff-name" className="block text-sm font-medium text-dojo-text">
                  Full Name
                </label>
                <input
                  id="staff-name"
                  type="text"
                  maxLength={120}
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g., Sensei Rahul Menon"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="staff-email" className="block text-sm font-medium text-dojo-text">
                  Email Address
                </label>
                <input
                  id="staff-email"
                  type="email"
                  maxLength={150}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="instructor@senseidesk.local"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              {!editingStaff && (
                <div className="space-y-1.5">
                  <label htmlFor="staff-password" className="block text-sm font-medium text-dojo-text">
                    Temporary Password
                  </label>
                  <input
                    id="staff-password"
                    type="password"
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="staff-role" className="block text-sm font-medium text-dojo-text">
                  Role
                </label>
                <select
                  id="staff-role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                >
                  <option value="BranchInstructor">BranchInstructor</option>
                  <option value="Judge">Judge</option>
                  <option value="ChiefInstructor">ChiefInstructor</option>
                </select>
              </div>

              {form.role === 'BranchInstructor' && (
                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-dojo-text">
                    Assigned Branches (select one or more)
                  </span>
                  {branches.length === 0 ? (
                    <p className="text-xs text-dojo-muted">No active branches available.</p>
                  ) : (
                    <div className="max-h-44 overflow-y-auto space-y-2 p-2 rounded-md bg-dojo-bg border border-dojo-border">
                      {branches.map((branch) => {
                        const checked = form.branchIds.includes(branch.id);
                        return (
                          <label
                            key={branch.id}
                            className="min-h-11 px-3 flex items-center gap-2.5 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer select-none hover:border-dojo-brass"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleBranchSelection(branch.id)}
                              className="accent-dojo-brass w-4 h-4 shrink-0"
                            />
                            <span>{branch.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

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
                  {saving ? 'Saving...' : editingStaff ? 'Save Changes' : 'Create Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="reset-password-title" className="text-base font-semibold text-dojo-text">
                Reset Password
              </h3>
              <button
                type="button"
                onClick={closeResetModal}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="p-5 space-y-4" noValidate>
              <p className="text-sm text-dojo-muted">
                Set a new temporary password for{' '}
                <span className="text-dojo-text font-semibold">{resetTarget.fullName}</span>{' '}
                (<span className="font-mono text-dojo-brass">{resetTarget.email}</span>).
              </p>

              {resetError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{resetError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="reset-password-input" className="block text-sm font-medium text-dojo-text">
                  New Temporary Password
                </label>
                <input
                  id="reset-password-input"
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={resetting}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetting}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {resetting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
