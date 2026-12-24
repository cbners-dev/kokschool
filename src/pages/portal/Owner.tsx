import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { Badge, Field, Modal, fieldClass } from '@/components/portal/ui';
import { cn } from '@/lib/cn';
import { naira } from '@/store/useDataStore';
import {
  FEATURE_GROUPS,
  FEATURE_META,
  PLAN_DETAILS,
  PLAN_FEATURES,
  PLAN_ORDER,
  PLAN_PRICES,
  effectiveFeatures,
  isBaselineFeature,
  type Feature,
  type PlatformPlan,
} from '@/lib/plans';
import {
  OFFICIAL_CONTACT,
  usePlatformStore,
  type AuditEntry,
  type NewSchoolInput,
  type PaystackMode,
  type PlatformSchool,
  type PlatformSettings,
  type SchoolPaystackKeys,
  type SubscriptionStatus,
} from '@/store/usePlatformStore';

const planTone: Record<PlatformPlan, string> = {
  Basic: 'slate',
  Starter: 'sky',
  Premium: 'gold',
  Professional: 'brand',
};

const planBarTone: Record<PlatformPlan, string> = {
  Basic: 'bg-slate-400',
  Starter: 'bg-sky-500',
  Premium: 'bg-brand-gold',
  Professional: 'bg-brand-red',
};

const subTone: Record<SubscriptionStatus, string> = {
  Active: 'emerald',
  Trial: 'sky',
  'Past due': 'amber',
  Suspended: 'rose',
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const auditDot: Record<string, string> = {
  emerald: 'bg-emerald-500',
  red: 'bg-rose-500',
  sky: 'bg-sky-500',
  amber: 'bg-amber-500',
};

const divisions = ['Nursery & Primary', 'High School'];

function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'ink',
  to,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: React.ReactNode;
  tone?: 'ink' | 'gold' | 'emerald' | 'red';
  to?: string;
}) {
  const toneClass =
    tone === 'gold'
      ? 'bg-brand-gold/15 text-brand-gold-dark'
      : tone === 'emerald'
        ? 'bg-emerald-50 text-emerald-600'
        : tone === 'red'
          ? 'bg-rose-50 text-rose-600'
          : 'bg-brand-ink/5 text-brand-ink';
  const body = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-[9px] font-bold uppercase tracking-wide text-slate-400 sm:text-[10px] sm:tracking-[0.14em]">{label}</p>
        <p className="mt-0.5 truncate font-display text-[15px] font-bold leading-tight text-brand-ink sm:mt-1.5 sm:text-2xl">{value}</p>
        <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">{hint}</p>
      </div>
      <span className={cn('hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex', toneClass)}>
        {icon}
      </span>
    </div>
  );
  if (to) {
    return (
      <Link
        to={to}
        className="group rounded-xl border border-black/5 bg-white p-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-red/20 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 sm:rounded-2xl sm:p-5"
      >
        {body}
        <span className="mt-3 hidden items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 transition-colors group-hover:text-brand-red sm:inline-flex">
          Open <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Link>
    );
  }
  return <div className="rounded-xl border border-black/5 bg-white p-2.5 shadow-sm sm:rounded-2xl sm:p-5">{body}</div>;
}

function Section({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-black/5 bg-white p-5 shadow-sm', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-brand-ink">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-400">{description}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function PageTag({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-brand-ink px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-gold">
      {icon}
      {children}
    </span>
  );
}

