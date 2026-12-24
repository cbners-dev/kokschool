import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Download,
  FilterX,
  Search,
  Printer,
  Sparkles,
  Tags,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useEntitlementStore } from '@/store/useEntitlementStore';
import { canAccessFeature } from '@/lib/access';
import { printPaymentReceipt } from '@/lib/paymentReceiptPrint';
import {
  divisionName,
  feeBalance,
  feeStatus,
  naira,
  useDataStore,
  type FeeCategory,
  type FeeCategoryType,
  type Payment,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Panel, StatCard, fieldClass } from '@/components/portal/ui';
import { useActiveDivision } from '@/lib/division';
import { cn } from '@/lib/cn';

const TERMS = ['First Term', 'Second Term', 'Third Term'] as const;

const TYPE_LABELS: Record<FeeCategoryType, string> = {
  tuition: 'Tuition',
  exam: 'Examination',
  library: 'Library',
  activity: 'Activity',
  boarding: 'Boarding',
  other: 'Other',
};

const TYPE_TONES: Record<FeeCategoryType, string> = {
  tuition: 'gold',
  exam: 'sky',
  library: 'emerald',
  activity: 'orange',
  boarding: 'rose',
  other: 'slate',
};

const METHOD_COLORS: Record<string, string> = {
  Paystack: '#0ea5e9',
  'Bank Transfer': '#10b981',
  POS: '#f59e0b',
  Cash: '#8b5cf6',
};

interface Filters {
  search: string;
  session: string;
  term: string;
  className: string;
  method: string;
  category: string;
  status: 'ALL' | 'Paid' | 'Part paid' | 'Outstanding';
  from: string;
  to: string;
}

const DEFAULT_FILTERS: Filters = {
  search: '',
  session: 'ALL',
  term: 'ALL',
  className: 'ALL',
  method: 'ALL',
  category: 'ALL',
  status: 'ALL',
  from: '',
  to: '',
};

interface CategoryRow {
  id: string;
  name: string;
  type: FeeCategoryType;
  scope: string;
  students: number;
  amount: number;
  expected: number;
  collected: number;
  payments: number;
  optional: boolean;
}

/** Academic session a payment date belongs to (September – August). */
function sessionForDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  return date.getMonth() >= 8 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
}

function monthLabel(key: string) {
  const [year, month] = key.split('-').map(Number);
  if (!year || !month) return key;
  return new Date(year, month - 1, 1).toLocaleDateString('en-GB', {
    month: 'short',
    year: '2-digit',
  });
}

function shortName(value: string, max = 16) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function categoryApplies(category: FeeCategory, student: { division: string; className: string }) {
  if (category.division && category.division !== student.division) return false;
  const target = (category.className ?? '').trim().toLowerCase();
  if (target && target !== student.className.trim().toLowerCase()) return false;
  return true;
}

