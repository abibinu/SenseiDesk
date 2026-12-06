import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { isValidPhoneNumber } from '../utils/validation';

const EMPTY_FORM = {
  name: '',
  address: '',
  contactPhone: '',
  defaultMonthlyFee: '600',
  isActive: true,
};

export default function BranchesPage() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [includeInactive, setIncludeInactive] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirmDeactivate, setConfirmDeactivate] = useState(null);
  const [deactivatingId, setDeactivatingId] = useState(null);

  const fetchBranches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/api/branches', {
        params: { includeInactive },
      });
      setBranches(data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to load branches.'
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    let cancelled = false;

    async function loadBranches() {
      try {
        const { data } = await api.get('/api/branches', {
          params: { includeInactive },
        });
        if (!cancelled) {
          setBranches(data);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load branches.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadBranches();

    return () => {
      cancelled = true;
    };
  }, [includeInactive]);

  function openCreateModal() {
    setEditingBranch(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(branch) {
    setEditingBranch(branch);
    setForm({
      name: branch.name,
      address: branch.address,
      contactPhone: branch.contactPhone,
      defaultMonthlyFee: String(branch.defaultMonthlyFee ?? 600),
      isActive: branch.isActive,
    });
    setFormError('');
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingBranch(null);
    setFormError('');
  }

  async function handleSave(event) {
    event.preventDefault();
    setFormError('');

    if (!form.name.trim() || !form.address.trim() || !form.contactPhone.trim()) {
      setFormError('Branch name, address, and contact phone are required.');
      return;
    }

    if (!isValidPhoneNumber(form.contactPhone)) {
      setFormError('Please enter a valid phone number (10–15 digits, optional + prefix, no letters).');
      return;
    }

    const feeAmount = Number(form.defaultMonthlyFee);
    if (Number.isNaN(feeAmount) || feeAmount < 0) {
      setFormError('Default monthly fee must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      if (editingBranch) {
        await api.put(`/api/branches/${editingBranch.id}`, {
          name: form.name.trim(),
          address: form.address.trim(),
          contactPhone: form.contactPhone.trim(),
          defaultMonthlyFee: feeAmount,
          isActive: form.isActive,
        });
      } else {
        await api.post('/api/branches', {
          name: form.name.trim(),
          address: form.address.trim(),
          contactPhone: form.contactPhone.trim(),
          defaultMonthlyFee: feeAmount,
        });
      }
      setModalOpen(false);
      setEditingBranch(null);
      await fetchBranches();
    } catch (err) {
      setFormError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to save branch.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(branch) {
    setDeactivatingId(branch.id);
    setError('');
    try {
      await api.delete(`/api/branches/${branch.id}`);
      setConfirmDeactivate(null);
      await fetchBranches();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to deactivate branch.'
      );
    } finally {
      setDeactivatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-dojo-brass">
            <Building2 className="w-5 h-5 shrink-0" />
            <h2 className="text-xl font-bold text-dojo-text">Branch Management</h2>
          </div>
          <p className="text-sm text-dojo-muted">
            Manage main and satellite dojo training locations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="min-h-11 px-3 inline-flex items-center gap-2 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text cursor-pointer select-none">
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

          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Branch</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
        >
          <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading / Empty / List */}
      {loading ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
          Loading branches...
        </div>
      ) : branches.length === 0 ? (
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center space-y-3">
          <p className="text-sm text-dojo-muted">No branches found.</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Branch</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-dojo-border bg-dojo-elevated text-xs font-mono uppercase tracking-wider text-dojo-muted">
                  <th className="py-3 px-4">Branch Name</th>
                  <th className="py-3 px-4">Address</th>
                  <th className="py-3 px-4">Contact Phone</th>
                  <th className="py-3 px-4">Monthly Fee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dojo-border text-sm">
                {branches.map((branch) => (
                  <tr key={branch.id} className="hover:bg-dojo-elevated/50 transition-colors">
                    <td className="py-3 px-4 font-semibold text-dojo-text">
                      {branch.name}
                    </td>
                    <td className="py-3 px-4 text-dojo-muted">{branch.address}</td>
                    <td className="py-3 px-4 font-mono text-dojo-text">
                      {branch.contactPhone}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-dojo-brass">
                      ₹{Number(branch.defaultMonthlyFee ?? 600).toFixed(0)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={[
                          'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono',
                          branch.isActive
                            ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                            : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                        ].join(' ')}
                      >
                        {branch.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(branch)}
                          className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        {branch.isActive && (
                          <button
                            type="button"
                            onClick={() => setConfirmDeactivate(branch)}
                            className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-crimson hover:border-dojo-crimson cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Deactivate</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {branches.map((branch) => (
              <div
                key={branch.id}
                className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-base font-semibold text-dojo-text">
                    {branch.name}
                  </h3>
                  <span
                    className={[
                      'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono shrink-0',
                      branch.isActive
                        ? 'border-dojo-brass/50 bg-dojo-elevated text-dojo-brass'
                        : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                    ].join(' ')}
                  >
                    {branch.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="space-y-1.5 text-sm text-dojo-muted">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-dojo-brass" />
                    <span>{branch.address}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 shrink-0 text-dojo-brass" />
                    <span className="font-mono text-dojo-text">{branch.contactPhone}</span>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-dojo-brass">
                    Default Monthly Fee: ₹{Number(branch.defaultMonthlyFee ?? 600).toFixed(0)}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-dojo-border">
                  <button
                    type="button"
                    onClick={() => openEditModal(branch)}
                    className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                    <span>Edit</span>
                  </button>
                  {branch.isActive && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeactivate(branch)}
                      className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-crimson hover:border-dojo-crimson cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Deactivate</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="branch-modal-title"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="branch-modal-title" className="text-base font-semibold text-dojo-text">
                {editingBranch ? 'Edit Branch' : 'Create Branch'}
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
                <label htmlFor="branch-name" className="block text-sm font-medium text-dojo-text">
                  Branch Name
                </label>
                <input
                  id="branch-name"
                  type="text"
                  maxLength={100}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Main Dojo"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="branch-address" className="block text-sm font-medium text-dojo-text">
                  Address
                </label>
                <textarea
                  id="branch-address"
                  rows={3}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Full street address"
                  className="w-full p-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="branch-phone" className="block text-sm font-medium text-dojo-text">
                  Contact Phone
                </label>
                <input
                  id="branch-phone"
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  placeholder="e.g., +91 98765 43210"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="branch-monthly-fee" className="block text-sm font-medium text-dojo-text">
                  Default Monthly Fee (₹)
                </label>
                <input
                  id="branch-monthly-fee"
                  type="number"
                  min="0"
                  max="100000"
                  step="1"
                  value={form.defaultMonthlyFee}
                  onChange={(e) => setForm({ ...form, defaultMonthlyFee: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono tabular-nums text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              {editingBranch && (
                <label className="min-h-11 px-3 flex items-center gap-2.5 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="accent-dojo-brass w-4 h-4"
                  />
                  <span>Branch is Active</span>
                </label>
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
                  {saving ? 'Saving...' : editingBranch ? 'Save Changes' : 'Create Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deactivate Confirmation Modal */}
      {confirmDeactivate && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-modal-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
            <h3 id="deactivate-modal-title" className="text-base font-semibold text-dojo-text">
              Deactivate Branch
            </h3>
            <p className="text-sm text-dojo-muted">
              Are you sure you want to deactivate{' '}
              <span className="text-dojo-text font-semibold">{confirmDeactivate.name}</span>?
              Historical records are preserved, and you can reactivate it later.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
              <button
                type="button"
                onClick={() => setConfirmDeactivate(null)}
                disabled={deactivatingId !== null}
                className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDeactivate(confirmDeactivate)}
                disabled={deactivatingId !== null}
                className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
              >
                {deactivatingId ? 'Deactivating...' : 'Deactivate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
