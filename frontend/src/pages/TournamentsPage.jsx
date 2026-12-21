import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Pencil,
  Plus,
  Swords,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';

const TOURNAMENT_STATUSES = ['Draft', 'Live', 'Completed'];
const TOURNAMENT_EDITOR_ROLES = ['ChiefInstructor', 'Judge'];

function statusBadgeClass(status) {
  switch (status) {
    case 'Live':
      return 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400';
    case 'Completed':
      return 'border-dojo-brass/50 bg-dojo-brass/15 text-dojo-brass';
    default:
      return 'border-dojo-border bg-dojo-elevated text-dojo-muted';
  }
}

export default function TournamentsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageTournaments = user && TOURNAMENT_EDITOR_ROLES.includes(user.role);

  const [tournaments, setTournaments] = useState([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState(null);
  const [tournamentDetail, setTournamentDetail] = useState(null);
  const [selectedDivisionId, setSelectedDivisionId] = useState(null);
  const [divisionDetail, setDivisionDetail] = useState(null);
  const [students, setStudents] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [loadingDivision, setLoadingDivision] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [bracketInfo, setBracketInfo] = useState(null);

  // Quick Kumite modal
  const [quickKumiteOpen, setQuickKumiteOpen] = useState(false);
  const [quickForm, setQuickForm] = useState({
    akaName: '',
    aoName: '',
    durationSeconds: 120,
  });
  const [launchingQuick, setLaunchingQuick] = useState(false);

  // Create Tournament modal
  const [createTournamentOpen, setCreateTournamentOpen] = useState(false);
  const [tournamentForm, setTournamentForm] = useState({
    name: '',
    tournamentDate: new Date().toISOString().slice(0, 10),
    location: '',
  });
  const [savingTournament, setSavingTournament] = useState(false);

  // Edit / Delete Tournament modals
  const [editTournamentOpen, setEditTournamentOpen] = useState(false);
  const [editTournamentForm, setEditTournamentForm] = useState({
    id: null,
    name: '',
    tournamentDate: '',
    location: '',
    status: 'Draft',
  });
  const [savingEditTournament, setSavingEditTournament] = useState(false);
  const [confirmDeleteTournament, setConfirmDeleteTournament] = useState(null);
  const [deletingTournament, setDeletingTournament] = useState(false);

  // Create Division modal
  const [createDivisionOpen, setCreateDivisionOpen] = useState(false);
  const [divisionForm, setDivisionForm] = useState({
    name: '',
    eventType: 'Kumite',
    gender: 'Mixed',
    minAge: '',
    maxAge: '',
    minWeightKg: '',
    maxWeightKg: '',
    beltCategory: '',
  });
  const [savingDivision, setSavingDivision] = useState(false);

  // Edit / Delete Division modals
  const [editDivisionOpen, setEditDivisionOpen] = useState(false);
  const [editDivisionForm, setEditDivisionForm] = useState({
    id: null,
    name: '',
    eventType: 'Kumite',
    gender: 'Mixed',
    minAge: '',
    maxAge: '',
    minWeightKg: '',
    maxWeightKg: '',
    beltCategory: '',
  });
  const [savingEditDivision, setSavingEditDivision] = useState(false);
  const [confirmDeleteDivision, setConfirmDeleteDivision] = useState(null);
  const [deletingDivision, setDeletingDivision] = useState(false);

  // Edit / Delete Entry modals
  const [editEntryOpen, setEditEntryOpen] = useState(false);
  const [editEntryForm, setEditEntryForm] = useState({
    id: null,
    competitorName: '',
    clubOrDojoName: '',
    age: '',
    weightKg: '',
    gender: 'Male',
    beltName: '',
    seedNumber: '',
  });
  const [savingEditEntry, setSavingEditEntry] = useState(false);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(null);
  const [deletingEntry, setDeletingEntry] = useState(false);

  // Add Entry modal
  const [addEntryOpen, setAddEntryOpen] = useState(false);
  const [entryMode, setEntryMode] = useState('student'); // 'student' | 'guest'
  const [entryForm, setEntryForm] = useState({
    studentId: '',
    competitorName: '',
    clubOrDojoName: '',
    age: '',
    weightKg: '',
    gender: 'Male',
    beltName: '',
    seedNumber: '',
  });
  const [savingEntry, setSavingEntry] = useState(false);
  const [generatingBracket, setGeneratingBracket] = useState(false);

  const loadTournaments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tRes, sRes] = await Promise.all([
        api.get('/api/tournaments'),
        api.get('/api/students', { params: { isActive: true } }).catch(() => ({ data: [] })),
      ]);
      const list = Array.isArray(tRes.data) ? tRes.data : [];
      setTournaments(list);
      setStudents(Array.isArray(sRes.data) ? sRes.data : []);
      if (list.length > 0) {
        setSelectedTournamentId((prev) => prev ?? list[0].id);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load tournaments.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTournamentDetail = useCallback(async (id) => {
    if (!id) {
      setTournamentDetail(null);
      return;
    }
    setLoadingDetail(true);
    try {
      const { data } = await api.get(`/api/tournaments/${id}`);
      setTournamentDetail(data);
      const divisions = data?.divisions || [];
      setSelectedDivisionId((prev) =>
        divisions.some((d) => d.id === prev) ? prev : divisions[0]?.id ?? null
      );
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load tournament details.');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const loadDivisionDetail = useCallback(async (divisionId) => {
    if (!divisionId) {
      setDivisionDetail(null);
      return;
    }
    setLoadingDivision(true);
    try {
      const { data } = await api.get(`/api/divisions/${divisionId}`);
      setDivisionDetail(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load division details.');
    } finally {
      setLoadingDivision(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/api/tournaments'),
      api.get('/api/students', { params: { isActive: true } }).catch(() => ({ data: [] })),
    ])
      .then(([tRes, sRes]) => {
        if (!active) return;
        const list = Array.isArray(tRes.data) ? tRes.data : [];
        setTournaments(list);
        setStudents(Array.isArray(sRes.data) ? sRes.data : []);
        if (list.length > 0) {
          setSelectedTournamentId((prev) => prev ?? list[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Failed to load tournaments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedTournamentId) return undefined;
    let active = true;
    api
      .get(`/tournaments/${selectedTournamentId}`)
      .then(({ data }) => {
        if (!active) return;
        setTournamentDetail(data);
        const divisions = data?.divisions || [];
        setSelectedDivisionId((prev) =>
          divisions.some((d) => d.id === prev) ? prev : divisions[0]?.id ?? null
        );
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Failed to load tournament details.');
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTournamentId]);

  useEffect(() => {
    if (!selectedDivisionId) return undefined;
    let active = true;
    api
      .get(`/divisions/${selectedDivisionId}`)
      .then(({ data }) => {
        if (!active) return;
        setBracketInfo(null);
        setDivisionDetail(data);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Failed to load division details.');
      })
      .finally(() => {
        if (active) setLoadingDivision(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDivisionId]);

  async function handleQuickKumiteSubmit(e) {
    e.preventDefault();
    if (!quickForm.akaName.trim() || !quickForm.aoName.trim()) {
      setError('Both Aka (Red) and Ao (Blue) competitor names are required.');
      return;
    }

    setLaunchingQuick(true);
    setError('');
    try {
      const { data } = await api.post('/api/tournaments/quick-kumite', {
        akaName: quickForm.akaName.trim(),
        aoName: quickForm.aoName.trim(),
        durationSeconds: Number(quickForm.durationSeconds) || 120,
      });
      setQuickKumiteOpen(false);
      navigate(`/tournaments/kumite/${data.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Unable to start Quick Kumite match.');
    } finally {
      setLaunchingQuick(false);
    }
  }

  async function handleCreateTournament(e) {
    e.preventDefault();
    if (!tournamentForm.name.trim() || !tournamentForm.location.trim()) {
      setError('Tournament name and location are required.');
      return;
    }

    setSavingTournament(true);
    setError('');
    try {
      const { data } = await api.post('/api/tournaments', {
        name: tournamentForm.name.trim(),
        tournamentDate: tournamentForm.tournamentDate,
        location: tournamentForm.location.trim(),
      });
      setCreateTournamentOpen(false);
      setTournamentForm({
        name: '',
        tournamentDate: new Date().toISOString().slice(0, 10),
        location: '',
      });
      await loadTournaments();
      setSelectedTournamentId(data.id);
      setSuccessMessage(`Created tournament "${data.name}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create tournament.');
    } finally {
      setSavingTournament(false);
    }
  }

  function openEditTournamentModal() {
    if (!tournamentDetail) return;
    setError('');
    setEditTournamentForm({
      id: tournamentDetail.id,
      name: tournamentDetail.name,
      tournamentDate: tournamentDetail.tournamentDate,
      location: tournamentDetail.location,
      status: tournamentDetail.status,
    });
    setEditTournamentOpen(true);
  }

  async function handleEditTournament(e) {
    e.preventDefault();
    if (!editTournamentForm.id || !editTournamentForm.name.trim() || !editTournamentForm.location.trim()) {
      setError('Tournament name and location are required.');
      return;
    }

    setSavingEditTournament(true);
    setError('');
    try {
      const { data } = await api.put(`/api/tournaments/${editTournamentForm.id}`, {
        name: editTournamentForm.name.trim(),
        tournamentDate: editTournamentForm.tournamentDate,
        location: editTournamentForm.location.trim(),
        status: editTournamentForm.status,
      });
      setEditTournamentOpen(false);
      await loadTournaments();
      await loadTournamentDetail(editTournamentForm.id);
      setSuccessMessage(`Updated tournament "${data.name}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update tournament.');
    } finally {
      setSavingEditTournament(false);
    }
  }

  async function handleDeleteTournament() {
    if (!confirmDeleteTournament) return;
    const targetId = confirmDeleteTournament.id;
    const targetName = confirmDeleteTournament.name;

    setDeletingTournament(true);
    setError('');
    try {
      await api.delete(`/api/tournaments/${targetId}`);
      setConfirmDeleteTournament(null);
      setDivisionDetail(null);
      setSelectedDivisionId(null);
      setTournamentDetail(null);
      setSelectedTournamentId(null);
      await loadTournaments();
      setSuccessMessage(`Deleted tournament "${targetName}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete tournament.');
    } finally {
      setDeletingTournament(false);
    }
  }

  async function handleTournamentStatusChange(nextStatus) {
    if (!tournamentDetail) return;
    setError('');
    try {
      await api.put(`/api/tournaments/${tournamentDetail.id}`, {
        name: tournamentDetail.name,
        tournamentDate: tournamentDetail.tournamentDate,
        location: tournamentDetail.location,
        status: nextStatus,
      });
      await loadTournaments();
      await loadTournamentDetail(tournamentDetail.id);
      setSuccessMessage(`Tournament status updated to ${nextStatus}.`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update tournament status.');
    }
  }

  async function handleCreateDivision(e) {
    e.preventDefault();
    if (!selectedTournamentId || !divisionForm.name.trim()) {
      setError('Division name is required.');
      return;
    }

    setSavingDivision(true);
    setError('');
    try {
      const { data } = await api.post(`/api/tournaments/${selectedTournamentId}/divisions`, {
        name: divisionForm.name.trim(),
        eventType: divisionForm.eventType,
        gender: divisionForm.gender,
        minAge: divisionForm.minAge ? Number(divisionForm.minAge) : null,
        maxAge: divisionForm.maxAge ? Number(divisionForm.maxAge) : null,
        minWeightKg: divisionForm.minWeightKg ? Number(divisionForm.minWeightKg) : null,
        maxWeightKg: divisionForm.maxWeightKg ? Number(divisionForm.maxWeightKg) : null,
        beltCategory: divisionForm.beltCategory.trim() || null,
      });
      setCreateDivisionOpen(false);
      setDivisionForm({
        name: '',
        eventType: 'Kumite',
        gender: 'Mixed',
        minAge: '',
        maxAge: '',
        minWeightKg: '',
        maxWeightKg: '',
        beltCategory: '',
      });
      await loadTournamentDetail(selectedTournamentId);
      setSelectedDivisionId(data.id);
      setSuccessMessage(`Added division "${data.name}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to add division.');
    } finally {
      setSavingDivision(false);
    }
  }

  function openEditDivisionModal() {
    if (!divisionDetail) return;
    setError('');
    setEditDivisionForm({
      id: divisionDetail.id,
      name: divisionDetail.name,
      eventType: divisionDetail.eventType,
      gender: divisionDetail.gender || 'Mixed',
      minAge: divisionDetail.minAge ?? '',
      maxAge: divisionDetail.maxAge ?? '',
      minWeightKg: divisionDetail.minWeightKg ?? '',
      maxWeightKg: divisionDetail.maxWeightKg ?? '',
      beltCategory: divisionDetail.beltCategory || '',
    });
    setEditDivisionOpen(true);
  }

  async function handleEditDivision(e) {
    e.preventDefault();
    if (!editDivisionForm.id || !editDivisionForm.name.trim()) {
      setError('Division name is required.');
      return;
    }

    setSavingEditDivision(true);
    setError('');
    try {
      const { data } = await api.put(`/api/divisions/${editDivisionForm.id}`, {
        name: editDivisionForm.name.trim(),
        eventType: editDivisionForm.eventType,
        gender: editDivisionForm.gender,
        minAge: editDivisionForm.minAge !== '' ? Number(editDivisionForm.minAge) : null,
        maxAge: editDivisionForm.maxAge !== '' ? Number(editDivisionForm.maxAge) : null,
        minWeightKg: editDivisionForm.minWeightKg !== '' ? Number(editDivisionForm.minWeightKg) : null,
        maxWeightKg: editDivisionForm.maxWeightKg !== '' ? Number(editDivisionForm.maxWeightKg) : null,
        beltCategory: editDivisionForm.beltCategory.trim() || null,
      });
      setEditDivisionOpen(false);
      await loadTournamentDetail(selectedTournamentId);
      await loadDivisionDetail(editDivisionForm.id);
      setSuccessMessage(`Updated division "${data.name}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update division.');
    } finally {
      setSavingEditDivision(false);
    }
  }

  async function handleDeleteDivision() {
    if (!confirmDeleteDivision) return;
    const targetId = confirmDeleteDivision.id;
    const targetName = confirmDeleteDivision.name;

    setDeletingDivision(true);
    setError('');
    try {
      await api.delete(`/api/divisions/${targetId}`);
      setConfirmDeleteDivision(null);
      setDivisionDetail(null);
      setSelectedDivisionId(null);
      await loadTournamentDetail(selectedTournamentId);
      setSuccessMessage(`Deleted division "${targetName}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to delete division.');
    } finally {
      setDeletingDivision(false);
    }
  }

  function openEditEntryModal(entry) {
    setError('');
    setEditEntryForm({
      id: entry.id,
      competitorName: entry.competitorName,
      clubOrDojoName: entry.clubOrDojoName,
      age: entry.age ?? '',
      weightKg: entry.weightKg ?? '',
      gender: entry.gender || 'Male',
      beltName: entry.beltName || '',
      seedNumber: entry.seedNumber ?? '',
    });
    setEditEntryOpen(true);
  }

  async function handleEditEntry(e) {
    e.preventDefault();
    if (!editEntryForm.id || !editEntryForm.competitorName.trim() || !editEntryForm.clubOrDojoName.trim()) {
      setError('Competitor name and Club/Dojo name are required.');
      return;
    }

    setSavingEditEntry(true);
    setError('');
    try {
      await api.put(`/api/entries/${editEntryForm.id}`, {
        competitorName: editEntryForm.competitorName.trim(),
        clubOrDojoName: editEntryForm.clubOrDojoName.trim(),
        age: editEntryForm.age !== '' ? Number(editEntryForm.age) : null,
        weightKg: editEntryForm.weightKg !== '' ? Number(editEntryForm.weightKg) : null,
        gender: editEntryForm.gender || null,
        beltName: editEntryForm.beltName.trim() || null,
        seedNumber: editEntryForm.seedNumber !== '' ? Number(editEntryForm.seedNumber) : null,
      });
      setEditEntryOpen(false);
      await loadDivisionDetail(selectedDivisionId);
      setSuccessMessage('Updated competitor entry.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update competitor entry.');
    } finally {
      setSavingEditEntry(false);
    }
  }

  async function handleDeleteEntry() {
    if (!confirmDeleteEntry) return;
    const targetId = confirmDeleteEntry.id;
    const targetName = confirmDeleteEntry.competitorName;

    setDeletingEntry(true);
    setError('');
    try {
      await api.delete(`/api/entries/${targetId}`);
      setConfirmDeleteEntry(null);
      await loadDivisionDetail(selectedDivisionId);
      await loadTournamentDetail(selectedTournamentId);
      setSuccessMessage(`Removed entry "${targetName}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to remove entry.');
    } finally {
      setDeletingEntry(false);
    }
  }

  async function handleAddEntry(e) {
    e.preventDefault();
    if (!selectedDivisionId) return;

    const payload =
      entryMode === 'student'
        ? {
            studentId: entryForm.studentId,
            seedNumber: entryForm.seedNumber ? Number(entryForm.seedNumber) : null,
          }
        : {
            competitorName: entryForm.competitorName.trim(),
            clubOrDojoName: entryForm.clubOrDojoName.trim(),
            age: entryForm.age ? Number(entryForm.age) : null,
            weightKg: entryForm.weightKg ? Number(entryForm.weightKg) : null,
            gender: entryForm.gender,
            beltName: entryForm.beltName.trim() || null,
            seedNumber: entryForm.seedNumber ? Number(entryForm.seedNumber) : null,
          };

    if (entryMode === 'student' && !entryForm.studentId) {
      setError('Please select a SIMAA student.');
      return;
    }
    if (entryMode === 'guest' && (!payload.competitorName || !payload.clubOrDojoName)) {
      setError('Competitor name and Club/Dojo name are required for guest entries.');
      return;
    }

    setSavingEntry(true);
    setError('');
    try {
      await api.post(`/api/divisions/${selectedDivisionId}/entries`, payload);
      setAddEntryOpen(false);
      setEntryForm({
        studentId: '',
        competitorName: '',
        clubOrDojoName: '',
        age: '',
        weightKg: '',
        gender: 'Male',
        beltName: '',
        seedNumber: '',
      });
      await loadDivisionDetail(selectedDivisionId);
      await loadTournamentDetail(selectedTournamentId);
      setSuccessMessage('Competitor registered in division.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to register competitor.');
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleGenerateBracket() {
    if (!selectedDivisionId) return;
    setGeneratingBracket(true);
    setError('');
    setSuccessMessage('');
    try {
      const { data } = await api.post(`/api/divisions/${selectedDivisionId}/generate-bracket`);
      setBracketInfo(data);
      await loadDivisionDetail(selectedDivisionId);
      await loadTournamentDetail(selectedTournamentId);
      setSuccessMessage(
        data.eventType === 'Kata'
          ? `Generated Kata lineup for ${data.createdCount} competitor(s).`
          : `Generated ${data.createdCount} Round 1 Kumite match(es)${
              data.byeCount > 0 ? ` (${data.byeCount} bye(s) assigned)` : ''
            }.`
      );
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate bracket.');
    } finally {
      setGeneratingBracket(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Quick Launch Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-dojo-brass" />
            <h1 className="text-2xl font-bold text-dojo-text">Tournaments &amp; Live Scoring</h1>
          </div>
          <p className="text-sm text-dojo-muted mt-1">
            Launch ad-hoc bouts or manage divisions, guest entries, brackets, and SignalR ring displays.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canManageTournaments ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setQuickKumiteOpen(true);
                }}
                className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Quick Kumite Match</span>
              </button>

              <Link
                to="/scoreboard/kata"
                className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-sm font-semibold text-dojo-brass hover:bg-dojo-brass/10"
              >
                <Calculator className="w-4 h-4" />
                <span>Quick Kata Calculator</span>
              </Link>

              <button
                type="button"
                onClick={() => {
                  setError('');
                  setCreateTournamentOpen(true);
                }}
                className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-surface border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                <Plus className="w-4 h-4 text-dojo-brass" />
                <span>New Tournament</span>
              </button>
            </>
          ) : (
            <span className="px-3 py-2 rounded-md border border-dojo-border bg-dojo-surface text-xs font-mono text-dojo-muted">
              View Only (ChiefInstructor / Judge can edit)
            </span>
          )}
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

      {/* Main Layout: Tournament List + Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Tournaments List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-dojo-muted">
              Tournaments ({tournaments.length})
            </h2>

            {loading ? (
              <p className="text-sm text-dojo-muted py-4">Loading tournaments...</p>
            ) : tournaments.length === 0 ? (
              <p className="text-sm text-dojo-muted py-4">
                No tournaments yet. Create one or use Quick Kumite / Quick Kata above.
              </p>
            ) : (
              <div className="space-y-2">
                {tournaments.map((t) => {
                  const active = t.id === selectedTournamentId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTournamentId(t.id)}
                      className={[
                        'w-full text-left p-3.5 rounded-md border transition-colors cursor-pointer space-y-1.5',
                        active
                          ? 'bg-dojo-elevated border-dojo-brass'
                          : 'bg-dojo-bg border-dojo-border hover:border-dojo-brass/50',
                      ].join(' ')}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-dojo-text">{t.name}</span>
                        <span
                          className={[
                            'px-2 py-0.5 rounded border text-[11px] font-mono shrink-0',
                            statusBadgeClass(t.status),
                          ].join(' ')}
                        >
                          {t.status}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-dojo-muted">
                        {t.tournamentDate} · {t.location}
                      </p>
                      <p className="text-xs text-dojo-brass font-mono">
                        {t.divisionsCount} division(s)
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Tournament & Division Workspace */}
        <div className="lg:col-span-8 space-y-5">
          {loadingDetail ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              Loading tournament workspace...
            </div>
          ) : !tournamentDetail ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              Select a tournament on the left to manage divisions, entries, and brackets.
            </div>
          ) : (
            <>
              {/* Tournament Summary & Divisions */}
              <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-dojo-border">
                  <div>
                    <h2 className="text-lg font-bold text-dojo-text">{tournamentDetail.name}</h2>
                    <p className="text-xs font-mono text-dojo-muted mt-0.5">
                      {tournamentDetail.tournamentDate} · {tournamentDetail.location}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManageTournaments ? (
                      <>
                        <select
                          aria-label="Tournament status"
                          value={tournamentDetail.status}
                          onChange={(e) => handleTournamentStatusChange(e.target.value)}
                          className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                        >
                          {TOURNAMENT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setCreateDivisionOpen(true);
                          }}
                          className="min-h-11 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-xs font-semibold text-dojo-brass hover:bg-dojo-brass/10 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add Division</span>
                        </button>

                        <button
                          type="button"
                          onClick={openEditTournamentModal}
                          aria-label="Edit tournament"
                          className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-dojo-brass" />
                          <span className="hidden sm:inline">Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setConfirmDeleteTournament(tournamentDetail);
                          }}
                          aria-label="Delete tournament"
                          className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson hover:border-dojo-crimson cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span
                        className={[
                          'px-2.5 py-1 rounded border text-xs font-mono',
                          statusBadgeClass(tournamentDetail.status),
                        ].join(' ')}
                      >
                        {tournamentDetail.status}
                      </span>
                    )}
                  </div>
                </div>

                {tournamentDetail.divisions.length === 0 ? (
                  <p className="text-sm text-dojo-muted">
                    No divisions yet. Add a Kata or Kumite division to begin registering athletes.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {tournamentDetail.divisions.map((d) => {
                      const isSelected = d.id === selectedDivisionId;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSelectedDivisionId(d.id)}
                          className={[
                            'text-left p-3.5 rounded-md border transition-colors cursor-pointer space-y-1',
                            isSelected
                              ? 'bg-dojo-elevated border-dojo-brass'
                              : 'bg-dojo-bg border-dojo-border hover:border-dojo-brass/50',
                          ].join(' ')}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-dojo-text truncate">
                              {d.name}
                            </span>
                            <span
                              className={[
                                'px-2 py-0.5 rounded text-[11px] font-mono border shrink-0',
                                d.eventType === 'Kumite'
                                  ? 'border-wkf-aka/50 bg-wkf-aka/15 text-red-400'
                                  : 'border-dojo-brass/50 bg-dojo-brass/15 text-dojo-brass',
                              ].join(' ')}
                            >
                              {d.eventType}
                            </span>
                          </div>
                          <p className="text-xs font-mono text-dojo-muted">
                            {d.gender}
                            {d.beltCategory ? ` · ${d.beltCategory}` : ''} · {d.entriesCount} entries
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Selected Division Details */}
              {selectedDivisionId && (
                <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-5">
                  {loadingDivision || !divisionDetail ? (
                    <p className="text-sm text-dojo-muted">Loading division...</p>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-dojo-border">
                        <div>
                          <h3 className="text-base font-bold text-dojo-text">
                            {divisionDetail.name}
                          </h3>
                          <p className="text-xs font-mono text-dojo-muted mt-0.5">
                            {divisionDetail.eventType} · {divisionDetail.entries.length} competitor(s)
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canManageTournaments && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setError('');
                                  setAddEntryOpen(true);
                                }}
                                className="min-h-11 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                              >
                                <UserPlus className="w-4 h-4 text-dojo-brass" />
                                <span>Add Entry</span>
                              </button>

                              <button
                                type="button"
                                disabled={generatingBracket}
                                onClick={handleGenerateBracket}
                                className="min-h-11 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-50 text-xs font-semibold text-dojo-text cursor-pointer"
                              >
                                <GitBranch className="w-4 h-4" />
                                <span>
                                  {generatingBracket
                                    ? 'Generating...'
                                    : divisionDetail.eventType === 'Kata'
                                    ? 'Generate Lineup'
                                    : 'Generate Bracket'}
                                </span>
                              </button>
                            </>
                          )}

                          {divisionDetail.eventType === 'Kata' && (
                            <Link
                              to={`/tournaments/kata/${divisionDetail.id}`}
                              className="min-h-11 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-dojo-brass text-dojo-bg text-xs font-bold hover:opacity-90"
                            >
                              <Calculator className="w-4 h-4" />
                              <span>
                                {canManageTournaments
                                  ? 'Open Kata Calculator'
                                  : 'View Kata Leaderboard'}
                              </span>
                            </Link>
                          )}

                          {canManageTournaments && (
                            <>
                              <button
                                type="button"
                                onClick={openEditDivisionModal}
                                aria-label="Edit division"
                                className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-dojo-brass" />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setError('');
                                  setConfirmDeleteDivision(divisionDetail);
                                }}
                                aria-label="Delete division"
                                className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson hover:border-dojo-crimson cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {bracketInfo && bracketInfo.byeCount > 0 && (
                        <div className="p-3 rounded-md border border-dojo-brass/40 bg-dojo-elevated text-xs font-mono text-dojo-brass">
                          Top {bracketInfo.byeCount} seeded competitor(s) received a Round 1 Bye.
                        </div>
                      )}

                      {/* Entries List */}
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-dojo-muted flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          <span>Registered Competitors</span>
                        </h4>
                        {divisionDetail.entries.length === 0 ? (
                          <p className="text-xs text-dojo-muted">
                            No entries yet. Add SIMAA students or guest competitors.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {divisionDetail.entries.map((entry) => (
                              <div
                                key={entry.id}
                                className="p-3 rounded-md bg-dojo-elevated border border-dojo-border flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-dojo-text truncate">
                                    {entry.competitorName}
                                  </p>
                                  <p className="text-xs text-dojo-muted truncate">
                                    {entry.clubOrDojoName}
                                    {entry.beltName ? ` · ${entry.beltName}` : ''}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {canManageTournaments && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => openEditEntryModal(entry)}
                                        aria-label={`Edit ${entry.competitorName}`}
                                        className="w-9 h-9 inline-flex items-center justify-center rounded bg-dojo-bg border border-dojo-border text-dojo-muted hover:text-dojo-brass hover:border-dojo-brass cursor-pointer"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setError('');
                                          setConfirmDeleteEntry(entry);
                                        }}
                                        aria-label={`Delete ${entry.competitorName}`}
                                        className="w-9 h-9 inline-flex items-center justify-center rounded bg-dojo-bg border border-dojo-border text-dojo-crimson hover:border-dojo-crimson cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Kumite Matches */}
                      {divisionDetail.eventType === 'Kumite' && (
                        <div className="space-y-2 pt-2 border-t border-dojo-border">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-dojo-muted">
                            Round 1 Kumite Matches ({divisionDetail.kumiteMatches.length})
                          </h4>
                          {divisionDetail.kumiteMatches.length === 0 ? (
                            <p className="text-xs text-dojo-muted">
                              Click &ldquo;Generate Bracket&rdquo; once at least 2 competitors are added.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {divisionDetail.kumiteMatches.map((m) => (
                                <div
                                  key={m.id}
                                  className="p-3.5 rounded-md bg-dojo-elevated border border-dojo-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2 text-xs font-mono text-dojo-muted">
                                      <span>
                                        R{m.roundNumber} · Match #{m.matchNumber}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded border border-dojo-border bg-dojo-bg text-dojo-brass">
                                        {m.status}
                                      </span>
                                    </div>
                                    <p className="text-sm font-semibold text-dojo-text">
                                      <span className="text-red-400">{m.akaName}</span>
                                      <span className="mx-2 font-mono text-dojo-muted">
                                        {m.akaScore} - {m.aoScore}
                                      </span>
                                      <span className="text-blue-400">{m.aoName}</span>
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {canManageTournaments && (
                                      <Link
                                        to={`/tournaments/kumite/${m.id}`}
                                        className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-xs font-semibold text-dojo-text"
                                      >
                                        <Swords className="w-3.5 h-3.5" />
                                        <span>Score Console</span>
                                      </Link>
                                    )}
                                    <Link
                                      to={`/tournaments/live/${m.id}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-bg border border-dojo-border text-xs font-medium text-dojo-brass hover:border-dojo-brass"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                      <span>Projector</span>
                                    </Link>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Kata Lineup */}
                      {divisionDetail.eventType === 'Kata' && (
                        <div className="space-y-2 pt-2 border-t border-dojo-border">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-dojo-muted">
                            Kata Lineup ({divisionDetail.kataPerformances.length})
                          </h4>
                          {divisionDetail.kataPerformances.length === 0 ? (
                            <p className="text-xs text-dojo-muted">
                              Click &ldquo;Generate Lineup&rdquo; to prepare Kata scoring slots.
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {divisionDetail.kataPerformances.map((k) => (
                                <div
                                  key={k.id}
                                  className="p-3 rounded-md bg-dojo-elevated border border-dojo-border flex items-center justify-between gap-3"
                                >
                                  <div>
                                    <p className="text-sm font-semibold text-dojo-text">
                                      {k.competitorName}
                                    </p>
                                    <p className="text-xs text-dojo-muted">
                                      {k.clubOrDojoName} · Kata: {k.kataName}
                                    </p>
                                  </div>
                                  <div className="text-right font-mono">
                                    <p className="text-sm font-bold text-dojo-brass tabular-nums">
                                      {k.finalScore != null ? Number(k.finalScore).toFixed(1) : '--.-'}
                                    </p>
                                    <p className="text-[11px] text-dojo-muted">
                                      {k.rank ? `Rank #${k.rank}` : k.status}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Quick Kumite Modal */}
      {quickKumiteOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Quick Kumite Match</h3>
              <button
                type="button"
                onClick={() => setQuickKumiteOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleQuickKumiteSubmit} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-red-400">Aka (Red) Name</label>
                <input
                  type="text"
                  value={quickForm.akaName}
                  onChange={(e) => setQuickForm({ ...quickForm, akaName: e.target.value })}
                  placeholder="e.g., Arjun Nair"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-wkf-aka"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-blue-400">Ao (Blue) Name</label>
                <input
                  type="text"
                  value={quickForm.aoName}
                  onChange={(e) => setQuickForm({ ...quickForm, aoName: e.target.value })}
                  placeholder="e.g., Guest Fighter"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-wkf-ao"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Bout Duration</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: '01:30', sec: 90 },
                    { label: '02:00', sec: 120 },
                    { label: '03:00', sec: 180 },
                  ].map((opt) => (
                    <button
                      key={opt.sec}
                      type="button"
                      onClick={() => setQuickForm({ ...quickForm, durationSeconds: opt.sec })}
                      className={[
                        'min-h-11 rounded-md border text-sm font-mono cursor-pointer',
                        quickForm.durationSeconds === opt.sec
                          ? 'bg-dojo-brass/15 border-dojo-brass text-dojo-brass font-bold'
                          : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickKumiteOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={launchingQuick}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {launchingQuick ? 'Starting...' : 'Launch Scoreboard'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Tournament Modal */}
      {createTournamentOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Create Tournament</h3>
              <button
                type="button"
                onClick={() => setCreateTournamentOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTournament} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Tournament Name</label>
                <input
                  type="text"
                  value={tournamentForm.name}
                  onChange={(e) => setTournamentForm({ ...tournamentForm, name: e.target.value })}
                  placeholder="e.g., SIMAA State Open 2026"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Date</label>
                <input
                  type="date"
                  value={tournamentForm.tournamentDate}
                  onChange={(e) =>
                    setTournamentForm({ ...tournamentForm, tournamentDate: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Location / Venue</label>
                <input
                  type="text"
                  value={tournamentForm.location}
                  onChange={(e) =>
                    setTournamentForm({ ...tournamentForm, location: e.target.value })
                  }
                  placeholder="e.g., Pathanamthitta Indoor Stadium"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateTournamentOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTournament}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingTournament ? 'Creating...' : 'Create Tournament'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Division Modal */}
      {createDivisionOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Add Division</h3>
              <button
                type="button"
                onClick={() => setCreateDivisionOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateDivision} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Division Name</label>
                <input
                  type="text"
                  value={divisionForm.name}
                  onChange={(e) => setDivisionForm({ ...divisionForm, name: e.target.value })}
                  placeholder="e.g., U-14 Boys Kumite -45kg"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Event Type</label>
                  <select
                    value={divisionForm.eventType}
                    onChange={(e) =>
                      setDivisionForm({ ...divisionForm, eventType: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    <option value="Kumite">Kumite</option>
                    <option value="Kata">Kata</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Gender</label>
                  <select
                    value={divisionForm.gender}
                    onChange={(e) => setDivisionForm({ ...divisionForm, gender: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    <option value="Mixed">Mixed</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  type="number"
                  placeholder="Min Age"
                  value={divisionForm.minAge}
                  onChange={(e) => setDivisionForm({ ...divisionForm, minAge: e.target.value })}
                  className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                />
                <input
                  type="number"
                  placeholder="Max Age"
                  value={divisionForm.maxAge}
                  onChange={(e) => setDivisionForm({ ...divisionForm, maxAge: e.target.value })}
                  className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                />
                <input
                  type="number"
                  step="0.5"
                  placeholder="Min kg"
                  value={divisionForm.minWeightKg}
                  onChange={(e) =>
                    setDivisionForm({ ...divisionForm, minWeightKg: e.target.value })
                  }
                  className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                />
                <input
                  type="number"
                  step="0.5"
                  placeholder="Max kg"
                  value={divisionForm.maxWeightKg}
                  onChange={(e) =>
                    setDivisionForm({ ...divisionForm, maxWeightKg: e.target.value })
                  }
                  className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                />
              </div>

              <input
                type="text"
                placeholder="Belt Category (optional, e.g. Color Belts)"
                value={divisionForm.beltCategory}
                onChange={(e) =>
                  setDivisionForm({ ...divisionForm, beltCategory: e.target.value })
                }
                className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateDivisionOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDivision}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingDivision ? 'Saving...' : 'Add Division'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Entry Modal (SIMAA Student or Guest Competitor) */}
      {addEntryOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Add Competitor Entry</h3>
              <button
                type="button"
                onClick={() => setAddEntryOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddEntry} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEntryMode('student')}
                  className={[
                    'min-h-11 rounded-md border text-sm font-medium cursor-pointer',
                    entryMode === 'student'
                      ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
                      : 'bg-dojo-bg border-dojo-border text-dojo-muted',
                  ].join(' ')}
                >
                  SIMAA Student
                </button>
                <button
                  type="button"
                  onClick={() => setEntryMode('guest')}
                  className={[
                    'min-h-11 rounded-md border text-sm font-medium cursor-pointer',
                    entryMode === 'guest'
                      ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
                      : 'bg-dojo-bg border-dojo-border text-dojo-muted',
                  ].join(' ')}
                >
                  Guest Competitor
                </button>
              </div>

              {entryMode === 'student' ? (
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Select Student</label>
                  <select
                    value={entryForm.studentId}
                    onChange={(e) => setEntryForm({ ...entryForm, studentId: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                    required
                  >
                    <option value="">-- Choose enrolled student --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.dojoIdCode}) — {s.branchName} · {s.currentBeltName}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="space-y-3">
                  <input
                    type="text"
                    placeholder="Competitor Full Name *"
                    value={entryForm.competitorName}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, competitorName: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Club / Dojo Name *"
                    value={entryForm.clubOrDojoName}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, clubOrDojoName: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                    required
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="number"
                      placeholder="Age"
                      value={entryForm.age}
                      onChange={(e) => setEntryForm({ ...entryForm, age: e.target.value })}
                      className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                    />
                    <input
                      type="number"
                      step="0.5"
                      placeholder="Weight kg"
                      value={entryForm.weightKg}
                      onChange={(e) => setEntryForm({ ...entryForm, weightKg: e.target.value })}
                      className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                    />
                    <select
                      value={entryForm.gender}
                      onChange={(e) => setEntryForm({ ...entryForm, gender: e.target.value })}
                      className="min-h-11 px-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Belt"
                      value={entryForm.beltName}
                      onChange={(e) => setEntryForm({ ...entryForm, beltName: e.target.value })}
                      className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                    />
                  </div>
                </div>
              )}

              <input
                type="number"
                placeholder="Seed # (optional)"
                value={entryForm.seedNumber}
                onChange={(e) => setEntryForm({ ...entryForm, seedNumber: e.target.value })}
                className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddEntryOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEntry}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingEntry ? 'Adding...' : 'Register Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Tournament Modal */}
      {editTournamentOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Edit Tournament</h3>
              <button
                type="button"
                onClick={() => setEditTournamentOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditTournament} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Tournament Name</label>
                <input
                  type="text"
                  value={editTournamentForm.name}
                  onChange={(e) =>
                    setEditTournamentForm({ ...editTournamentForm, name: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Date</label>
                  <input
                    type="date"
                    value={editTournamentForm.tournamentDate}
                    onChange={(e) =>
                      setEditTournamentForm({
                        ...editTournamentForm,
                        tournamentDate: e.target.value,
                      })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Status</label>
                  <select
                    value={editTournamentForm.status}
                    onChange={(e) =>
                      setEditTournamentForm({ ...editTournamentForm, status: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    {TOURNAMENT_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Location / Venue</label>
                <input
                  type="text"
                  value={editTournamentForm.location}
                  onChange={(e) =>
                    setEditTournamentForm({ ...editTournamentForm, location: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTournamentOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditTournament}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingEditTournament ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Tournament Confirmation Modal */}
      {confirmDeleteTournament && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-crimson/60 rounded-lg p-5 space-y-4">
            <h3 className="text-base font-bold text-dojo-text">Delete Tournament?</h3>
            <p className="text-sm text-dojo-muted">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-dojo-text">{confirmDeleteTournament.name}</span>?
              This will permanently remove all its divisions, entries, Kata scores, and Kumite
              matches.
            </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deletingTournament}
                  onClick={() => setConfirmDeleteTournament(null)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingTournament}
                  onClick={handleDeleteTournament}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {deletingTournament ? 'Deleting...' : 'Delete Tournament'}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Edit Division Modal */}
      {editDivisionOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Edit Division</h3>
              <button
                type="button"
                onClick={() => setEditDivisionOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditDivision} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">Division Name</label>
                <input
                  type="text"
                  value={editDivisionForm.name}
                  onChange={(e) =>
                    setEditDivisionForm({ ...editDivisionForm, name: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Event Type</label>
                  <select
                    value={editDivisionForm.eventType}
                    onChange={(e) =>
                      setEditDivisionForm({ ...editDivisionForm, eventType: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    <option value="Kumite">Kumite</option>
                    <option value="Kata">Kata</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-dojo-text">Gender</label>
                  <select
                    value={editDivisionForm.gender}
                    onChange={(e) =>
                      setEditDivisionForm({ ...editDivisionForm, gender: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    <option value="Mixed">Mixed</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Min Age</label>
                  <input
                    type="number"
                    placeholder="Min Age"
                    value={editDivisionForm.minAge}
                    onChange={(e) =>
                      setEditDivisionForm({ ...editDivisionForm, minAge: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Max Age</label>
                  <input
                    type="number"
                    placeholder="Max Age"
                    value={editDivisionForm.maxAge}
                    onChange={(e) =>
                      setEditDivisionForm({ ...editDivisionForm, maxAge: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Min Weight (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Min kg"
                    value={editDivisionForm.minWeightKg}
                    onChange={(e) =>
                      setEditDivisionForm({ ...editDivisionForm, minWeightKg: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Max Weight (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Max kg"
                    value={editDivisionForm.maxWeightKg}
                    onChange={(e) =>
                      setEditDivisionForm({ ...editDivisionForm, maxWeightKg: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-dojo-text">
                  Belt Category (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Color Belts"
                  value={editDivisionForm.beltCategory}
                  onChange={(e) =>
                    setEditDivisionForm({ ...editDivisionForm, beltCategory: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditDivisionOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditDivision}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingEditDivision ? 'Saving...' : 'Save Division'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Division Confirmation Modal */}
      {confirmDeleteDivision && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-crimson/60 rounded-lg p-5 space-y-4">
            <h3 className="text-base font-bold text-dojo-text">Delete Division?</h3>
            <p className="text-sm text-dojo-muted">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-dojo-text">{confirmDeleteDivision.name}</span>?
              This will permanently remove its entries, Kata scores, and Kumite matches.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingDivision}
                onClick={() => setConfirmDeleteDivision(null)}
                className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingDivision}
                onClick={handleDeleteDivision}
                className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
              >
                {deletingDivision ? 'Deleting...' : 'Delete Division'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Entry Modal */}
      {editEntryOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-dojo-text">Edit Competitor Entry</h3>
              <button
                type="button"
                onClick={() => setEditEntryOpen(false)}
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditEntry} className="p-5 space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-dojo-muted">
                  Competitor Name
                </label>
                <input
                  type="text"
                  placeholder="Competitor Full Name *"
                  value={editEntryForm.competitorName}
                  onChange={(e) =>
                    setEditEntryForm({ ...editEntryForm, competitorName: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-dojo-muted">
                  Club / Dojo Name
                </label>
                <input
                  type="text"
                  placeholder="Club / Dojo Name *"
                  value={editEntryForm.clubOrDojoName}
                  onChange={(e) =>
                    setEditEntryForm({ ...editEntryForm, clubOrDojoName: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                  required
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Age</label>
                  <input
                    type="number"
                    placeholder="Age"
                    value={editEntryForm.age}
                    onChange={(e) => setEditEntryForm({ ...editEntryForm, age: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Weight (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Weight kg"
                    value={editEntryForm.weightKg}
                    onChange={(e) =>
                      setEditEntryForm({ ...editEntryForm, weightKg: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Gender</label>
                  <select
                    value={editEntryForm.gender}
                    onChange={(e) =>
                      setEditEntryForm({ ...editEntryForm, gender: e.target.value })
                    }
                    className="w-full min-h-11 px-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-dojo-muted">Belt Rank</label>
                  <input
                    type="text"
                    placeholder="Belt"
                    value={editEntryForm.beltName}
                    onChange={(e) =>
                      setEditEntryForm({ ...editEntryForm, beltName: e.target.value })
                    }
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-dojo-muted">Seed Number</label>
                <input
                  type="number"
                  placeholder="Seed #"
                  value={editEntryForm.seedNumber}
                  onChange={(e) =>
                    setEditEntryForm({ ...editEntryForm, seedNumber: e.target.value })
                  }
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditEntryOpen(false)}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditEntry}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {savingEditEntry ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Entry Confirmation Modal */}
      {confirmDeleteEntry && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-crimson/60 rounded-lg p-5 space-y-4">
            <h3 className="text-base font-bold text-dojo-text">Remove Competitor Entry?</h3>
            <p className="text-sm text-dojo-muted">
              Remove{' '}
              <span className="font-semibold text-dojo-text">
                {confirmDeleteEntry.competitorName}
              </span>{' '}
              from this division?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingEntry}
                onClick={() => setConfirmDeleteEntry(null)}
                className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingEntry}
                onClick={handleDeleteEntry}
                className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
              >
                {deletingEntry ? 'Removing...' : 'Remove Entry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