export default function PortalFeeAnalytics() {
  const user = useAuthStore((s) => s.user);
  const features = useEntitlementStore((s) => s.features);
  const { division: activeDivision } = useActiveDivision();
  const { students, payments, feeCategories, platformSettings } = useDataStore();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);

  const update = (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch }));

  const [dailyFilterDate, setDailyFilterDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [showDailyList, setShowDailyList] = useState(false);

  const scopedStudents = useMemo(
    () => students.filter((student) => student.division === activeDivision),
    [students, activeDivision],
  );

  const classOptions = useMemo(
    () => Array.from(new Set(scopedStudents.map((student) => student.className))).sort(),
    [scopedStudents],
  );

  const divisionCategories = useMemo(
    () => feeCategories.filter((category) => !category.division || category.division === activeDivision),
    [feeCategories, activeDivision],
  );

  const categoryById = useMemo(
    () => new Map(divisionCategories.map((category) => [category.id, category])),
    [divisionCategories],
  );

  const subjectStudents = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return scopedStudents.filter((student) => {
      if (filters.className !== 'ALL' && student.className !== filters.className) return false;
      if (filters.status !== 'ALL' && feeStatus(student) !== filters.status) return false;
      if (!query) return true;
      return `${student.firstName} ${student.surname} ${student.admissionNo} ${student.className}`
        .toLowerCase()
        .includes(query);
    });
  }, [scopedStudents, filters.search, filters.className, filters.status]);

  const subjectIds = useMemo(
    () => new Set(subjectStudents.map((student) => student.id)),
    [subjectStudents],
  );

  const paymentCategoryKey = (payment: Payment) => {
    if (payment.categoryId && categoryById.has(payment.categoryId)) return payment.categoryId;
    if (payment.categoryName) {
      const named = divisionCategories.find(
        (category) => category.name.toLowerCase() === payment.categoryName!.toLowerCase(),
      );
      if (named) return named.id;
    }
    return 'uncategorised';
  };

  const filteredPayments = useMemo(
    () =>
      payments.filter((payment) => {
        if (!subjectIds.has(payment.studentId)) return false;
        if (filters.session !== 'ALL' && sessionForDate(payment.date) !== filters.session) return false;
        if (filters.term !== 'ALL' && payment.term !== filters.term) return false;
        if (filters.method !== 'ALL' && payment.method !== filters.method) return false;
        const date = payment.date.slice(0, 10);
        if (filters.from && date < filters.from) return false;
        if (filters.to && date > filters.to) return false;
        if (filters.category !== 'ALL') {
          const key = paymentCategoryKey(payment);
          if (filters.category === 'UNCATEGORISED') return key === 'uncategorised';
          return key === filters.category;
        }
        return true;
      }),
    // paymentCategoryKey depends on the memoised category maps below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [payments, subjectIds, filters.session, filters.term, filters.method, filters.from, filters.to, filters.category, divisionCategories],
  );

  const collectedByCategory = useMemo(() => {
    const amounts = new Map<string, number>();
    const counts = new Map<string, number>();
    for (const payment of filteredPayments) {
      const key = paymentCategoryKey(payment);
      amounts.set(key, (amounts.get(key) ?? 0) + payment.amount);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return { amounts, counts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPayments, divisionCategories]);

  const dailyPayments = useMemo(
    () => filteredPayments.filter((p) => p.date.slice(0, 10) === dailyFilterDate),
    [filteredPayments, dailyFilterDate],
  );
  const dailyTotal = dailyPayments.reduce((sum, p) => sum + p.amount, 0);

  const sessionOptions = useMemo(() => {
    const sessions = new Set<string>();
    for (const payment of payments) {
      const session = sessionForDate(payment.date);
      if (session) sessions.add(session);
    }
    if (platformSettings?.currentSession) sessions.add(platformSettings.currentSession);
    return Array.from(sessions).sort().reverse();
  }, [payments, platformSettings]);

  const rows = useMemo<CategoryRow[]>(() => {
    const result: CategoryRow[] = [];

    for (const category of divisionCategories.filter((item) => item.isActive)) {
      const eligible = subjectStudents.filter((student) => categoryApplies(category, student));
      const optional = category.type === 'boarding';
      result.push({
        id: category.id,
        name: category.name,
        type: category.type,
        scope: category.className
          ? `${divisionName(activeDivision)} · ${category.className}`
          : divisionName(activeDivision),
        students: eligible.length,
        amount: category.amount,
        expected: optional ? 0 : eligible.length * category.amount,
        collected: collectedByCategory.amounts.get(category.id) ?? 0,
        payments: collectedByCategory.counts.get(category.id) ?? 0,
        optional,
      });
    }

    // Payments tagged to a category that has since been deactivated.
    for (const [id, amount] of collectedByCategory.amounts) {
      if (id === 'uncategorised' || result.some((row) => row.id === id)) continue;
      const category = categoryById.get(id);
      if (!category) continue;
      result.push({
        id,
        name: category.name,
        type: category.type,
        scope: category.className
          ? `${divisionName(activeDivision)} · ${category.className}`
          : divisionName(activeDivision),
        students: 0,
        amount: category.amount,
        expected: 0,
        collected: amount,
        payments: collectedByCategory.counts.get(id) ?? 0,
        optional: category.type === 'boarding',
      });
    }

    const uncategorised = collectedByCategory.amounts.get('uncategorised') ?? 0;
    if (uncategorised > 0) {
      result.push({
        id: 'uncategorised',
        name: 'Uncategorised payments',
        type: 'other',
        scope: 'No category recorded on the receipt',
        students: 0,
        amount: 0,
        expected: 0,
        collected: uncategorised,
        payments: collectedByCategory.counts.get('uncategorised') ?? 0,
        optional: false,
      });
    }

    return result.sort((a, b) => b.collected - a.collected || b.expected - a.expected);
  }, [divisionCategories, subjectStudents, activeDivision, collectedByCategory, categoryById]);

  const totals = useMemo(() => {
    const expected = rows.reduce((sum, row) => sum + row.expected, 0);
    const collected = filteredPayments.reduce((sum, payment) => sum + payment.amount, 0);
    const billed = subjectStudents.reduce((sum, student) => sum + student.feesTotal, 0);
    const paid = subjectStudents.reduce((sum, student) => sum + student.feesPaid, 0);
    const outstanding = subjectStudents.reduce((sum, student) => sum + feeBalance(student), 0);
    const owing = subjectStudents.filter((student) => feeBalance(student) > 0).length;
    return {
      expected,
      collected,
      billed,
      paid,
      outstanding,
      owing,
      expectedRate: expected ? Math.round((collected / expected) * 100) : 0,
      overallRate: billed ? Math.round((paid / billed) * 100) : 0,
    };
  }, [rows, filteredPayments, subjectStudents]);

  const methodData = useMemo(() => {
    const map = new Map<string, number>();
    for (const payment of filteredPayments) {
      map.set(payment.method, (map.get(payment.method) ?? 0) + payment.amount);
    }
    return Array.from(map, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filteredPayments]);

  const trendData = useMemo(() => {
    const map = new Map<string, number>();
    for (const payment of filteredPayments) {
      const key = payment.date.slice(0, 7);
      map.set(key, (map.get(key) ?? 0) + payment.amount);
    }
    return Array.from(map, ([key, amount]) => ({ key, label: monthLabel(key), amount })).sort((a, b) =>
      a.key.localeCompare(b.key),
    );
  }, [filteredPayments]);

  const chartRows = useMemo(
    () =>
      rows
        .filter((row) => row.id !== 'uncategorised' && (row.expected > 0 || row.collected > 0))
        .slice(0, 8)
        .map((row) => ({
          name: shortName(row.name),
          expected: row.expected,
          collected: row.collected,
        })),
    [rows],
  );

  const periodLabel = [
    filters.session === 'ALL' ? 'All sessions' : filters.session,
    filters.term === 'ALL' ? 'All terms' : filters.term,
    filters.from || filters.to ? `${filters.from || '…'} → ${filters.to || '…'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const activeSession = platformSettings?.currentSession || '2026/2027';
  const activeTerm = platformSettings?.currentTerm || 'First Term';

  const exportCsv = () => {
    const header = [
      'Category',
      'Type',
      'Applies to',
      'Eligible students',
      'Unit amount (NGN)',
      'Expected (NGN)',
      'Collected (NGN)',
      'Balance (NGN)',
      'Payments',
      'Collection rate (%)',
    ];
    const body = rows.map((row) => [
      row.name,
      TYPE_LABELS[row.type],
      row.scope,
      row.students,
      row.amount,
      row.expected,
      row.collected,
      Math.max(0, row.expected - row.collected),
      row.payments,
      row.expected ? Math.round((row.collected / row.expected) * 100) : '',
    ]);
    const csv = [header, ...body]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fee-analysis-${activeDivision.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-black/5 bg-brand-ink p-6 text-white shadow-sm sm:p-8">
        <div className="crest-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-gold/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">
              <Sparkles className="h-3.5 w-3.5" /> Finance intelligence
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Fee collection analysis</h1>
            <p className="mt-2 max-w-xl text-[13px] leading-6 text-white/70">
              See what each fee category should collect, what has actually come in, and where the
              balance is sitting. Filter by session, term, class, category or payment method.
            </p>
          </div>
          <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Viewing</p>
              <p className="font-display text-sm font-bold text-white">{divisionName(activeDivision)}</p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/60">
              <Tags className="h-3.5 w-3.5 text-brand-gold" />
              {activeSession} · {activeTerm}
            </div>
          </div>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2">
          <Link to="/portal/fees" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-[12px] font-bold text-brand-ink hover:bg-white/90">
            Fees &amp; payments <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link to="/portal/fee-categories" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-[12px] font-bold text-white hover:bg-white/10">
            Fee schedule
          </Link>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Students in view"
          value={subjectStudents.length}
          hint={`${divisionName(activeDivision)} · ${filters.className === 'ALL' ? 'all classes' : filters.className}`}
          icon="Users"
          tone="ink"
        />
        <StatCard
          label="Collected"
          value={naira(totals.collected)}
          hint={`${periodLabel} · ${filteredPayments.length} payment${filteredPayments.length === 1 ? '' : 's'}`}
          icon="Check"
          tone="emerald"
        />
        <StatCard
          label="Outstanding balances"
          value={naira(totals.outstanding)}
          hint={`${totals.owing} student${totals.owing === 1 ? '' : 's'} still owing`}
          icon="Clock"
          tone="red"
        />
        <StatCard
          label="Collection rate"
          value={`${totals.overallRate}%`}
          hint={`${naira(totals.paid)} of ${naira(totals.billed)} billed`}
          icon="Tags"
          tone="gold"
        />
      </div>

      {/* Filters */}
      <Panel
        title="Analysis filters"
        description="Narrow the report by session, term, class, category or payment method."
        action={
          <button
            type="button"
            onClick={() => setFilters({ ...DEFAULT_FILTERS })}
            className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 px-3 py-2 text-[11px] font-bold text-slate-500 hover:border-brand-red/30 hover:text-brand-red"
          >
            <FilterX className="h-3.5 w-3.5" /> Reset
          </button>
        }
        bodyClassName="p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search student" className="sm:col-span-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={filters.search}
                onChange={(event) => update({ search: event.target.value })}
                placeholder="Name, admission number or class"
                className={`${fieldClass} pl-9`}
              />
            </div>
          </Field>

          <Field label="Session">
            <select value={filters.session} onChange={(event) => update({ session: event.target.value })} className={fieldClass}>
              <option value="ALL">All sessions</option>
              {sessionOptions.map((session) => (
                <option key={session} value={session}>
                  {session}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Term">
            <select value={filters.term} onChange={(event) => update({ term: event.target.value })} className={fieldClass}>
              <option value="ALL">All terms</option>
              {TERMS.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Class">
            <select value={filters.className} onChange={(event) => update({ className: event.target.value })} className={fieldClass}>
              <option value="ALL">All classes</option>
              {classOptions.map((className) => (
                <option key={className} value={className}>
                  {className}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Fee category">
            <select value={filters.category} onChange={(event) => update({ category: event.target.value })} className={fieldClass}>
              <option value="ALL">All categories</option>
              {divisionCategories
                .filter((category) => category.isActive)
                .map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                    {category.className ? ` · ${category.className}` : ''}
                  </option>
                ))}
              <option value="UNCATEGORISED">Uncategorised payments</option>
            </select>
          </Field>

          <Field label="Payment method">
            <select value={filters.method} onChange={(event) => update({ method: event.target.value })} className={fieldClass}>
              <option value="ALL">All methods</option>
              {Object.keys(METHOD_COLORS).map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Student status">
            <select
              value={filters.status}
              onChange={(event) => update({ status: event.target.value as Filters['status'] })}
              className={fieldClass}
            >
              <option value="ALL">All statuses</option>
              <option value="Paid">Paid</option>
              <option value="Part paid">Part paid</option>
              <option value="Outstanding">Outstanding</option>
            </select>
          </Field>

          <Field label="From date">
            <input type="date" value={filters.from} onChange={(event) => update({ from: event.target.value })} className={fieldClass} />
          </Field>

          <Field label="To date">
            <input type="date" value={filters.to} onChange={(event) => update({ to: event.target.value })} className={fieldClass} />
          </Field>
        </div>
      </Panel>

      {/* Charts */}
      <div className="grid gap-5 lg:grid-cols-5">
        <Panel
          title="Expected vs collected"
          description="By fee category in the selected period"
          className="lg:col-span-3"
          bodyClassName="p-4"
        >
          {chartRows.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={chartRows} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  tickFormatter={(value) => `${Math.round(Number(value) / 1000)}k`}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={108}
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => naira(Number(value))}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="expected" name="Expected" fill="#cbd5e1" radius={[0, 6, 6, 0]} barSize={9} />
                <Bar dataKey="collected" name="Collected" fill="#B80000" radius={[0, 6, 6, 0]} barSize={9} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon="Tags"
              title="Nothing to chart yet"
              description="Record a payment or change the filters to see expected and collected amounts."
            />
          )}
        </Panel>

        <Panel
          title="Collected by method"
          description="How families are paying in this view"
          className="lg:col-span-2"
          bodyClassName="p-4"
        >
          {methodData.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={methodData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={54}
                  outerRadius={88}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {methodData.map((entry) => (
                    <Cell key={entry.name} fill={METHOD_COLORS[entry.name] ?? '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => naira(Number(value))}
                  contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon="Tags"
              title="No payments in this view"
              description="Payments recorded in the selected period will be broken down by method."
            />
          )}
        </Panel>
      </div>

      <Panel
        title="Collection trend"
        description={periodLabel}
        bodyClassName="p-4"
      >
        {trendData.length > 1 ? (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={trendData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="feeTrend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#B80000" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#B80000" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(value) => `${Math.round(Number(value) / 1000)}k`}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
                width={44}
              />
              <Tooltip
                formatter={(value) => naira(Number(value))}
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
              />
              <Area
                type="monotone"
                dataKey="amount"
                name="Collected"
                stroke="#B80000"
                strokeWidth={2.5}
                fill="url(#feeTrend)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState
            icon="Calendar"
            title="Not enough history for a trend"
            description="The trend appears once payments span more than one month."
          />
        )}
      </Panel>

      {/* Category table */}
      <Panel
        title="Collection by category"
        description={`${periodLabel} · expected amount uses the active fee schedule`}
        action={
          <button type="button" onClick={exportCsv} className="btn-outline !px-3.5 !py-2 text-[11px]">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Fee category</th>
                <th className="px-4 py-3">Eligible</th>
                <th className="px-4 py-3">Expected</th>
                <th className="px-4 py-3">Collected</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Collection rate</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const rate = row.expected ? Math.round((row.collected / row.expected) * 100) : 0;
                const balance = Math.max(0, row.expected - row.collected);
                return (
                  <tr key={row.id} className="border-t border-black/5 hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <span
                          className={cn(
                            'mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full',
                            row.type === 'tuition' && 'bg-brand-gold',
                            row.type === 'exam' && 'bg-sky-500',
                            row.type === 'library' && 'bg-emerald-500',
                            row.type === 'activity' && 'bg-orange-500',
                            row.type === 'boarding' && 'bg-rose-500',
                            row.type === 'other' && 'bg-slate-400',
                          )}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-brand-ink">{row.name}</span>
                            <Badge tone={TYPE_TONES[row.type]}>{TYPE_LABELS[row.type]}</Badge>
                            {row.optional && <Badge tone="slate">Optional</Badge>}
                          </div>
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            {row.scope}
                            {row.amount > 0 && ` · ${naira(row.amount)} per student`}
                            {row.payments > 0 && ` · ${row.payments} payment${row.payments === 1 ? '' : 's'}`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{row.students || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{row.optional ? '—' : naira(row.expected)}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">{naira(row.collected)}</td>
                    <td className="px-4 py-3 font-semibold text-brand-ink">
                      {row.optional || row.id === 'uncategorised' ? '—' : naira(balance)}
                    </td>
                    <td className="px-4 py-3">
                      {row.expected ? (
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={cn(
                                'h-full rounded-full',
                                rate >= 100 ? 'bg-emerald-500' : rate >= 50 ? 'bg-brand-gold' : 'bg-brand-red',
                              )}
                              style={{ width: `${Math.min(100, Math.max(0, rate))}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-brand-ink">{rate}%</span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                    No fee categories apply to this view.
                  </td>
                </tr>
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="border-t border-black/10 bg-slate-50 text-[11px] font-bold text-brand-ink">
                  <td className="px-4 py-3">Total</td>
                  <td className="px-4 py-3">{subjectStudents.length}</td>
                  <td className="px-4 py-3">{naira(totals.expected)}</td>
                  <td className="px-4 py-3 text-emerald-700">{naira(totals.collected)}</td>
                  <td className="px-4 py-3">{naira(Math.max(0, totals.expected - totals.collected))}</td>
                  <td className="px-4 py-3">{totals.expectedRate}%</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <div className="border-t border-black/5 px-4 py-3 text-[11px] leading-5 text-slate-500">
          Expected is the active category amount multiplied by the eligible students in your filters. Collected
          is the money recorded against each category. Payments without a category appear separately as
          “Uncategorised”. Boarding is optional, so it is excluded from the expected total.
        </div>
      </Panel>

      {canAccessFeature(user?.role, 'fee-analytics', features) && (
        <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/5 px-4 py-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gold/20 text-brand-gold-dark">
                <CalendarDays className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-brand-ink">Daily Fees Collection Records</h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Payments recorded on a selected day, with printable receipts.
                </p>
              </div>
            </div>
            <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
              <label className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Collection date</span>
                <input
                  type="date"
                  value={dailyFilterDate}
                  onChange={(e) => setDailyFilterDate(e.target.value)}
                  className="w-full min-w-0 rounded-xl border border-black/10 bg-white px-3 py-2 text-xs text-brand-ink outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/15 sm:w-auto sm:min-w-[150px]"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowDailyList((v) => !v)}
                aria-expanded={showDailyList}
                className="inline-flex items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
              >
                {showDailyList ? 'Hide records' : 'View records'}
                <ChevronDown
                  className={cn('h-3.5 w-3.5 transition-transform', showDailyList && 'rotate-180')}
                />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 bg-slate-50/60 px-4 py-3.5 sm:px-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Total collected
                {dailyFilterDate
                  ? ` · ${new Date(`${dailyFilterDate}T00:00:00`).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}`
                  : ''}
              </p>
              <p className="mt-0.5 font-display text-xl font-bold text-brand-ink sm:text-2xl">
                {naira(dailyTotal)}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
              {dailyPayments.length} payment{dailyPayments.length === 1 ? '' : 's'}
            </span>
          </div>

          {showDailyList && (
            <div className="p-4 sm:p-5">
              <ul className="space-y-2">
                {dailyPayments.length ? (
                  dailyPayments.map((p) => {
                    const student = students.find((s) => s.id === p.studentId);
                    return (
                      <li
                        key={p.id}
                        className="flex flex-col gap-2 rounded-xl border border-black/5 bg-white px-3 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-brand-ink">{p.studentName}</p>
                          <p className="mt-0.5 truncate text-[10px] text-slate-500">
                            {student?.className ? `${student.className} · ` : ''}
                            {p.method} · {p.reference}
                          </p>
                          {p.recordedBy && (
                            <p className="mt-0.5 truncate text-[10px] text-slate-500">
                              Recorded by {p.recordedBy}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 sm:justify-end">
                          <span className="font-bold text-emerald-600">{naira(p.amount)}</span>
                          <button
                            type="button"
                            onClick={() => printPaymentReceipt(p, student)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-500 hover:border-brand-red/40 hover:text-brand-red"
                            aria-label={`Print receipt ${p.reference}`}
                            title="Print receipt"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })
                ) : (
                  <li className="rounded-xl border border-dashed border-black/10 bg-slate-50 p-5 text-center">
                    <p className="text-xs font-bold text-brand-ink">No payments recorded</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Nothing was collected on the selected date. Pick another date to check its records.
                    </p>
                  </li>
                )}
              </ul>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/5 bg-white px-4 py-3 text-[11px] text-slate-500">
        <span>
          Student balances in view: {naira(totals.paid)} paid of {naira(totals.billed)} billed.
        </span>
        <span className="inline-flex items-center gap-1.5 font-bold text-brand-ink">
          <Tags className="h-3.5 w-3.5 text-brand-gold" />
          {subjectStudents.length} students · {activeSession} · {activeTerm}
        </span>
      </div>
    </div>
  );
}
