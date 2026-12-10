import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Building2,
  CalendarCheck,
  CreditCard,
  Megaphone,
  Pin,
  ShieldCheck,
  Trophy,
  UserCog,
  Users,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../hooks/useAuth';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const STAFF_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor'];
const TOURNAMENT_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor', 'Judge'];
const TOURNAMENT_EDITOR_ROLES = ['ChiefInstructor', 'Judge'];

export default function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const isStaff = user && STAFF_ROLES.includes(user.role);
  const canViewTournaments = user && TOURNAMENT_ROLES.includes(user.role);
  const canManageTournaments = user && TOURNAMENT_EDITOR_ROLES.includes(user.role);

  const [alertCount, setAlertCount] = useState(0);
  const [recentNotices, setRecentNotices] = useState([]);

  useEffect(() => {
    let active = true;

    api
      .get('/api/notices')
      .then(({ data }) => {
        if (active && Array.isArray(data)) {
          setRecentNotices(data.slice(0, 3));
        }
      })
      .catch(() => {});

    if (!isStaff) {
      return () => {
        active = false;
      };
    }

    async function loadAlertCount() {
      try {
        const { data } = await api.get('/api/attendance/absentee-alerts', {
          params: { threshold: 3 },
        });
        if (active) {
          setAlertCount(data.length);
        }
      } catch {
        // Non-blocking summary metric
      }
    }

    loadAlertCount();
    return () => {
      active = false;
    };
  }, [isStaff]);

  return (
    <div className="space-y-6">
      <div className="bg-dojo-surface border border-dojo-border rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-dojo-brass">
              Welcome Back
            </p>
            <h2 className="text-xl font-bold text-dojo-text">
              {user?.fullName}
            </h2>
            <p className="text-sm text-dojo-muted">
              Signed in as <span className="text-dojo-brass font-mono">{user?.role}</span> ({user?.email})
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-dojo-elevated border border-dojo-border text-xs font-mono text-dojo-brass self-start">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Authenticated Session</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isStaff && (
          <>
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-dojo-brass">
                    <CalendarCheck className="w-5 h-5 shrink-0" />
                    <h3 className="text-base font-semibold text-dojo-text">
                      Daily Attendance &amp; Alerts
                    </h3>
                  </div>
                  {alertCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-dojo-crimson text-xs font-mono text-dojo-text whitespace-nowrap shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{alertCount} Alert{alertCount === 1 ? '' : 's'}</span>
                    </span>
                  )}
                </div>
                <p className="text-sm text-dojo-muted">
                  {alertCount > 0
                    ? `${alertCount} active student${alertCount === 1 ? ' has' : 's have'} missed 3 or more consecutive classes.`
                    : 'Record one-tap daily attendance and monitor consecutive absences.'}
                </p>
              </div>
              <Link
                to="/attendance"
                className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
              >
                <span>Open Attendance Sheet</span>
                <ArrowRight className="w-4 h-4 text-dojo-brass" />
              </Link>
            </div>

            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 text-dojo-brass">
                  <Users className="w-5 h-5 shrink-0" />
                  <h3 className="text-base font-semibold text-dojo-text">
                    Student Directory
                  </h3>
                </div>
                <p className="text-sm text-dojo-muted">
                  Enroll students, filter by belt rank, and print QR Dojo ID cards.
                </p>
              </div>
              <Link
                to="/students"
                className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
              >
                <span>Open Student Directory</span>
                <ArrowRight className="w-4 h-4 text-dojo-brass" />
              </Link>
            </div>

            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 text-dojo-brass">
                  <Award className="w-5 h-5 shrink-0" />
                  <h3 className="text-base font-semibold text-dojo-text">
                    Belt Grading &amp; Certificates
                  </h3>
                </div>
                <p className="text-sm text-dojo-muted">
                  Track exam eligibility, record grading scores, and download SIMAA promotion certificates.
                </p>
              </div>
              <Link
                to="/grading"
                className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
              >
                <span>Open Belt Grading</span>
                <ArrowRight className="w-4 h-4 text-dojo-brass" />
              </Link>
            </div>

            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 text-dojo-brass">
                  <CreditCard className="w-5 h-5 shrink-0" />
                  <h3 className="text-base font-semibold text-dojo-text">
                    Fees &amp; Receipts
                  </h3>
                </div>
                <p className="text-sm text-dojo-muted">
                  Generate monthly tuition dues, record payments, and download SIMAA PDF receipts.
                </p>
              </div>
              <Link
                to="/fees"
                className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
              >
                <span>Open Fee Ledger</span>
                <ArrowRight className="w-4 h-4 text-dojo-brass" />
              </Link>
            </div>
          </>
        )}

        {canViewTournaments && (
          <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 text-dojo-brass">
                  <Trophy className="w-5 h-5 shrink-0" />
                  <h3 className="text-base font-semibold text-dojo-text">
                    Tournaments &amp; Live Scoring
                  </h3>
                </div>
                {!canManageTournaments && (
                  <span className="px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-[11px] font-mono text-dojo-muted">
                    View Only
                  </span>
                )}
              </div>
              <p className="text-sm text-dojo-muted">
                {canManageTournaments
                  ? 'Manage tournaments, divisions, guest entries, brackets, and live Kata/Kumite scoreboards.'
                  : 'View tournament divisions, brackets, and live Kata/Kumite scores.'}
              </p>
            </div>
            <Link
              to="/tournaments"
              className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
            >
              <span>{canManageTournaments ? 'Open Tournaments' : 'View Tournaments'}</span>
              <ArrowRight className="w-4 h-4 text-dojo-brass" />
            </Link>
          </div>
        )}

        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-dojo-brass">
                <Megaphone className="w-5 h-5 shrink-0" />
                <h3 className="text-base font-semibold text-dojo-text">
                  Academy Notice Board
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded border border-dojo-border bg-dojo-elevated text-[11px] font-mono tabular-nums text-dojo-muted">
                {recentNotices.length} Latest
              </span>
            </div>

            {recentNotices.length === 0 ? (
              <p className="text-sm text-dojo-muted">
                No notices posted yet. Share grading dates, holidays, or tournament circulars.
              </p>
            ) : (
              <ul className="space-y-2">
                {recentNotices.map((n) => (
                  <li
                    key={n.id}
                    className="p-2.5 rounded-md bg-dojo-elevated border border-dojo-border flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      {n.isPinned && <Pin className="w-3.5 h-3.5 text-dojo-brass shrink-0" />}
                      <span className="text-xs font-medium text-dojo-text truncate">{n.title}</span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded border border-dojo-border bg-dojo-bg text-[10px] font-mono text-dojo-brass shrink-0">
                      {n.category}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link
            to="/notices"
            className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
          >
            <span>Open Notice Board</span>
            <ArrowRight className="w-4 h-4 text-dojo-brass" />
          </Link>
        </div>

        {isAdmin && (
          <>
            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 text-dojo-brass">
                  <Building2 className="w-5 h-5 shrink-0" />
                  <h3 className="text-base font-semibold text-dojo-text">
                    Branch Management
                  </h3>
                </div>
                <p className="text-sm text-dojo-muted">
                  Create, update, and manage active or archived dojo training branches.
                </p>
              </div>
              <Link
                to="/branches"
                className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
              >
                <span>Open Branch Directory</span>
                <ArrowRight className="w-4 h-4 text-dojo-brass" />
              </Link>
            </div>

            <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5 text-dojo-brass">
                  <UserCog className="w-5 h-5 shrink-0" />
                  <h3 className="text-base font-semibold text-dojo-text">
                    Staff &amp; Instructors
                  </h3>
                </div>
                <p className="text-sm text-dojo-muted">
                  Add Branch Instructors and Judges, assign multiple branches, and manage account access.
                </p>
              </div>
              <Link
                to="/staff"
                className="min-h-11 px-4 inline-flex items-center justify-between rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
              >
                <span>Open Staff Management</span>
                <ArrowRight className="w-4 h-4 text-dojo-brass" />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