function ModeToggle({
  mode,
  onChange,
  size = 'sm',
}: {
  mode: PaystackMode;
  onChange: (mode: PaystackMode) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
      {(['test', 'live'] as PaystackMode[]).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          className={cn(
            'rounded-md px-2.5 font-bold uppercase tracking-wide transition-colors',
            size === 'sm' ? 'py-1 text-[10px]' : 'py-1.5 text-[11px]',
            mode === option
              ? option === 'live'
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-amber-400 text-brand-ink shadow-sm'
              : 'text-slate-500 hover:text-brand-ink',
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function KeyField({
  label,
  value,
  onChange,
  hint,
  secret,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  secret?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-600">
        {label}
        {secret && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="text-[10px] font-bold uppercase tracking-wide text-brand-red hover:underline"
          >
            {visible ? 'Hide' : 'Show'}
          </button>
        )}
      </span>
      <input
        type={secret && !visible ? 'password' : 'text'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={hint}
        className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 font-mono text-[12px] text-brand-ink outline-none transition-colors placeholder:font-sans placeholder:text-slate-300 focus:border-brand-red/40"
      />
    </label>
  );
}

function downloadAuditCsv(entries: AuditEntry[]) {
  const rows = [
    ['Timestamp', 'Actor', 'Action', 'Scope', 'Type'],
    ...entries.map((entry) => [entry.at, entry.actor, entry.action, entry.scope, entry.tone]),
  ];
  const csv = rows
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `kok-platform-audit-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

export default function OwnerDashboard() {
  const schools = usePlatformStore((s) => s.schools);
  const audit = usePlatformStore((s) => s.audit);
  const invoices = usePlatformStore((s) => s.invoices);

  const activeSchools = schools.filter((s) => s.active).length;
  const activeSubs = schools.filter((s) => s.subscription === 'Active');
  const mrr = activeSubs.reduce((sum, s) => sum + s.monthlyFee, 0);
  const students = schools.reduce((sum, s) => sum + s.studentCount, 0);
  const pastDue = schools.filter((s) => s.subscription === 'Past due' || s.subscription === 'Suspended').length;
  const maintenance = schools.filter((s) => s.maintenance).length;

  const revenueByPlan = PLAN_ORDER.map((plan) => ({
    plan,
    amount: schools
      .filter((s) => s.plan === plan && s.subscription === 'Active')
      .reduce((sum, s) => sum + s.monthlyFee, 0),
  }));
  const maxRevenue = Math.max(1, ...revenueByPlan.map((row) => row.amount));

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-brand-ink px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="absolute inset-0 crest-grid opacity-40" />
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-gold/20 blur-2xl" />
        <div className="absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-brand-red/20 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">
              <ShieldCheck className="h-3.5 w-3.5" /> Software owner console
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">Platform control centre</h1>
            <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-white/60">
              You are signed in above every school. Manage subscriptions, maintenance and Paystack
              keys — this console never shows pupil fee collections.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <Badge tone={maintenance > 0 ? 'amber' : 'emerald'}>
              {maintenance > 0 ? `${maintenance} school${maintenance === 1 ? '' : 's'} in maintenance` : 'All systems operational'}
            </Badge>
            <span className="text-[11px] text-white/40">
              {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Schools on platform" value={schools.length} hint={`${activeSchools} active · ${schools.length - activeSchools} suspended`} icon={<Building2 className="h-5 w-5" />} to="/portal/platform/schools" />
        <StatCard label="Active subscriptions" value={activeSubs.length} hint={pastDue > 0 ? `${pastDue} need attention` : 'All invoices up to date'} icon={<Wallet className="h-5 w-5" />} tone="emerald" to="/portal/platform/subscriptions" />
        <StatCard label="Monthly recurring revenue" value={naira(mrr)} hint={`${naira(mrr * 12)} annualised`} icon={<Activity className="h-5 w-5" />} tone="gold" to="/portal/platform/subscriptions" />
        <StatCard label="Students served" value={students.toLocaleString('en-NG')} hint="Across every school tenant" icon={<Users className="h-5 w-5" />} to="/portal/platform/schools" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Section
          title="Subscription revenue by plan"
          description="Active monthly billing only"
          className="xl:col-span-2"
          action={
            <Link to="/portal/platform/subscriptions" className="link-underline text-xs">
              Manage billing <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <div className="space-y-4">
            {revenueByPlan.map((row) => (
              <div key={row.plan}>
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-semibold text-brand-ink">
                    <Badge tone={planTone[row.plan]}>{row.plan}</Badge>
                    <span className="text-slate-400">
                      {schools.filter((s) => s.plan === row.plan).length} schools
                    </span>
                  </span>
                  <span className="font-bold text-brand-ink">{naira(row.amount)}<span className="ml-1 text-[10px] font-medium text-slate-400">/mo</span></span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className={cn('block h-full rounded-full', planBarTone[row.plan])}
                    style={{ width: `${Math.round((row.amount / maxRevenue) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Platform health" description="Live tenant status">
          <ul className="space-y-2.5 text-xs">
            {[
              { label: 'Live tenants', value: schools.filter((s) => s.active && !s.maintenance).length, tone: 'emerald' },
              { label: 'In maintenance', value: maintenance, tone: 'amber' },
              { label: 'Trials running', value: schools.filter((s) => s.subscription === 'Trial').length, tone: 'sky' },
              { label: 'Past due / suspended', value: pastDue, tone: 'red' },
            ].map((row) => (
              <li key={row.label} className="flex items-center justify-between rounded-xl border border-black/5 px-3.5 py-2.5">
                <span className="text-slate-500">{row.label}</span>
                <span
                  className={cn(
                    'font-bold',
                    row.tone === 'red' ? 'text-brand-red' : row.tone === 'emerald' ? 'text-emerald-600' : 'text-brand-ink',
                  )}
                >
                  {row.value}
                </span>
              </li>
            ))}
          </ul>
          <Link to="/portal/platform/schools" className="btn-dark mt-4 w-full !py-2.5 text-[12px]">
            <Building2 className="h-4 w-4" /> Open school management
          </Link>
        </Section>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Section
          title="Schools snapshot"
          description="Subscriptions and current status"
          className="xl:col-span-2"
          action={
            <Link to="/portal/platform/schools" className="link-underline text-xs">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-black/5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">School</th>
                  <th className="py-2.5 pr-3">Plan</th>
                  <th className="py-2.5 pr-3">Students</th>
                  <th className="py-2.5 pr-3">Subscription</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {schools.slice(0, 5).map((s) => (
                  <tr key={s.id} className="border-b border-black/5 last:border-0">
                    <td className="py-2.5 pr-3">
                      <span className="font-bold text-brand-ink">{s.shortName}</span>
                      <span className="block text-[10px] text-slate-400">{s.division}</span>
                    </td>
                    <td className="py-2.5 pr-3"><Badge tone={planTone[s.plan]}>{s.plan}</Badge></td>
                    <td className="py-2.5 pr-3 text-slate-500">{s.studentCount}</td>
                    <td className="py-2.5 pr-3"><Badge tone={subTone[s.subscription]}>{s.subscription}</Badge></td>
                    <td className="py-2.5">
                      <span className={cn('inline-flex items-center gap-1.5 font-semibold', s.active ? 'text-emerald-600' : 'text-brand-red')}>
                        <span className={cn('h-1.5 w-1.5 rounded-full', s.active ? 'bg-emerald-500' : 'bg-brand-red')} />
                        {s.active ? 'Live' : 'Suspended'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          title="Recent subscription payments"
          description="Software billing from schools"
          action={
            <Link to="/portal/platform/subscriptions" className="link-underline text-xs">
              Billing <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <ul className="space-y-2.5">
            {invoices.slice(0, 5).map((invoice) => (
              <li key={invoice.id} className="flex items-center justify-between gap-3 rounded-xl border border-black/5 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-brand-ink">{invoice.schoolName}</p>
                  <p className="text-[10px] text-slate-400">{invoice.period} · {invoice.reference}</p>
                </div>
                <div className="text-right">
                  <p className="text-[12px] font-bold text-emerald-600">{naira(invoice.amount)}</p>
                  <p className="text-[10px] text-slate-400">{formatDate(invoice.paidAt)}</p>
                </div>
              </li>
            ))}
            {invoices.length === 0 && (
              <li className="rounded-xl bg-slate-50 px-3.5 py-6 text-center text-xs text-slate-400">
                No subscription payments recorded yet.
              </li>
            )}
          </ul>
        </Section>
      </div>

      <Section
        title="Recent activity"
        description="Platform audit trail"
        action={
          <Link to="/portal/platform/audit" className="link-underline text-xs">
            Full log <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        <ol className="grid gap-3 sm:grid-cols-2">
          {audit.slice(0, 6).map((entry) => (
            <li key={entry.id} className="flex gap-3 rounded-xl border border-black/5 px-3.5 py-2.5">
              <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', auditDot[entry.tone] ?? 'bg-slate-400')} />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold leading-5 text-brand-ink">{entry.action}</p>
                <p className="text-[10px] text-slate-400">
                  {entry.scope} · {formatDate(entry.at)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Schools management                                                  */
/* ------------------------------------------------------------------ */

const emptySchool: NewSchoolInput = {
  name: '',
  shortName: '',
  division: divisions[0],
  adminName: '',
  adminEmail: '',
  plan: 'Starter',
  monthlyFee: PLAN_PRICES.Starter,
  studentCount: 0,
};

export function OwnerSchools() {
  const schools = usePlatformStore((s) => s.schools);
  const featureOverrides = usePlatformStore((s) => s.featureOverrides);
  const addSchool = usePlatformStore((s) => s.addSchool);
  const updateSchool = usePlatformStore((s) => s.updateSchool);
  const deleteSchool = usePlatformStore((s) => s.deleteSchool);
  const toggleSchoolActive = usePlatformStore((s) => s.toggleSchoolActive);
  const toggleMaintenance = usePlatformStore((s) => s.toggleMaintenance);
  const setSchoolPaystackMode = usePlatformStore((s) => s.setSchoolPaystackMode);
  const setSubscription = usePlatformStore((s) => s.setSubscription);

  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<NewSchoolInput>(emptySchool);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');

  const filtered = schools.filter((school) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      `${school.name} ${school.shortName} ${school.adminEmail} ${school.division}`.toLowerCase().includes(q);
    const matchesFilter =
      filter === 'ALL' ||
      (filter === 'ACTIVE' && school.active && !school.maintenance) ||
      (filter === 'SUSPENDED' && !school.active) ||
      (filter === 'MAINTENANCE' && school.maintenance) ||
      (filter === 'PAST_DUE' && (school.subscription === 'Past due' || school.subscription === 'Suspended'));
    return matchesQuery && matchesFilter;
  });

  const active = schools.filter((s) => s.active).length;
  const inMaintenance = schools.filter((s) => s.maintenance).length;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.adminEmail.trim()) return;
    addSchool(form);
    setForm(emptySchool);
    setShowAdd(false);
    setExpanded(null);
  };

  const remove = (school: PlatformSchool) => {
    if (window.confirm(`Delete ${school.name}? This removes its subscription and Paystack settings.`)) {
      deleteSchool(school.id);
      setExpanded(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTag icon={<Building2 className="h-3.5 w-3.5" />}>Tenant management</PageTag>
          <h1 className="mt-3 font-display text-2xl font-bold text-brand-ink">Schools management</h1>
          <p className="mt-1 text-sm text-slate-500">
            {schools.length} schools · {active} live · {inMaintenance} in maintenance. Add tenants, change plans or
            switch Paystack environments.
          </p>
        </div>
        <button type="button" onClick={() => setShowAdd(true)} className="btn-primary !py-2.5 text-[12px]">
          <Plus className="h-4 w-4" /> Add school
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-4 sm:grid-cols-3">
        <StatCard label="Live tenants" value={active} hint="Accepting users right now" icon={<CheckCircle2 className="h-5 w-5" />} tone="emerald" />
        <StatCard label="Maintenance mode" value={inMaintenance} hint="Schools temporarily paused" icon={<Wrench className="h-5 w-5" />} tone="gold" />
        <StatCard label="Suspended" value={schools.length - active} hint="Access disabled by owner" icon={<PauseCircle className="h-5 w-5" />} tone="red" />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search schools, admins or divisions"
            className={`${fieldClass} !py-2 pl-10 text-[12px]`}
          />
        </div>
        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className={`${fieldClass} !py-2 text-[12px] sm:w-52`}
        >
          <option value="ALL">All schools</option>
          <option value="ACTIVE">Live & healthy</option>
          <option value="MAINTENANCE">In maintenance</option>
          <option value="PAST_DUE">Past due / suspended</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
      </div>

      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">School</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Students</th>
                <th className="px-4 py-3">Subscription</th>
                <th className="px-4 py-3">Paystack</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Manage</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((school) => (
                <Fragment key={school.id}>
                  <tr className="border-t border-black/5 hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <span className="font-bold text-brand-ink">{school.name}</span>
                      <span className="block text-[10px] text-slate-400">{school.division} · {school.adminEmail}</span>
                    </td>
                    <td className="px-4 py-3"><Badge tone={planTone[school.plan]}>{school.plan}</Badge></td>
                    <td className="px-4 py-3 text-slate-600">{school.studentCount}</td>
                    <td className="px-4 py-3"><Badge tone={subTone[school.subscription]}>{school.subscription}</Badge></td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide', school.paystackMode === 'live' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>
                        {school.paystackMode}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('inline-flex items-center gap-1.5 font-semibold', school.active ? 'text-emerald-600' : 'text-brand-red')}>
                        <span className={cn('h-1.5 w-1.5 rounded-full', school.active ? 'bg-emerald-500' : 'bg-brand-red')} />
                        {school.active ? 'Live' : 'Suspended'}
                      </span>
                      {school.maintenance && <span className="block text-[10px] font-medium text-amber-600">maintenance on</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => (prev === school.id ? null : school.id))}
                        className="rounded-lg border border-black/10 px-3 py-1.5 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
                      >
                        {expanded === school.id ? 'Close' : 'Manage'}
                      </button>
                    </td>
                  </tr>
                  {expanded === school.id && (
                    <tr className="border-t border-black/5 bg-slate-50/60">
                      <td colSpan={7} className="px-4 py-4">
                        <div className="grid gap-4 lg:grid-cols-3">
                          <div className="rounded-xl border border-black/5 bg-white p-4">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tenant details</p>
                            <dl className="mt-2 space-y-1.5 text-[11px]">
                              <div className="flex justify-between gap-2"><dt className="text-slate-400">Administrator</dt><dd className="font-semibold text-brand-ink">{school.adminName}</dd></div>
                              <div className="flex justify-between gap-2"><dt className="text-slate-400">Phone</dt><dd className="font-semibold text-brand-ink">{school.phone}</dd></div>
                              <div className="flex justify-between gap-2"><dt className="text-slate-400">Address</dt><dd className="font-semibold text-brand-ink">{school.address}</dd></div>
                              <div className="flex justify-between gap-2"><dt className="text-slate-400">Last payment</dt><dd className="font-semibold text-brand-ink">{formatDate(school.lastPaymentAt)}</dd></div>
                              <div className="flex justify-between gap-2"><dt className="text-slate-400">Next renewal</dt><dd className="font-semibold text-brand-ink">{formatDate(school.nextRenewal)}</dd></div>
                              <div className="flex justify-between gap-2"><dt className="text-slate-400">Monthly fee</dt><dd className="font-semibold text-brand-ink">{naira(school.monthlyFee)}</dd></div>
                            </dl>
                            <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Plan</p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {PLAN_ORDER.map((plan) => (
                                <button
                                  key={plan}
                                  type="button"
                                  onClick={() => updateSchool(school.id, { plan, monthlyFee: PLAN_PRICES[plan] })}
                                  className={cn(
                                    'rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition-colors',
                                    school.plan === plan ? 'bg-brand-ink text-white' : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                                  )}
                                >
                                  {plan}
                                </button>
                              ))}
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/5 pt-2.5">
                              <span className="text-[10px] text-slate-400">
                                {Object.keys(featureOverrides[school.id] ?? {}).length} feature override
                                {Object.keys(featureOverrides[school.id] ?? {}).length === 1 ? '' : 's'}
                              </span>
                              <Link to="/portal/platform/features" className="text-[10px] font-bold text-brand-red hover:underline">
                                Manage features
                              </Link>
                            </div>
                          </div>

                          <div className="rounded-xl border border-black/5 bg-white p-4">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Subscription</p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {(['Active', 'Trial', 'Past due', 'Suspended'] as SubscriptionStatus[]).map((status) => (
                                <button
                                  key={status}
                                  type="button"
                                  onClick={() => setSubscription(school.id, status)}
                                  className={cn(
                                    'rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition-colors',
                                    school.subscription === status
                                      ? 'bg-brand-ink text-white'
                                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                                  )}
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                            <p className="mt-3 text-[10px] text-slate-400">Maintenance mode</p>
                            <button
                              type="button"
                              onClick={() => toggleMaintenance(school.id)}
                              className={cn(
                                'mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors',
                                school.maintenance
                                  ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                              )}
                            >
                              <Wrench className="h-3.5 w-3.5" />
                              {school.maintenance ? 'Turn maintenance off' : 'Turn maintenance on'}
                            </button>
                          </div>

                          <div className="rounded-xl border border-black/5 bg-white p-4">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Paystack environment</p>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <ModeToggle mode={school.paystackMode} onChange={(mode) => setSchoolPaystackMode(school.id, mode)} />
                              <Link to="/portal/platform/paystack" className="text-[10px] font-bold text-brand-red hover:underline">
                                Edit keys
                              </Link>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => toggleSchoolActive(school.id)}
                                className={cn(
                                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold text-white transition-colors',
                                  school.active ? 'bg-brand-red hover:bg-brand-red-dark' : 'bg-emerald-600 hover:bg-emerald-700',
                                )}
                              >
                                {school.active ? <PauseCircle className="h-3.5 w-3.5" /> : <PlayCircle className="h-3.5 w-3.5" />}
                                {school.active ? 'Deactivate school' : 'Activate school'}
                              </button>
                              <button
                                type="button"
                                onClick={() => remove(school)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-[11px] font-bold text-brand-red hover:bg-rose-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-slate-400">
                    No schools match this search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add a school tenant"
        description="Create a new school on the platform. It starts on a trial subscription."
        wide
      >
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="School name" required className="sm:col-span-2">
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={fieldClass} placeholder="e.g. Faith Academy" />
            </Field>
            <Field label="Short name" required>
              <input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} className={fieldClass} placeholder="e.g. Faith Academy" />
            </Field>
            <Field label="Division" required>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })} className={fieldClass}>
                {divisions.map((division) => <option key={division} value={division}>{division}</option>)}
              </select>
            </Field>
            <Field label="Administrator name" required>
              <input value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} className={fieldClass} placeholder="Full name" />
            </Field>
            <Field label="Administrator email" required>
              <input type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} className={fieldClass} placeholder="admin@school.edu.ng" />
            </Field>
            <Field label="Phone">
              <input value={form.phone ?? OFFICIAL_CONTACT.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={fieldClass} placeholder={OFFICIAL_CONTACT.phone} />
            </Field>
            <Field label="Address">
              <input value={form.address ?? OFFICIAL_CONTACT.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={fieldClass} placeholder={OFFICIAL_CONTACT.address} />
            </Field>
            <Field label="Plan" required>
              <select
                value={form.plan}
                onChange={(e) => {
                  const plan = e.target.value as PlatformPlan;
                  setForm({ ...form, plan, monthlyFee: PLAN_PRICES[plan] });
                }}
                className={fieldClass}
              >
                {PLAN_ORDER.map((plan) => (
                  <option key={plan} value={plan}>{plan} — {naira(PLAN_PRICES[plan])}/month</option>
                ))}
              </select>
            </Field>
            <Field label="Monthly fee (₦)" required>
              <input type="number" value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: Number(e.target.value) })} className={fieldClass} />
            </Field>
            <Field label="Student count">
              <input type="number" value={form.studentCount} onChange={(e) => setForm({ ...form, studentCount: Number(e.target.value) })} className={fieldClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <Plus className="h-4 w-4" /> Create school
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Feature access (plan defaults + per-school overrides)               */
/* ------------------------------------------------------------------ */

export function OwnerFeatures() {
  const schools = usePlatformStore((s) => s.schools);
  const featureOverrides = usePlatformStore((s) => s.featureOverrides);
  const updateSchool = usePlatformStore((s) => s.updateSchool);
  const setSchoolFeatureOverride = usePlatformStore((s) => s.setSchoolFeatureOverride);
  const clearSchoolFeatureOverrides = usePlatformStore((s) => s.clearSchoolFeatureOverrides);

  const [selectedId, setSelectedId] = useState<string>(schools[0]?.id ?? '');

  useEffect(() => {
    if (schools.length > 0 && !schools.some((school) => school.id === selectedId)) {
      setSelectedId(schools[0].id);
    }
  }, [schools, selectedId]);

  const selected = schools.find((school) => school.id === selectedId) ?? schools[0];

  if (!selected) {
    return (
      <div className="space-y-6">
        <div>
          <PageTag icon={<ShieldCheck className="h-3.5 w-3.5" />}>Plans &amp; entitlements</PageTag>
          <h1 className="mt-3 font-display text-2xl font-bold text-brand-ink">Feature access</h1>
          <p className="mt-1 text-sm text-slate-500">Add a school tenant before configuring its plan features.</p>
        </div>
        <div className="rounded-2xl border border-black/5 bg-white p-10 text-center text-xs text-slate-400 shadow-sm">
          No schools on the platform yet.
        </div>
      </div>
    );
  }

  const overrides = featureOverrides[selected.id] ?? {};
  const overrideCount = Object.keys(overrides).length;
  const planFeatureSet = new Set<Feature>(PLAN_FEATURES[selected.plan]);
  const effectiveSet = new Set<Feature>(effectiveFeatures(selected.plan, overrides));
  const totalFeatures = FEATURE_GROUPS.reduce((count, group) => count + group.features.length, 0);

  const toggleFeature = (feature: Feature) => {
    if (isBaselineFeature(feature)) return;
    const planHas = planFeatureSet.has(feature);
    const enabledNow = effectiveSet.has(feature);
    const desired = !enabledNow;
    // When the desired state matches the plan default, clear the override so
    // future plan upgrades/downgrades flow through cleanly.
    setSchoolFeatureOverride(selected.id, feature, desired === planHas ? null : desired);
  };

  return (
    <div className="space-y-6">
      <div>
        <PageTag icon={<ShieldCheck className="h-3.5 w-3.5" />}>Plans &amp; entitlements</PageTag>
        <h1 className="mt-3 font-display text-2xl font-bold text-brand-ink">Feature access</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          Choose the subscription plan for each school, then add or remove any individual feature for that
          school without changing its plan tier. Changes apply immediately to the school&apos;s menus,
          dashboard cards and protected pages.
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {schools.map((school) => {
          const count = Object.keys(featureOverrides[school.id] ?? {}).length;
          const active = school.id === selected.id;
          return (
            <button
              key={school.id}
              type="button"
              onClick={() => setSelectedId(school.id)}
              className={cn(
                'flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors',
                active
                  ? 'border-brand-red/40 bg-brand-red/5 shadow-sm'
                  : 'border-black/5 bg-white hover:border-brand-red/20 hover:bg-slate-50',
              )}
            >
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-bold text-brand-ink">{school.name}</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-400">
                  {school.division} · {school.adminEmail}
                </span>
                <span className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge tone={planTone[school.plan]}>{school.plan}</Badge>
                  <Badge tone={subTone[school.subscription]}>{school.subscription}</Badge>
                  {count > 0 && <Badge tone="amber">{count} override{count === 1 ? '' : 's'}</Badge>}
                </span>
              </span>
              {school.id === selected.id && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
              )}
            </button>
          );
        })}
      </div>

      <Section
        title={`${selected.name} · plan and features`}
        description={`${selected.adminEmail} · ${selected.active ? 'live tenant' : 'suspended tenant'}`}
        action={<Badge tone={planTone[selected.plan]}>{selected.plan}</Badge>}
      >
        <div className="grid gap-2 lg:grid-cols-4">
          {PLAN_ORDER.map((plan) => {
            const active = selected.plan === plan;
            return (
              <button
                key={plan}
                type="button"
                onClick={() => updateSchool(selected.id, { plan, monthlyFee: PLAN_PRICES[plan] })}
                className={cn(
                  'rounded-xl border p-3.5 text-left transition-colors',
                  active
                    ? 'border-brand-red/50 bg-brand-red/5 ring-1 ring-brand-red/20'
                    : 'border-black/5 bg-white hover:border-brand-red/20 hover:bg-slate-50',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <Badge tone={planTone[plan]}>{plan}</Badge>
                  {active && <span className="text-[9px] font-bold uppercase tracking-wider text-brand-red">Current</span>}
                </span>
                <span className="mt-2 block font-display text-lg font-bold text-brand-ink">
                  {naira(PLAN_PRICES[plan])}
                  <span className="ml-1 text-[10px] font-medium text-slate-400">/ month</span>
                </span>
                <span className="mt-1 block text-[10px] leading-4 text-slate-400">{PLAN_DETAILS[plan].summary}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-black/5 px-3.5 py-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Enabled features</p>
            <p className="mt-0.5 font-display text-lg font-bold text-brand-ink">
              {effectiveSet.size}
              <span className="ml-1 text-[10px] font-medium text-slate-400">/ {totalFeatures}</span>
            </p>
          </div>
          <div className="rounded-xl border border-black/5 px-3.5 py-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Plan default</p>
            <p className="mt-0.5 font-display text-lg font-bold text-brand-ink">{PLAN_FEATURES[selected.plan].length}</p>
          </div>
          <div className="rounded-xl border border-black/5 px-3.5 py-3">
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Custom overrides</p>
            <p className="mt-0.5 font-display text-lg font-bold text-brand-ink">{overrideCount}</p>
          </div>
        </div>

        {overrideCount > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-800">
            <span>
              {overrideCount} feature{overrideCount === 1 ? '' : 's'} on this school differ from the{' '}
              {selected.plan} plan default.
            </span>
            <button
              type="button"
              onClick={() => clearSchoolFeatureOverrides(selected.id)}
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100"
            >
              Reset all to plan defaults
            </button>
          </div>
        )}
      </Section>

      <div className="space-y-4">
        {FEATURE_GROUPS.map((group) => {
          const enabledInGroup = group.features.filter((feature) => effectiveSet.has(feature)).length;
          return (
            <section key={group.label} className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 px-4 py-3 sm:px-5">
                <div>
                  <h2 className="text-sm font-bold text-brand-ink">{group.label}</h2>
                  <p className="text-[10px] text-slate-400">
                    {enabledInGroup} of {group.features.length} enabled for {selected.shortName}
                  </p>
                </div>
              </div>
              <div className="divide-y divide-black/5">
                {group.features.map((feature) => {
                  const meta = FEATURE_META[feature];
                  const inPlan = planFeatureSet.has(feature);
                  const enabled = effectiveSet.has(feature);
                  const override = overrides[feature];
                  const baseline = isBaselineFeature(feature);
                  return (
                    <div
                      key={feature}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[12px] font-bold text-brand-ink">{meta.label}</p>
                          {baseline ? (
                            <Badge tone="slate">Always on</Badge>
                          ) : inPlan ? (
                            <Badge tone="emerald">In plan</Badge>
                          ) : (
                            <Badge tone="slate">Not in plan</Badge>
                          )}
                          {override === true && (
                            <Badge tone={inPlan ? 'sky' : 'emerald'}>
                              {inPlan ? 'Confirmed by owner' : 'Added by owner'}
                            </Badge>
                          )}
                          {override === false && <Badge tone="amber">Removed by owner</Badge>}
                        </div>
                        <p className="mt-0.5 text-[11px] leading-5 text-slate-400">{meta.description}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {override !== undefined && !baseline && (
                          <button
                            type="button"
                            onClick={() => setSchoolFeatureOverride(selected.id, feature, null)}
                            className="rounded-lg border border-black/10 px-2 py-1 text-[10px] font-bold text-slate-500 transition-colors hover:border-brand-red/40 hover:text-brand-red"
                          >
                            Follow plan
                          </button>
                        )}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`${enabled ? 'Disable' : 'Enable'} ${meta.label} for ${selected.name}`}
                          disabled={baseline}
                          onClick={() => toggleFeature(feature)}
                          className={cn(
                            'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 disabled:cursor-not-allowed disabled:opacity-60',
                            enabled ? 'bg-emerald-500' : 'bg-slate-300',
                          )}
                        >
                          <span
                            className={cn(
                              'inline-block h-4 w-4 rounded-full bg-white shadow transition-transform',
                              enabled ? 'translate-x-6' : 'translate-x-1',
                            )}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <p className="rounded-2xl border border-black/5 bg-white px-4 py-3 text-[11px] leading-5 text-slate-500 shadow-sm">
        Each school resolves its effective features from its plan plus the explicit overrides above. When
        you change a school&apos;s plan, its overrides stay in place; use <strong>Follow plan</strong> or{' '}
        <strong>Reset all to plan defaults</strong> to let the new tier take full effect.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Subscriptions                                                       */
/* ------------------------------------------------------------------ */

export function OwnerSubscriptions() {
  const schools = usePlatformStore((s) => s.schools);
  const invoices = usePlatformStore((s) => s.invoices);
  const recordPayment = usePlatformStore((s) => s.recordPayment);
  const setSubscription = usePlatformStore((s) => s.setSubscription);

  const activeSubs = schools.filter((s) => s.subscription === 'Active');
  const mrr = activeSubs.reduce((sum, s) => sum + s.monthlyFee, 0);
  const pastDue = schools.filter((s) => s.subscription === 'Past due' || s.subscription === 'Suspended');
  const pastDueValue = pastDue.reduce((sum, s) => sum + s.monthlyFee, 0);

  return (
    <div className="space-y-6">
      <div>
        <PageTag icon={<Wallet className="h-3.5 w-3.5" />}>Software billing</PageTag>
        <h1 className="mt-3 font-display text-2xl font-bold text-brand-ink">Subscriptions</h1>
        <p className="mt-1 text-sm text-slate-500">
          These are the software fees schools pay the platform owner — separate from the schools&apos; own pupil fees.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-4 sm:grid-cols-3">
        <StatCard label="Monthly recurring revenue" value={naira(mrr)} hint={`${activeSubs.length} active subscriptions`} icon={<Wallet className="h-5 w-5" />} tone="emerald" />
        <StatCard label="Annualised run-rate" value={naira(mrr * 12)} hint="Based on current MRR" icon={<Activity className="h-5 w-5" />} tone="gold" />
        <StatCard label="At risk" value={naira(pastDueValue)} hint={`${pastDue.length} past due or suspended`} icon={<AlertTriangle className="h-5 w-5" />} tone="red" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLAN_ORDER.map((plan) => {
          const count = schools.filter((s) => s.plan === plan).length;
          return (
            <div key={plan} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <Badge tone={planTone[plan]}>{plan}</Badge>
                <span className="text-[10px] font-semibold text-slate-400">{count} schools</span>
              </div>
              <p className="mt-3 font-display text-2xl font-bold text-brand-ink">
                {naira(PLAN_PRICES[plan])}
                <span className="ml-1 text-[11px] font-medium text-slate-400">/ school / month</span>
              </p>
              <p className="mt-1 text-[11px] leading-5 text-slate-400">
                {PLAN_DETAILS[plan].summary}
              </p>
            </div>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="border-b border-black/5 px-5 py-4">
          <h2 className="text-sm font-bold text-brand-ink">School subscriptions</h2>
          <p className="text-xs text-slate-400">Record a payment to renew a school for another month.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">School</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Monthly</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last payment</th>
                <th className="px-4 py-3">Next renewal</th>
                <th className="px-4 py-3 text-right">Billing action</th>
              </tr>
            </thead>
            <tbody>
              {schools.map((school) => (
                <tr key={school.id} className="border-t border-black/5">
                  <td className="px-4 py-3">
                    <span className="font-bold text-brand-ink">{school.shortName}</span>
                    <span className="block text-[10px] text-slate-400">{school.adminEmail}</span>
                  </td>
                  <td className="px-4 py-3"><Badge tone={planTone[school.plan]}>{school.plan}</Badge></td>
                  <td className="px-4 py-3 font-semibold text-brand-ink">{naira(school.monthlyFee)}</td>
                  <td className="px-4 py-3"><Badge tone={subTone[school.subscription]}>{school.subscription}</Badge></td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(school.lastPaymentAt)}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(school.nextRenewal)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => recordPayment(school.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-emerald-700"
                      >
                        <RefreshCw className="h-3 w-3" /> Record payment
                      </button>
                      {school.subscription !== 'Suspended' ? (
                        <button
                          type="button"
                          onClick={() => setSubscription(school.id, 'Suspended')}
                          className="rounded-lg border border-black/10 px-2.5 py-1.5 text-[10px] font-bold text-brand-red hover:bg-rose-50"
                        >
                          Pause
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSubscription(school.id, 'Active')}
                          className="rounded-lg border border-black/10 px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50"
                        >
                          Resume
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <div className="border-b border-black/5 px-5 py-4">
          <h2 className="text-sm font-bold text-brand-ink">Billing history</h2>
          <p className="text-xs text-slate-400">Recorded subscription payments and references.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">School</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoices.slice(0, 30).map((invoice) => (
                <tr key={invoice.id} className="border-t border-black/5">
                  <td className="px-4 py-3 text-slate-500">{formatDate(invoice.paidAt)}</td>
                  <td className="px-4 py-3 font-semibold text-brand-ink">{invoice.schoolName}</td>
                  <td className="px-4 py-3 text-slate-500">{invoice.period}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400">{invoice.reference}</td>
                  <td className="px-4 py-3"><Badge tone={invoice.status === 'Paid' ? 'emerald' : invoice.status === 'Pending' ? 'amber' : 'rose'}>{invoice.status}</Badge></td>
                  <td className="px-4 py-3 text-right font-bold text-brand-ink">{naira(invoice.amount)}</td>
                </tr>
              ))}
              {invoices.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">No payments recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Paystack                                                           */
/* ------------------------------------------------------------------ */

function SchoolKeyEditor({ school }: { school: PlatformSchool }) {
  const stored = usePlatformStore((s) => s.schoolKeys[school.id]);
  const update = usePlatformStore((s) => s.updateSchoolPaystackKeys);
  const [form, setForm] = useState<SchoolPaystackKeys>(
    stored ?? { testPublic: '', testSecret: '', livePublic: '', liveSecret: '' },
  );
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (stored) setForm(stored);
  }, [stored]);

  const save = () => {
    update(school.id, form);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-bold text-brand-ink">{school.name}</p>
          <p className="text-[10px] text-slate-400">School-level keys used for pupil fee collection</p>
        </div>
        <ModeToggle mode={school.paystackMode} onChange={(mode) => usePlatformStore.getState().setSchoolPaystackMode(school.id, mode)} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <KeyField label="Test public key" value={form.testPublic} onChange={(v) => setForm({ ...form, testPublic: v })} hint="pk_test_..." />
        <KeyField label="Test secret key" value={form.testSecret} onChange={(v) => setForm({ ...form, testSecret: v })} hint="sk_test_..." secret />
        <KeyField label="Live public key" value={form.livePublic} onChange={(v) => setForm({ ...form, livePublic: v })} hint="pk_live_..." />
        <KeyField label="Live secret key" value={form.liveSecret} onChange={(v) => setForm({ ...form, liveSecret: v })} hint="sk_live_..." secret />
      </div>
      <div className="flex items-center justify-end gap-3">
        {saved && <span className="text-[11px] font-semibold text-emerald-600">Saved</span>}
        <button type="button" onClick={save} className="btn-primary !py-2 text-[12px]">
          Save school keys
        </button>
      </div>
    </div>
  );
}

export function OwnerPaystack() {
  const settings = usePlatformStore((s) => s.settings);
  const schools = usePlatformStore((s) => s.schools);
  const updateSettings = usePlatformStore((s) => s.updateSettings);
  const [form, setForm] = useState<PlatformSettings>(settings);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  return (
    <div className="space-y-6">
      <div>
        <PageTag icon={<CreditCard className="h-3.5 w-3.5" />}>Payment infrastructure</PageTag>
        <h1 className="mt-3 font-display text-2xl font-bold text-brand-ink">Paystack setup</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure the owner&apos;s own keys for subscription billing, then manage the keys each school uses for its
          pupil fees.
        </p>
      </div>

      <Section
        title="Owner Paystack account"
        description="Used to charge schools for software subscriptions"
        action={
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active mode</span>
            <ModeToggle mode={form.mode} size="md" onChange={(mode) => setForm({ ...form, mode })} />
          </div>
        }
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800"><KeyRound className="h-3.5 w-3.5" /> Test environment</p>
              {form.mode === 'test' && <Badge tone="amber">In use</Badge>}
            </div>
            <div className="mt-3 space-y-3">
              <KeyField label="Test public key" value={form.testPublic} onChange={(v) => setForm({ ...form, testPublic: v })} />
              <KeyField label="Test secret key" value={form.testSecret} onChange={(v) => setForm({ ...form, testSecret: v })} secret />
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800"><KeyRound className="h-3.5 w-3.5" /> Live environment</p>
              {form.mode === 'live' && <Badge tone="emerald">In use</Badge>}
            </div>
            <div className="mt-3 space-y-3">
              <KeyField label="Live public key" value={form.livePublic} onChange={(v) => setForm({ ...form, livePublic: v })} />
              <KeyField label="Live secret key" value={form.liveSecret} onChange={(v) => setForm({ ...form, liveSecret: v })} secret />
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={() => updateSettings(form)} className="btn-primary !py-2.5 text-[12px]">
            Save owner keys
          </button>
        </div>
      </Section>

      <Section title="School Paystack accounts" description="Each school can run in test or live mode independently">
        <div className="space-y-4">
          {schools.map((school) => (
            <div key={school.id} className="rounded-xl border border-black/5 p-4">
              <SchoolKeyEditor school={school} />
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Audit log                                                          */
/* ------------------------------------------------------------------ */

export function OwnerAudit() {
  const audit = usePlatformStore((s) => s.audit);
  const [scope, setScope] = useState('ALL');

  const scopes = useMemo(() => ['ALL', ...new Set(audit.map((entry) => entry.scope))], [audit]);
  const filtered = scope === 'ALL' ? audit : audit.filter((entry) => entry.scope === scope);

  const toneLabel = (tone: AuditEntry['tone']) =>
    tone === 'emerald' ? 'Success' : tone === 'red' ? 'Critical' : tone === 'amber' ? 'Warning' : 'Info';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTag icon={<ShieldCheck className="h-3.5 w-3.5" />}>Governance</PageTag>
          <h1 className="mt-3 font-display text-2xl font-bold text-brand-ink">Audit logs</h1>
          <p className="mt-1 text-sm text-slate-500">Every platform-level action taken by the software owner.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs text-brand-ink outline-none focus:border-brand-red/40"
          >
            {scopes.map((item) => (
              <option key={item} value={item}>{item === 'ALL' ? 'All schools' : item}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => downloadAuditCsv(filtered)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        <ol className="divide-y divide-black/5">
          {filtered.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', auditDot[entry.tone] ?? 'bg-slate-400')} />
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold text-brand-ink">{entry.action}</p>
                <p className="text-[10px] text-slate-400">
                  {entry.scope} · {entry.actor} · {new Date(entry.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
              <Badge tone={entry.tone === 'emerald' ? 'emerald' : entry.tone === 'red' ? 'rose' : entry.tone}>
                {toneLabel(entry.tone)}
              </Badge>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-5 py-10 text-center text-xs text-slate-400">No audit entries for this filter.</li>
          )}
        </ol>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Platform settings                                                  */
/* ------------------------------------------------------------------ */

export function OwnerSettings() {
  const settings = usePlatformStore((s) => s.settings);
  const updateSettings = usePlatformStore((s) => s.updateSettings);
  const resetPlatform = usePlatformStore((s) => s.resetPlatform);
  const [form, setForm] = useState<PlatformSettings>(settings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const save = () => {
    updateSettings(form);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <PageTag icon={<Wrench className="h-3.5 w-3.5" />}>Configuration</PageTag>
        <h1 className="mt-3 font-display text-2xl font-bold text-brand-ink">Platform settings</h1>
        <p className="mt-1 text-sm text-slate-500">Owner contact details, support information and demo data controls.</p>
      </div>

      <Section title="Owner & support contact" description="Shown to schools when they need help">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold text-slate-600">Support email</span>
            <input
              value={form.supportEmail}
              onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-[12px] text-brand-ink outline-none focus:border-brand-red/40"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold text-slate-600">Support phone</span>
            <input
              value={form.supportPhone}
              onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-[12px] text-brand-ink outline-none focus:border-brand-red/40"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold text-slate-600">Address</span>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-[12px] text-brand-ink outline-none focus:border-brand-red/40"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-bold text-slate-600">Platform notice</span>
            <textarea
              rows={3}
              value={form.notice}
              onChange={(e) => setForm({ ...form, notice: e.target.value })}
              placeholder="Optional message shown on the owner console and school dashboards."
              className="w-full rounded-lg border border-black/10 bg-white px-3 py-2 text-[12px] text-brand-ink outline-none focus:border-brand-red/40"
            />
          </label>
        </div>
        <div className="mt-4 flex items-center justify-end gap-3">
          {saved && <span className="text-[11px] font-semibold text-emerald-600">Preferences saved</span>}
          <button type="button" onClick={save} className="btn-primary !py-2.5 text-[12px]">Save preferences</button>
        </div>
      </Section>

      <Section title="Demo data" description="Restore the seeded schools, subscriptions and audit log">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
          <div>
            <p className="text-[12px] font-bold text-rose-800">Reset platform console</p>
            <p className="text-[11px] text-rose-600">Any school status, maintenance and key changes will be discarded.</p>
          </div>
          <button
            type="button"
            onClick={resetPlatform}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-red px-3 py-2 text-[11px] font-bold text-white hover:bg-brand-red-dark"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Reset demo data
          </button>
        </div>
      </Section>
    </div>
  );
}
