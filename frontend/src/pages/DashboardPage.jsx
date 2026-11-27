import { Link } from 'react-router-dom';
import { ArrowRight, Building2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

const ADMIN_ROLES = ['ChiefInstructor', 'Admin'];

export default function DashboardPage() {
  const { user } = useAuth();
  const isAdmin = user && ADMIN_ROLES.includes(user.role);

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
        {isAdmin && (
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
        )}

        <div className="bg-dojo-surface border border-dojo-border rounded-lg p-5 space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-dojo-muted">
            System Status
          </p>
          <h3 className="text-base font-semibold text-dojo-text">
            Slice 1 Foundation Active
          </h3>
          <p className="text-sm text-dojo-muted leading-relaxed">
            Authentication, role-based access control, and branch administration are live. Student profiles, attendance, belt grading, fees, and tournament scoreboards will be enabled in upcoming slices.
          </p>
        </div>
      </div>
    </div>
  );
}
