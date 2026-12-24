import type { Payment, Student } from '@/store/useDataStore';
import { naira, divisionName } from '@/store/useDataStore';
import { school } from '@/data/school';

export function printPaymentReceipt(payment: Payment, student?: Student): void {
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
}
