import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import api from '../api/axios';
import BeltFeeCalculator from '../components/BeltFeeCalculator';
import { useAuth } from '../hooks/useAuth';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

export default function BeltGradingPage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const instructorBranches = user?.assignedBranches || [];
  const canSelectBranch = isAdmin || instructorBranches.length > 1;

  const [activeTab, setActiveTab] = useState('eligibility');
  const [branches, setBranches] = useState([]);
  const availableBranches = isAdmin ? branches : instructorBranches;

  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Tab 1: Eligibility
  const [eligibilityBranchFilter, setEligibilityBranchFilter] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [eligibilityItems, setEligibilityItems] = useState([]);
  const [loadingEligibility, setLoadingEligibility] = useState(true);

  // Tab 2: Exams & Grading
  const [exams, setExams] = useState([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [createExamOpen, setCreateExamOpen] = useState(false);
  const [examForm, setExamForm] = useState({
    title: '',
    examDate: getTodayDateString(),
    branchId: '',
    examinerName: 'Hanshi Shaju Paul',
  });
  const [examFormError, setExamFormError] = useState('');
  const [creatingExam, setCreatingExam] = useState(false);

  const [selectedExam, setSelectedExam] = useState(null);
  const [examResults, setExamResults] = useState([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [studentsForExam, setStudentsForExam] = useState([]);
  const [evalForm, setEvalForm] = useState({
    studentId: '',
    kihonScore: '20',
    kataScore: '20',
    kumiteScore: '20',
    fitnessScore: '20',
    passed: true,
    remarks: '',
  });
  const [evalError, setEvalError] = useState('');
  const [submittingEval, setSubmittingEval] = useState(false);
  const [downloadingResultId, setDownloadingResultId] = useState(null);

  const [confirmDeleteExam, setConfirmDeleteExam] = useState(null);
  const [deletingExam, setDeletingExam] = useState(false);
  const [confirmDeleteResult, setConfirmDeleteResult] = useState(null);
  const [deletingResult, setDeletingResult] = useState(false);

  // Tab 3: Belt Ranks & Syllabus
  const [beltRanks, setBeltRanks] = useState([]);
  const [loadingBelts, setLoadingBelts] = useState(true);
  const [selectedBelt, setSelectedBelt] = useState(null);
  const [beltForm, setBeltForm] = useState({
    minClassesRequired: 0,
    minMonthsRequired: 0,
    syllabusMarkdown: '',
  });
  const [beltFormError, setBeltFormError] = useState('');
  const [savingBelt, setSavingBelt] = useState(false);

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
        }
      } catch {
        // Non-blocking lookup
      }
    }

    loadBranches();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  useEffect(() => {
    let active = true;

    async function loadEligibility() {
      try {
        const params = {};
        if (canSelectBranch && eligibilityBranchFilter) {
          params.branchId = eligibilityBranchFilter;
        }
        const { data } = await api.get('/api/grading/eligibility', { params });
        if (active) {
          setEligibilityItems(data);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load grading eligibility.'
          );
        }
      } finally {
        if (active) {
          setLoadingEligibility(false);
        }
      }
    }

    loadEligibility();
    return () => {
      active = false;
    };
  }, [canSelectBranch, eligibilityBranchFilter]);

  const fetchExams = useCallback(async () => {
    setLoadingExams(true);
    try {
      const { data } = await api.get('/api/grading/exams');
      setExams(data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to load exam sessions.'
      );
    } finally {
      setLoadingExams(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadExams() {
      try {
        const { data } = await api.get('/api/grading/exams');
        if (active) {
          setExams(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load exam sessions.'
          );
        }
      } finally {
        if (active) {
          setLoadingExams(false);
        }
      }
    }

    loadExams();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadBelts() {
      try {
        const { data } = await api.get('/api/belt-ranks');
        if (active) {
          setBeltRanks(data);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.detail ||
              err.response?.data?.title ||
              'Failed to load belt ranks.'
          );
        }
      } finally {
        if (active) {
          setLoadingBelts(false);
        }
      }
    }

    loadBelts();
    return () => {
      active = false;
    };
  }, []);

  const refreshEligibility = useCallback(async () => {
    try {
      const params = {};
      if (canSelectBranch && eligibilityBranchFilter) {
        params.branchId = eligibilityBranchFilter;
      }
      const { data } = await api.get('/api/grading/eligibility', { params });
      setEligibilityItems(data);
    } catch {
      // Non-blocking refresh
    }
  }, [canSelectBranch, eligibilityBranchFilter]);

  function openCreateExamModal() {
    setExamForm({
      title: '',
      examDate: getTodayDateString(),
      branchId: isAdmin ? '' : availableBranches[0]?.id || user?.branchId || '',
      examinerName: user?.fullName || 'Hanshi Shaju Paul',
    });
    setExamFormError('');
    setCreateExamOpen(true);
  }

  async function handleCreateExam(event) {
    event.preventDefault();
    setExamFormError('');
    setSuccessMessage('');

    if (!examForm.title.trim() || !examForm.examDate || !examForm.examinerName.trim()) {
      setExamFormError('Exam title, exam date, and examiner name are required.');
      return;
    }

    if (!isAdmin && !examForm.branchId) {
      setExamFormError('Please select an assigned branch for this exam.');
      return;
    }

    setCreatingExam(true);
    try {
      await api.post('/api/grading/exams', {
        title: examForm.title.trim(),
        examDate: examForm.examDate,
        branchId: examForm.branchId || null,
        examinerName: examForm.examinerName.trim(),
      });
      setCreateExamOpen(false);
      setSuccessMessage(`Created exam session "${examForm.title.trim()}".`);
      await fetchExams();
    } catch (err) {
      setExamFormError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to create exam session.'
      );
    } finally {
      setCreatingExam(false);
    }
  }

  async function openExamSheet(exam) {
    setSelectedExam(exam);
    setLoadingResults(true);
    setEvalError('');
    setSuccessMessage('');
    setError('');

    try {
      const studentParams = { isActive: true };
      if (exam.branchId) {
        studentParams.branchId = exam.branchId;
      }

      const [resultsRes, studentsRes] = await Promise.all([
        api.get(`/api/grading/exams/${exam.id}/results`),
        api.get('/api/students', { params: studentParams }),
      ]);

      setExamResults(resultsRes.data);
      setStudentsForExam(studentsRes.data);
      setEvalForm((prev) => ({
        ...prev,
        studentId: studentsRes.data[0]?.id || '',
        remarks: '',
      }));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to load grading sheet.'
      );
    } finally {
      setLoadingResults(false);
    }
  }

  async function handleEvaluateStudent(event) {
    event.preventDefault();
    if (!selectedExam) return;

    setEvalError('');
    setSuccessMessage('');

    if (!evalForm.studentId) {
      setEvalError('Please select a student to evaluate.');
      return;
    }

    const kihon = Number(evalForm.kihonScore);
    const kata = Number(evalForm.kataScore);
    const kumite = Number(evalForm.kumiteScore);
    const fitness = Number(evalForm.fitnessScore);

    if (
      [kihon, kata, kumite, fitness].some(
        (score) => Number.isNaN(score) || score < 0 || score > 25
      )
    ) {
      setEvalError('Each score (Kihon, Kata, Kumite, Fitness) must be between 0 and 25.');
      return;
    }

    setSubmittingEval(true);
    try {
      const { data } = await api.post(`/api/grading/exams/${selectedExam.id}/evaluate`, {
        studentId: evalForm.studentId,
        kihonScore: kihon,
        kataScore: kata,
        kumiteScore: kumite,
        fitnessScore: fitness,
        passed: evalForm.passed,
        remarks: evalForm.remarks.trim() || null,
      });

      const [resultsRes] = await Promise.all([
        api.get(`/api/grading/exams/${selectedExam.id}/results`),
        refreshEligibility(),
      ]);
      setExamResults(resultsRes.data);

      setSuccessMessage(
        data.passed && data.certificateNumber
          ? `Promoted ${data.studentName} to ${data.targetBeltName} (${data.certificateNumber}).`
          : `Saved evaluation for ${data.studentName}.`
      );
    } catch (err) {
      setEvalError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to save evaluation.'
      );
    } finally {
      setSubmittingEval(false);
    }
  }

  async function handleDownloadCertificate(result) {
    setDownloadingResultId(result.id);
    setError('');
    try {
      const response = await api.get(`/api/grading/results/${result.id}/certificate`, {
        responseType: 'blob',
      });
      const blobUrl = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `${result.certificateNumber || 'SIMAA-Certificate'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to download PDF certificate.'
      );
    } finally {
      setDownloadingResultId(null);
    }
  }

  async function handleDeleteExam() {
    if (!confirmDeleteExam) return;
    setDeletingExam(true);
    setError('');
    setSuccessMessage('');

    try {
      await api.delete(`/api/grading/exams/${confirmDeleteExam.id}`);
      const deletedTitle = confirmDeleteExam.title;
      setConfirmDeleteExam(null);
      if (selectedExam?.id === confirmDeleteExam.id) {
        setSelectedExam(null);
        setExamResults([]);
      }
      await Promise.all([fetchExams(), refreshEligibility()]);
      setSuccessMessage(`Deleted exam "${deletedTitle}" and all associated certificates.`);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to delete exam.'
      );
    } finally {
      setDeletingExam(false);
    }
  }

  async function handleDeleteResult() {
    if (!confirmDeleteResult || !selectedExam) return;
    setDeletingResult(true);
    setError('');
    setSuccessMessage('');

    try {
      await api.delete(`/api/grading/results/${confirmDeleteResult.id}`);
      const deletedName = confirmDeleteResult.studentName;
      setConfirmDeleteResult(null);
      const [resultsRes] = await Promise.all([
        api.get(`/api/grading/exams/${selectedExam.id}/results`),
        refreshEligibility(),
      ]);
      setExamResults(resultsRes.data);
      setSuccessMessage(`Deleted grading result for ${deletedName}.`);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to delete grading result.'
      );
    } finally {
      setDeletingResult(false);
    }
  }

  function openBeltModal(belt) {
    setSelectedBelt(belt);
    setBeltForm({
      minClassesRequired: belt.minClassesRequired,
      minMonthsRequired: belt.minMonthsRequired,
      syllabusMarkdown: belt.syllabusMarkdown || '',
    });
    setBeltFormError('');
  }

  async function handleSaveBelt(event) {
    event.preventDefault();
    if (!selectedBelt || !isAdmin) return;

    setBeltFormError('');
    setSuccessMessage('');
    setSavingBelt(true);

    try {
      const { data } = await api.put(`/api/belt-ranks/${selectedBelt.id}`, {
        minClassesRequired: Number(beltForm.minClassesRequired),
        minMonthsRequired: Number(beltForm.minMonthsRequired),
        syllabusMarkdown: beltForm.syllabusMarkdown.trim() || null,
      });

      setBeltRanks((prev) => prev.map((b) => (b.id === data.id ? data : b)));
      setSelectedBelt(null);
      setSuccessMessage(`Updated requirements and syllabus for ${data.name}.`);
      await refreshEligibility();
    } catch (err) {
      setBeltFormError(
        err.response?.data?.detail ||
          err.response?.data?.title ||
          'Failed to update belt rank.'
      );
    } finally {
      setSavingBelt(false);
    }
  }

  const visibleEligibility = eligibleOnly
    ? eligibilityItems.filter((item) => item.isEligible)
    : eligibilityItems;

  const evalTotal =
    (Number(evalForm.kihonScore) || 0) +
    (Number(evalForm.kataScore) || 0) +
    (Number(evalForm.kumiteScore) || 0) +
    (Number(evalForm.fitnessScore) || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-dojo-brass">
          <Award className="w-5 h-5 shrink-0" />
          <h2 className="text-xl font-bold text-dojo-text">Belt Grading &amp; Syllabus</h2>
        </div>
        <p className="text-sm text-dojo-muted">
          Track student exam eligibility, score digital grading sheets, and issue SIMAA certificates.
        </p>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 border-b border-dojo-border pb-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('eligibility');
            setError('');
          }}
          className={[
            'min-h-11 px-2.5 sm:px-4 rounded-md text-xs sm:text-sm font-medium border transition-colors cursor-pointer text-center',
            activeTab === 'eligibility'
              ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
              : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
          ].join(' ')}
        >
          <span className="sm:hidden">Eligibility</span>
          <span className="hidden sm:inline">Eligibility Tracker</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('exams');
            setError('');
          }}
          className={[
            'min-h-11 px-2.5 sm:px-4 rounded-md text-xs sm:text-sm font-medium border transition-colors cursor-pointer text-center',
            activeTab === 'exams'
              ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
              : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
          ].join(' ')}
        >
          <span className="sm:hidden">Exams &amp; Grading</span>
          <span className="hidden sm:inline">Exam Sessions &amp; Grading</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('syllabus');
            setError('');
          }}
          className={[
            'min-h-11 px-2.5 sm:px-4 rounded-md text-xs sm:text-sm font-medium border transition-colors cursor-pointer text-center',
            activeTab === 'syllabus'
              ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
              : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
          ].join(' ')}
        >
          <span className="sm:hidden">Belts &amp; Syllabus</span>
          <span className="hidden sm:inline">Belt Ranks &amp; Syllabus</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('calculator');
            setError('');
          }}
          className={[
            'min-h-11 px-2.5 sm:px-4 rounded-md text-xs sm:text-sm font-medium border transition-colors cursor-pointer text-center',
            activeTab === 'calculator'
              ? 'bg-dojo-elevated border-dojo-brass text-dojo-brass'
              : 'bg-dojo-surface border-dojo-border text-dojo-muted hover:text-dojo-text',
          ].join(' ')}
        >
          Fee Calculator
        </button>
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

      {/* TAB 1: ELIGIBILITY TRACKER */}
      {activeTab === 'eligibility' && (
        <div className="space-y-4">
          <div className="bg-dojo-surface border border-dojo-border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center gap-3">
            {canSelectBranch && (
              <select
                aria-label="Filter eligibility by branch"
                value={eligibilityBranchFilter}
                onChange={(e) => {
                  setLoadingEligibility(true);
                  setEligibilityBranchFilter(e.target.value);
                }}
                className="min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass sm:w-64"
              >
                <option value="">All Branches</option>
                {availableBranches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            )}

            <label className="min-h-11 px-3 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text cursor-pointer select-none">
              <input
                type="checkbox"
                checked={eligibleOnly}
                onChange={(e) => setEligibleOnly(e.target.checked)}
                className="accent-dojo-brass w-4 h-4"
              />
              <span>Eligible Only</span>
            </label>
          </div>

          {loadingEligibility ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              Calculating student eligibility...
            </div>
          ) : visibleEligibility.length === 0 ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              No students match the selected eligibility filter.
            </div>
          ) : (
            <>
              <div className="hidden lg:block bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-dojo-border bg-dojo-elevated text-xs font-mono uppercase tracking-wider text-dojo-muted">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Branch</th>
                      <th className="py-3 px-4">Belt Progression</th>
                      <th className="py-3 px-4">Classes</th>
                      <th className="py-3 px-4">Tenure</th>
                      <th className="py-3 px-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dojo-border text-sm">
                    {visibleEligibility.map((item) => (
                      <tr key={item.studentId} className="hover:bg-dojo-elevated/50 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-dojo-text">{item.fullName}</p>
                          <p className="text-xs font-mono text-dojo-brass">{item.dojoIdCode}</p>
                        </td>
                        <td className="py-3 px-4 text-dojo-muted">{item.branchName}</td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-dojo-text">
                              <span
                                className="w-2.5 h-2.5 rounded-sm border border-dojo-border shrink-0"
                                style={{ backgroundColor: item.currentBeltColorHex }}
                              />
                              <span>{item.currentBeltName}</span>
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-dojo-brass" />
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-dojo-brass/40 bg-dojo-elevated text-dojo-brass">
                              <span
                                className="w-2.5 h-2.5 rounded-sm border border-dojo-border shrink-0"
                                style={{ backgroundColor: item.nextBeltColorHex }}
                              />
                              <span>{item.nextBeltName}</span>
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-dojo-text">
                          {item.classesAttended} / {item.minClassesRequired}
                        </td>
                        <td className="py-3 px-4 font-mono text-dojo-text">
                          {item.monthsCompleted} / {item.minMonthsRequired} mo
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span
                            className={[
                              'inline-flex items-center px-2.5 py-0.5 rounded border text-xs font-mono',
                              item.isEligible
                                ? 'border-dojo-brass/60 bg-dojo-elevated text-dojo-brass'
                                : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                            ].join(' ')}
                          >
                            {item.isEligible ? 'Eligible' : 'In Progress'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:hidden space-y-3">
                {visibleEligibility.map((item) => (
                  <div
                    key={item.studentId}
                    className="bg-dojo-surface border border-dojo-border rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono text-dojo-brass">{item.dojoIdCode}</p>
                        <h3 className="text-base font-semibold text-dojo-text">{item.fullName}</h3>
                        <p className="text-xs text-dojo-muted">{item.branchName}</p>
                      </div>
                      <span
                        className={[
                          'inline-flex items-center px-2 py-0.5 rounded border text-xs font-mono shrink-0',
                          item.isEligible
                            ? 'border-dojo-brass/60 bg-dojo-elevated text-dojo-brass'
                            : 'border-dojo-border bg-dojo-bg text-dojo-muted',
                        ].join(' ')}
                      >
                        {item.isEligible ? 'Eligible' : 'In Progress'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-dojo-text">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-dojo-border"
                          style={{ backgroundColor: item.currentBeltColorHex }}
                        />
                        <span>{item.currentBeltName}</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-dojo-brass" />
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-dojo-brass/40 bg-dojo-elevated text-dojo-brass">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-dojo-border"
                          style={{ backgroundColor: item.nextBeltColorHex }}
                        />
                        <span>{item.nextBeltName}</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-dojo-border text-xs">
                      <div className="bg-dojo-elevated border border-dojo-border rounded p-2">
                        <p className="text-dojo-muted">Classes</p>
                        <p className="font-mono text-sm text-dojo-text mt-0.5">
                          {item.classesAttended} / {item.minClassesRequired}
                        </p>
                      </div>
                      <div className="bg-dojo-elevated border border-dojo-border rounded p-2">
                        <p className="text-dojo-muted">Tenure</p>
                        <p className="font-mono text-sm text-dojo-text mt-0.5">
                          {item.monthsCompleted} / {item.minMonthsRequired} mo
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: EXAM SESSIONS & GRADING */}
      {activeTab === 'exams' && !selectedExam && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-dojo-muted">
              Select an exam session to score candidates or download certificates.
            </p>
            <button
              type="button"
              onClick={openCreateExamModal}
              className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create Exam</span>
            </button>
          </div>

          {loadingExams ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              Loading exam sessions...
            </div>
          ) : exams.length === 0 ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center space-y-3">
              <p className="text-sm text-dojo-muted">No belt grading exams scheduled yet.</p>
              <button
                type="button"
                onClick={openCreateExamModal}
                className="min-h-11 px-4 inline-flex items-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Exam</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {exams.map((exam) => (
                <div
                  key={exam.id}
                  className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-semibold text-dojo-text">{exam.title}</h3>
                      <span className="px-2 py-0.5 rounded border border-dojo-brass/40 bg-dojo-elevated text-xs font-mono text-dojo-brass shrink-0">
                        {exam.examDate}
                      </span>
                    </div>
                    <p className="text-xs text-dojo-muted">
                      Scope: <span className="text-dojo-text">{exam.branchName || 'Academy-Wide'}</span>
                    </p>
                    <p className="text-xs text-dojo-muted">
                      Examiner: <span className="text-dojo-text">{exam.examinerName}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openExamSheet(exam)}
                      className="flex-1 min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <ClipboardCheck className="w-4 h-4 text-dojo-brass" />
                        <span>Open Grading Sheet</span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-dojo-brass" />
                    </button>
                    {(isAdmin || exam.branchId) && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteExam(exam)}
                        aria-label={`Delete ${exam.title}`}
                        className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson hover:border-dojo-crimson cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2 (DRILLDOWN): DIGITAL GRADING SHEET */}
      {activeTab === 'exams' && selectedExam && (
        <div className="space-y-6">
          <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedExam(null);
                  setEvalError('');
                }}
                className="min-h-11 px-3 -ml-3 inline-flex items-center gap-2 rounded-md text-sm font-medium text-dojo-brass hover:bg-dojo-elevated cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Exams</span>
              </button>
              <h3 className="text-lg font-bold text-dojo-text">{selectedExam.title}</h3>
              <p className="text-xs text-dojo-muted">
                Date: <span className="font-mono text-dojo-text">{selectedExam.examDate}</span> |{' '}
                Scope: <span className="text-dojo-text">{selectedExam.branchName || 'Academy-Wide'}</span> |{' '}
                Examiner: <span className="text-dojo-text">{selectedExam.examinerName}</span>
              </p>
            </div>
          </div>

          {/* Evaluate Candidate Form */}
          <form
            onSubmit={handleEvaluateStudent}
            className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4"
            noValidate
          >
            <h4 className="text-base font-semibold text-dojo-text">
              Digital Grading Sheet
            </h4>

            {evalError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
              >
                <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                <span>{evalError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="eval-student" className="block text-sm font-medium text-dojo-text">
                  Candidate Student
                </label>
                <select
                  id="eval-student"
                  value={evalForm.studentId}
                  onChange={(e) => setEvalForm({ ...evalForm, studentId: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                >
                  {studentsForExam.length === 0 ? (
                    <option value="">No active students available</option>
                  ) : (
                    studentsForExam.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.fullName} ({student.dojoIdCode}) — {student.currentBeltName}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {[
                { key: 'kihonScore', label: 'Kihon (0–25)' },
                { key: 'kataScore', label: 'Kata (0–25)' },
                { key: 'kumiteScore', label: 'Kumite (0–25)' },
                { key: 'fitnessScore', label: 'Fitness (0–25)' },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <label htmlFor={`eval-${key}`} className="block text-sm font-medium text-dojo-text">
                    {label}
                  </label>
                  <input
                    id={`eval-${key}`}
                    type="number"
                    min="0"
                    max="25"
                    step="0.5"
                    value={evalForm[key]}
                    onChange={(e) => setEvalForm({ ...evalForm, [key]: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div className="text-sm text-dojo-muted">
                Total Score:{' '}
                <span className="font-mono text-base font-bold text-dojo-brass">
                  {evalTotal} / 100
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:w-64 w-full">
                <button
                  type="button"
                  onClick={() => setEvalForm({ ...evalForm, passed: true })}
                  className={[
                    'min-h-11 px-4 rounded-md text-sm font-semibold border cursor-pointer',
                    evalForm.passed
                      ? 'bg-dojo-brass/15 border-dojo-brass text-dojo-brass'
                      : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                  ].join(' ')}
                >
                  Pass
                </button>
                <button
                  type="button"
                  onClick={() => setEvalForm({ ...evalForm, passed: false })}
                  className={[
                    'min-h-11 px-4 rounded-md text-sm font-semibold border cursor-pointer',
                    !evalForm.passed
                      ? 'bg-dojo-crimson border-dojo-crimson text-dojo-text'
                      : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                  ].join(' ')}
                >
                  Fail
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="eval-remarks" className="block text-sm font-medium text-dojo-text">
                Examiner Remarks (Optional)
              </label>
              <input
                id="eval-remarks"
                type="text"
                value={evalForm.remarks}
                onChange={(e) => setEvalForm({ ...evalForm, remarks: e.target.value })}
                placeholder="e.g., Strong stance and crisp kihon"
                className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submittingEval || studentsForExam.length === 0}
                className="min-h-11 px-5 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
              >
                {submittingEval ? 'Saving...' : 'Submit Evaluation'}
              </button>
            </div>
          </form>

          {/* Results List */}
          <div className="space-y-3">
            <h4 className="text-base font-semibold text-dojo-text">
              Evaluated Results ({examResults.length})
            </h4>

            {loadingResults ? (
              <div className="bg-dojo-surface border border-dojo-border rounded-lg p-6 text-center text-sm text-dojo-muted">
                Loading exam results...
              </div>
            ) : examResults.length === 0 ? (
              <div className="bg-dojo-surface border border-dojo-border rounded-lg p-6 text-center text-sm text-dojo-muted">
                No candidates evaluated in this exam yet.
              </div>
            ) : (
              <div className="space-y-3">
                {examResults.map((result) => (
                  <div
                    key={result.id}
                    className="bg-dojo-surface border border-dojo-border rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono text-dojo-brass">
                          {result.dojoIdCode}
                        </span>
                        <span
                          className={[
                            'px-2 py-0.5 rounded border text-xs font-mono',
                            result.passed
                              ? 'border-dojo-brass/60 bg-dojo-elevated text-dojo-brass'
                              : 'border-dojo-crimson bg-dojo-crimson/10 text-dojo-crimson',
                          ].join(' ')}
                        >
                          {result.passed ? 'Passed' : 'Failed'}
                        </span>
                        {result.certificateNumber && (
                          <span className="text-xs font-mono text-dojo-text">
                            {result.certificateNumber}
                          </span>
                        )}
                      </div>

                      <h5 className="text-base font-semibold text-dojo-text">
                        {result.studentName}
                      </h5>

                      <p className="text-xs text-dojo-muted">
                        {result.fromBeltName} →{' '}
                        <span className="text-dojo-brass font-medium">{result.targetBeltName}</span>
                        {' | '}
                        <span className="font-mono text-dojo-text">
                          Kihon {result.kihonScore} · Kata {result.kataScore} · Kumite{' '}
                          {result.kumiteScore} · Fitness {result.fitnessScore} (Total{' '}
                          {result.totalScore}/100)
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {result.passed && result.certificateNumber && (
                        <button
                          type="button"
                          disabled={downloadingResultId === result.id}
                          onClick={() => handleDownloadCertificate(result)}
                          className="min-h-11 px-4 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-elevated border border-dojo-brass/60 text-sm font-medium text-dojo-brass hover:bg-dojo-brass/10 disabled:opacity-50 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>
                            {downloadingResultId === result.id ? 'Downloading...' : 'Download PDF'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteResult(result)}
                        aria-label={`Delete result for ${result.studentName}`}
                        className="min-h-11 min-w-11 px-3 inline-flex items-center justify-center rounded-md bg-dojo-elevated border border-dojo-border text-dojo-crimson hover:border-dojo-crimson cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BELT RANKS & SYLLABUS */}
      {activeTab === 'syllabus' && (
        <div className="space-y-4">
          {loadingBelts ? (
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-8 text-center text-sm text-dojo-muted">
              Loading belt hierarchy...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {beltRanks.map((belt) => (
                <div
                  key={belt.id}
                  className="bg-dojo-surface border border-dojo-border rounded-lg p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-4 h-11 rounded-sm border border-dojo-border shrink-0"
                      style={{ backgroundColor: belt.colorHex }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-dojo-muted">
                          #{belt.orderIndex}
                        </span>
                        <h3 className="text-base font-semibold text-dojo-text truncate">
                          {belt.name}
                        </h3>
                      </div>
                      <p className="text-xs font-mono text-dojo-brass mt-0.5">
                        {belt.minMonthsRequired} mo · {belt.minClassesRequired} classes
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openBeltModal(belt)}
                    className="min-h-11 px-3 inline-flex items-center gap-1.5 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass cursor-pointer shrink-0"
                  >
                    <BookOpen className="w-4 h-4 text-dojo-brass" />
                    <span>{isAdmin ? 'View / Edit' : 'Syllabus'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BELT TEST FEE CALCULATOR */}
      {activeTab === 'calculator' && <BeltFeeCalculator />}

      {/* Create Exam Modal */}
      {createExamOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-exam-title"
        >
          <div className="w-full max-w-lg bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <h3 id="create-exam-title" className="text-base font-semibold text-dojo-text">
                Create Belt Grading Exam
              </h3>
              <button
                type="button"
                onClick={() => !creatingExam && setCreateExamOpen(false)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExam} className="p-5 space-y-4" noValidate>
              {examFormError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                >
                  <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                  <span>{examFormError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="exam-title" className="block text-sm font-medium text-dojo-text">
                  Exam Title
                </label>
                <input
                  id="exam-title"
                  type="text"
                  maxLength={150}
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  placeholder="e.g., Winter Kyu Grading 2026"
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="exam-date" className="block text-sm font-medium text-dojo-text">
                  Exam Date
                </label>
                <input
                  id="exam-date"
                  type="date"
                  value={examForm.examDate}
                  onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              {(isAdmin || canSelectBranch) && (
                <div className="space-y-1.5">
                  <label htmlFor="exam-branch" className="block text-sm font-medium text-dojo-text">
                    Branch Scope
                  </label>
                  <select
                    id="exam-branch"
                    value={examForm.branchId}
                    onChange={(e) => setExamForm({ ...examForm, branchId: e.target.value })}
                    className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  >
                    {isAdmin && <option value="">Academy-Wide (All Branches)</option>}
                    {availableBranches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="exam-examiner" className="block text-sm font-medium text-dojo-text">
                  Examiner Name
                </label>
                <input
                  id="exam-examiner"
                  type="text"
                  maxLength={120}
                  value={examForm.examinerName}
                  onChange={(e) => setExamForm({ ...examForm, examinerName: e.target.value })}
                  className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                <button
                  type="button"
                  onClick={() => setCreateExamOpen(false)}
                  disabled={creatingExam}
                  className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingExam}
                  className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                >
                  {creatingExam ? 'Creating...' : 'Create Exam'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Belt Syllabus View / Edit Modal */}
      {selectedBelt && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="belt-syllabus-title"
        >
          <div className="w-full max-w-xl bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-dojo-border flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-3.5 h-6 rounded-sm border border-dojo-border shrink-0"
                  style={{ backgroundColor: selectedBelt.colorHex }}
                />
                <h3 id="belt-syllabus-title" className="text-base font-semibold text-dojo-text">
                  {selectedBelt.name} — Syllabus &amp; Requirements
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !savingBelt && setSelectedBelt(null)}
                aria-label="Close modal"
                className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isAdmin ? (
              <form onSubmit={handleSaveBelt} className="p-5 space-y-4">
                {beltFormError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
                  >
                    <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
                    <span>{beltFormError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="belt-min-months" className="block text-sm font-medium text-dojo-text">
                      Min Months Required
                    </label>
                    <input
                      id="belt-min-months"
                      type="number"
                      min="0"
                      max="120"
                      value={beltForm.minMonthsRequired}
                      onChange={(e) =>
                        setBeltForm({ ...beltForm, minMonthsRequired: e.target.value })
                      }
                      className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="belt-min-classes" className="block text-sm font-medium text-dojo-text">
                      Min Classes Required
                    </label>
                    <input
                      id="belt-min-classes"
                      type="number"
                      min="0"
                      max="1000"
                      value={beltForm.minClassesRequired}
                      onChange={(e) =>
                        setBeltForm({ ...beltForm, minClassesRequired: e.target.value })
                      }
                      className="w-full min-h-11 px-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-mono text-dojo-text focus:outline-none focus:border-dojo-brass"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="belt-syllabus" className="block text-sm font-medium text-dojo-text">
                    Syllabus (Kihon, Kata &amp; Kumite)
                  </label>
                  <textarea
                    id="belt-syllabus"
                    rows={8}
                    value={beltForm.syllabusMarkdown}
                    onChange={(e) =>
                      setBeltForm({ ...beltForm, syllabusMarkdown: e.target.value })
                    }
                    placeholder="Enter Kihon techniques, required Kata, and Kumite expectations..."
                    className="w-full p-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
                  <button
                    type="button"
                    onClick={() => setSelectedBelt(null)}
                    disabled={savingBelt}
                    className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingBelt}
                    className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
                  >
                    {savingBelt ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-5 space-y-4">
                <div className="flex items-center gap-4 text-xs font-mono text-dojo-brass">
                  <span>Min Months: {selectedBelt.minMonthsRequired}</span>
                  <span>Min Classes: {selectedBelt.minClassesRequired}</span>
                </div>
                <div className="p-4 rounded-md bg-dojo-bg border border-dojo-border text-sm text-dojo-text whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto">
                  {selectedBelt.syllabusMarkdown || 'No syllabus details added yet.'}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedBelt(null)}
                    className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Delete Exam Confirmation Modal */}
      {confirmDeleteExam && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-exam-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
            <h3 id="delete-exam-title" className="text-base font-semibold text-dojo-text">
              Delete Belt Exam
            </h3>
            <p className="text-sm text-dojo-muted">
              Are you sure you want to delete{' '}
              <span className="text-dojo-text font-semibold">{confirmDeleteExam.title}</span>?
              All grading results and certificates issued under this exam will also be deleted, and any promoted belts from this exam will be reverted.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
              <button
                type="button"
                onClick={() => setConfirmDeleteExam(null)}
                disabled={deletingExam}
                className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteExam}
                disabled={deletingExam}
                className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
              >
                {deletingExam ? 'Deleting...' : 'Delete Exam'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Result / Certificate Confirmation Modal */}
      {confirmDeleteResult && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-result-title"
        >
          <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
            <h3 id="delete-result-title" className="text-base font-semibold text-dojo-text">
              Delete Grading Result
            </h3>
            <p className="text-sm text-dojo-muted">
              Delete the grading record
              {confirmDeleteResult.certificateNumber && (
                <>
                  {' '}
                  and certificate{' '}
                  <span className="font-mono text-dojo-brass">
                    {confirmDeleteResult.certificateNumber}
                  </span>
                </>
              )}{' '}
              for <span className="text-dojo-text font-semibold">{confirmDeleteResult.studentName}</span>?
              {confirmDeleteResult.passed && ' Their promoted belt rank will be reverted.'}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
              <button
                type="button"
                onClick={() => setConfirmDeleteResult(null)}
                disabled={deletingResult}
                className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteResult}
                disabled={deletingResult}
                className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 text-sm font-semibold text-dojo-text cursor-pointer"
              >
                {deletingResult ? 'Deleting...' : 'Delete Result'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
