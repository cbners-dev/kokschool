import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuthStore, DEMO_ACCOUNTS, ROLE_LABELS } from '@/store/useAuthStore';
import { fieldClass } from '@/components/portal/ui';

export default function PortalLogin() {
  const { login, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/portal" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const result = await login(email, password);
    setSubmitting(false);
    if (!result.success) {
      setError(result.error ?? 'Unable to sign in.');
      return;
    }
    navigate('/portal', { replace: true });
  };

  const quickFill = (accountEmail: string, accountPassword: string) => {
    setEmail(accountEmail);
    setPassword(accountPassword);
    setError('');
  };

  return (
    <div className="grid min-h-screen overflow-x-hidden lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-brand-ink p-10 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 crest-grid opacity-50" />
        <div className="absolute -right-24 top-1/4 h-72 w-72 rounded-full bg-brand-red/25 blur-3xl" />
        <div className="absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-brand-gold/20 blur-3xl" />

        <div className="relative">
          <Logo showText inverse />
        </div>

        <div className="relative my-auto max-w-md py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-gold">
            Digital School Platform
          </span>
          <h1 className="mt-6 font-display text-4xl font-bold leading-[1.1] text-white">
            One secure home for your school community.
          </h1>
          <p className="mt-5 text-sm leading-7 text-white/65">
            Parents, students, teachers and administrators — access results, attendance, fees, admissions and learning
            resources from one connected platform.
          </p>

          <ul className="mt-8 space-y-4">
            {[
              { title: 'Division-scoped access', body: 'Staff see only the division they are responsible for.' },
              { title: 'Online fees & receipts', body: 'Track balances, arrears and payments in real time.' },
              { title: 'Admissions pipeline', body: 'From application to offer letter in one workflow.' },
            ].map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-gold/15 text-brand-gold">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="text-xs leading-5 text-white/50">{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] text-white/35">
          King of Kings Nursery & Primary School · King of Kings International High School
        </p>
      </div>

      {/* Form panel */}
      <div className="flex min-w-0 flex-col overflow-x-hidden bg-white">
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-5">
          <div className="min-w-0 lg:hidden">
            <Logo showText />
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-slate-500 hover:text-brand-red"
            >
              <span className="hidden sm:inline">Back to website</span>
              <span className="sm:hidden">Website</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-6 sm:px-8 sm:py-8">
          <div className="w-full min-w-0 max-w-md">
            <h2 className="font-display text-2xl font-bold text-brand-ink sm:text-3xl">Welcome back</h2>
            <p className="mt-2 text-sm text-slate-500">Sign in to the King of Kings school portal.</p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">Email address</span>
                <span className="relative block">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@kingofkings.sch.ng"
                    autoComplete="username"
                    className={`${fieldClass} !pl-11`}
                    required
                  />
                </span>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">Password</span>
                <span className="relative block">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className={`${fieldClass} !pl-11 pr-11`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>

              {error && (
                <p className="rounded-xl bg-brand-red/5 px-3.5 py-2.5 text-xs font-medium leading-5 text-brand-red ring-1 ring-inset ring-brand-red/15">
                  {error}
                </p>
              )}

              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Signing in…' : 'Sign in to portal'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6">
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-black/5" />
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  Demo access
                </span>
                <span className="h-px flex-1 bg-black/5" />
              </div>
              <p className="mt-3 text-center text-[11px] leading-5 text-slate-400">
                Password for every demo account is <strong className="font-mono text-slate-600">kok1234</strong>. Click
                a role to fill the form.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.user.id}
                    type="button"
                    onClick={() => quickFill(account.email, account.password)}
                    className="rounded-xl border border-black/10 bg-white px-3 py-2.5 text-left transition-colors hover:border-brand-red/40 hover:bg-brand-cream/50"
                  >
                    <span className="block text-[11px] font-bold text-brand-ink">{ROLE_LABELS[account.user.role]}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-slate-400">{account.email}</span>
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-6 text-center text-[11px] leading-5 text-slate-400">
              Are you a prospective parent?{' '}
              <Link to="/admissions#apply" className="font-semibold text-brand-red hover:underline">
                Apply for admission
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
