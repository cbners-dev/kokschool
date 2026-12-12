import { useMemo, useState } from 'react';
import { Award, Printer, Search } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  divisionName,
  fullName,
  getTeacherAssignment,
  gradeFor,
  naira,
  resultAccessGate,
  teacherClassNames,
  teacherSubjects,
  useDataStore,
  type Student,
  type TermResult,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { canManage } from '@/lib/access';
import { cn } from '@/lib/cn';

export default function PortalResults() {
  const user = useAuthStore((s) => s.user);
  const { students, results, feeCategories, payments, teacherAssignments, upsertTermResult } = useDataStore();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canEditResults = canManage(user?.role, 'results');
  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id);
  const myClasses = teacherClassNames(myAssignment);
  const mySubjects = teacherSubjects(myAssignment);

  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => {
      if (!canAccessDivision(user.division, s.division)) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(s.className);
      return true;
    });
  }, [students, user, isFamily, myClasses]);

  const [entryClass, setEntryClass] = useState('');
  const [entrySession, setEntrySession] = useState('2025/2026');
  const [entryTerm, setEntryTerm] = useState('First Term');
  const [entryStudentId, setEntryStudentId] = useState('');
  const [entryRows, setEntryRows] = useState<Array<{subject:string; ca1:string; ca2:string; ca3:string; exam:string}>>([]);
  const [entryMsg, setEntryMsg] = useState('');

  const entryClasses = useMemo(() => {
    const all = [...new Set(scopedStudents.map((s) => s.className))].sort();
    if (user?.role === 'TEACHER' && myClasses.length > 0) return all.filter((c) => myClasses.includes(c));
    return all;
  }, [scopedStudents, user?.role, myClasses]);

  const entryStudents = useMemo(() => scopedStudents.filter((s) => !entryClass || s.className === entryClass).sort((a,b)=>a.surname.localeCompare(b.surname)), [scopedStudents, entryClass]);

  const loadEntryRows = (studentId: string, className: string, session: string, term: string) => {
    const existing = results.find((r) => r.studentId === studentId && r.session === session && r.term === term);
    const classStudents = students.filter((s) => s.className === className);
    const fromClass = classStudents.flatMap((s) => (results.find((r)=>r.studentId===s.id && r.session===session && r.term===term)?.subjects ?? []).map((x)=>x.subject));
    const baseSubjects = existing?.subjects?.map((x)=>x.subject) ?? [...new Set(fromClass)];
    const subjectPool = (user?.role === 'TEACHER' && mySubjects.length > 0)
      ? mySubjects
      : (baseSubjects.length > 0 ? baseSubjects : ['Mathematics','English Language','Basic Science','Social Studies','Civic Education']);
    const rows = subjectPool.map((sub) => {
      const found = existing?.subjects.find((x) => x.subject === sub);
      return {
        subject: sub,
        ca1: found?.ca1 != null ? String(found.ca1) : found?.ca != null ? String(found.ca) : '',
        ca2: found?.ca2 != null ? String(found.ca2) : '',
        ca3: found?.ca3 != null ? String(found.ca3) : '',
        exam: found?.exam != null ? String(found.exam) : '',
      };
    });
    setEntryRows(rows);
  };

  const filtered = scopedStudents
    .filter((s) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${s.firstName} ${s.surname} ${s.className} ${s.admissionNo}`.toLowerCase().includes(q);
    })
    .sort((a, b) => a.surname.localeCompare(b.surname));

  const activeStudent =
    (isFamily ? scopedStudents[0] : scopedStudents.find((s) => s.id === selectedId)) ?? null;
  const [familyChildId, setFamilyChildId] = useState<string | null>(null);
  const familyChild = scopedStudents.find((s) => s.id === familyChildId) ?? activeStudent;
  const modalStudent = isFamily ? familyChild : scopedStudents.find((s) => s.id === selectedId) ?? null;
  const activeResult = results.find((r) => r.studentId === (isFamily ? familyChild?.id : selectedId));

  const gateFor = (student: Student | null | undefined) => {
    if (!student) return { allowed: true, shortfall: 0, totalBilled: 0, gatedCategoryNames: [] as string[], requiredAmount: 0 };
    const totalPaid = payments.filter((p) => p.studentId === student.id).reduce((sum, p) => sum + p.amount, 0);
    return resultAccessGate(feeCategories, student, totalPaid);
  };
  const familyGate = gateFor(familyChild);
  const modalGate = gateFor(modalStudent);
  const canViewFamilyResult = !isFamily || familyGate.allowed;
  const canViewModalResult = !isFamily || modalGate.allowed;

  const printReport = (student: Student, result: TermResult) => {
    const win = window.open('', '_blank', 'width=860,height=980');
    if (!win) return;
    const signatureUrl = user?.signatureUrl;
    const rows = result.subjects
      .map((s) => {
        const ca = (s.ca1 ?? 0) + (s.ca2 ?? 0) + (s.ca3 ?? 0) + (s.ca ?? 0); const total = ca + (s.exam ?? 0);
        return `<tr><td>${s.subject}</td><td>${s.ca1 ?? '-'}</td><td>${s.ca2 ?? '-'}</td><td>${s.ca3 ?? '-'}</td><td>${ca}</td><td>${s.exam ?? 0}</td><td><strong>${total}</strong></td><td>${gradeFor(total).grade}</td></tr>`;
      })
      .join('');
    const sigBlock = signatureUrl ? `<img src="${signatureUrl}" alt="Signature" style="height:48px;object-fit:contain;display:block;margin-bottom:4px" />` : '<div style="height:48px"></div>';
    const total = result.subjects.reduce((n, s) => n + ((s.ca1 ?? 0) + (s.ca2 ?? 0) + (s.ca3 ?? 0) + (s.ca ?? 0)) + (s.exam ?? 0), 0);
    const average = Math.round((total / result.subjects.length) * 10) / 10;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>Report — ${student.firstName} ${student.surname}</title>
      <style>
        body{font-family:Georgia,serif;padding:36px;color:#111}
        .wrap{max-width:720px;margin:0 auto;border:1px solid #e5e5e5;padding:40px}
        .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:4px solid #FED104;padding-bottom:14px}
        h1{font-size:18px;margin:0}
        .sub{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#B80000;margin-top:3px}
        .meta{font-size:12px;color:#555;margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:6px}
        table{width:100%;border-collapse:collapse;margin-top:20px;font-size:13px}
        th{background:#0b0b0f;color:#fff;padding:8px;text-align:left}
        td{border-bottom:1px solid #eee;padding:8px}
        .summary{margin-top:18px;display:flex;gap:24px;font-size:13px}
        .summary strong{font-size:18px;color:#B80000}
        .sign{margin-top:40px;display:flex;justify-content:space-between;font-size:12px}
        .line{border-top:1px solid #333;padding-top:5px;margin-top:36px}
      </style></head><body>
      <div class="wrap">
        <div class="head"><div><h1>King of Kings International City Schools</h1><div class="sub">Termly report card</div></div><div style="font-size:12px;color:#555">${result.session}<br/>${result.term}</div></div>
        <div class="meta">
          <div><strong>Student:</strong> ${student.firstName} ${student.surname}</div>
          <div><strong>Class:</strong> ${result.className}</div>
          <div><strong>Admission no:</strong> ${student.admissionNo}</div>
          <div><strong>Division:</strong> ${divisionName(student.division)}</div>
        </div>
        <table><thead><tr><th>Subject</th><th>CA1</th><th>CA2</th><th>CA3</th><th>CA Total</th><th>Exam</th><th>Total</th><th>Grade</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="summary"><span>Total: <strong>${total}</strong> / ${result.subjects.length * 100}</span><span>Average: <strong>${average}%</strong></span></div>
        <div class="sign"><div><div class="line">${sigBlock}Class Teacher</div></div><div><div class="line">Head of School</div></div></div>
      </div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`);
    win.document.close();
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Results & report cards</h1>
        <p className="mt-1 text-sm text-slate-500">
          Continuous assessment and examination results for the 2026/2027 first term.
        </p>
      </div>

      {canEditResults && (
        <Panel title="Record / update results" description="Enter CA1, CA2, CA3 and Exam scores by class, session and term. Teachers can only record for their assigned class/subjects.">
          {entryMsg && <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{entryMsg}</div>}
          <div className="grid gap-3 md:grid-cols-4">
            <Field label="Class">
              <select className={fieldClass} value={entryClass} onChange={(e)=>{ const v=e.target.value; setEntryClass(v); setEntryStudentId(''); setEntryRows([]); }}>
                <option value="">Select class</option>
                {entryClasses.map((c)=><option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Session">
              <select className={fieldClass} value={entrySession} onChange={(e)=>{ setEntrySession(e.target.value); if(entryStudentId) loadEntryRows(entryStudentId, entryClass, e.target.value, entryTerm); }}>
                {['2024/2025','2025/2026','2026/2027'].map((s)=><option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Term">
              <select className={fieldClass} value={entryTerm} onChange={(e)=>{ setEntryTerm(e.target.value); if(entryStudentId) loadEntryRows(entryStudentId, entryClass, entrySession, e.target.value); }}>
                {['First Term','Second Term','Third Term'].map((t)=><option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Student">
              <select className={fieldClass} value={entryStudentId} onChange={(e)=>{ const v=e.target.value; setEntryStudentId(v); if(v) loadEntryRows(v, entryClass, entrySession, entryTerm); }}>
                <option value="">Select student</option>
                {entryStudents.map((s)=><option key={s.id} value={s.id}>{fullName(s)} ({s.admissionNo})</option>)}
              </select>
            </Field>
          </div>

          {entryStudentId && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-slate-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-3 py-2">Subject</th>
                    <th className="px-3 py-2">CA1 (10)</th>
                    <th className="px-3 py-2">CA2 (10)</th>
                    <th className="px-3 py-2">CA3 (10)</th>
                    <th className="px-3 py-2">Exam (70)</th>
                    <th className="px-3 py-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {entryRows.map((row, idx) => {
                    const total = (Number(row.ca1)||0)+(Number(row.ca2)||0)+(Number(row.ca3)||0)+(Number(row.exam)||0);
                    return (
                      <tr key={row.subject} className="border-t border-black/5">
                        <td className="px-3 py-2 font-medium text-brand-ink">{row.subject}</td>
                        {(['ca1','ca2','ca3','exam'] as const).map((field) => (
                          <td key={field} className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              max={field==='exam'?70:10}
                              className={fieldClass + ' !py-2'}
                              value={row[field]}
                              onChange={(e)=>{
                                const value = e.target.value;
                                setEntryRows((prev)=>prev.map((r,i)=> i===idx ? { ...r, [field]: value } : r));
                              }}
                            />
                          </td>
                        ))}
                        <td className="px-3 py-2 font-bold text-brand-ink">{total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn-primary !py-2.5 text-[12px]"
                  onClick={() => {
                    const student = students.find((x)=>x.id===entryStudentId);
                    if(!student) return;
                    upsertTermResult({
                      studentId: student.id,
                      session: entrySession,
                      term: entryTerm,
                      className: entryClass || student.className,
                      subjects: entryRows.map((r)=>({ subject:r.subject, ca1:Number(r.ca1||0), ca2:Number(r.ca2||0), ca3:Number(r.ca3||0), exam:Number(r.exam||0) })),
                      published: true,
                    });
                    setEntryMsg('Result saved/updated for ' + fullName(student) + ' (' + entrySession + ' - ' + entryTerm + ').');
                    window.setTimeout(()=>setEntryMsg(''), 4000);
                  }}
                >
                  Save / Update result
                </button>
                <p className="text-[11px] text-slate-400">Scores are clamped: CA1-CA3 (0-10), Exam (0-70).</p>
              </div>
            </div>
          )}
        </Panel>
      )}

      {isFamily ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="space-y-3">
            {scopedStudents.map((s) => {
              const result = results.find((r) => r.studentId === s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setFamilyChildId(s.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors',
                    (familyChild?.id ?? scopedStudents[0]?.id) === s.id
                      ? 'border-brand-red bg-brand-red/5'
                      : 'border-black/5 bg-white hover:border-brand-red/30',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gold/20 text-xs font-extrabold text-brand-gold-dark">
                      {s.firstName[0]}{s.surname[0]}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-brand-ink">{fullName(s)}</p>
                      <p className="text-[11px] text-slate-400">{s.className} · {divisionName(s.division)}</p>
                    </div>
                  </div>
                  <Badge tone={result ? 'emerald' : 'slate'}>{result ? 'Published' : 'Pending'}</Badge>
                </button>
              );
            })}
          </div>

          {familyChild ? (
            activeResult && !canViewFamilyResult ? (
              <div className="mx-auto max-w-2xl rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
                <p className="text-sm font-bold text-amber-900">Result access is locked</p>
                <p className="mt-2 text-sm text-amber-800">A required fee payment percentage has not been met. Required paid: <span className="font-semibold">{naira(familyGate.requiredAmount ?? 0)}</span>. Shortfall: <span className="font-semibold">{naira(familyGate.shortfall)}</span>.</p>
                {familyGate.gatedCategoryNames.length > 0 && <p className="mt-2 text-[11px] text-amber-700">Gate: {familyGate.gatedCategoryNames.join(', ')}</p>}
                <p className="mt-3 text-[11px] text-amber-700">Please complete the required payment, then contact the bursary/school office if access does not update.</p>
              </div>
            ) : activeResult ? (
              <ResultCard student={familyChild} result={activeResult} onPrint={() => printReport(familyChild, activeResult)} />
            ) : (
              <Panel title="Results">
                <EmptyState icon="Award" title="Results not yet published" description="Your child's report card will appear here as soon as the term results are released." />
              </Panel>
            )
          ) : (
            <Panel title="Results">
              <EmptyState title="No linked students" description="Please contact the school office if you believe this is an error." />
            </Panel>
          )}
        </div>
      ) : (
        <Panel bodyClassName="p-0">
          <div className="border-b border-black/5 p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student or class" className={`${fieldClass} pl-10`} />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="px-4 py-3">First term</th>
                  <th className="px-4 py-3 text-right">Report</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const result = results.find((r) => r.studentId === s.id);
                  return (
                    <tr key={s.id} className="border-t border-black/5 hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <span className="font-bold text-brand-ink">{fullName(s)}</span>
                        <span className="block font-mono text-[10px] text-slate-400">{s.admissionNo}</span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{s.className}</td>
                      <td className="px-4 py-3 text-slate-500">{divisionName(s.division)}</td>
                      <td className="px-4 py-3"><Badge tone={result ? 'emerald' : 'slate'}>{result ? 'Published' : 'Not published'}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" disabled={!result} onClick={() => setSelectedId(s.id)} className="rounded-lg border border-black/10 px-3 py-1.5 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-40">
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-slate-400">No students found.</td></tr>}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Modal open={!isFamily && !!selectedId} onClose={() => setSelectedId(null)} title={modalStudent ? `Report — ${fullName(modalStudent)}` : ''} wide>
        {modalStudent && activeResult && !canViewModalResult ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
            <p className="text-sm font-bold text-amber-900">Result access is locked</p>
            <p className="mt-2 text-sm text-amber-800">Required paid: <span className="font-semibold">{naira(modalGate.requiredAmount ?? 0)}</span>. Shortfall: <span className="font-semibold">{naira(modalGate.shortfall)}</span>.</p>
            {modalGate.gatedCategoryNames.length > 0 && <p className="mt-2 text-[11px] text-amber-700">Gate: {modalGate.gatedCategoryNames.join(', ')}</p>}
          </div>
        ) : modalStudent && activeResult && (
          <ResultCard student={modalStudent} result={activeResult} onPrint={() => printReport(modalStudent, activeResult)} compact />
        )}
      </Modal>
    </div>
  );
}

function ResultCard({
  student,
  result,
  onPrint,
  compact,
}: {
  student: Student;
  result: TermResult;
  onPrint: () => void;
  compact?: boolean;
}) {
  const rows = result.subjects.map((s) => { const ca = (s.ca1 ?? 0) + (s.ca2 ?? 0) + (s.ca3 ?? 0) + (s.ca ?? 0); const total = ca + (s.exam ?? 0); return { ...s, ca, total, ...gradeFor(total) }; });
  const total = rows.reduce((n, r) => n + r.total, 0);
  const average = Math.round((total / rows.length) * 10) / 10;
  const best = [...rows].sort((a, b) => b.total - a.total)[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-ink p-5 text-white">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-brand-gold">{result.session} · {result.term}</p>
          <p className="mt-1 font-display text-xl font-bold text-white">{fullName(student)}</p>
          <p className="text-xs text-white/60">{result.className} · {divisionName(student.division)}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Average</p>
          <p className="font-display text-3xl font-bold text-brand-gold">{average}%</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-black/5 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Subjects</p>
          <p className="mt-1 text-lg font-bold text-brand-ink">{rows.length}</p>
        </div>
        <div className="rounded-xl border border-black/5 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total score</p>
          <p className="mt-1 text-lg font-bold text-brand-ink">{total}</p>
        </div>
        <div className="rounded-xl border border-black/5 bg-white p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best subject</p>
          <p className="mt-1 truncate text-sm font-bold text-brand-ink">{best.subject}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-black/5">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50">
            <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <th className="px-4 py-2.5">Subject</th>
              <th className="px-2 py-2.5">CA1</th>
              <th className="px-2 py-2.5">CA2</th>
              <th className="px-2 py-2.5">CA3</th>
              <th className="px-2 py-2.5">CA</th>
              <th className="px-2 py-2.5">Exam</th>
              <th className="px-2 py-2.5">Total</th>
              <th className="px-4 py-2.5 text-right">Grade</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.subject} className="border-t border-black/5">
                <td className="px-4 py-2.5 font-medium text-brand-ink">{r.subject}</td>
                <td className="px-2 py-2.5 text-slate-500">{r.ca1 ?? '-'}</td>
                <td className="px-2 py-2.5 text-slate-500">{r.ca2 ?? '-'}</td>
                <td className="px-2 py-2.5 text-slate-500">{r.ca3 ?? '-'}</td>
                <td className="px-2 py-2.5 text-slate-500">{r.ca}</td>
                <td className="px-2 py-2.5 text-slate-500">{r.exam}</td>
                <td className="px-2 py-2.5 font-bold text-brand-ink">{r.total}</td>
                <td className="px-4 py-2.5 text-right"><Badge tone={r.tone}>{r.grade}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[11px] text-slate-400">
          <Award className="h-4 w-4 text-brand-gold-dark" /> Results are provisional until approved by the Head of School.
        </p>
        <button type="button" onClick={onPrint} className="btn-outline !py-2 text-[12px]">
          <Printer className="h-3.5 w-3.5" /> Print report card
        </button>
      </div>

      {compact && <div className="h-1" />}
    </div>
  );
}
