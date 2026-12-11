import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck, Shield, Sparkles, Ticket } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPass: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Showcase Column */}
      <div className="relative flex flex-col justify-between bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 p-8 text-white lg:w-1/2 lg:p-14">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
            <Ticket className="h-6 w-6 text-indigo-300" />
          </div>
          <span className="text-2xl font-bold tracking-tight">EventPulse</span>
        </div>

        <div className="my-12 max-w-lg space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-3.5 py-1 text-xs font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
            <Sparkles className="h-3.5 w-3.5" />
            Real-time Seat Inventory &amp; Instant Passes
          </div>
          <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
            Discover concerts, summits, and live experiences — booked in seconds.
          </h1>
          <p className="text-base text-slate-300">
            Browse curated upcoming events, filter by venue or price range, lock in guaranteed
            seats, and manage your reservations from one dashboard.
          </p>

          <div className="grid gap-4 pt-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <CalendarCheck className="h-5 w-5 text-emerald-400" />
              <h3 className="mt-2 text-sm font-semibold">Instant Confirmation</h3>
              <p className="mt-1 text-xs text-slate-300">
                Transactional seat locking prevents overselling and tracks every ticket.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
              <Shield className="h-5 w-5 text-amber-300" />
              <h3 className="mt-2 text-sm font-semibold">Flexible Cancellations</h3>
              <p className="mt-1 text-xs text-slate-300">
                Cancel eligible upcoming bookings anytime before doors open.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Built with TypeScript, Express, Prisma SQLite, React &amp; Tailwind CSS.
        </p>
      </div>

      {/* Form Column */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 px-6 py-12 sm:px-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">
              {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === 'login'
                ? 'Welcome back! Enter your credentials to access events.'
                : 'Register in seconds to start booking live events.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Register Account'}
            </button>
          </form>

          <div className="mt-5 text-center text-sm text-slate-600">
            {mode === 'login' ? (
              <>
                New to EventPulse?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Sign in instead
                </button>
              </>
            )}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick Demo Credentials (Seeded)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('alex@eventpulse.com', 'User@123')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/50"
              >
                <span className="block font-semibold text-slate-800">Demo User</span>
                <span className="text-slate-500">alex@eventpulse.com</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@eventpulse.com', 'Admin@123')}
                className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-left text-xs transition hover:border-amber-400"
              >
                <span className="block font-semibold text-amber-900">Demo Admin</span>
                <span className="text-amber-700">admin@eventpulse.com</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
