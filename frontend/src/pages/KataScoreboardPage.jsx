import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  LogIn,
  RotateCcw,
  Swords,
  X,
} from 'lucide-react';
import api from '../api/axios';
import { createTournamentHubConnection } from '../api/signalr';
import { useAuth } from '../hooks/useAuth';

const EMPTY_SCORES = ['', '', '', '', ''];
const TOURNAMENT_EDITOR_ROLES = ['ChiefInstructor', 'Judge'];
const RING_CIRCUMFERENCE = 553; // 2 * pi * 88

function isCompleteScoreString(val) {
  return /^\d\.\d$/.test(val) || val === '10.0';
}

function parseScoreNumber(val) {
  if (!isCompleteScoreString(val)) return null;
  const num = Number(val);
  if (Number.isNaN(num) || num < 0 || num > 10.0) return null;
  return Math.round(num * 10) / 10;
}

export default function KataScoreboardPage({ standalone = false }) {
  const { divisionId } = useParams();
  const { user } = useAuth();
  const isStandalone = standalone || !divisionId;
  const canScoreDivision = isStandalone || (user && TOURNAMENT_EDITOR_ROLES.includes(user.role));

  const [division, setDivision] = useState(null);
  const [performances, setPerformances] = useState([]);
  const [selectedPerfId, setSelectedPerfId] = useState('');
  const [competitorName, setCompetitorName] = useState('');
  const [kataName, setKataName] = useState('');

  const [scores, setScores] = useState(EMPTY_SCORES);
  const [stageOpen, setStageOpen] = useState(false);
  const [stageResult, setStageResult] = useState(null);
  const [resetArmed, setResetArmed] = useState(false);

  const [loading, setLoading] = useState(!isStandalone);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [syncStatus, setSyncStatus] = useState(isStandalone ? 'Local Mode' : 'Connecting...');

  const inputRefs = useRef([]);
  const resetTimerRef = useRef(null);
  const autoSubmitTimerRef = useRef(null);

  const clearAutoSubmitTimer = useCallback(() => {
    if (autoSubmitTimerRef.current) {
      clearTimeout(autoSubmitTimerRef.current);
      autoSubmitTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(resetTimerRef.current);
      clearAutoSubmitTimer();
    };
  }, [clearAutoSubmitTimer]);

  const applyDivisionData = useCallback((data) => {
    setDivision(data);
    const list = Array.isArray(data?.kataPerformances) ? data.kataPerformances : [];
    setPerformances(list);
    if (list.length > 0) {
      setSelectedPerfId((prev) => {
        if (prev && list.some((p) => String(p.id) === String(prev))) return prev;
        const nextPending = list.find((p) => p.status !== 'Completed') || list[0];
        return String(nextPending.id);
      });
    }
  }, []);

  const fetchDivisionState = useCallback(async () => {
    if (isStandalone || !divisionId) return;
    try {
      const { data } = await api.get(`/api/divisions/${divisionId}`);
      applyDivisionData(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load Kata division.');
    } finally {
      setLoading(false);
    }
  }, [isStandalone, divisionId, applyDivisionData]);

  useEffect(() => {
    if (isStandalone || !divisionId) return undefined;
    let active = true;
    api
      .get(`/api/divisions/${divisionId}`)
      .then(({ data }) => {
        if (active) applyDivisionData(data);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Failed to load Kata division.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isStandalone, divisionId, applyDivisionData]);

  // SignalR subscription for live KataLeaderboardUpdated events.
  useEffect(() => {
    if (isStandalone || !divisionId) return undefined;

    let active = true;
    const connection = createTournamentHubConnection();

    connection.on('KataLeaderboardUpdated', (updatedLeaderboard) => {
      if (!active || !Array.isArray(updatedLeaderboard)) return;
      setPerformances((prev) => {
        const maxTs = (list) =>
          Array.isArray(list)
            ? list.reduce((max, item) => {
                const ts = item?.updatedAt ? new Date(item.updatedAt).getTime() : 0;
                return ts > max ? ts : max;
              }, 0)
            : 0;
        const incomingTs = maxTs(updatedLeaderboard);
        const currentTs = maxTs(prev);
        if (currentTs && incomingTs && incomingTs < currentTs) {
          return prev;
        }
        return updatedLeaderboard;
      });
    });

    connection.onreconnecting(() => {
      if (active) setSyncStatus('Reconnecting');
    });

    connection.onreconnected(async () => {
      if (!active) return;
      setSyncStatus('Live');
      try {
        await connection.invoke('JoinDivisionGroup', Number(divisionId));
        await fetchDivisionState();
      } catch {
        // Ignore transient reconnect error.
      }
    });

    connection.onclose(() => {
      if (active) setSyncStatus('Offline');
    });

    connection
      .start()
      .then(async () => {
        if (!active) return;
        await connection.invoke('JoinDivisionGroup', Number(divisionId));
        setSyncStatus('Live');
      })
      .catch(() => {
        if (active) setSyncStatus('Offline');
      });

    return () => {
      active = false;
      if (connection.state === 'Connected') {
        connection.invoke('LeaveDivisionGroup', Number(divisionId)).catch(() => {});
      }
      connection.stop().catch(() => {});
    };
  }, [isStandalone, divisionId, fetchDivisionState]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setStageOpen(false);
        if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      clearTimeout(resetTimerRef.current);
    };
  }, []);

  function computeFromScores(scoreArray) {
    const parsed = scoreArray.map(parseScoreNumber);
    const validCount = parsed.filter((s) => s !== null).length;
    if (validCount !== 5) {
      return {
        parsed,
        validCount,
        ready: false,
        minIdx: -1,
        maxIdx: -1,
        droppedLow: null,
        droppedHigh: null,
        finalScore: null,
        technicalScore: null,
        athleticScore: null,
      };
    }

    let minIdx = 0;
    let maxIdx = 0;
    for (let i = 1; i < 5; i++) {
      if (parsed[i] < parsed[minIdx]) minIdx = i;
      if (parsed[i] > parsed[maxIdx]) maxIdx = i;
    }
    if (maxIdx === minIdx) {
      maxIdx = 4;
    }

    let sum = 0;
    for (let i = 0; i < 5; i++) {
      if (i !== minIdx && i !== maxIdx) {
        sum += parsed[i];
      }
    }

    const finalScore = Math.round(sum * 10) / 10;
    return {
      parsed,
      validCount,
      ready: true,
      minIdx,
      maxIdx,
      droppedLow: parsed[minIdx],
      droppedHigh: parsed[maxIdx],
      finalScore,
      technicalScore: finalScore * 0.7,
      athleticScore: finalScore * 0.3,
    };
  }

  const calculation = useMemo(() => computeFromScores(scores), [scores]);

  async function presentAndSubmitScore(calc, targetPerfId = selectedPerfId) {
    if (!calc.ready) return;

    if (isStandalone) {
      setStageResult({
        competitorName: competitorName.trim() || 'Guest Competitor',
        kataName: kataName.trim() || 'Kata Aggregate Score',
        finalScore: calc.finalScore,
        technicalScore: calc.technicalScore,
        athleticScore: calc.athleticScore,
        droppedLow: calc.droppedLow,
        droppedHigh: calc.droppedHigh,
      });
      setStageOpen(true);
      return;
    }

    const outOfRange = calc.parsed.some((s) => s < 5.0 || s > 10.0);
    if (outOfRange) {
      setError('WKF tournament scores must be between 5.0 and 10.0.');
      return;
    }

    if (!targetPerfId) {
      setError('Please select a competitor from the division lineup.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post(`/api/kata/${targetPerfId}/score`, {
        kataName: kataName.trim() || null,
        judge1Score: calc.parsed[0],
        judge2Score: calc.parsed[1],
        judge3Score: calc.parsed[2],
        judge4Score: calc.parsed[3],
        judge5Score: calc.parsed[4],
      });
      if (Array.isArray(data)) {
        setPerformances(data);
        const updated = data.find((p) => String(p.id) === String(targetPerfId));
        if (updated) {
          const finalVal = Number(updated.finalScore);
          setStageResult({
            competitorName: updated.competitorName,
            kataName: updated.kataName,
            finalScore: finalVal,
            technicalScore: finalVal * 0.7,
            athleticScore: finalVal * 0.3,
            droppedLow: Number(updated.droppedLow),
            droppedHigh: Number(updated.droppedHigh),
          });
          setStageOpen(true);
        }
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to submit Kata scores.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleJudgeInputChange(index, rawValue) {
    setError('');

    if (rawValue === '') {
      setScores((prev) => prev.map((v, i) => (i === index ? '' : v)));
      return;
    }

    const prevWasFull = isCompleteScoreString(scores[index]);
    let digits = rawValue.replace(/\D/g, '');
    if (!digits) {
      setScores((prev) => prev.map((v, i) => (i === index ? '' : v)));
      return;
    }

    // Typing on an already-filled box starts a fresh score (unless completing 100 -> 10.0).
    if (prevWasFull && digits.length > 2 && !digits.startsWith('100')) {
      digits = digits.slice(-1);
    }

    let formatted = '';
    let completed = false;

    if (digits.length === 1) {
      formatted = digits;
    } else if (digits.length === 2) {
      if (digits === '10') {
        formatted = '10';
      } else {
        formatted = `${digits[0]}.${digits[1]}`;
        completed = true;
      }
    } else if (digits.startsWith('100')) {
      formatted = '10.0';
      completed = true;
    } else {
      formatted = `${digits[digits.length - 2]}.${digits[digits.length - 1]}`;
      completed = true;
    }

    const nextScores = scores.map((v, i) => (i === index ? formatted : v));
    setScores(nextScores);

    if (completed) {
      navigator.vibrate?.(12);

      // Find next incomplete judge input cyclically.
      let nextIdx = -1;
      for (let k = 1; k < 5; k++) {
        const candidate = (index + k) % 5;
        if (!isCompleteScoreString(nextScores[candidate])) {
          nextIdx = candidate;
          break;
        }
      }

      if (nextIdx !== -1) {
        setTimeout(() => {
          inputRefs.current[nextIdx]?.focus();
          inputRefs.current[nextIdx]?.select?.();
        }, 0);
      } else {
        // All 5 scores are now entered -> blur mobile keyboard and automatically show score!
        inputRefs.current[index]?.blur();
        const calc = computeFromScores(nextScores);
        if (calc.ready) {
          clearAutoSubmitTimer();
          autoSubmitTimerRef.current = setTimeout(() => {
            autoSubmitTimerRef.current = null;
            presentAndSubmitScore(calc);
          }, 260);
        }
      }
    }
  }

  function handleJudgeKeyDown(index, e) {
    if (e.key === 'Backspace' && !scores[index] && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (index < 4) {
        inputRefs.current[index + 1]?.focus();
      } else {
        inputRefs.current[index]?.blur();
      }
    }
  }

  function handleJudgeBlur(index) {
    if (scores[index] === '10') {
      const nextScores = scores.map((v, i) => (i === index ? '10.0' : v));
      setScores(nextScores);
      const calc = computeFromScores(nextScores);
      if (calc.ready) {
        presentAndSubmitScore(calc);
      }
    }
  }

  function clearJudge(index) {
    setScores((prev) => prev.map((v, i) => (i === index ? '' : v)));
    inputRefs.current[index]?.focus();
  }

  function handleResetClick() {
    const anyEntered = scores.some((s) => s !== '');
    if (anyEntered && !resetArmed) {
      setResetArmed(true);
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setResetArmed(false), 2500);
      return;
    }

    clearTimeout(resetTimerRef.current);
    clearAutoSubmitTimer();
    setResetArmed(false);
    setScores(EMPTY_SCORES);
    setStageOpen(false);
    setStageResult(null);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    inputRefs.current[0]?.focus();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-dojo-bg text-dojo-text flex items-center justify-center p-6">
        <p className="text-sm font-mono text-dojo-muted">Loading Kata Score Board...</p>
      </div>
    );
  }

  const ringDashOffset = RING_CIRCUMFERENCE * (1 - calculation.validCount / 5);

  return (
    <div className="min-h-[100dvh] bg-dojo-bg text-dojo-text pb-28">
      <main className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to={user ? '/tournaments' : '/login'}
              aria-label="Back"
              className="w-10 h-10 rounded-lg bg-dojo-surface border border-dojo-border text-dojo-text hover:border-dojo-brass inline-flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-dojo-brass" />
            </Link>
            <div className="w-10 h-10 rounded-full bg-dojo-crimson/20 border-2 border-dojo-crimson flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-dojo-brass" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-dojo-text truncate">
                {division ? division.name : 'Kata Score Board'}
              </h1>
              <p className="text-xs font-mono text-dojo-muted truncate">
                {division
                  ? `${division.tournamentName} · ${syncStatus}`
                  : '5-Judge WKF Score Board'}
              </p>
            </div>
          </div>

          {!user && (
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                to="/scoreboard/kumite"
                className="min-h-11 px-2.5 inline-flex items-center gap-1 rounded-md bg-dojo-surface border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass"
              >
                <Swords className="w-3.5 h-3.5 text-dojo-crimson" />
                <span className="hidden sm:inline">Kumite</span>
              </Link>
              <Link
                to="/login"
                className="min-h-11 px-3 inline-flex items-center gap-1 rounded-md bg-dojo-crimson text-xs font-semibold text-dojo-text"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Login</span>
              </Link>
            </div>
          )}
        </header>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-xs sm:text-sm text-dojo-text"
          >
            <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Competitor & Kata Info + 5 Judge Cards + Ring (hidden for view-only roles in tournament mode) */}
        {canScoreDivision ? (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {isStandalone ? (
            <input
              type="text"
              aria-label="Competitor Name (Optional)"
              value={competitorName}
              onChange={(e) => setCompetitorName(e.target.value)}
              placeholder="Competitor name (optional)"
              className="w-full min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
            />
          ) : (
            <select
              aria-label="Competitor in Lineup"
              value={selectedPerfId}
              onChange={(e) => {
                clearAutoSubmitTimer();
                setSelectedPerfId(e.target.value);
                setScores(EMPTY_SCORES);
                setStageOpen(false);
              }}
              className="w-full min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text focus:outline-none focus:border-dojo-brass"
            >
              {performances.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.competitorName} ({p.clubOrDojoName}) — {p.status}
                </option>
              ))}
            </select>
          )}

          <input
            type="text"
            aria-label="Kata Name (Optional)"
            value={kataName}
            onChange={(e) => setKataName(e.target.value)}
            placeholder="Kata name (optional)"
            className="w-full min-h-11 px-3 rounded-md bg-dojo-surface border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
          />
        </section>

        {/* 5 Judge Cards in 1 Compact Mobile Row */}
        <section aria-label="Judge scores">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {[0, 1, 2, 3, 4].map((idx) => {
              const val = scores[idx];
              const filled = isCompleteScoreString(val);
              const isHigh = calculation.ready && idx === calculation.maxIdx;
              const isLow = calculation.ready && idx === calculation.minIdx;
              const isOut = isHigh || isLow;

              return (
                <div
                  key={idx}
                  className={[
                    'flex flex-col items-center gap-1.5 p-1.5 sm:p-2 rounded-lg bg-dojo-surface border transition-all',
                    'focus-within:border-dojo-brass focus-within:-translate-y-0.5',
                    filled ? 'border-dojo-brass/60' : 'border-dojo-border',
                  ].join(' ')}
                >
                  <label
                    htmlFor={`judge-${idx}`}
                    className="text-[11px] sm:text-xs font-medium text-dojo-muted"
                  >
                    <span className="sm:hidden">J{idx + 1}</span>
                    <span className="hidden sm:inline">Judge {idx + 1}</span>
                  </label>

                  <input
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    id={`judge-${idx}`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint={idx < 4 ? 'next' : 'done'}
                    value={val}
                    onFocus={(e) => {
                      const target = e.target;
                      setTimeout(() => target.select(), 0);
                    }}
                    onChange={(e) => handleJudgeInputChange(idx, e.target.value)}
                    onKeyDown={(e) => handleJudgeKeyDown(idx, e)}
                    onBlur={() => handleJudgeBlur(idx)}
                    placeholder="0.0"
                    className={[
                      'w-full h-16 sm:h-[74px] rounded-md border border-dojo-border text-center text-3xl sm:text-4xl font-display tabular-nums font-extrabold focus:outline-none focus:border-dojo-brass transition-opacity',
                      filled
                        ? 'bg-dojo-elevated text-dojo-text'
                        : 'bg-dojo-bg text-dojo-text placeholder:text-dojo-muted/50',
                      isOut
                        ? 'opacity-45 line-through decoration-dojo-crimson decoration-2'
                        : '',
                    ].join(' ')}
                  />

                  <span
                    className={[
                      'h-4 text-[10px] font-mono font-semibold',
                      isHigh
                        ? 'text-dojo-brass'
                        : isLow
                        ? 'text-sky-400'
                        : 'text-dojo-muted',
                    ].join(' ')}
                  >
                    {isHigh
                      ? 'High'
                      : isLow
                      ? 'Low'
                      : val && !filled
                      ? '1 more'
                      : '\u00A0'}
                  </span>

                  <button
                    type="button"
                    disabled={!val}
                    onClick={() => clearJudge(idx)}
                    aria-label={`Clear judge ${idx + 1}`}
                    className="w-full min-h-10 inline-flex items-center justify-center rounded-md border border-dojo-border bg-dojo-bg text-dojo-muted hover:text-dojo-crimson hover:border-dojo-crimson disabled:opacity-25 disabled:cursor-default cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-xs sm:text-sm text-center text-dojo-muted">
            Type two digits: <span className="font-mono text-dojo-brass">75</span> becomes{' '}
            <span className="font-mono text-dojo-brass">7.5</span>. Highest and lowest are dropped
            automatically.
          </p>
        </section>

        {/* Center Aggregate SVG Progress Ring */}
        <section className="flex justify-center py-2" aria-live="polite">
          <div className="relative w-64 h-64 sm:w-72 sm:h-72">
            <svg
              className="w-full h-full -rotate-90 overflow-visible"
              viewBox="0 0 200 200"
              aria-hidden="true"
            >
              <circle
                cx="100"
                cy="100"
                r="88"
                fill="none"
                stroke="currentColor"
                strokeWidth="9"
                className="text-dojo-border"
              />
              <circle
                cx="100"
                cy="100"
                r="88"
                fill="none"
                stroke="currentColor"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={ringDashOffset}
                className={[
                  'transition-all duration-500',
                  calculation.ready ? 'text-dojo-brass' : 'text-dojo-crimson',
                ].join(' ')}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
              <span className="text-xs font-mono uppercase tracking-wider text-dojo-muted">
                Aggregate score
              </span>
              <output
                className={[
                  'text-6xl sm:text-7xl font-display tabular-nums font-extrabold transition-colors',
                  calculation.ready ? 'text-dojo-brass' : 'text-dojo-muted/40',
                ].join(' ')}
              >
                {calculation.ready ? calculation.finalScore.toFixed(2) : '--.--'}
              </output>
              <span className="text-xs font-mono text-dojo-muted">
                {calculation.validCount === 5
                  ? 'All scores in'
                  : `${calculation.validCount} of 5 scores in`}
              </span>
            </div>
          </div>
        </section>

        {/* Technical (70%) & Athletic (30%) Split Cards */}
        <section className="grid grid-cols-2 gap-3">
          <div className="relative bg-dojo-surface border border-dojo-border rounded-lg p-3.5 pl-4 overflow-hidden">
            <span className="absolute left-0 top-0 bottom-0 w-1 bg-dojo-brass" />
            <span className="block text-xs text-dojo-muted">Technical (70%)</span>
            <output className="block mt-1 text-3xl sm:text-4xl font-display tabular-nums font-extrabold text-dojo-text">
              {calculation.ready ? calculation.technicalScore.toFixed(2) : '--.--'}
            </output>
          </div>

          <div className="relative bg-dojo-surface border border-dojo-border rounded-lg p-3.5 pl-4 overflow-hidden">
            <span className="absolute left-0 top-0 bottom-0 w-1 bg-dojo-crimson" />
            <span className="block text-xs text-dojo-muted">Athletic (30%)</span>
            <output className="block mt-1 text-3xl sm:text-4xl font-display tabular-nums font-extrabold text-dojo-text">
              {calculation.ready ? calculation.athleticScore.toFixed(2) : '--.--'}
            </output>
          </div>
        </section>
          </>
        ) : (
          <div className="p-3 rounded-md border border-dojo-border bg-dojo-surface text-xs font-mono text-dojo-muted">
            View Only — Only ChiefInstructor and Judge roles can submit Kata scores.
          </div>
        )}

        {/* Division Leaderboard (Tournament Mode) */}
        {!isStandalone && (
          <section className="bg-dojo-surface border border-dojo-border rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-dojo-border flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-dojo-text">Division Leaderboard</h2>
              <span className="text-[11px] font-mono text-dojo-muted">
                Total → Low → High
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-dojo-border text-xs font-mono uppercase text-dojo-muted">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Competitor</th>
                    <th className="py-2.5 px-3">Low / High</th>
                    <th className="py-2.5 px-3 text-right">Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dojo-border">
                  {performances.map((p) => (
                    <tr key={p.id} className="hover:bg-dojo-elevated/40">
                      <td className="py-2.5 px-3 font-mono font-bold text-dojo-brass">
                        {p.rank ? `#${p.rank}` : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-dojo-text">{p.competitorName}</div>
                        <div className="text-xs text-dojo-muted">
                          {p.clubOrDojoName} · {p.kataName}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-xs text-dojo-muted">
                        {p.droppedLow != null
                          ? `${Number(p.droppedLow).toFixed(1)} / ${Number(p.droppedHigh).toFixed(1)}`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-dojo-brass">
                        {p.finalScore != null ? Number(p.finalScore).toFixed(2) : '--.--'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* Fixed Mobile-First Bottom Action Bar */}
      {canScoreDivision && (
        <div className="fixed bottom-0 left-0 right-0 z-10 bg-dojo-surface/90 backdrop-blur-md border-t border-dojo-border px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetClick}
            className={[
              'flex-1 min-h-12 px-4 inline-flex items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition-colors cursor-pointer',
              resetArmed
                ? 'bg-dojo-crimson border-dojo-crimson text-white'
                : 'bg-dojo-elevated border-dojo-border text-dojo-text hover:border-dojo-crimson',
            ].join(' ')}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{resetArmed ? 'Tap to confirm' : 'Reset'}</span>
          </button>

          <button
            type="button"
            disabled={!calculation.ready || submitting}
            onClick={() => presentAndSubmitScore(calculation)}
            className="flex-[1.6] min-h-12 px-5 inline-flex items-center justify-center gap-2 rounded-lg bg-dojo-brass text-dojo-bg text-sm font-bold hover:opacity-90 disabled:opacity-35 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Saving...' : 'Display score'}</span>
          </button>
        </div>
      </div>
      )}

      {/* Full-Screen Score Stage Overlay (auto-opens when 5th score is entered) */}
      {stageOpen && stageResult && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg flex flex-col items-center justify-center p-6 text-center"
          role="dialog"
          aria-modal="true"
          aria-label="Kata official score display"
        >
          <button
            type="button"
            onClick={() => setStageOpen(false)}
            aria-label="Close display"
            className="absolute top-4 right-4 w-12 h-12 rounded-full border border-dojo-border bg-dojo-surface text-dojo-text hover:border-dojo-brass inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="space-y-2 mb-4">
            <p className="text-xs sm:text-sm font-mono uppercase tracking-widest text-dojo-crimson">
              Official Kata Score
            </p>
            <h2 className="text-xl sm:text-3xl font-bold text-dojo-text">
              {stageResult.competitorName}
            </h2>
            <p className="text-sm sm:text-base text-dojo-muted">{stageResult.kataName}</p>
          </div>

          <div className="text-[28vw] sm:text-[13rem] leading-none font-display tabular-nums font-extrabold text-dojo-brass">
            {stageResult.finalScore.toFixed(2)}
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 w-full max-w-sm">
            <div className="p-3 rounded-lg bg-dojo-surface border border-dojo-border">
              <p className="text-xs text-dojo-muted">Technical (70%)</p>
              <p className="text-2xl font-display tabular-nums font-extrabold text-dojo-text mt-0.5">
                {stageResult.technicalScore.toFixed(2)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-dojo-surface border border-dojo-border">
              <p className="text-xs text-dojo-muted">Athletic (30%)</p>
              <p className="text-2xl font-display tabular-nums font-extrabold text-dojo-text mt-0.5">
                {stageResult.athleticScore.toFixed(2)}
              </p>
            </div>
          </div>

          <p className="mt-5 text-xs font-mono text-dojo-muted">
            Dropped Low: {stageResult.droppedLow.toFixed(1)} · Dropped High:{' '}
            {stageResult.droppedHigh.toFixed(1)}
          </p>
        </div>
      )}
    </div>
  );
}
