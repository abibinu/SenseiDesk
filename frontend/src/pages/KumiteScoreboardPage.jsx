import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Eye,
  EyeOff,
  Flag,
  LogIn,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  Trophy,
  Undo2,
} from 'lucide-react';
import api from '../api/axios';
import { createTournamentHubConnection } from '../api/signalr';
import { useAuth } from '../hooks/useAuth';

const PENALTY_LABELS = ['C1', 'C2', 'C3', 'HC', 'H'];
const TOURNAMENT_EDITOR_ROLES = ['ChiefInstructor', 'Judge'];
const DURATION_PRESETS = [
  { label: '01:00', sec: 60 },
  { label: '01:30', sec: 90 },
  { label: '02:00', sec: 120 },
  { label: '03:00', sec: 180 },
];

function createDefaultStandaloneMatch(durationSeconds = 120) {
  return {
    id: null,
    akaName: 'AKA',
    aoName: 'AO',
    akaScore: 0,
    aoScore: 0,
    akaSenshu: false,
    aoSenshu: false,
    akaPenalties: 0,
    aoPenalties: 0,
    durationSeconds,
    remainingSeconds: durationSeconds,
    isTimerRunning: false,
    timerStartedAtUtc: null,
    status: 'Scheduled',
    winnerSide: null,
    mercyRuleTriggered: false,
  };
}

