import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Landmark,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Badge, Field, Modal, fieldClass } from '@/components/portal/ui';
import { cn } from '@/lib/cn';
import { makePaymentReference, startPaystackCheckout } from '@/lib/payments';
import {
  fetchSchoolSubscriptions,
  recordSchoolSubscriptionPayment,
  type PlatformPublicConfig,
} from '@/lib/platformSync';
import {
  FEATURE_META,
  PLAN_DETAILS,
  PLAN_FEATURES,
  SCHOOL_FEATURES,
  effectiveFeatures,
} from '@/lib/plans';
import { naira } from '@/store/useDataStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  usePlatformStore,
  type PlatformInvoice,
  type PlatformSchool,
} from '@/store/usePlatformStore';

/** Extra admin aliases that are not stored as the tenant's primary
 *  `adminEmail` (the shared group account oversees both King of Kings campuses). */
const SUBSCRIPTION_ALIASES: Record<string, string[]> = {
  'admin@kingofkings.sch.ng': ['ssch-kok-primary', 'ssch-kok-high'],
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const monthLabel = () =>
  new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

const subTone = (status: PlatformSchool['subscription']): 'emerald' | 'amber' | 'rose' | 'sky' =>
  status === 'Active'
    ? 'emerald'
    : status === 'Trial'
      ? 'sky'
      : status === 'Past due'
        ? 'amber'
        : 'rose';

const invoiceTone = (status: PlatformInvoice['status']) =>
  status === 'Paid' ? 'emerald' : status === 'Pending' ? 'amber' : 'rose';

interface Receipt {
  school: PlatformSchool;
  amount: number;
  reference: string;
  method: string;
  date: string;
  period: string;
}

function Metric({
  label,
  value,
  hint,
  icon,
  tone = 'ink',
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  tone?: 'ink' | 'gold' | 'emerald' | 'red';
}) {
  const toneClass =
    tone === 'gold'
      ? 'bg-brand-gold/15 text-brand-gold-dark'
      : tone === 'emerald'
        ? 'bg-emerald-50 text-emerald-600'
        : tone === 'red'
          ? 'bg-rose-50 text-rose-600'
          : 'bg-brand-ink/5 text-brand-ink';
  return (
    <div className="rounded-xl border border-black/5 bg-white p-2.5 shadow-sm sm:rounded-2xl sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[9px] font-bold uppercase tracking-wide text-slate-400 sm:text-[10px] sm:tracking-[0.14em]">{label}</p>
          <p className="mt-0.5 truncate font-display text-[15px] font-bold leading-tight text-brand-ink sm:mt-1.5 sm:text-xl">{value}</p>
          <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">{hint}</p>
        </div>
        <span className={cn('hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex', toneClass)}>
          {icon}
        </span>
      </div>
    </div>
  );
}

export default function Subscription() {
  const user = useAuthStore((s) => s.user);
  const localSchools = usePlatformStore((s) => s.schools);
  const localInvoices = usePlatformStore((s) => s.invoices);
  const localSettings = usePlatformStore((s) => s.settings);
  const localOverrides = usePlatformStore((s) => s.featureOverrides);

  const [remote, setRemote] = useState<Awaited<ReturnType<typeof fetchSchoolSubscriptions>> | null>(null);
  const [ready, setReady] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const [paySchool, setPaySchool] = useState<PlatformSchool | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'Paystack' | 'Bank transfer'>('Bank transfer');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const refresh = useCallback(async () => {
    const next = await fetchSchoolSubscriptions();
    setRemote(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    void fetchSchoolSubscriptions()
      .then((next) => {
        if (active) setRemote(next);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const email = (user?.email ?? '').toLowerCase();
  const aliases = useMemo(() => SUBSCRIPTION_ALIASES[email] ?? [], [email]);

  const myLocalSchools = useMemo(
    () =>
      localSchools.filter(
        (school) => school.adminEmail.toLowerCase() === email || aliases.includes(school.id),
      ),
    [localSchools, email, aliases],
  );

  const usingRemote = Boolean(remote?.live);
  const schools = usingRemote && remote!.schools.length > 0 ? remote!.schools : myLocalSchools;
  const invoices =
    usingRemote && remote!.schools.length > 0
      ? remote!.invoices
      : localInvoices.filter((invoice) => myLocalSchools.some((school) => school.id === invoice.schoolId));

  const config: PlatformPublicConfig | null =
    remote?.config ??
    (localSettings
      ? {
          mode: localSettings.mode,
          testPublicKey: localSettings.testPublic,
          livePublicKey: localSettings.livePublic,
          supportEmail: localSettings.supportEmail,
          supportPhone: localSettings.supportPhone,
          notice: localSettings.notice,
        }
      : null);

  const active = schools.find((school) => school.id === activeId) ?? schools[0];
  const activeInvoices = active
    ? invoices.filter((invoice) => invoice.schoolId === active.id)
    : [];
  const activeOverrides = active
    ? (usingRemote && remote && remote.schools.length > 0
        ? remote.overrides[active.id] ?? {}
        : localOverrides[active.id] ?? {})
    : {};
  const activeFeatures = active ? effectiveFeatures(active.plan, activeOverrides) : [];
  const activeFeatureSet = new Set(activeFeatures);
  const activePlan = active ? PLAN_DETAILS[active.plan] : null;
  const excludedFeatures = active
    ? SCHOOL_FEATURES.filter((feature) => !activeFeatureSet.has(feature))
    : [];
  const activeOverrideCount = Object.keys(activeOverrides).length;
  const activePlanTone =
    active?.plan === 'Professional'
      ? 'brand'
      : active?.plan === 'Premium'
        ? 'gold'
        : active?.plan === 'Starter'
          ? 'sky'
          : 'slate';

  useEffect(() => {
    if (schools.length === 0) return;
    if (!activeId || !schools.some((school) => school.id === activeId)) {
      setActiveId(schools[0].id);
    }
  }, [schools, activeId]);

  const publicKey = config
    ? (config.mode === 'live' ? config.livePublicKey : config.testPublicKey).trim()
    : '';
  const cardReady = Boolean(publicKey) && !/demo/i.test(publicKey);

  const openPay = (school: PlatformSchool) => {
    setPaySchool(school);
    setAmount(String(school.monthlyFee));
    setMethod(cardReady ? 'Paystack' : 'Bank transfer');
    setPayError(null);
  };

  const closePay = () => {
    if (paying) return;
    setPaySchool(null);
    setPayError(null);
  };

  const submitPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!paySchool) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setPayError('Enter a valid amount.');
      return;
    }

    setPaying(true);
    setPayError(null);
    const reference = makePaymentReference('KOK-SUB');

    try {
      if (method === 'Paystack') {
        if (!cardReady) {
          setPayError('Card payments are not configured yet. Choose bank transfer or contact support.');
          return;
        }
        const checkout = await startPaystackCheckout({
          email: user?.email ?? '',
          amountNaira: value,
          reference,
          publicKey,
          metadata: {
            purpose: 'school-subscription',
            schoolId: paySchool.id,
            schoolName: paySchool.name,
          },
        });
        if (checkout.status === 'cancelled') {
          setPayError('Payment was not completed.');
          return;
        }
        if (checkout.status === 'error') {
          setPayError(checkout.message);
          return;
        }
      }

      if (usingRemote) {
        const recorded = await recordSchoolSubscriptionPayment({
          schoolId: paySchool.id,
          amount: value,
          reference,
          method,
        });
        if (!recorded.ok) {
          setPayError(
            `${recorded.error ?? 'The payment could not be recorded.'} If you were debited, contact support with reference ${reference}.`,
          );
          return;
        }
      } else {
        const invoice = usePlatformStore
          .getState()
          .recordSubscriptionPayment(paySchool.id, {
            amount: value,
            actor: user?.name,
            reference,
          });
        if (!invoice) {
          setPayError('The payment could not be recorded.');
          return;
        }
      }

      setReceipt({
        school: paySchool,
        amount: value,
        reference,
        method,
        date: new Date().toISOString().slice(0, 10),
        period: monthLabel(),
      });
      setPaySchool(null);
      setAmount('');
      await refresh();
    } catch (error) {
      setPayError(
        `${error instanceof Error ? error.message : 'The payment could not be completed.'} If you were debited, contact support with reference ${reference}.`,
      );
    } finally {
      setPaying(false);
    }
  };

  const printReceipt = () => {
    if (!receipt) return;
    const win = window.open('', '_blank', 'width=680,height=720');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Subscription receipt ${receipt.reference}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;background:#f4f4f4;margin:0;padding:32px;color:#111}
        .card{max-width:560px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e6e6e6}
        .head{background:#0b0b0f;color:#fff;padding:24px 28px}
        .head h1{margin:0;font-size:17px}
        .head p{margin:4px 0 0;font-size:11px;letter-spacing:2px;color:#FED104;text-transform:uppercase}
        .body{padding:28px}
        .amount{font-size:28px;font-weight:bold;color:#B80000;margin:6px 0 18px}
        table{width:100%;border-collapse:collapse;font-size:13px}
        td{padding:8px 0;border-bottom:1px solid #f0f0f0}
        td:last-child{text-align:right;font-weight:bold}
        .stamp{margin-top:20px;display:inline-block;border:2px solid #0f9d58;color:#0f9d58;padding:4px 12px;border-radius:6px;font-weight:bold;font-size:12px;letter-spacing:1px}
        .foot{padding:18px 28px;background:#FFFBEA;font-size:11px;color:#777}
      </style></head><body>
      <div class="card">
        <div class="head"><h1>King of Kings International City Schools</h1><p>Platform subscription receipt</p></div>
        <div class="body">
          <table>
            <tr><td>School</td><td>${receipt.school.name}</td></tr>
            <tr><td>Plan</td><td>${receipt.school.plan}</td></tr>
            <tr><td>Billing period</td><td>${receipt.period}</td></tr>
            <tr><td>Payment method</td><td>${receipt.method}</td></tr>
            <tr><td>Reference</td><td>${receipt.reference}</td></tr>
            <tr><td>Date</td><td>${formatDate(receipt.date)}</td></tr>
          </table>
          <p class="amount">${naira(receipt.amount)}</p>
          <span class="stamp">PAID</span>
        </div>
        <div class="foot">Thank you. This receipt confirms payment of the King of Kings software subscription. Keep it for your records.</div>
      </div></body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-brand-ink px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="absolute inset-0 crest-grid opacity-40" />
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-gold/20 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/40 bg-brand-gold/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">
              <ShieldCheck className="h-3.5 w-3.5" /> Software subscription
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
              Subscription &amp; billing
            </h1>
            <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-white/60">
              Pay your school&apos;s King of Kings platform subscription from here. Pupil fees and
              family payments stay in Fees &amp; Payments.
            </p>
          </div>
          {active && (
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <Badge tone={subTone(active.subscription)}>{active.subscription}</Badge>
              <span className="text-[11px] text-white/50">
                Next renewal · {formatDate(active.nextRenewal)}
              </span>
              <button
                type="button"
                onClick={() => openPay(active)}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-gold px-4 py-2.5 text-[12px] font-bold text-brand-ink transition-colors hover:bg-brand-gold/90"
              >
                <CreditCard className="h-4 w-4" /> Pay subscription
              </button>
            </div>
          )}
        </div>
      </section>

      {receipt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-[13px] font-bold text-emerald-900">
                Payment recorded · {naira(receipt.amount)}
              </p>
              <p className="text-[11px] text-emerald-700">
                {receipt.school.shortName} · {receipt.method} · {receipt.reference}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={printReceipt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50"
            >
              <ReceiptText className="h-3.5 w-3.5" /> Print receipt
            </button>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="rounded-lg px-2.5 py-2 text-[11px] font-bold text-emerald-700 hover:text-emerald-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!ready && schools.length === 0 ? (
        <div className="rounded-2xl border border-black/5 bg-white p-10 text-center shadow-sm">
          <RefreshCw className="mx-auto h-6 w-6 animate-spin text-slate-300" />
          <p className="mt-3 text-xs text-slate-400">Loading your subscription…</p>
        </div>
      ) : schools.length === 0 || !active ? (
        <div className="rounded-2xl border border-black/5 bg-white p-10 text-center shadow-sm">
          <Building2 className="mx-auto h-8 w-8 text-slate-300" />
          <h2 className="mt-3 text-sm font-bold text-brand-ink">No subscription linked yet</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">
            This account is not linked to a platform tenant. Ask the platform owner to add you as a
            school administrator, then refresh this page.
          </p>
          {(config?.supportEmail || config?.supportPhone) && (
            <p className="mt-3 text-[11px] text-slate-400">
              Support: {config?.supportEmail || config?.supportPhone}
            </p>
          )}
        </div>
      ) : (
        <>
          {schools.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-black/5 bg-white p-2 shadow-sm">
              <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Billing for
              </span>
              {schools.map((school) => (
                <button
                  key={school.id}
                  type="button"
                  onClick={() => setActiveId(school.id)}
                  className={cn(
                    'rounded-xl px-3 py-2 text-left text-[12px] font-semibold transition-colors',
                    active?.id === school.id
                      ? 'bg-brand-ink text-white'
                      : 'text-slate-500 hover:bg-slate-50',
                  )}
                >
                  {school.shortName}
                  <span
                    className={cn(
                      'block text-[10px] font-medium',
                      active?.id === school.id ? 'text-white/50' : 'text-slate-400',
                    )}
                  >
                    {school.division}
                  </span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
            <Metric
              label="Current plan"
              value={active.plan}
              hint={active.name}
              icon={<Building2 className="h-5 w-5" />}
            />
            <Metric
              label="Monthly fee"
              value={naira(active.monthlyFee)}
              hint="Billed to the school each month"
              icon={<Wallet className="h-5 w-5" />}
              tone="gold"
            />
            <Metric
              label="Next renewal"
              value={formatDate(active.nextRenewal)}
              hint={`Last paid ${formatDate(active.lastPaymentAt)}`}
              icon={<CalendarDays className="h-5 w-5" />}
              tone={active.subscription === 'Past due' || active.subscription === 'Suspended' ? 'red' : 'emerald'}
            />
            <Metric
              label="Subscription status"
              value={active.subscription}
              hint={active.active ? 'Portal access is live' : 'Portal access is suspended'}
              icon={<ShieldCheck className="h-5 w-5" />}
              tone={active.subscription === 'Active' ? 'emerald' : 'ink'}
            />
          </div>

          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                  Current plan features
                  <Badge tone={activePlanTone}>{active.plan}</Badge>
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
                  {activePlan?.description}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Included by plan</p>
                <p className="font-display text-lg font-bold text-brand-ink">
                  {PLAN_FEATURES[active.plan].length}
                  <span className="ml-1 text-[10px] font-medium text-slate-400">features</span>
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {activeFeatures.map((feature) => (
                <div
                  key={feature}
                  className="flex items-start gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3 py-2"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-brand-ink">{FEATURE_META[feature].label}</p>
                    <p className="text-[10px] leading-4 text-slate-400">{FEATURE_META[feature].group}</p>
                  </div>
                </div>
              ))}
            </div>

            {activeOverrideCount > 0 && (
              <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-5 text-sky-800">
                The platform owner has customised {activeOverrideCount} feature
                {activeOverrideCount === 1 ? '' : 's'} for this school beyond the {active.plan} plan defaults.
              </p>
            )}

            {excludedFeatures.length > 0 && (
              <div className="mt-4 rounded-xl border border-black/5 bg-slate-50/70 px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Not included in your current plan
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {excludedFeatures.map((feature) => (
                    <span
                      key={feature}
                      className="rounded-full border border-black/5 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-400"
                    >
                      {FEATURE_META[feature].label}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[10px] leading-4 text-slate-400">
                  Ask the platform owner to upgrade your plan or enable a specific feature for your school.
                </p>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
              <h2 className="text-sm font-bold text-brand-ink">Payment summary</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {active.subscription === 'Active'
                  ? 'Your subscription is active. You can still pay early to extend the renewal date.'
                  : 'Settle the outstanding software bill to reactivate full portal access.'}
              </p>

              <dl className="mt-4 divide-y divide-black/5 text-[12px]">
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-slate-500">Amount due now</dt>
                  <dd className="font-bold text-brand-ink">
                    {naira(active.subscription === 'Active' ? 0 : active.monthlyFee)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-slate-500">Plan rate</dt>
                  <dd className="font-semibold text-brand-ink">{naira(active.monthlyFee)} / month</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-slate-500">Payment mode</dt>
                  <dd className="font-semibold text-brand-ink">
                    {cardReady ? 'Paystack card checkout available' : 'Bank transfer / office payment'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-slate-500">Invoices recorded</dt>
                  <dd className="font-semibold text-brand-ink">{activeInvoices.length}</dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPay(active)}
                  className="btn-primary !py-2.5 text-[12px]"
                >
                  <CreditCard className="h-4 w-4" /> Pay subscription
                </button>
                <span className="text-[10px] text-slate-400">
                  A receipt and audit entry are created for every payment.
                </span>
              </div>
            </section>

            <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-brand-ink">Billing support</h2>
              <p className="mt-0.5 text-xs text-slate-400">Reach the platform owner directly.</p>
              <div className="mt-3 space-y-2 text-[12px]">
                <p className="flex items-center justify-between gap-2 rounded-xl border border-black/5 px-3 py-2">
                  <span className="text-slate-400">Email</span>
                  <span className="font-semibold text-brand-ink">{config?.supportEmail || '—'}</span>
                </p>
                <p className="flex items-center justify-between gap-2 rounded-xl border border-black/5 px-3 py-2">
                  <span className="text-slate-400">Phone</span>
                  <span className="font-semibold text-brand-ink">{config?.supportPhone || '—'}</span>
                </p>
                <p className="flex items-center justify-between gap-2 rounded-xl border border-black/5 px-3 py-2">
                  <span className="text-slate-400">Gateway mode</span>
                  <span className="font-semibold uppercase text-brand-ink">{config?.mode ?? 'test'}</span>
                </p>
              </div>
              {config?.notice && (
                <p className="mt-3 rounded-xl bg-brand-gold/10 px-3 py-2 text-[11px] leading-5 text-brand-gold-dark">
                  {config.notice}
                </p>
              )}
              <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-4 text-slate-400">
                <Landmark className="mt-0.5 h-3 w-3 shrink-0" />
                For bank transfers, use the school name as the narration and keep the reference shown
                on your receipt.
              </p>
            </section>
          </div>

          <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 px-5 py-4">
              <div>
                <h2 className="text-sm font-bold text-brand-ink">Billing history</h2>
                <p className="text-xs text-slate-400">
                  Subscription payments recorded for {active.shortName}.
                </p>
              </div>
              <Badge tone={subTone(active.subscription)}>{active.subscription}</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="bg-slate-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {activeInvoices.map((invoice) => (
                    <tr key={invoice.id} className="border-t border-black/5">
                      <td className="px-4 py-3 text-slate-500">{formatDate(invoice.paidAt)}</td>
                      <td className="px-4 py-3 font-semibold text-brand-ink">{invoice.period}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                        {invoice.reference}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={invoiceTone(invoice.status)}>{invoice.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-brand-ink">
                        {naira(invoice.amount)}
                      </td>
                    </tr>
                  ))}
                  {activeInvoices.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-400">
                        No subscription payments recorded for this school yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <Modal
        open={Boolean(paySchool)}
        onClose={closePay}
        title="Pay subscription"
        description={paySchool ? `${paySchool.name} · ${paySchool.plan} plan` : undefined}
      >
        <form onSubmit={submitPayment} className="space-y-4">
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Monthly plan rate</span>
              <span className="font-bold text-brand-ink">
                {paySchool ? naira(paySchool.monthlyFee) : '—'}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-slate-500">Renews</span>
              <span className="font-semibold text-brand-ink">
                {paySchool ? formatDate(paySchool.nextRenewal) : '—'}
              </span>
            </div>
          </div>

          <Field label="Amount (₦)" required>
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={fieldClass}
              placeholder="Enter amount"
            />
          </Field>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Payment method</span>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => cardReady && setMethod('Paystack')}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[12px] transition-colors',
                  method === 'Paystack'
                    ? 'border-brand-red/40 bg-brand-red/5 text-brand-ink'
                    : 'border-black/10 text-slate-500 hover:border-black/20',
                  !cardReady && 'cursor-not-allowed opacity-60',
                )}
              >
                <CreditCard className="h-4 w-4" />
                <span>
                  <span className="block font-bold">Paystack</span>
                  <span className="block text-[10px] text-slate-400">
                    {cardReady ? 'Card checkout' : 'Not configured yet'}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMethod('Bank transfer')}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-[12px] transition-colors',
                  method === 'Bank transfer'
                    ? 'border-brand-red/40 bg-brand-red/5 text-brand-ink'
                    : 'border-black/10 text-slate-500 hover:border-black/20',
                )}
              >
                <Landmark className="h-4 w-4" />
                <span>
                  <span className="block font-bold">Bank transfer</span>
                  <span className="block text-[10px] text-slate-400">Record a transfer</span>
                </span>
              </button>
            </div>
          </div>

          {method === 'Bank transfer' && (
            <p className="rounded-xl bg-brand-gold/10 px-3 py-2 text-[11px] leading-5 text-brand-gold-dark">
              Transfer to the platform account and submit this form with the transfer reference. The
              payment is recorded against your subscription and shown to the platform owner.
            </p>
          )}

          {!cardReady && method === 'Paystack' && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800">
              Card checkout is not configured yet. Use bank transfer or ask the platform owner to set
              live Paystack keys.
            </p>
          )}

          {payError && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] leading-5 text-rose-700">
              {payError}
            </p>
          )}

          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button
              type="button"
              onClick={closePay}
              disabled={paying}
              className="btn-outline !py-2.5 text-[13px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={paying}
              className="btn-primary !py-2.5 text-[13px] disabled:opacity-60"
            >
              {paying ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : method === 'Paystack' ? (
                <CreditCard className="h-4 w-4" />
              ) : (
                <Landmark className="h-4 w-4" />
              )}
              {paying
                ? 'Processing…'
                : method === 'Paystack'
                  ? 'Pay with Paystack'
                  : 'Record transfer payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
