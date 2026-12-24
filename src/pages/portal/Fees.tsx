import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, BarChart3, ClipboardCheck, Clock, CreditCard, Download, FileText, Loader2, Paperclip, Printer, Receipt, Search, Tags, Wallet } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useEntitlementStore } from '@/store/useEntitlementStore';
import {
  currentTerm,
  divisionName,
  feeBalance,
  feeStatus,
  fullName,
  naira,
  useDataStore,
  type DivisionKey,
  type ManualPaymentMethod,
  type Payment,
  type Student,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass, statusTone } from '@/components/portal/ui';
import { PaymentSuccessOverlay, type PaymentSuccessState } from '@/components/portal/PaymentSuccessOverlay';
import { canAccessFeature, canManage } from '@/lib/access';
import { approvalActor } from '@/lib/paymentApproval';
import { useActiveDivision } from '@/lib/division';
import { cn } from '@/lib/cn';
import { flushDataNow, refreshData } from '@/lib/dataSync';
import { makePaymentReference, resolveSchoolPaystackPublicKey, startPaystackCheckout, type SchoolFeePaymentConfig } from '@/lib/payments';
import {
  openPaymentEvidence,
  paymentEvidenceError,
  uploadPaymentEvidence,
  type UploadedPaymentEvidence,
} from '@/lib/paymentEvidence';
import { supabase } from '@/lib/supabase';
import { school } from '@/data/school';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function PortalFees() {
  const user = useAuthStore((s) => s.user);
  const features = useEntitlementStore((s) => s.features);
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const { students, payments, paymentApprovals, recordPayment, submitPaymentApproval, paymentPublicConfig, feeCategories, platformSettings } = useDataStore();
  const [search, setSearch] = useState('');
  const [payFor, setPayFor] = useState<Student | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Payment['method']>('Paystack');
  const defaultTerm = platformSettings?.currentTerm || currentTerm || 'First Term';
  const [term, setTerm] = useState(defaultTerm);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [payNotice, setPayNotice] = useState<string | null>(null);
  const [success, setSuccess] = useState<PaymentSuccessState | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceOpenError, setEvidenceOpenError] = useState<string | null>(null);
  const [posTerminal, setPosTerminal] = useState('');
  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canRecord = canManage(user?.role, 'fees');
  const canEditCategories = canManage(user?.role, 'fee-categories');
  const [schoolPayConfig, setSchoolPayConfig] = useState<SchoolFeePaymentConfig | null>(null);
  const payForId = payFor?.id ?? null;

  // Pupil fee checkout uses the campus Paystack account managed by the
  // platform owner (Owner -> Paystack Setup -> School Paystack accounts).
  useEffect(() => {
    if (!supabase || !payForId || !isFamily) {
      setSchoolPayConfig(null);
      return;
    }
    let active = true;
    void supabase
      .rpc('school_fee_payment_config', { p_student_id: payForId })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.warn('[payments] school fee config lookup failed:', error.message);
          setSchoolPayConfig(null);
          return;
        }
        setSchoolPayConfig((data as SchoolFeePaymentConfig | null) ?? null);
      });
    return () => {
      active = false;
    };
  }, [payForId, isFamily]);

  const paystackPublicKey = resolveSchoolPaystackPublicKey(schoolPayConfig, paymentPublicConfig);
  const paystackReady = Boolean(paystackPublicKey);



  const scoped = useMemo(() => {
    if (!user) return [];
    if (isFamily)
      return students.filter(
        (s) => (user.linkedStudentIds ?? []).includes(s.id) && (!canSwitch || s.division === activeDivision),
      );
    return students.filter((s) => s.division === activeDivision);
  }, [students, user, isFamily, activeDivision, canSwitch]);

  const visible = useMemo(
    () =>
      scoped
        .filter((s) => {
          const q = search.trim().toLowerCase();
          if (!q) return true;
          return `${s.firstName} ${s.surname} ${s.admissionNo} ${s.className}`.toLowerCase().includes(q);
        })
        .sort((a, b) => b.feesTotal - a.feesTotal),
    [scoped, search],
  );

  const ids = new Set(scoped.map((s) => s.id));
  const scopedPayments = payments
    .filter((p) => ids.has(p.studentId))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const arrears = scoped.filter((s) => feeBalance(s) > 0).sort((a, b) => feeBalance(b) - feeBalance(a));
  const scopedApprovalIds = new Set(scoped.map((s) => s.id));
  const scopedApprovals = paymentApprovals
    .filter((a) => scopedApprovalIds.has(a.studentId))
    .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
  const pendingApprovalCount = paymentApprovals.filter(
    (a) => a.status === 'Pending' && a.division === activeDivision,
  ).length;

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
    setTerm(defaultTerm);
    setPayError(null);
    setPayNotice(null);
    setEvidenceFile(null);
    setEvidenceOpenError(null);
    setPosTerminal('');
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payFor) return;
    const value = Number(amount);
    if (!value || value <= 0) {
      setPayError('Enter a valid amount.');
      return;
    }
    // Staff-recorded (offline) payments and family manual requests require a
    // real evidence upload. Card payments go through Paystack checkout instead
    // and are verified server-side.
    if (method !== 'Paystack' && !evidenceFile) {
      setPayError('Attach payment evidence (receipt, transfer screenshot or similar) before continuing.');
      return;
    }
    if (evidenceFile) {
      const evidenceProblem = paymentEvidenceError(evidenceFile);
      if (evidenceProblem) {
        setPayError(evidenceProblem);
        return;
      }
    }
    // POS payments require a terminal identifier.
    if (!isFamily && method === 'POS' && !posTerminal.trim()) {
      setPayError('Enter the POS terminal id for this payment.');
      return;
    }

    // Staff record confirmed/offline payments directly in the ledger. Paystack
    // is never recorded here: it must open real checkout and be verified by the
    // server, otherwise a balance could rise without any card being charged.
    if (!isFamily && method !== 'Paystack') {
      const evidenceToUpload = evidenceFile as File;
      const startedAt = Date.now();
      setPaying(true);
      setPayError(null);
      try {
        const reference = makePaymentReference('KOK-FEE');
        let uploadedEvidence: UploadedPaymentEvidence;
        try {
          uploadedEvidence = await uploadPaymentEvidence({
            file: evidenceToUpload,
            studentId: payFor.id,
            reference,
          });
        } catch (uploadError) {
          setPayError(
            uploadError instanceof Error
              ? uploadError.message
              : 'Could not upload the payment evidence. Please try again.',
          );
          return;
        }

        const student = students.find((s) => s.id === payFor.id);
        const cat =
          feeCategories.find(
            (c) => c.division === student?.division && c.isActive && c.type === 'tuition',
          ) ?? feeCategories.find((c) => c.division === student?.division && c.isActive);
        recordPayment({
          studentId: payFor.id,
          amount: value,
          method,
          term,
          reference,
          categoryId: cat?.id,
          categoryName: cat?.name,
          evidenceName: uploadedEvidence.name,
          evidencePath: uploadedEvidence.path,
          evidenceMime: uploadedEvidence.mimeType,
          evidenceSize: uploadedEvidence.size,
          terminalId: method === 'POS' ? posTerminal.trim() || undefined : undefined,
          recordedBy: user?.name ?? 'School office',
        });

        // Wait for the write so the balance change is visible everywhere.
        const ok = supabase ? await flushDataNow() : true;
        if (supabase) await refreshData(user?.id);
        await wait(Math.max(0, 650 - (Date.now() - startedAt)));
        if (!ok) {
          setPayError(
            'The payment was recorded on this device, but the cloud write failed. It will retry automatically.',
          );
          return;
        }

        const updated = useDataStore.getState().students.find((s) => s.id === payFor.id);
        const remaining = updated ? feeBalance(updated) : Math.max(0, feeBalance(payFor) - value);
        const notice =
          remaining > 0
            ? `${naira(value)} received from ${fullName(payFor)}. Remaining balance: ${naira(remaining)}.`
            : `${naira(value)} received from ${fullName(payFor)}. The bill is now fully settled.`;
        setPayFor(null);
        setAmount('');
        setPayNotice(notice);
        setSuccess({
          title: 'Payment recorded',
          amount: value,
          reference,
          message: notice,
          detail: 'Refreshing the portal to load the updated balance and daily collection records…',
        });
      } finally {
        setPaying(false);
      }
      return;
    }

    // Families submit manual (bank transfer / cash) payments for approval by
    // any authorised staff account. Nothing reaches the ledger until the first
    // approval is recorded. Evidence must be uploaded first.
    if (isFamily && method !== 'Paystack') {
      const evidenceToUpload = evidenceFile;
      if (!evidenceToUpload) {
        setPayError('Attach payment evidence (receipt, transfer screenshot or similar) before submitting.');
        return;
      }
      if (!supabase) {
        setPayError('Manual payment requests need the school portal to be connected. Please contact the school office.');
        return;
      }
      const startedAt = Date.now();
      setPaying(true);
      setPayError(null);
      try {
        const reference = makePaymentReference('KOK-REQ');
        let uploadedEvidence: UploadedPaymentEvidence;
        try {
          uploadedEvidence = await uploadPaymentEvidence({
            file: evidenceToUpload,
            studentId: payFor.id,
            reference,
          });
        } catch (uploadError) {
          setPayError(
            uploadError instanceof Error
              ? uploadError.message
              : 'Could not upload the payment evidence. Please try again.',
          );
          return;
        }
        const approval = submitPaymentApproval({
          studentId: payFor.id,
          amount: value,
          method: method as ManualPaymentMethod,
          term,
          reference,
          evidenceName: uploadedEvidence.name,
          evidencePath: uploadedEvidence.path,
          evidenceMime: uploadedEvidence.mimeType,
          evidenceSize: uploadedEvidence.size,
          submittedBy: user?.name ?? 'Parent / Guardian',
          submittedByEmail: user?.email,
          submittedByRole: user?.role,
        });
        if (!approval) {
          setPayError('Could not create a payment request for this student.');
          return;
        }
        const ok = await flushDataNow();
        if (supabase) await refreshData(user?.id);
        await wait(Math.max(0, 650 - (Date.now() - startedAt)));
        if (!ok) {
          setPayError(
            'The payment request was saved on this device, but the cloud write failed. It will retry automatically.',
          );
          return;
        }
        const studentName = fullName(payFor);
        setPayFor(null);
        setAmount('');
        setEvidenceFile(null);
        setSuccess({
          title: 'Payment request submitted',
          amount: value,
          reference,
          message: `${studentName}: ${naira(value)} ${method.toLowerCase()} is now awaiting approval from any authorised staff account. It will appear in payments and the fee balance once approved.`,
          detail: 'Refreshing the portal to load your pending request…',
        });
      } finally {
        setPaying(false);
      }
      return;
    }

    if (method !== 'Paystack') {
      setPayError('Online checkout uses Paystack. For bank transfer or cash, please pay at the school office so it can be confirmed and receipted.');
      return;
    }
    if (!supabase) {
      setPayError('Online payments need the school portal to be connected. Please contact the school office.');
      return;
    }
    const evidenceToUpload = evidenceFile;
    if (evidenceToUpload) {
      const evidenceProblem = paymentEvidenceError(evidenceToUpload);
      if (evidenceProblem) {
        setPayError(evidenceProblem);
        return;
      }
    }

    setPaying(true);
    setPayError(null);
    let paymentReference = '';
    try {
      // Re-read the campus checkout config right before opening Paystack so a
      // key saved by the owner a moment ago is picked up without a page reload.
      let checkoutPublicKey = paystackPublicKey;
      if (payFor.id) {
        const { data: freshConfig, error: configError } = await supabase.rpc('school_fee_payment_config', {
          p_student_id: payFor.id,
        });
        if (configError) {
          console.warn('[payments] school fee config lookup failed:', configError.message);
        } else {
          checkoutPublicKey = resolveSchoolPaystackPublicKey(
            (freshConfig as SchoolFeePaymentConfig | null) ?? null,
            paymentPublicConfig,
          );
        }
      }
      if (!checkoutPublicKey) {
        setPayError('Online card payments are not configured yet. Please contact the school office to pay by transfer or at the bursary.');
        return;
      }
      const reference = makePaymentReference('KOK-FEE');
      paymentReference = reference;
      const checkoutEmail =
        (isFamily ? user?.email : payFor.guardianEmail || user?.email) ||
        'parent@kingofkings.sch.ng';
      const result = await startPaystackCheckout({
        email: checkoutEmail,
        amountNaira: value,
        reference,
        publicKey: checkoutPublicKey,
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

      // The Paystack popup can stay open long enough for the Supabase JWT to
      // expire. Refresh before invoking so verification never fails with 401.
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      if (!session || (session.expires_at && session.expires_at * 1000 <= Date.now() + 30_000)) {
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError || !refreshed.session) {
          throw new Error('Your session expired before confirmation. Please sign in again and retry with the same reference.');
        }
      }

      // Upload any chosen evidence before server verification so the recorded
      // payment carries its private storage path. A failed upload must never
      // stop a successful Paystack charge from being verified and receipted.
      let uploadedEvidence: UploadedPaymentEvidence | null = null;
      let evidenceUploadWarning = '';
      if (evidenceToUpload) {
        try {
          uploadedEvidence = await uploadPaymentEvidence({
            file: evidenceToUpload,
            studentId: payFor.id,
            reference: result.reference,
          });
        } catch (uploadError) {
          console.warn('[payments] evidence upload failed; confirming payment without it:', uploadError);
          evidenceUploadWarning =
            uploadError instanceof Error
              ? uploadError.message
              : 'The payment evidence could not be uploaded.';
        }
      }

      const { data, error } = await supabase.functions.invoke('verify-payment', {
        body: {
          reference: result.reference,
          studentId: payFor.id,
          term,
          evidenceName: uploadedEvidence?.name,
          evidencePath: uploadedEvidence?.path,
        },
      });
      if (error || !data?.ok) {
        let message =
          (data as { detail?: string; error?: string } | null)?.detail ??
          (data as { error?: string } | null)?.error ??
          error?.message ??
          'The payment could not be confirmed yet.';
        const context = (error as { context?: Response } | null)?.context;
        if (context) {
          try {
            const body = (await context.clone().json()) as { detail?: string; error?: string };
            message = body.detail ?? body.error ?? message;
          } catch {
            const raw = await context.clone().text();
            if (raw) message = raw.slice(0, 200);
          }
        }
        if (message === 'unauthorized') {
          message = 'Your session expired before confirmation. Please sign in again and retry with the same reference.';
        }
        setPayError(`${message} If you were debited, contact the school office with reference ${result.reference}.`);
        return;
      }

      await refreshData(user?.id);
      setPayFor(null);
      setAmount('');
      setEvidenceFile(null);
      const notice = evidenceUploadWarning
        ? `Payment confirmed. Reference: ${result.reference}. A receipt is available below. Payment evidence was not uploaded (${evidenceUploadWarning}) Please send it to the school office.`
        : `Payment confirmed. Reference: ${result.reference}. A receipt is available below.`;
      setPayNotice(notice);
      setSuccess({
        title: 'Payment confirmed',
        amount: value,
        reference: result.reference,
        message: notice,
        detail: 'Refreshing the portal to load the confirmed receipt and daily collection records…',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The payment could not be completed.';
      setPayError(`${message} If you were debited, contact the school office with reference ${paymentReference}.`);
    } finally {
      setPaying(false);
    }
  };

  const viewEvidencePath = async (path?: string) => {
    if (!path) return;
    setEvidenceOpenError(null);
    try {
      await openPaymentEvidence(path);
    } catch (error) {
      setEvidenceOpenError(
        error instanceof Error ? error.message : 'Could not open the payment evidence.',
      );
    }
  };

  const viewEvidence = (payment: Payment) => viewEvidencePath(payment.evidencePath);

  const printReceipt = (payment: Payment, student?: Student) => {
    const win = window.open('', '_blank', 'width=480,height=640');
    if (!win) return;
    const logoUrl = window.location.origin + '/brand/kok-logo-256.png';
    const recordedAt = payment.recordedAt ?? payment.verifiedAt;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Receipt ${payment.reference}</title>
      <style>
        @page { margin: 6mm; }
        body{font-family:Arial,Helvetica,sans-serif;background:#f4f4f4;margin:0;padding:32px;color:#111}
        .card{max-width:460px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e6e6e6}
        .head{background:#0b0b0f;color:#fff;padding:18px 20px;display:flex;gap:16px;align-items:center}
        .head img{width:64px;height:64px;border-radius:8px}
        .head h1{margin:0;font-size:17px;white-space:nowrap}
        .head p{margin:4px 0 0;font-size:11px;letter-spacing:2px;color:#FED104;text-transform:uppercase}
        .receipt-tag{text-align:center;color:#fff}
        .addr{margin-top:6px;font-size:11px;color:#FED104;text-align:center}
        .body{padding:20px}
        .amount{font-size:24px;font-weight:bold;color:#B80000;margin:6px 0 18px}
        table{width:100%;border-collapse:collapse;font-size:12px}
        td{padding:6px 0;border-bottom:1px solid #f0f0f0}
        td:last-child{text-align:right;font-weight:bold}
        .foot{padding:18px 20px;background:#FFFBEA;font-size:11px;color:#777}
        .stamp{margin-top:20px;display:inline-block;border:2px solid #0f9d58;color:#0f9d58;padding:4px 12px;border-radius:6px;font-weight:bold;font-size:12px;letter-spacing:1px}
      </style></head><body>
      <div class="card">
        <div class="head"><img src="${logoUrl}" alt="King of Kings crest" /><div><h1>King of Kings International City Schools</h1><p class="receipt-tag">Official fee receipt</p><p class="addr">${school.contact.address}</p></div></div>
        <div class="body">
          <p style="font-size:12px;color:#777;margin:0">Amount received</p>
          <p class="amount">${naira(payment.amount)}</p>
          <table>
            <tr><td>Receipt reference</td><td>${payment.reference}</td></tr>
            ${payment.recordedBy ? `<tr><td>Recorded by</td><td>${payment.recordedBy}</td></tr>` : ''}
            <tr><td>Student</td><td>${payment.studentName}</td></tr>
            ${student ? `<tr><td>Admission no</td><td>${student.admissionNo}</td></tr><tr><td>Class</td><td>${student.className}</td></tr><tr><td>Division</td><td>${divisionName(student.division)}</td></tr>` : ''}
            ${payment.categoryName ? `<tr><td>Category</td><td>${payment.categoryName}</td></tr>` : ''}
            ${payment.terminalId ? `<tr><td>POS terminal</td><td>${payment.terminalId}</td></tr>` : ''}
            <tr><td>Term</td><td>${payment.term}</td></tr>
            <tr><td>Payment method</td><td>${payment.method}</td></tr>
            <tr><td>Date</td><td>${new Date(payment.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</td></tr>
            ${recordedAt ? `<tr><td>Recorded at</td><td>${new Date(recordedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td></tr>` : ''}
            ${payment.evidenceName ? `<tr><td>Evidence</td><td>${payment.evidenceName}</td></tr>` : ''}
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
    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Statement — ${student.firstName} ${student.surname}</title>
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
          {canAccessFeature(user?.role, 'fee-approvals', features) && (
            <Link to="/portal/payment-approvals" className="btn-outline relative !py-2.5 text-[12px]">
              <ClipboardCheck className="h-4 w-4" /> Payment approvals
              {pendingApprovalCount > 0 && (
                <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                  {pendingApprovalCount}
                </span>
              )}
            </Link>
          )}
          {canEditCategories && (
            <Link to="/portal/fee-categories" className="btn-outline !py-2.5 text-[12px]">
              <Tags className="h-4 w-4" /> Fee categories
            </Link>
          )}
          {canAccessFeature(user?.role, 'fee-analytics', features) && (
            <Link to="/portal/fee-analytics" className="btn-outline !py-2.5 text-[12px]">
              <BarChart3 className="h-4 w-4" /> Fee analytics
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
      {evidenceOpenError && (
        <div className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-[12px] text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{evidenceOpenError}</p>
        </div>
      )}

      {scopedApprovals.length > 0 && (
        <Panel
          title="Manual payment requests"
          description={
            isFamily
              ? 'Cash and bank transfer requests need approval from the accountant / bursar, school administrator or registrar before they are added to payments and your balance. The first approval is final.'
              : 'Family-submitted cash and bank transfer requests. One approval from any authorised staff account is final and posts the payment.'
          }
          action={
            canAccessFeature(user?.role, 'fee-approvals', features) ? (
              <Link to="/portal/payment-approvals" className="text-[11px] font-bold text-brand-red hover:underline">
                Open approvals queue
              </Link>
            ) : (
              <Clock className="h-4 w-4 text-slate-400" />
            )
          }
          bodyClassName="p-0"
        >
          <div className="divide-y divide-black/5">
            {scopedApprovals.slice(0, 8).map((approval) => {
              const actor = approvalActor(approval);
              return (
              <div key={approval.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-bold text-brand-ink">{approval.studentName}</p>
                    <Badge tone={approval.status === 'Approved' ? 'emerald' : approval.status === 'Rejected' ? 'rose' : 'amber'}>
                      {approval.status === 'Pending' ? 'Awaiting approval' : approval.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-500">
                    {approval.className} · {approval.method} · {approval.term} · {naira(approval.amount)}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    Ref: {approval.reference} · Submitted by {approval.submittedBy} on{' '}
                    {new Date(approval.submittedAt).toLocaleString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                  {actor ? (
                    <p className="mt-1 text-[10px] text-slate-500">
                      {approval.status === 'Approved' ? 'Approved by ' : 'Approval on record: '}
                      <strong className="text-emerald-600">{actor.name}</strong>
                      {actor.roleLabel ? ` (${actor.roleLabel})` : ''}
                      {actor.email ? ` · ${actor.email}` : ''}
                      {actor.at
                        ? ` · ${new Date(actor.at).toLocaleString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : ''}
                    </p>
                  ) : approval.status === 'Pending' ? (
                    <p className="mt-1 text-[10px] text-slate-500">
                      <strong className="text-amber-600">
                        Awaiting approval from any authorised staff account
                      </strong>
                    </p>
                  ) : null}
                  {approval.status === 'Rejected' && (
                    <p className="mt-1 text-[10px] font-medium text-rose-600">
                      Rejected by {approval.rejectedBy ?? 'school office'}
                      {approval.rejectedByEmail ? ` · ${approval.rejectedByEmail}` : ''}
                      {approval.rejectionReason ? `: ${approval.rejectionReason}` : ''}. Nothing was added to your payments or balance.
                    </p>
                  )}
                  {approval.status === 'Approved' && (
                    <p className="mt-1 text-[10px] font-medium text-emerald-600">
                      Approved and added to payments{approval.paymentReference ? ` (${approval.paymentReference})` : ''}. The balance and daily collection records are updated.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-brand-ink">{naira(approval.amount)}</span>
                  {approval.evidencePath && (
                    <button
                      type="button"
                      onClick={() => void viewEvidencePath(approval.evidencePath)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 hover:border-brand-red/40 hover:text-brand-red"
                      aria-label={`Open evidence for request ${approval.reference}`}
                      title={`Open evidence${approval.evidenceName ? `: ${approval.evidenceName}` : ''}`}
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </Panel>
      )}

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student or admission number" className={`${fieldClass} pl-10`} />
          </div>
          {!isFamily && (
            <span className="inline-flex items-center rounded-xl border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-brand-ink sm:w-56">
              {divisionName(activeDivision)}
            </span>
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
        <Panel title="Payment history" description={`${scopedPayments.length} transaction${scopedPayments.length === 1 ? '' : 's'} recorded`} action={<Receipt className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
          <div className="max-h-[420px] divide-y divide-black/5 overflow-y-auto">
            {scopedPayments.map((p) => {
              const student = students.find((s) => s.id === p.studentId);
              const whenSource = p.recordedAt ?? p.verifiedAt;
              const when = whenSource
                ? new Date(whenSource).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                : new Date(p.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
              return (
                <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Wallet className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-brand-ink">{p.studentName}</p>
                      <p className="truncate text-[10px] text-slate-400">{p.term} ? {p.method} ? {when}</p>
                      <p className="truncate text-[10px] font-medium text-slate-500">Ref: {p.reference}</p>
                      {p.recordedBy && <p className="truncate text-[10px] text-slate-500">Recorded by: {p.recordedBy}</p>}
                      {p.evidenceName && <p className="truncate text-[10px] text-slate-500">Evidence: {p.evidenceName}</p>}
                      {p.terminalId && <p className="truncate text-[10px] text-slate-500">POS terminal: {p.terminalId}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-emerald-600">{naira(p.amount)}</span>
                    {p.evidencePath && (
                      <button
                        type="button"
                        onClick={() => void viewEvidence(p)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 hover:border-brand-red/40 hover:text-brand-red"
                        aria-label={`Open payment evidence for ${p.reference}`}
                        title="Open payment evidence"
                      >
                        <Paperclip className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button type="button" onClick={() => printReceipt(p, student)} className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 hover:border-brand-red/40 hover:text-brand-red" aria-label={`Print receipt ${p.reference}`} title="Print receipt">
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
        title={payFor ? `Payment — ${fullName(payFor)}` : ''}
        description={payFor ? `Outstanding balance: ${naira(feeBalance(payFor))}` : undefined}
      >
        {payFor && (
          <form onSubmit={submitPayment} className="space-y-4">
            <Field label="Amount (₦)" required>
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className={fieldClass} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Payment method" required>
                <select value={method} onChange={(e) => setMethod(e.target.value as Payment['method'])} className={fieldClass} disabled={paying}>
                  <option value="Paystack">Paystack (card / transfer / USSD)</option>
                  {!isFamily && <option value="Bank Transfer">Bank Transfer</option>}
                  {!isFamily && <option value="POS">POS</option>}
                  {!isFamily && <option value="Cash">Cash</option>}
                  {isFamily && <option value="Bank Transfer">Bank Transfer (pay at school office)</option>}
                  {isFamily && <option value="Cash">Cash (pay at school office)</option>}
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
            <Field
              label="Payment evidence"
              required={method !== 'Paystack'}
              hint={
                isFamily && method !== 'Paystack'
                  ? 'Required: attach a real receipt, bank transfer screenshot or other proof (PDF or image, up to 10 MB) for the accountant and staff to review.'
                  : isFamily || method === 'Paystack'
                    ? 'Optional: attach a receipt, transfer screenshot or other proof (PDF or image, up to 10 MB).'
                    : 'Upload a receipt, transfer screenshot or other proof for this payment (PDF or image, up to 10 MB).'
              }
            >
              <input
                type="file"
                accept="image/*,application/pdf,.pdf,.jpg,.jpeg,.png,.webp,.gif,.heic,.heif"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (!file) {
                    setEvidenceFile(null);
                    return;
                  }
                  const problem = paymentEvidenceError(file);
                  if (problem) {
                    setEvidenceFile(null);
                    setPayError(problem);
                    e.target.value = '';
                    return;
                  }
                  setEvidenceFile(file);
                  setPayError(null);
                }}
                className="block w-full rounded-xl border border-black/10 bg-white p-2 text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-ink file:px-3 file:py-2 file:text-[11px] file:font-bold file:text-white"
              />
            </Field>
            {evidenceFile && (
              <p className="text-[11px] font-semibold text-emerald-700">Evidence ready: {evidenceFile.name}</p>
            )}
            {!isFamily && method === 'POS' && (
              <Field label="POS terminal" required>
                <input
                  value={posTerminal}
                  onChange={(e) => setPosTerminal(e.target.value)}
                  className={fieldClass}
                  placeholder="e.g. POS-01"
                />
              </Field>
            )}
            <div className="rounded-xl bg-brand-cream p-3.5 text-[11px] leading-5 text-slate-600">
              {isFamily
                ? method === 'Paystack'
                  ? paystackReady
                    ? 'You will complete this payment securely with Paystack. The school confirms it automatically before your balance and receipt are updated.'
                    : 'Online card payments are not configured yet. Choose Bank Transfer and the school can confirm it, or contact the school office.'
                  : 'Record a bank transfer or cash payment request with evidence. The accountant / bursar, school administrator or registrar can approve it; the first approval adds it to your payments and balance.'
                : method === 'Paystack'
                  ? 'You will complete this payment securely with Paystack. The payment is verified before the balance and receipt are updated.'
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
                {paying ? 'Confirming…' : isFamily && method !== 'Paystack' ? 'Submit for approval' : method === 'Paystack' ? 'Pay securely' : 'Confirm payment'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <PaymentSuccessOverlay success={success} />
    </div>
  );
}