function formatTimerMs(ms) {
  const safeMs = Math.max(0, ms);
  const totalCentis = Math.floor(safeMs / 10);
  const centis = totalCentis % 100;
  const totalSeconds = Math.floor(totalCentis / 100);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(
    centis
  ).padStart(2, '0')}`;
}

function computeRemainingMs(matchState) {
  if (!matchState) return 0;
  const baseMs = (matchState.remainingSeconds ?? 0) * 1000;
  if (!matchState.isTimerRunning || !matchState.timerStartedAtUtc) {
    return baseMs;
  }
  const startedMs = new Date(matchState.timerStartedAtUtc).getTime();
  const elapsed = Math.max(0, Date.now() - startedMs);
  return Math.max(0, baseMs - elapsed);
}

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(frequency, durationSec, delaySec = 0, type = 'sine', volume = 0.25) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

function playAtoshiBarakuSound() {
  // Crisp double-beep for 15 seconds remaining (Atoshi Baraku).
  playTone(980, 0.14, 0, 'triangle', 0.28);
  playTone(980, 0.18, 0.2, 'triangle', 0.28);
}

function playTimeUpBuzzer() {
  // Distinct end-of-bout horn.
  playTone(520, 0.65, 0, 'sawtooth', 0.22);
  playTone(780, 0.65, 0, 'triangle', 0.16);
}

export default function KumiteScoreboardPage({ standalone = false, projectorOnly = false }) {
  const { matchId } = useParams();
  const { user } = useAuth();
  const isStandalone = standalone || !matchId;
  const canControlConnected = isStandalone || (user && TOURNAMENT_EDITOR_ROLES.includes(user.role));

  const [match, setMatch] = useState(() =>
    isStandalone ? createDefaultStandaloneMatch(120) : null
  );
  const [displayMs, setDisplayMs] = useState(() => (isStandalone ? 120000 : 0));
  const [loading, setLoading] = useState(!isStandalone);
  const [error, setError] = useState('');
  const [syncStatus, setSyncStatus] = useState(isStandalone ? 'Local' : 'Sync...');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hideControls, setHideControls] = useState(projectorOnly || !canControlConnected);
  const controlsHidden = projectorOnly || hideControls;
  const [busyAction, setBusyAction] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const containerRef = useRef(null);
  const atoshiBeepedRunRef = useRef(null);
  const timeUpHandledRunRef = useRef(null);
  const dispatchActionRef = useRef(null);

  const fetchMatchState = useCallback(async () => {
    if (isStandalone || !matchId) return;
    setError('');
    try {
      const { data } = await api.get(`/api/kumite/${matchId}`);
      setMatch(data);
      setDisplayMs(computeRemainingMs(data));
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load Kumite match state.');
    } finally {
      setLoading(false);
    }
  }, [isStandalone, matchId]);

  useEffect(() => {
    if (isStandalone || !matchId) return undefined;
    let active = true;
    api
      .get(`/api/kumite/${matchId}`)
      .then(({ data }) => {
        if (!active) return;
        setMatch(data);
        setDisplayMs(computeRemainingMs(data));
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.detail || 'Failed to load Kumite match state.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isStandalone, matchId]);

  // SignalR real-time subscription when connected to a matchId.
  useEffect(() => {
    if (isStandalone || !matchId) return undefined;

    let active = true;
    const connection = createTournamentHubConnection();

    let latestUpdatedAtMs = 0;

    connection.on('KumiteStateUpdated', (updated) => {
      if (!active || !updated) return;
      const incomingTs = updated.updatedAt ? new Date(updated.updatedAt).getTime() : 0;
      if (latestUpdatedAtMs && incomingTs && incomingTs < latestUpdatedAtMs) {
        return;
      }
      if (incomingTs) {
        latestUpdatedAtMs = incomingTs;
      }
      setMatch((prev) => {
        const prevTs = prev?.updatedAt ? new Date(prev.updatedAt).getTime() : 0;
        if (prev && incomingTs && prevTs && incomingTs < prevTs) {
          return prev;
        }
        return updated;
      });
      setDisplayMs(computeRemainingMs(updated));
    });

    connection.onreconnecting(() => {
      if (active) setSyncStatus('Reconnecting');
    });

    connection.onreconnected(async () => {
      if (!active) return;
      setSyncStatus('Live');
      try {
        await connection.invoke('JoinMatchGroup', Number(matchId));
        await fetchMatchState();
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
        await connection.invoke('JoinMatchGroup', Number(matchId));
        setSyncStatus('Live');
      })
      .catch(() => {
        if (active) setSyncStatus('Offline');
      });

    return () => {
      active = false;
      if (connection.state === 'Connected') {
        connection.invoke('LeaveMatchGroup', Number(matchId)).catch(() => {});
      }
      connection.stop().catch(() => {});
    };
  }, [isStandalone, matchId, fetchMatchState]);

  // Track browser fullscreen state (e.g. when user presses Esc).
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Smooth centisecond countdown loop + Atoshi Baraku (15s) & Time-Up auto-finish.
  useEffect(() => {
    if (!match?.isTimerRunning) return undefined;

    const runKey = match.timerStartedAtUtc || 'running';

    const tick = () => {
      const ms = computeRemainingMs(match);
      setDisplayMs(ms);

      if (ms > 0 && ms <= 15000 && atoshiBeepedRunRef.current !== runKey) {
        atoshiBeepedRunRef.current = runKey;
        playAtoshiBarakuSound();
      }

      if (ms <= 0 && timeUpHandledRunRef.current !== runKey) {
        timeUpHandledRunRef.current = runKey;
        playTimeUpBuzzer();

        // Auto-finish the match when timer expires (only once from active console).
        if (!hideControls && !projectorOnly) {
          dispatchActionRef.current?.({ action: 'Finish' });
        }
      }
    };

    const interval = setInterval(tick, 50);
    return () => clearInterval(interval);
  }, [match, hideControls, projectorOnly]);

  async function toggleFullscreen() {
    try {
      if (containerRef.current && document.fullscreenElement !== containerRef.current) {
        await containerRef.current.requestFullscreen?.();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen?.();
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }

  function applyLocalAction(payload) {
    setMatch((prev) => {
      if (!prev) return prev;
      const nowIso = new Date().toISOString();
      const next = { ...prev };

      const settleRunningMs = () => {
        if (next.isTimerRunning && next.timerStartedAtUtc) {
          const remaining = Math.round(computeRemainingMs(next) / 1000);
          next.remainingSeconds = Math.max(0, remaining);
        }
        next.isTimerRunning = false;
        next.timerStartedAtUtc = null;
      };

      switch (payload.action) {
        case 'Score': {
          const delta =
            payload.scoreType === 'Ippon'
              ? 3
              : payload.scoreType === 'WazaAri'
              ? 2
              : payload.scoreType === 'Yuko'
              ? 1
              : -1;
          if (payload.side === 'Aka') {
            next.akaScore = Math.max(0, next.akaScore + delta);
          } else {
            next.aoScore = Math.max(0, next.aoScore + delta);
          }
          if (next.status === 'Scheduled') next.status = 'Live';
          next.mercyRuleTriggered = Math.abs(next.akaScore - next.aoScore) >= 8;
          break;
        }
        case 'Senshu':
          if (payload.side === 'Aka') {
            next.akaSenshu = !next.akaSenshu;
            if (next.akaSenshu) next.aoSenshu = false;
          } else {
            next.aoSenshu = !next.aoSenshu;
            if (next.aoSenshu) next.akaSenshu = false;
          }
          break;
        case 'Penalty':
          if (payload.side === 'Aka') {
            next.akaPenalties = Math.min(5, next.akaPenalties + 1);
            if (next.akaPenalties >= 5) {
              settleRunningMs();
              next.status = 'Completed';
              next.winnerSide = 'Ao';
            }
          } else {
            next.aoPenalties = Math.min(5, next.aoPenalties + 1);
            if (next.aoPenalties >= 5) {
              settleRunningMs();
              next.status = 'Completed';
              next.winnerSide = 'Aka';
            }
          }
          break;
        case 'TimerStart':
          if (next.status !== 'Completed' && !next.isTimerRunning && next.remainingSeconds > 0) {
            next.isTimerRunning = true;
            next.timerStartedAtUtc = nowIso;
            next.status = 'Live';
          }
          break;
        case 'TimerPause':
          settleRunningMs();
          break;
        case 'TimerReset':
          next.isTimerRunning = false;
          next.timerStartedAtUtc = null;
          if (payload.durationSeconds) next.durationSeconds = payload.durationSeconds;
          next.remainingSeconds = next.durationSeconds;
          if (next.status !== 'Completed') next.status = 'Scheduled';
          break;
        case 'AdjustSeconds': {
          const currentSec = Math.round(computeRemainingMs(next) / 1000);
          const adjusted = Math.max(0, Math.min(600, currentSec + (payload.deltaSeconds || 0)));
          next.remainingSeconds = adjusted;
          if (next.isTimerRunning) {
            next.timerStartedAtUtc = nowIso;
          }
          break;
        }
        case 'ResetAll':
          return {
            ...createDefaultStandaloneMatch(next.durationSeconds),
            akaName: next.akaName,
            aoName: next.aoName,
          };
        case 'Finish':
          settleRunningMs();
          next.status = 'Completed';
          if (next.akaScore > next.aoScore) next.winnerSide = 'Aka';
          else if (next.aoScore > next.akaScore) next.winnerSide = 'Ao';
          else if (next.akaSenshu) next.winnerSide = 'Aka';
          else if (next.aoSenshu) next.winnerSide = 'Ao';
          else next.winnerSide = 'Hantei';
          break;
        default:
          break;
      }
      return next;
    });
  }

  async function dispatchAction(payload) {
    if (controlsHidden) return;
    getAudioContext();

    if (isStandalone) {
      applyLocalAction(payload);
      return;
    }

    setBusyAction(true);
    setError('');
    try {
      const { data } = await api.post(`/api/kumite/${matchId}/action`, payload);
      setMatch(data);
      setDisplayMs(computeRemainingMs(data));
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to dispatch Kumite action.');
    } finally {
      setBusyAction(false);
    }
  }

  useEffect(() => {
    dispatchActionRef.current = dispatchAction;
  });

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-dojo-bg text-dojo-text flex items-center justify-center p-6">
        <p className="text-sm font-mono text-dojo-muted">Loading Kumite Scoreboard...</p>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-[100dvh] bg-dojo-bg text-dojo-text flex items-center justify-center p-6">
        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-6 max-w-md text-center space-y-3">
          <p className="text-base font-semibold text-dojo-crimson">
            {error || 'Kumite match not found.'}
          </p>
          <Link
            to="/tournaments"
            className="min-h-11 px-4 inline-flex items-center rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text"
          >
            Back to Tournaments
          </Link>
        </div>
      </div>
    );
  }

  const isCompleted = match.status === 'Completed';
  const effectiveDisplayMs = match.isTimerRunning ? displayMs : computeRemainingMs(match);
  const atoshiBaraku =
    effectiveDisplayMs > 0 && effectiveDisplayMs <= 15000 && match.isTimerRunning;

  return (
    <div
      ref={containerRef}
      className={[
        'bg-dojo-bg text-dojo-text flex flex-col justify-between select-none overflow-x-hidden',
        projectorOnly || isFullscreen
          ? 'min-h-[100dvh] px-3 pb-4 sm:px-8 sm:pb-6 pt-12'
          : 'min-h-[100dvh] lg:min-h-[calc(100vh-7.5rem)] px-3 py-2 sm:px-4 sm:py-2',
      ].join(' ')}
    >
      {/* Top Utility + Timer Bar (Non-overlapping on Mobile & Centered on Desktop) */}
      <div className="flex flex-col sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center gap-2">
        {/* Left back + status on desktop */}
        <div className="hidden sm:flex items-center gap-2">
          {!projectorOnly && (
            <Link
              to={user ? '/tournaments' : '/login'}
              className="h-10 px-3 inline-flex items-center gap-1.5 rounded-lg bg-dojo-surface border border-dojo-border text-xs font-medium text-dojo-text hover:border-dojo-brass"
            >
              <ArrowLeft className="w-4 h-4 text-dojo-brass" />
              <span>Back</span>
            </Link>
          )}
          <span className="px-2.5 py-1 rounded border border-dojo-border bg-dojo-surface text-xs font-mono text-dojo-muted">
            {isStandalone ? 'LOCAL' : `MATCH #${match.id}`} · {syncStatus}
          </span>
        </div>

        {/* Utility Icons (top row on mobile above timer, right column on desktop) */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:order-3">
          <div className="sm:hidden flex items-center gap-1.5">
            {!projectorOnly && (
              <Link
                to={user ? '/tournaments' : '/login'}
                aria-label="Back"
                className="w-9 h-9 rounded-lg bg-dojo-surface border border-dojo-border text-dojo-text inline-flex items-center justify-center hover:border-dojo-brass"
              >
                <ArrowLeft className="w-4 h-4 text-dojo-brass" />
              </Link>
            )}
            <span className="px-2 py-0.5 rounded border border-dojo-border bg-dojo-surface text-[11px] font-mono text-dojo-muted">
              {isStandalone ? 'LOCAL' : `#${match.id}`} · {syncStatus}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {!isStandalone && (
              <button
                type="button"
                onClick={fetchMatchState}
                title={`Sync (${syncStatus})`}
                aria-label="Re-sync State"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-dojo-surface border border-dojo-border text-dojo-brass inline-flex items-center justify-center cursor-pointer hover:border-dojo-brass"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}

            {!projectorOnly && canControlConnected && (
              <button
                type="button"
                onClick={() => setHideControls((prev) => !prev)}
                title={hideControls ? 'Show Controls' : 'Hide Controls (TV Mode)'}
                aria-label={hideControls ? 'Show Controls' : 'Hide Controls (TV Mode)'}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-dojo-surface border border-dojo-border text-dojo-muted hover:text-dojo-brass inline-flex items-center justify-center cursor-pointer hover:border-dojo-brass"
              >
                {hideControls ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-dojo-surface border border-dojo-border text-dojo-brass inline-flex items-center justify-center cursor-pointer hover:border-dojo-brass"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {!user && !hideControls && (
              <>
                <Link
                  to="/scoreboard/kata"
                  title="Kata Calculator"
                  aria-label="Kata Calculator"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-dojo-surface border border-dojo-border text-dojo-text inline-flex items-center justify-center hover:border-dojo-brass"
                >
                  <Calculator className="w-4 h-4 text-dojo-brass" />
                </Link>
                <Link
                  to="/login"
                  title="Login"
                  aria-label="Login"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-dojo-surface border border-dojo-border text-dojo-crimson inline-flex items-center justify-center hover:border-dojo-crimson"
                >
                  <LogIn className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Centered Timer + -1/+1 */}
        <div className="flex items-center justify-center gap-2 sm:gap-4 sm:order-2">
          {!hideControls && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => dispatchAction({ action: 'AdjustSeconds', deltaSeconds: -1 })}
              className="w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-dojo-surface border border-dojo-border text-xs sm:text-sm font-mono font-bold text-dojo-muted hover:text-dojo-text hover:border-dojo-brass cursor-pointer shrink-0"
            >
              -1
            </button>
          )}

          <div
            className={[
              'px-5 sm:px-8 py-1 sm:py-2 rounded-xl bg-dojo-surface border font-display tabular-nums font-extrabold tracking-wider',
              hideControls ? 'text-4xl sm:text-7xl' : 'text-3xl sm:text-6xl',
              atoshiBaraku
                ? 'border-dojo-crimson text-dojo-crimson'
                : 'border-dojo-border text-dojo-brass',
            ].join(' ')}
          >
            {formatTimerMs(effectiveDisplayMs)}
          </div>

          {!hideControls && (
            <button
              type="button"
              disabled={busyAction}
              onClick={() => dispatchAction({ action: 'AdjustSeconds', deltaSeconds: 1 })}
              className="w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-dojo-surface border border-dojo-border text-xs sm:text-sm font-mono font-bold text-dojo-muted hover:text-dojo-text hover:border-dojo-brass cursor-pointer shrink-0"
            >
              +1
            </button>
          )}
        </div>
      </div>

      {/* Mercy Rule / Winner / Error Compact Banners */}
      {error && (
        <div className="mt-2 px-3 py-1.5 rounded border border-dojo-crimson bg-dojo-crimson/10 text-xs text-dojo-text text-center">
          {error}
        </div>
      )}

      {match.mercyRuleTriggered && !isCompleted && (
        <div className="mt-2 px-4 py-2 rounded-lg border border-dojo-brass bg-dojo-brass/15 flex items-center justify-center gap-2 text-dojo-brass text-xs sm:text-base font-bold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>8-POINT MERCY RULE — Confirm Finish</span>
        </div>
      )}

      {isCompleted && match.winnerSide && (
        <div className="mt-2 px-4 py-2.5 rounded-lg border border-dojo-brass bg-dojo-surface flex items-center justify-center gap-2 text-dojo-brass text-sm sm:text-xl font-bold">
          <Trophy className="w-5 h-5 shrink-0" />
          <span>
            WINNER:{' '}
            {match.winnerSide === 'Aka'
              ? `AKA (${match.akaName})`
              : match.winnerSide === 'Ao'
              ? `AO (${match.aoName})`
              : 'HANTEI'}
          </span>
        </div>
      )}

      {/* Center Arena: Compact vertical stack on mobile, full-height 2-column broadcast split on desktop */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 md:gap-5 items-stretch my-1 sm:my-2">
        {/* AKA (RED) */}
        <section className="flex flex-col items-center justify-center gap-1.5 sm:gap-3 py-1.5 border-b border-dojo-border/70 md:border-b-0 md:bg-dojo-surface md:border-2 md:border-wkf-aka/60 md:rounded-2xl md:p-4">
          {isStandalone && !hideControls ? (
            <input
              type="text"
              aria-label="Aka competitor name"
              value={match.akaName}
              onChange={(e) => setMatch({ ...match, akaName: e.target.value })}
              className="w-48 text-center bg-transparent border-b border-transparent focus:border-wkf-aka text-sm sm:text-2xl font-bold uppercase tracking-wider text-red-400 focus:outline-none"
            />
          ) : (
            <p className="text-sm sm:text-3xl font-bold uppercase tracking-wider text-red-400 truncate max-w-full">
              {match.akaName}
            </p>
          )}

          {/* Red Score Circle + Right Senshu */}
          <div className="flex items-center justify-center gap-4 sm:gap-8">
            <div
              className={[
                'rounded-full border-[5px] border-wkf-aka bg-dojo-bg shadow-[0_0_28px_rgba(220,38,38,0.3)] flex items-center justify-center',
                hideControls
                  ? 'w-32 h-32 sm:w-52 sm:h-52 lg:w-60 lg:h-60'
                  : 'w-24 h-24 sm:w-36 sm:h-36',
              ].join(' ')}
            >
              <span
                className={[
                  'font-display tabular-nums font-extrabold text-dojo-text leading-none',
                  hideControls ? 'text-6xl sm:text-8xl lg:text-9xl' : 'text-6xl sm:text-8xl',
                ].join(' ')}
              >
                {match.akaScore}
              </span>
            </div>

            <button
              type="button"
              disabled={hideControls || busyAction}
              onClick={() => dispatchAction({ action: 'Senshu', side: 'Aka' })}
              className="flex flex-col items-center gap-1 cursor-pointer disabled:cursor-default"
            >
              <span
                className={[
                  'w-10 h-10 sm:w-14 sm:h-14 rounded-full border-2 font-display text-lg sm:text-2xl font-extrabold flex items-center justify-center transition-colors',
                  match.akaSenshu
                    ? 'bg-dojo-brass border-dojo-brass text-dojo-bg'
                    : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                ].join(' ')}
              >
                S
              </span>
              <span className="text-[10px] sm:text-xs font-mono tracking-widest text-dojo-muted">
                SENSHU
              </span>
            </button>
          </div>

          {/* Penalties Row */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
            {PENALTY_LABELS.map((label, idx) => {
              const active = idx < match.akaPenalties;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={hideControls || busyAction}
                  onClick={() => dispatchAction({ action: 'Penalty', side: 'Aka' })}
                  className={[
                    'w-10 h-9 sm:w-13 sm:h-11 rounded-md border text-xs sm:text-sm font-mono font-bold transition-colors',
                    active
                      ? 'bg-wkf-aka border-wkf-aka text-white'
                      : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                    hideControls ? 'cursor-default' : 'cursor-pointer hover:border-wkf-aka',
                  ].join(' ')}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Score Buttons Row */}
          {!hideControls && (
            <div className="flex items-center justify-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Aka', scoreType: 'Yuko' })
                }
                className="h-9 sm:h-11 px-3 sm:px-4 rounded-md bg-dojo-elevated border border-dojo-border hover:border-wkf-aka text-dojo-text text-[11px] sm:text-xs font-semibold cursor-pointer"
              >
                YUKO
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Aka', scoreType: 'WazaAri' })
                }
                className="h-9 sm:h-11 px-3 sm:px-4 rounded-md bg-dojo-elevated border border-dojo-border hover:border-wkf-aka text-dojo-text text-[11px] sm:text-xs font-semibold cursor-pointer"
              >
                WAZA-ARI
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Aka', scoreType: 'Ippon' })
                }
                className="h-9 sm:h-11 px-3 sm:px-4 rounded-md bg-dojo-elevated border border-dojo-border hover:border-wkf-aka text-dojo-text text-[11px] sm:text-xs font-semibold cursor-pointer"
              >
                IPPON
              </button>
              <button
                type="button"
                disabled={busyAction}
                aria-label="Undo Aka point"
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Aka', scoreType: 'Undo' })
                }
                className="h-9 w-9 sm:h-11 sm:w-11 rounded-md bg-dojo-elevated border border-dojo-border text-dojo-muted hover:text-dojo-text inline-flex items-center justify-center cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>

        {/* AO (BLUE) */}
        <section className="flex flex-col items-center justify-center gap-1.5 sm:gap-3 py-1.5 md:bg-dojo-surface md:border-2 md:border-wkf-ao/60 md:rounded-2xl md:p-4">
          {isStandalone && !hideControls ? (
            <input
              type="text"
              aria-label="Ao competitor name"
              value={match.aoName}
              onChange={(e) => setMatch({ ...match, aoName: e.target.value })}
              className="w-48 text-center bg-transparent border-b border-transparent focus:border-wkf-ao text-sm sm:text-2xl font-bold uppercase tracking-wider text-blue-400 focus:outline-none"
            />
          ) : (
            <p className="text-sm sm:text-3xl font-bold uppercase tracking-wider text-blue-400 truncate max-w-full">
              {match.aoName}
            </p>
          )}

          {/* Left Senshu + Blue Score Circle */}
          <div className="flex items-center justify-center gap-4 sm:gap-8">
            <button
              type="button"
              disabled={hideControls || busyAction}
              onClick={() => dispatchAction({ action: 'Senshu', side: 'Ao' })}
              className="flex flex-col items-center gap-1 cursor-pointer disabled:cursor-default"
            >
              <span
                className={[
                  'w-10 h-10 sm:w-14 sm:h-14 rounded-full border-2 font-display text-lg sm:text-2xl font-extrabold flex items-center justify-center transition-colors',
                  match.aoSenshu
                    ? 'bg-dojo-brass border-dojo-brass text-dojo-bg'
                    : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                ].join(' ')}
              >
                S
              </span>
              <span className="text-[10px] sm:text-xs font-mono tracking-widest text-dojo-muted">
                SENSHU
              </span>
            </button>

            <div
              className={[
                'rounded-full border-[5px] border-wkf-ao bg-dojo-bg shadow-[0_0_28px_rgba(37,99,235,0.3)] flex items-center justify-center',
                hideControls
                  ? 'w-32 h-32 sm:w-52 sm:h-52 lg:w-60 lg:h-60'
                  : 'w-24 h-24 sm:w-36 sm:h-36',
              ].join(' ')}
            >
              <span
                className={[
                  'font-display tabular-nums font-extrabold text-dojo-text leading-none',
                  hideControls ? 'text-6xl sm:text-8xl lg:text-9xl' : 'text-6xl sm:text-8xl',
                ].join(' ')}
              >
                {match.aoScore}
              </span>
            </div>
          </div>

          {/* Penalties Row */}
          <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
            {PENALTY_LABELS.map((label, idx) => {
              const active = idx < match.aoPenalties;
              return (
                <button
                  key={label}
                  type="button"
                  disabled={hideControls || busyAction}
                  onClick={() => dispatchAction({ action: 'Penalty', side: 'Ao' })}
                  className={[
                    'w-10 h-9 sm:w-13 sm:h-11 rounded-md border text-xs sm:text-sm font-mono font-bold transition-colors',
                    active
                      ? 'bg-wkf-ao border-wkf-ao text-white'
                      : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                    hideControls ? 'cursor-default' : 'cursor-pointer hover:border-wkf-ao',
                  ].join(' ')}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Score Buttons Row */}
          {!hideControls && (
            <div className="flex items-center justify-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Ao', scoreType: 'Yuko' })
                }
                className="h-9 sm:h-11 px-3 sm:px-4 rounded-md bg-dojo-elevated border border-dojo-border hover:border-wkf-ao text-dojo-text text-[11px] sm:text-xs font-semibold cursor-pointer"
              >
                YUKO
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Ao', scoreType: 'WazaAri' })
                }
                className="h-9 sm:h-11 px-3 sm:px-4 rounded-md bg-dojo-elevated border border-dojo-border hover:border-wkf-ao text-dojo-text text-[11px] sm:text-xs font-semibold cursor-pointer"
              >
                WAZA-ARI
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Ao', scoreType: 'Ippon' })
                }
                className="h-9 sm:h-11 px-3 sm:px-4 rounded-md bg-dojo-elevated border border-dojo-border hover:border-wkf-ao text-dojo-text text-[11px] sm:text-xs font-semibold cursor-pointer"
              >
                IPPON
              </button>
              <button
                type="button"
                disabled={busyAction}
                aria-label="Undo Ao point"
                onClick={() =>
                  dispatchAction({ action: 'Score', side: 'Ao', scoreType: 'Undo' })
                }
                className="h-9 w-9 sm:h-11 sm:w-11 rounded-md bg-dojo-elevated border border-dojo-border text-dojo-muted hover:text-dojo-text inline-flex items-center justify-center cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Bottom Pill Control Bar: 2 rows on mobile, 1 compact row on desktop */}
      {!hideControls && (
        <div className="relative pt-1.5 space-y-2 max-w-3xl w-full mx-auto">
          {settingsOpen && (
            <div className="p-2.5 rounded-xl bg-dojo-surface border border-dojo-border flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-dojo-muted px-1">Bout Time:</span>
              <div className="flex items-center gap-1.5">
                {DURATION_PRESETS.map((p) => (
                  <button
                    key={p.sec}
                    type="button"
                    onClick={() => {
                      dispatchAction({ action: 'TimerReset', durationSeconds: p.sec });
                      setSettingsOpen(false);
                    }}
                    className={[
                      'px-2.5 py-1.5 rounded-md border text-xs font-mono cursor-pointer',
                      match.durationSeconds === p.sec
                        ? 'bg-dojo-brass/15 border-dojo-brass text-dojo-brass font-bold'
                        : 'bg-dojo-elevated border-dojo-border text-dojo-muted',
                    ].join(' ')}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* START / PAUSE + FINISH */}
            <div className="flex items-center gap-2 sm:flex-[1.3]">
              <button
                type="button"
                disabled={busyAction || isCompleted}
                onClick={() =>
                  dispatchAction({ action: match.isTimerRunning ? 'TimerPause' : 'TimerStart' })
                }
                className={[
                  'flex-[1.8] min-h-11 px-5 inline-flex items-center justify-center gap-2 rounded-full text-sm font-bold tracking-wide cursor-pointer disabled:opacity-50 shadow-lg',
                  match.isTimerRunning
                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-dojo-bg',
                ].join(' ')}
              >
                {match.isTimerRunning ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>PAUSE</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>START</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={busyAction}
                onClick={() => dispatchAction({ action: 'Finish' })}
                className="flex-1 min-h-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-full bg-dojo-surface border border-dojo-brass/50 text-dojo-brass text-sm font-bold hover:bg-dojo-elevated cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                <span>FINISH</span>
              </button>
            </div>

            {/* RESET TIMER + RESET ALL + SETTINGS */}
            <div className="flex items-center gap-2 sm:flex-1">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => dispatchAction({ action: 'TimerReset' })}
                className="flex-1 min-h-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-full bg-dojo-surface border border-dojo-border text-xs font-semibold text-dojo-text hover:border-dojo-brass cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-dojo-brass" />
                <span>RESET TIMER</span>
              </button>

              <button
                type="button"
                disabled={busyAction}
                onClick={() => dispatchAction({ action: 'ResetAll' })}
                className="flex-1 min-h-11 px-3 inline-flex items-center justify-center rounded-full bg-dojo-surface border border-dojo-crimson/40 text-xs font-semibold text-dojo-crimson hover:border-dojo-crimson cursor-pointer whitespace-nowrap"
              >
                RESET ALL
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-label="Bout duration settings"
                className="w-11 h-11 rounded-full bg-dojo-surface border border-dojo-border text-dojo-muted hover:text-dojo-brass inline-flex items-center justify-center cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
