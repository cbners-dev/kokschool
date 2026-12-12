import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CreditCard, Download, FileText, Loader2, Printer, Receipt, Search, Tags, Wallet } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  currentTerm,
  divisionName,
  feeBalance,
  feeStatus,
  fullName,
  naira,
  useDataStore,
  type DivisionKey,
  type Payment,
  type Student,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass, statusTone } from '@/components/portal/ui';
import { canManage } from '@/lib/access';
import { cn } from '@/lib/cn';
import { refreshData } from '@/lib/dataSync';
import { isPaystackConfigured, makePaymentReference, resolvePaystackPublicKey, startPaystackCheckout } from '@/lib/payments';
import { supabase } from '@/lib/supabase';

export default function PortalFees() {
  const user = useAuthStore((s) => s.user);
  const { students, payments, recordPayment, paymentPublicConfig } = useDataStore();
  const [search, setSearch] = useState('');
  const [division, setDivision] = useState<'ALL' | DivisionKey>('ALL');
  const [payFor, setPayFor] = useState<Student | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Payment['method']>('Paystack');
  const [term, setTerm] = useState(currentTerm);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payNotice, setPayNotice] = useState<string | null>(null);
  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canRecord = canManage(user?.role, 'fees');
  const canEditCategories = canManage(user?.role, 'fee-categories');
  const paystackReady = isPaystackConfigured(paymentPublicConfig);
  const paystackPublicKey = resolvePaystackPublicKey(paymentPublicConfig);



  const scoped = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => canAccessDivision(user.division, s.division));
  }, [students, user, isFamily]);

  const visible = useMemo(
    () =>
      scoped
        .filter((s) => (division === 'ALL' ? true : s.division === division))
        .filter((s) => {
          const q = search.trim().toLowerCase();
          if (!q) return true;
          return `${s.firstName} ${s.surname} ${s.admissionNo} ${s.className}`.toLowerCase().includes(q);
        })
        .sort((a, b) => b.feesTotal - a.feesTotal),
    [scoped, division, search],
  );

  const ids = new Set(scoped.map((s) => s.id));
  const scopedPayments = payments
    .filter((p) => ids.has(p.studentId))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const billed = scoped.reduce((n, s) => n + s.feesTotal, 0);
  const paid = scoped.reduce((n, s) => n + s.feesPaid, 0);
  const outstanding = scoped.reduce((n, s) => n + feeBalance(s), 0);
  const rate = billed ? Math.round((paid / billed) * 100) : 0;
  const arrears = scoped.filter((s) => feeBalance(s) > 0).sort((a, b) => feeBalance(b) - feeBalance(a));

  const byClass = useMemo(() => {
    const map = new Map<string, { division: DivisionKey; className: string; students: number; billed: number; paid: number; outstanding: number }>();
    for (const s of scoped) {
      const key = `${s.division}|${s.className}`;
      const row = map.get(key) ?? {
        division: s.division,
        className: s.className,
        students: 0,
        billed: 0,
        paid: 0,
        outstanding: 0,
      };
      row.students += 1;
      row.billed += s.feesTotal;
      row.paid += s.feesPaid;
      row.outstanding += feeBalance(s);
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => b.outstanding - a.outstanding);
  }, [scoped]);

  const paymentsFor = (studentId: string) =>
    payments.filter((p) => p.studentId === studentId).sort((a, b) => (a.date < b.date ? 1 : -1));

  const exportCsv = () => {
    const header = ['Admission No', 'Student', 'Class', 'Division', 'Billed (NGN)', 'Paid (NGN)', 'Balance (NGN)', 'Status'];
    const rows = visible.map((s) => [
      s.admissionNo,
      `${s.firstName} ${s.surname}`,
      s.className,
      divisionName(s.division),
      s.feesTotal,
      s.feesPaid,
      feeBalance(s),
      feeStatus(s),
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kok-fees-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const openPay = (student: Student) => {
    setPayFor(student);
    setAmount(String(feeBalance(student) || student.feesTotal));
    setMethod('Paystack');
    setTerm(currentTerm);
    setPayError(null);
    setPayNotice(null);
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payFor) return;
    const value = Number(amount);
    if (!value || value <= 0) {
      setPayError('Enter a valid amount.');
      return;
    }

    // Staff record confirmed/offline payments directly in the ledger.
    if (!isFamily) {
      recordPayment({ studentId: payFor.id, amount: value, method, term });
      setPayFor(null);
      setAmount('');
      setPayNotice('Payment recorded and the balance was updated.');
      return;
    }

    // Families pay online; the server verifies before anything is recorded.
    if (method !== 'Paystack') {
      setPayError('Online checkout uses Paystack. For bank transfer or cash, please pay at the school office so it can be confirmed and receipted.');
      return;
    }
    if (!supabase) {
      setPayError('Online payments need the school portal to be connected. Please contact the school office.');
      return;
    }
    if (!paystackReady) {
      setPayError('Online card payments are not configured yet. Please contact the school office to pay by transfer or at the bursary.');
      return;
    }

    setPaying(true);
    setPayError(null);
    try {
      const reference = makePaymentReference('KOK-FEE');
      const result = await startPaystackCheckout({
        email: user?.email ?? 'parent@kingofkings.sch.ng',
        amountNaira: value,
        reference,
        publicKey: paystackPublicKey,
        metadata: {
          studentId: payFor.id,
          studentName: fullName(payFor),
          admissionNo: payFor.admissionNo,
          term,
          purpose: 'school-fees',
        },
      });

      if (result.status === 'cancelled') {
        setPayError('Payment was not completed.');
        return;
      }
      if (result.status === 'error') {
        setPayError(result.message);
        return;
      }

      const { data, error } = await supabase.functions.invoke('verify-payment', {
        body: { reference: result.reference, studentId: payFor.id, term },
      });
      if (error || !data?.ok) {
        const message =
          (data as { detail?: string; error?: string } | null)?.detail ??
          (data as { error?: string } | null)?.error ??
          error?.message ??
          'The payment could not be confirmed yet.';
        setPayError(`${message} If you were debited, contact the school office with reference ${result.reference}.`);
        return;
      }

      await refreshData(user?.id);
      setPayFor(null);
      setAmount('');
      setPayNotice(`Payment confirmed. Reference: ${result.reference}. A receipt is available below.`);
    } catch (error) {
      setPayError(error instanceof Error ? error.message : 'The payment could not be completed.');
    } finally {
      setPaying(false);
    }
  };

  const printReceipt = (payment: Payment, student?: Student) => {
    const win = window.open('', '_blank', 'width=680,height=760');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Receipt ${payment.reference}</title>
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
        .foot{padding:18px 28px;background:#FFFBEA;font-size:11px;color:#777}
        .stamp{margin-top:20px;display:inline-block;border:2px solid #0f9d58;color:#0f9d58;padding:4px 12px;border-radius:6px;font-weight:bold;font-size:12px;letter-spacing:1px}
      </style></head><body>
      <div class="card">
        <div class="head"><h1>King of Kings International City Schools</h1><p>Official fee receipt</p></div>
        <div class="body">
          <p style="font-size:12px;color:#777;margin:0">Amount received</p>
          <p class="amount">${naira(payment.amount)}</p>
          <table>
            <tr><td>Receipt reference</td><td>${payment.reference}</td></tr>
            <tr><td>Student</td><td>${payment.studentName}</td></tr>
            ${student ? `<tr><td>Class</td><td>${student.className} ┬╖ ${divisionName(student.division)}</td></tr>` : ''}
            <tr><td>Term</td><td>${payment.term}</td></tr>
            <tr><td>Payment method</td><td>${payment.method}</td></tr>
            <tr><td>Date</td><td>${new Date(payment.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</td></tr>
          </table>
          <span class="stamp">PAYMENT CONFIRMED</span>
        </div>
        <div class="foot">This receipt was generated from the King of Kings digital school platform. Keep it for your records.</div>
      </div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`);
    win.document.close();
  };

  const printStatement = (student: Student) => {
    const history = paymentsFor(student.id);
    const rows = history.length
      ? history
          .map(
            (p) =>
              `<tr><td>${new Date(p.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td>${p.term}</td><td>${p.method}</td><td>${p.reference}</td><td style="text-align:right">${naira(p.amount)}</td></tr>`,
          )
          .join('')
      : '<tr><td colspan="5" style="text-align:center;color:#999">No payments recorded yet</td></tr>';
    const win = window.open('', '_blank', 'width=760,height=900');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Statement ΓÇö ${student.firstName} ${student.surname}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;background:#f4f4f4;margin:0;padding:32px;color:#111}
        .card{max-width:680px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e6e6e6}
        .head{background:#0b0b0f;color:#fff;padding:24px 28px}
        .head h1{margin:0;font-size:17px}
        .head p{margin:4px 0 0;font-size:11px;letter-spacing:2px;color:#FED104;text-transform:uppercase}
        .body{padding:28px}
        .meta{font-size:12px;color:#555;display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:18px}
        .totals{display:flex;gap:26px;margin:18px 0;padding:14px 16px;background:#FFFBEA;border-radius:8px;font-size:12px}
        .totals strong{display:block;font-size:17px;color:#111;margin-top:3px}
        table{width:100%;border-collapse:collapse;font-size:12px}
        th{background:#0b0b0f;color:#fff;padding:8px;text-align:left}
        td{padding:8px;border-bottom:1px solid #eee}
        .foot{padding:16px 28px;background:#f8f8f8;font-size:10px;color:#777}
      </style></head><body>
      <div class="card">
        <div class="head"><h1>King of Kings International City Schools</h1><p>Statement of account</p></div>
        <div class="body">
          <div class="meta">
            <div><strong>Student:</strong> ${student.firstName} ${student.surname}</div>
            <div><strong>Admission no:</strong> ${student.admissionNo}</div>
            <div><strong>Class:</strong> ${student.className}</div>
            <div><strong>Division:</strong> ${divisionName(student.division)}</div>
          </div>
          <div class="totals">
            <span>Total billed<strong>${naira(student.feesTotal)}</strong></span>
            <span>Total paid<strong>${naira(student.feesPaid)}</strong></span>
            <span>Outstanding<strong style="color:#B80000">${naira(feeBalance(student))}</strong></span>
          </div>
          <table><thead><tr><th>Date</th><th>Term</th><th>Method</th><th>Reference</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
        </div>
        <div class="foot">Generated from the King of Kings digital school platform on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. This statement is valid without a signature.</div>
      </div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`);
    win.document.close();
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">{isFamily ? 'Fees & payments' : 'Fee collection'}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isFamily
              ? 'View balances, pay securely and download receipts.'
              : 'Track billed fees, payments and arrears across your division.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canEditCategories && (
            <Link to="/portal/fee-categories" className="btn-outline !py-2.5 text-[12px]">
              <Tags className="h-4 w-4" /> Fee categories
            </Link>
          )}
          <button type="button" onClick={exportCsv} className="btn-outline !py-2.5 text-[12px]">
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      {payNotice && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] text-emerald-800" role="status">
          <Receipt className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{payNotice}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {[
          { label: 'Total billed', value: naira(billed), tone: 'text-brand-ink' },
          { label: 'Collected', value: naira(paid), tone: 'text-emerald-600' },
          { label: 'Outstanding', value: naira(outstanding), tone: 'text-brand-red' },
          { label: 'Collection rate', value: `${rate}%`, tone: 'text-brand-gold-dark' },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k.label}</p>
            <p className={cn('mt-1.5 font-display text-xl font-bold', k.tone)}>{k.value}</p>
          </div>
        ))}
      </div>

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student or admission number" className={`${fieldClass} pl-10`} />
          </div>
          {!isFamily && user.division === 'ALL' && (
            <select value={division} onChange={(e) => setDivision(e.target.value as typeof division)} className={`${fieldClass} sm:w-56`}>
              <option value="ALL">Both divisions</option>
              <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
              <option value="HIGH_SCHOOL">High School</option>
            </select>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Billed</th>
                <th className="px-4 py-3">Paid</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Payment</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr key={s.id} className="border-t border-black/5 hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <span className="font-bold text-brand-ink">{fullName(s)}</span>
                    <span className="block font-mono text-[10px] text-slate-400">{s.admissionNo}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{s.className}</td>
                  <td className="px-4 py-3 text-slate-600">{naira(s.feesTotal)}</td>
                  <td className="px-4 py-3 font-semibold text-emerald-600">{naira(s.feesPaid)}</td>
                  <td className="px-4 py-3 font-semibold text-brand-ink">{naira(feeBalance(s))}</td>
                  <td className="px-4 py-3"><Badge tone={statusTone(feeStatus(s))}>{feeStatus(s)}</Badge></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => printStatement(s)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 hover:border-brand-red/40 hover:text-brand-red"
                        aria-label={`Print statement for ${fullName(s)}`}
                        title="Print statement of account"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </button>
                      {(canRecord || isFamily) && feeBalance(s) > 0 ? (
                        <button type="button" onClick={() => openPay(s)} className="rounded-lg bg-brand-red px-3 py-1.5 text-[11px] font-bold text-white hover:bg-brand-red-dark">
                          {isFamily ? 'Pay now' : 'Record'}
                        </button>
                      ) : (
                        <span className="pr-1 text-[10px] font-medium text-emerald-600">Settled</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-400">No fee records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Collection by class" description="Where outstanding balances sit across the school" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Division</th>
                <th className="px-4 py-3">Students</th>
                <th className="px-4 py-3">Billed</th>
                <th className="px-4 py-3">Collected</th>
                <th className="px-4 py-3">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {byClass.map((row) => (
                <tr key={`${row.division}-${row.className}`} className="border-t border-black/5">
                  <td className="px-4 py-2.5 font-bold text-brand-ink">{row.className}</td>
                  <td className="px-4 py-2.5 text-slate-500">{divisionName(row.division)}</td>
                  <td className="px-4 py-2.5 text-slate-500">{row.students}</td>
                  <td className="px-4 py-2.5 text-slate-600">{naira(row.billed)}</td>
                  <td className="px-4 py-2.5 font-semibold text-emerald-600">{naira(row.paid)}</td>
                  <td className={cn('px-4 py-2.5 font-semibold', row.outstanding > 0 ? 'text-brand-red' : 'text-emerald-600')}>
                    {naira(row.outstanding)}
                  </td>
                </tr>
              ))}
              {byClass.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">No classes to show.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Panel title="Recent payments" description={`${scopedPayments.length} transactions recorded`} action={<Receipt className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
          <div className="divide-y divide-black/5">
            {scopedPayments.slice(0, 6).map((p) => {
              const student = students.find((s) => s.id === p.studentId);
              return (
                <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Wallet className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-brand-ink">{p.studentName}</p>
                      <p className="text-[10px] text-slate-400">{p.term} ┬╖ {p.method} ┬╖ {new Date(p.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-emerald-600">{naira(p.amount)}</span>
                    <button type="button" onClick={() => printReceipt(p, student)} className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 hover:border-brand-red/40 hover:text-brand-red" aria-label={`Print receipt ${p.reference}`}>
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
            {scopedPayments.length === 0 && <p className="px-4 py-8 text-center text-xs text-slate-400">No payments recorded yet.</p>}
          </div>
        </Panel>

        <Panel title="Arrears watchlist" description={`${arrears.length} students still owe fees`} bodyClassName="p-0">
          <div className="divide-y divide-black/5">
            {arrears.slice(0, 6).map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-brand-ink">{fullName(s)}</p>
                  <p className="text-[10px] text-slate-400">{s.className} ┬╖ {divisionName(s.division)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-brand-red">{naira(feeBalance(s))}</span>
                  {canRecord && (
                    <button type="button" onClick={() => openPay(s)} className="rounded-lg border border-black/10 px-2.5 py-1 text-[10px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red">
                      Record
                    </button>
                  )}
                </div>
              </div>
            ))}
            {arrears.length === 0 && <p className="px-4 py-8 text-center text-xs text-emerald-600">No outstanding fees. Well done!</p>}
          </div>
        </Panel>
      </div>

      <Modal
        open={!!payFor}
        onClose={() => setPayFor(null)}
        title={payFor ? `Payment ΓÇö ${fullName(payFor)}` : ''}
        description={payFor ? `Outstanding balance: ${naira(feeBalance(payFor))}` : undefined}
      >
        {payFor && (
          <form onSubmit={submitPayment} className="space-y-4">
            <Field label="Amount (Γéª)" required>
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className={fieldClass} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Payment method" required>
                <select value={method} onChange={(e) => setMethod(e.target.value as Payment['method'])} className={fieldClass} disabled={paying}>
                  <option value="Paystack">Paystack (card / transfer / USSD)</option>
                  {!isFamily && <option value="Bank Transfer">Bank Transfer</option>}
                  {!isFamily && <option value="POS">POS</option>}
                  {!isFamily && <option value="Cash">Cash</option>}
                  {isFamily && <option value="Bank Transfer">Bank transfer / cash (pay at school office)</option>}
                </select>
              </Field>
              <Field label="Term" required>
                <select value={term} onChange={(e) => setTerm(e.target.value)} className={fieldClass} disabled={paying}>
                  <option>First Term</option>
                  <option>Second Term</option>
                  <option>Third Term</option>
                </select>
              </Field>
            </div>
            <div className="rounded-xl bg-brand-cream p-3.5 text-[11px] leading-5 text-slate-600">
              {isFamily
                ? method === 'Paystack'
                  ? paystackReady
                    ? 'You will complete this payment securely with Paystack. The school confirms it automatically before your balance and receipt are updated.'
                    : 'Online card payments are not configured yet. Choose Bank Transfer and the school can confirm it, or contact the school office.'
                  : 'Record a bank transfer or offline payment request here. The school office confirms it before the balance is marked as settled.'
                : 'Record an offline or confirmed payment. A receipt is generated and the student balance updates immediately.'}
            </div>
            {payError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-[11px] leading-5 text-red-700" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>{payError}</p>
              </div>
            )}
            <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
              <button type="button" onClick={() => setPayFor(null)} disabled={paying} className="btn-outline !py-2.5 text-[13px] disabled:opacity-60">Cancel</button>
              <button type="submit" disabled={paying} className="btn-primary !py-2.5 text-[13px] disabled:opacity-60">
                {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                {paying ? 'ConfirmingΓÇª' : method === 'Paystack' && isFamily ? 'Pay securely' : 'Confirm payment'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

