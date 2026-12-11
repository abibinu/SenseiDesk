import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { notifyUnseenItems } from '../utils/browserNotifications';
import { buildStudentAlerts } from '../utils/studentAlerts';
import { isWebPushSupported, subscribeToWebPush } from '../utils/webPush';
import {
  Award,
  Building2,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  ShieldCheck,
  Trophy,
  User,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];
const STAFF_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor'];
const TOURNAMENT_ROLES = ['ChiefInstructor', 'Admin', 'BranchInstructor', 'Judge'];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const isStudent = user?.role === 'Student';
  const isAdmin = user && ADMIN_ROLES.includes(user.role);
  const isStaff = user && STAFF_ROLES.includes(user.role);
  const canAccessTournaments = user && TOURNAMENT_ROLES.includes(user.role);

  useEffect(() => {
    if (!user) return undefined;

    if (isWebPushSupported() && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      subscribeToWebPush(api).catch(() => {});
    }

    let cancelled = false;
    async function pollUpdates() {
      if (cancelled) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      try {
        const [noticesRes, portalRes] = await Promise.all([
          api.get('/api/notices').catch(() => ({ data: [] })),
          isStudent ? api.get('/api/portal/dashboard').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
        ]);
        if (cancelled) return;
        const noticeList = Array.isArray(noticesRes.data) ? noticesRes.data : [];
        const alerts = portalRes.data ? buildStudentAlerts(portalRes.data) : [];
        await notifyUnseenItems(noticeList, alerts);
      } catch {
        // Ignore background poll errors
      }
    }

    const intervalId = window.setInterval(pollUpdates, 30000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [user, isStudent]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  function closeSidebar() {
    setSidebarOpen(false);
  }

  const navLinkClass = ({ isActive }) =>
    [
      'flex items-center gap-3 min-h-11 px-3 rounded-md text-sm font-medium border transition-colors',
      isActive
        ? 'bg-dojo-elevated border-dojo-brass/50 text-dojo-brass'
        : 'border-transparent text-dojo-text hover:bg-dojo-elevated hover:border-dojo-border',
    ].join(' ');

  const sidebarContent = (
    <div className="flex flex-col h-full bg-dojo-surface border-r border-dojo-border">
      <div className="h-16 px-4 flex items-center justify-between border-b border-dojo-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-2.5 h-6 bg-dojo-crimson rounded-sm shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-dojo-text truncate">
              SenseiDesk
            </p>
            <p className="text-[11px] text-dojo-brass truncate">
              Karate School &amp; Tournament
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeSidebar}
          aria-label="Close navigation menu"
          className="lg:hidden min-h-11 min-w-11 inline-flex items-center justify-center rounded-md text-dojo-muted hover:text-dojo-text hover:bg-dojo-elevated"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {isStudent ? (
          <>
            <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-dojo-muted">
              Student Portal
            </p>
            <NavLink to="/portal" onClick={closeSidebar} className={navLinkClass}>
              <User className="w-4 h-4 shrink-0" />
              <span>My Portal</span>
            </NavLink>
            <NavLink to="/notices" onClick={closeSidebar} className={navLinkClass}>
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>Notices</span>
            </NavLink>
          </>
        ) : (
          <>
            <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-dojo-muted">
              Core
            </p>
            <NavLink to="/" end onClick={closeSidebar} className={navLinkClass}>
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>Dashboard</span>
            </NavLink>
            <NavLink to="/notices" onClick={closeSidebar} className={navLinkClass}>
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>Notices</span>
            </NavLink>

            {isAdmin && (
              <>
                <NavLink to="/branches" onClick={closeSidebar} className={navLinkClass}>
                  <Building2 className="w-4 h-4 shrink-0" />
                  <span>Branches</span>
                </NavLink>
                <NavLink to="/staff" onClick={closeSidebar} className={navLinkClass}>
                  <UserCog className="w-4 h-4 shrink-0" />
                  <span>Staff</span>
                </NavLink>
              </>
            )}

            {isStaff && (
              <>
                <NavLink to="/students" onClick={closeSidebar} className={navLinkClass}>
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Students</span>
                </NavLink>
                <NavLink to="/attendance" onClick={closeSidebar} className={navLinkClass}>
                  <CalendarCheck className="w-4 h-4 shrink-0" />
                  <span>Attendance</span>
                </NavLink>
                <NavLink to="/grading" onClick={closeSidebar} className={navLinkClass}>
                  <Award className="w-4 h-4 shrink-0" />
                  <span>Belt Grading</span>
                </NavLink>
                <NavLink to="/fees" onClick={closeSidebar} className={navLinkClass}>
                  <CreditCard className="w-4 h-4 shrink-0" />
                  <span>Fees &amp; Receipts</span>
                </NavLink>
              </>
            )}

            {canAccessTournaments && (
              <>
                <p className="px-3 pt-5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-dojo-muted">
                  Competitions
                </p>
                <NavLink to="/tournaments" onClick={closeSidebar} className={navLinkClass}>
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>Tournaments</span>
                </NavLink>
              </>
            )}
          </>
        )}
      </nav>

      <div className="p-3 border-t border-dojo-border">
        <div className="p-3 rounded-lg bg-dojo-elevated border border-dojo-border space-y-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-md bg-dojo-bg border border-dojo-brass/40 flex items-center justify-center text-dojo-brass shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-dojo-text truncate">
                {user?.fullName}
              </p>
              <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-dojo-brass/40 bg-dojo-bg text-[10px] font-mono text-dojo-brass">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span>{user?.role}</span>
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-dojo-border flex items-center gap-2 min-w-0 text-dojo-muted">
            <Mail className="w-3.5 h-3.5 text-dojo-brass shrink-0" />
            <span className="text-[11px] font-mono truncate">
              {user?.email}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-dojo-bg text-dojo-text flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-64 shrink-0">
        <div className="fixed inset-y-0 left-0 w-64">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-dojo-bg/80"
            onClick={closeSidebar}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-dojo-surface border-b border-dojo-border px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-h-11 min-w-11 inline-flex items-center justify-center rounded-md border border-dojo-border bg-dojo-elevated text-dojo-text hover:border-dojo-brass"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-dojo-text truncate">
              SenseiDesk
              <span className="hidden sm:inline">
                {' '}
                – Karate School &amp; Tournament System
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-sm font-medium text-dojo-text leading-tight">
                {user?.fullName}
              </span>
              <span className="text-[11px] font-mono text-dojo-brass">
                {user?.role}
              </span>
            </div>
            <span className="sm:hidden inline-flex items-center px-2 py-1 rounded border border-dojo-brass/40 bg-dojo-elevated text-[11px] font-mono text-dojo-brass">
              {user?.role}
            </span>

            <button
              type="button"
              onClick={() => setConfirmLogoutOpen(true)}
              className="min-h-11 px-3 inline-flex items-center gap-2 rounded-md border border-dojo-border bg-dojo-elevated text-sm font-medium text-dojo-text hover:border-dojo-crimson hover:text-dojo-crimson transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {confirmLogoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-dojo-bg/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-modal-title"
        >
          <div className="w-full max-w-sm bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-4">
            <h2 id="logout-modal-title" className="text-base font-semibold text-dojo-text">
              Confirm Logout
            </h2>
            <p className="text-sm text-dojo-muted">
              Are you sure you want to log out of your current session?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-dojo-border">
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(false)}
                className="min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover text-sm font-semibold text-dojo-text cursor-pointer"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
