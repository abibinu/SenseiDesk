import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Calculator, Lock, Mail, Swords } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={user.role === 'Student' ? '/portal' : '/'} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      navigate(loggedInUser?.role === 'Student' ? '/portal' : '/', { replace: true });
    } catch (err) {
      const detail =
        err.response?.data?.detail ||
        err.response?.data?.title ||
        'Unable to sign in. Please check your credentials and try again.';
      setError(detail);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-dojo-bg text-dojo-text flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-dojo-surface border border-dojo-border rounded-lg p-6 sm:p-8 space-y-6">
        <div className="space-y-2 border-b border-dojo-border pb-5">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-6 bg-dojo-crimson rounded-sm shrink-0" />
            <span className="text-xs font-mono uppercase tracking-widest text-dojo-brass">
              Dojo Portal Access
            </span>
          </div>
          <h1 className="text-xl font-bold text-dojo-text leading-snug">
            SenseiDesk – Karate School &amp; Tournament System
          </h1>
          <p className="text-sm text-dojo-muted">
            Sign in with your instructor or administrator credentials.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-md border border-dojo-crimson bg-dojo-crimson/10 text-sm text-dojo-text"
          >
            <AlertCircle className="w-4 h-4 text-dojo-crimson shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-dojo-text">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-dojo-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full min-h-11 pl-10 pr-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-dojo-text">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-dojo-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full min-h-11 pl-10 pr-3 rounded-md bg-dojo-elevated border border-dojo-border text-sm text-dojo-text placeholder:text-dojo-muted focus:outline-none focus:border-dojo-brass"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-11 px-4 rounded-md bg-dojo-crimson hover:bg-dojo-crimson-hover disabled:opacity-60 disabled:cursor-not-allowed text-sm font-semibold text-dojo-text transition-colors cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-5 border-t border-dojo-border space-y-3">
          <p className="text-xs font-mono uppercase tracking-wider text-dojo-muted text-center">
            Public Tools (No Login Required)
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to="/scoreboard/kumite"
              className="min-h-11 px-3 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-xs sm:text-sm font-medium text-dojo-text hover:border-dojo-brass hover:text-dojo-brass transition-colors"
            >
              <Swords className="w-4 h-4 text-dojo-crimson shrink-0" />
              <span>Kumite Scoreboard</span>
            </Link>
            <Link
              to="/scoreboard/kata"
              className="min-h-11 px-3 inline-flex items-center justify-center gap-2 rounded-md bg-dojo-elevated border border-dojo-border text-xs sm:text-sm font-medium text-dojo-text hover:border-dojo-brass hover:text-dojo-brass transition-colors"
            >
              <Calculator className="w-4 h-4 text-dojo-brass shrink-0" />
              <span>Kata Calculator</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
