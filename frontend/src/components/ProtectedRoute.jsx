import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-dojo-bg flex items-center justify-center p-6">
        <div className="bg-dojo-surface border border-dojo-border rounded-lg px-6 py-4 text-sm text-dojo-muted">
          Verifying session...
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-screen bg-dojo-bg flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-dojo-surface border border-dojo-border rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-3 text-dojo-crimson">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <h1 className="text-lg font-semibold text-dojo-text">Access Restricted</h1>
          </div>
          <p className="text-sm text-dojo-muted">
            Your current role (<span className="text-dojo-brass font-mono">{user.role}</span>) does not have permission to view this section.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center min-h-11 px-4 rounded-md bg-dojo-elevated border border-dojo-border text-sm font-medium text-dojo-text hover:border-dojo-brass transition-colors"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
