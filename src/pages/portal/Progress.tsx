import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
  Download,
  FileBarChart2,
  Printer,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  divisionName,
  fullName,
  getTeacherAssignment,
  gradeFor,
  naira,
  resultAccessGate,
  teacherClassNames,
  useDataStore,
  type Student,
  type TermResult,
} from '@/store/useDataStore';
import { Badge, EmptyState, Panel } from '@/components/portal/ui';
import { ordinal, pointsBalance } from '@/lib/engagement';
import { useActiveDivision } from '@/lib/division';
import { cn } from '@/lib/cn';

export default function PortalProgress() {
  const user = useAuthStore((s) => s.user);
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const {
    students,
    results,
    attendance,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    readingSubmissions,
    pointEntries,
    redemptions,
    studentBadges,
    teacherAssignments,
    feeCategories,
    payments,
  } = useDataStore();

  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const isParent = user?.role === 'PARENT';

  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id, user?.legacyId);
  const myClasses = teacherClassNames(myAssignment);
  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily)
      return students.filter(
        (s) => (user.linkedStudentIds ?? []).includes(s.id) && (!canSwitch || s.division === activeDivision),
      );
    return students.filter((s) => {
      if (s.division !== activeDivision) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(s.className);
      return true;
    });
  }, [students, user, isFamily, myClasses, activeDivision, canSwitch]);

  const activeStudent = isFamily
    ? scopedStudents.find((s) => s.id === familyStudentId) ?? scopedStudents[0] ?? null
    : scopedStudents[0] ?? null;

  const studentResults = activeStudent
    ? results
        .filter((result) => result.studentId === activeStudent.id)
        .sort((a, b) => (a.term < b.term ? -1 : 1))
    : [];
  const currentResult = studentResults[studentResults.length - 1];
  const resultGate = (() => {
    if (!activeStudent) return { allowed: true, shortfall: 0, totalBilled: 0, gatedCategoryNames: [] as string[], requiredAmount: 0 };
    const totalPaid = payments.filter((p) => p.studentId === activeStudent.id).reduce((sum: number, p) => sum + p.amount, 0);
    return resultAccessGate(feeCategories, activeStudent, totalPaid);
  })();
  const canViewResult = !isFamily || resultGate.allowed;

  const subjectData = currentResult
    ? currentResult.subjects.map((subject) => ({
        subject: subject.subject,
        score: ((subject.ca1 ?? 0) + (subject.ca2 ?? 0) + (subject.ca3 ?? 0) + (subject.ca ?? 0)) + (subject.exam ?? 0),
      }))
    : [];
  const bestSubject = subjectData.length
    ? [...subjectData].sort((a, b) => b.score - a.score)[0]
    : null;
  const focusSubject = subjectData.length
    ? [...subjectData].sort((a, b) => a.score - b.score)[0]
    : null;

  const averageFor = (result: TermResult) => {
    if (!result.subjects.length) return 0;
    const total = result.subjects.reduce((sum, subject) => sum + ((subject.ca1 ?? 0) + (subject.ca2 ?? 0) + (subject.ca3 ?? 0) + (subject.ca ?? 0)) + (subject.exam ?? 0), 0);
    return Math.round((total / result.subjects.length) * 10) / 10;
  };

  const trendData = studentResults.map((result) => ({
    term: result.term.replace(' Term', ''),
    average: averageFor(result),
  }));

  const classPeers = activeStudent
    ? students.filter(
        (student) =>
          student.className === activeStudent.className &&
          student.division === activeStudent.division,
      )
    : [];

  const classAverages = classPeers
    .map((student) => {
      const result = results
        .filter((item) => item.studentId === student.id)
        .sort((a, b) => (a.term < b.term ? -1 : 1))
        .pop();
      return { student, average: result ? averageFor(result) : -1 };
    })
    .filter((row) => row.average >= 0)
    .sort((a, b) => b.average - a.average);

  const classPosition = classAverages.findIndex((row) => row.student.id === activeStudent?.id) + 1;
  const classSize = classAverages.length;

  const attendanceRecord = activeStudent
    ? attendance.find((record) => record.studentId === activeStudent.id)
    : undefined;
  const attendanceRate = attendanceRecord
    ? Math.round((attendanceRecord.present / Math.max(1, attendanceRecord.total)) * 100)
    : 0;

  const classAssignments = activeStudent
    ? assignments.filter((assignment) => assignment.className === activeStudent.className)
    : [];
  const mySubmissions = activeStudent
    ? submissions.filter((submission) => submission.studentId === activeStudent.id)
    : [];
  const completedAssignments = mySubmissions.filter((submission) => submission.score !== undefined);
  const assignmentRate = classAssignments.length
    ? Math.round((mySubmissions.length / classAssignments.length) * 100)
    : 0;
  const assignmentAverage = completedAssignments.length
    ? Math.round(
        completedAssignments.reduce((sum, submission) => {
          const points =
            classAssignments.find((assignment) => assignment.id === submission.assignmentId)?.points ?? 10;
          return sum + ((submission.score ?? 0) / Math.max(1, points)) * 100;
        }, 0) / completedAssignments.length,
      )
    : 0;

  const classQuizzes = activeStudent
    ? quizzes.filter((quiz) => quiz.className === activeStudent.className)
    : [];
  const myAttempts = activeStudent
    ? quizAttempts.filter((attempt) => attempt.studentId === activeStudent.id)
    : [];
  const quizAverage = myAttempts.length
    ? Math.round(
        (myAttempts.reduce((sum, attempt) => sum + attempt.score, 0) /
          Math.max(1, myAttempts.reduce((sum, attempt) => sum + attempt.total, 0))) *
          100,
      )
    : 0;

  const readingCount = activeStudent
    ? readingSubmissions.filter((submission) => submission.studentId === activeStudent.id).length
    : 0;
  const myPoints = activeStudent
    ? pointsBalance(activeStudent.id, pointEntries, redemptions)
    : { earned: 0, spent: 0, balance: 0 };
  const myBadges = activeStudent
    ? studentBadges.filter((badge) => badge.studentId === activeStudent.id).length
    : 0;

  const printReport = (student: Student, result: TermResult | undefined) => {
    if (!result) return;
    if (isFamily && !resultGate.allowed) return;
    const win = window.open('', '_blank', 'width=860,height=980');
    if (!win) return;
    const rows = result.subjects
      .map((subject) => {
        const ca = (subject.ca1 ?? 0) + (subject.ca2 ?? 0) + (subject.ca3 ?? 0) + (subject.ca ?? 0);
        const total = ca + (subject.exam ?? 0);
        return `<tr><td>${subject.subject}</td><td>${subject.ca1 ?? '-'}</td><td>${subject.ca2 ?? '-'}</td><td>${subject.ca3 ?? '-'}</td><td>${ca}</td><td>${subject.exam ?? 0}</td><td><strong>${total}</strong></td><td>${gradeFor(total).grade}</td></tr>`;
      })
      .join('');
    const sigBlock = user?.signatureUrl ? `<img src="${user.signatureUrl}" alt="Signature" style="height:48px;object-fit:contain;display:block;margin-bottom:4px" />` : '<div style="height:48px"></div>';
    const total = result.subjects.reduce((sum, subject) => sum + ((subject.ca1 ?? 0) + (subject.ca2 ?? 0) + (subject.ca3 ?? 0) + (subject.ca ?? 0)) + (subject.exam ?? 0), 0);
    const average = averageFor(result);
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
        .engage{margin-top:22px;border-top:1px solid #eee;padding-top:14px;font-size:12px;color:#444}
        .engage h2{font-size:13px;margin:0 0 6px}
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
        <table><thead><tr><th>Subject</th><th>CA1</th><th>CA2</th><th>CA3</th><th>CA</th><th>Exam</th><th>Total</th><th>Grade</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="summary"><span>Total: <strong>${total}</strong> / ${result.subjects.length * 100}</span><span>Average: <strong>${average}%</strong></span><span>Class position: <strong>${classPosition ? ordinal(classPosition) : '—'}</strong> of ${classSize}</span></div>
        <div class="engage">
          ${isParent
            ? `<h2>Attendance &amp; monitoring</h2>
          Attendance: ${attendanceRate}% · Published subjects: ${result.subjects.length} · Class position: ${classPosition ? ordinal(classPosition) : '—'} of ${classSize}`
            : `<h2>Learning engagement this term</h2>
          Attendance: ${attendanceRate}% · Assignments completed: ${mySubmissions.length}/${classAssignments.length} · Weekly quiz average: ${quizAverage}% · Reading challenges: ${readingCount} · Points balance: ${myPoints.balance} · Badges: ${myBadges}`}
        </div>
        <div class="sign"><div class="line">${sigBlock}Class Teacher</div><div class="line"><div style="height:48px"></div>Head of School</div></div>
      </div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`);
    win.document.close();
  };

  if (!user) return null;

  const isAdminView = !isFamily;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Academic performance tracker</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isParent
              ? 'Subject scores, class position, attendance and downloadable report cards in one place.'
              : 'Subject scores, class position, engagement and downloadable report cards in one place.'}
          </p>
        </div>
        {activeStudent && currentResult && (
          <button
            type="button"
            onClick={() => printReport(activeStudent, currentResult)}
            className="btn-primary !py-2.5 text-[13px]"
          >
            <Download className="h-4 w-4" /> Download report card
          </button>
        )}
      </div>

      {isFamily && scopedStudents.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {scopedStudents.map((student) => (
            <button
              key={student.id}
              type="button"
              onClick={() => setFamilyStudentId(student.id)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                (activeStudent?.id ?? '') === student.id
                  ? 'border-brand-red bg-brand-red text-white'
                  : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red',
              )}
            >
              {fullName(student)} · {student.className}
            </button>
          ))}
        </div>
      )}

      {!activeStudent || !currentResult ? (
        <Panel>
          <EmptyState
            icon="FileBarChart2"
            title="No published results yet"
            description="Results will appear here as soon as they are published by the school."
          />
        </Panel>
      ) : (
        <>
          <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gold/20 text-sm font-extrabold text-brand-gold-dark">
                  {activeStudent.firstName[0]}
                  {activeStudent.surname[0]}
                </span>
                <div>
                  <p className="text-sm font-bold text-brand-ink">{fullName(activeStudent)}</p>
                  <p className="text-[11px] text-slate-400">
                    {activeStudent.admissionNo} · {activeStudent.className} · {divisionName(activeStudent.division)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="gold">{currentResult.session}</Badge>
                <Badge tone="slate">{currentResult.term}</Badge>
                {classPosition > 0 && <Badge tone="emerald">{ordinal(classPosition)} in class</Badge>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
            <Panel title="Subject performance" description={`${currentResult.term} — CA (30) + examination (70).`}>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectData} margin={{ top: 5, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="subject" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} interval={0} angle={-14} textAnchor="end" height={54} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value) => [`${value}%`, 'Score']} contentStyle={{ borderRadius: 12, border: '1px solid rgba(0,0,0,0.06)', fontSize: 12 }} />
                    <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                      {subjectData.map((entry) => (
                        <Cell key={entry.subject} fill={entry.score >= 70 ? '#059669' : entry.score >= 50 ? '#FED104' : '#EE0101'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-[10px] font-semibold text-slate-400">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-600" /> 70%+ excellent</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-gold" /> 50–69% developing</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-red" /> Below 50% support needed</span>
              </div>
            </Panel>

            <div className="space-y-5">
              <Panel title="Termly average" description="Progress across published terms.">
                {trendData.length > 1 ? (
                  <div className="h-[160px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trendData} margin={{ top: 8, right: 12, left: -22, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                        <XAxis dataKey="term" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                        <Tooltip formatter={(value) => [`${value}%`, 'Average']} contentStyle={{ borderRadius: 12, border: '1px solid rgba(0,0,0,0.06)', fontSize: 12 }} />
                        <Line type="monotone" dataKey="average" stroke="#EE0101" strokeWidth={2.5} dot={{ r: 4, fill: '#EE0101' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 p-4 text-[11px] leading-5 text-slate-500">
                    This is the first published term. A progress line will appear once the next term is published.
                  </div>
                )}
                <div className="mt-3 space-y-1.5">
                  {studentResults.map((result) => (
                    <div key={result.id} className="flex items-center justify-between gap-2 rounded-lg border border-black/5 px-3 py-2 text-[11px]">
                      <span className="text-slate-500">{result.session} · {result.term}</span>
                      <span className="font-bold text-brand-ink">{averageFor(result)}%</span>
                    </div>
                  ))}
                </div>
              </Panel>

              {isParent ? (
                <Panel title="Monitoring summary" description="Attendance and academic standing this term.">
                  <div className="space-y-2.5">
                    <ProgressRow icon={<CalendarCheck2 className="h-4 w-4" />} label="Attendance" value={`${attendanceRate}%`} percent={attendanceRate} tone="bg-brand-ink" />
                    <ProgressRow icon={<FileBarChart2 className="h-4 w-4" />} label="Latest term average" value={`${averageFor(currentResult)}%`} percent={averageFor(currentResult)} tone="bg-brand-gold" />
                    <ProgressRow icon={<BookOpenCheck className="h-4 w-4" />} label="Published subjects" value={`${currentResult.subjects.length}`} percent={Math.min(100, currentResult.subjects.length * 10)} tone="bg-sky-500" />
                    <ProgressRow icon={<Award className="h-4 w-4" />} label="Class position" value={classPosition > 0 && classSize > 0 ? `${ordinal(classPosition)} of ${classSize}` : '—'} percent={classPosition > 0 && classSize > 0 ? Math.round(((classSize - classPosition + 1) / classSize) * 100) : 0} tone="bg-emerald-500" />
                  </div>
                  <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[10px] leading-5 text-slate-500">
                    Subject results, attendance and class standing update as soon as the school publishes them.
                    {bestSubject && focusSubject
                      ? ` Strongest: ${bestSubject.subject} (${bestSubject.score}%). Focus area: ${focusSubject.subject} (${focusSubject.score}%).`
                      : ''}
                  </div>
                </Panel>
              ) : (
                <Panel title="Learning engagement" description="Interconnected activity this term.">
                  <div className="space-y-2.5">
                    <ProgressRow icon={<ClipboardList className="h-4 w-4" />} label="Assignments handed in" value={`${mySubmissions.length}/${classAssignments.length}`} percent={assignmentRate} tone="bg-brand-red" />
                    <ProgressRow icon={<BookOpenCheck className="h-4 w-4" />} label="Assignment average" value={`${assignmentAverage}%`} percent={assignmentAverage} tone="bg-brand-gold" />
                    <ProgressRow icon={<FileBarChart2 className="h-4 w-4" />} label="Weekly quiz average" value={`${quizAverage}%`} percent={quizAverage} tone="bg-emerald-500" />
                    <ProgressRow icon={<BookOpenCheck className="h-4 w-4" />} label="Reading challenges" value={`${readingCount}`} percent={Math.min(100, readingCount * 25)} tone="bg-sky-500" />
                    <ProgressRow icon={<CalendarCheck2 className="h-4 w-4" />} label="Attendance" value={`${attendanceRate}%`} percent={attendanceRate} tone="bg-brand-ink" />
                  </div>
                  <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[10px] leading-5 text-slate-500">
                    {classQuizzes.length} weekly quizzes and {classAssignments.length} assignments are scheduled for this class.
                    {isAdminView ? ' Use this tracker during parent meetings.' : ''}
                  </div>
                </Panel>
              )}
            </div>
          </div>

          {!canViewResult ? (
            <Panel title="Subject breakdown" description={`${currentResult.session} - ${currentResult.term}`}>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-center">
                <p className="text-sm font-bold text-amber-900">Result access is locked</p>
                <p className="mt-2 text-sm text-amber-800">A required fee payment percentage has not been met. Required paid: <span className="font-semibold">{naira(resultGate.requiredAmount ?? 0)}</span>. Shortfall: <span className="font-semibold">{naira(resultGate.shortfall)}</span>.</p>
                {resultGate.gatedCategoryNames.length > 0 && <p className="mt-2 text-[11px] text-amber-700">Gate: {resultGate.gatedCategoryNames.join(', ')}</p>}
              </div>
            </Panel>
          ) : (
          <Panel
            title="Subject breakdown"
            description={`${currentResult.session} - ${currentResult.term} - ${currentResult.className}`}
            action={
              <button
                type="button"
                onClick={() => printReport(activeStudent, currentResult)}
                className="btn-dark !py-2 text-[11px]"
              >
                <Printer className="h-3.5 w-3.5" /> Print report card
              </button>
            }
            bodyClassName="p-0"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-slate-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">CA1</th>
                    <th className="px-4 py-3">CA2</th>
                    <th className="px-4 py-3">CA3</th>
                    <th className="px-4 py-3">CA</th>
                    <th className="px-4 py-3">Exam</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Grade</th>
                    <th className="px-4 py-3 text-right">Remark</th>
                  </tr>
                </thead>
                <tbody>
                  {currentResult.subjects.map((subject) => {
                    const ca = (subject.ca1 ?? 0) + (subject.ca2 ?? 0) + (subject.ca3 ?? 0) + (subject.ca ?? 0);
                    const total = ca + (subject.exam ?? 0);
                    const grade = gradeFor(total);
                    const remark =
                      total >= 75
                        ? 'Excellent'
                        : total >= 65
                          ? 'Very good'
                          : total >= 55
                            ? 'Good'
                            : total >= 45
                              ? 'Fair'
                              : 'Needs support';
                    return (
                      <tr key={subject.subject} className="border-t border-black/5">
                        <td className="px-4 py-3 font-semibold text-brand-ink">{subject.subject}</td>
                        <td className="px-4 py-3 text-slate-500">{subject.ca1 ?? '-'}</td>
                        <td className="px-4 py-3 text-slate-500">{subject.ca2 ?? '-'}</td>
                        <td className="px-4 py-3 text-slate-500">{subject.ca3 ?? '-'}</td>
                        <td className="px-4 py-3 text-slate-500">{ca}</td>
                        <td className="px-4 py-3 text-slate-500">{subject.exam ?? 0}</td>
                        <td className="px-4 py-3 font-bold text-brand-ink">{total}</td>
                        <td className="px-4 py-3">
                          <Badge tone={total >= 70 ? 'emerald' : total >= 50 ? 'gold' : 'rose'}>{grade.grade}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right text-slate-500">{remark}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 px-4 py-3">
              <p className="text-[11px] text-slate-400">
                Total: <strong className="text-brand-ink">{currentResult.subjects.reduce((sum, subject) => sum + ((subject.ca1 ?? 0) + (subject.ca2 ?? 0) + (subject.ca3 ?? 0) + (subject.ca ?? 0)) + (subject.exam ?? 0), 0)}</strong> / {currentResult.subjects.length * 100}
              </p>
              <button
                type="button"
                onClick={() => printReport(activeStudent, currentResult)}
                className="btn-dark !py-2 text-[11px]"
              >
                <Printer className="h-3.5 w-3.5" /> Print report card
              </button>
            </div>
          </Panel>
          )}

          {isAdminView && (
            <Panel title="Class performance overview" description="Average by class across your division." bodyClassName="p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs">
                  <thead className="bg-slate-50">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3">Class</th>
                      <th className="px-4 py-3">Students</th>
                      <th className="px-4 py-3">Class average</th>
                      <th className="px-4 py-3 text-right">Top student</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...new Set(scopedStudents.map((student) => student.className))].sort().map((className) => {
                      const peers = students.filter(
                        (student) =>
                          student.className === className &&
                          student.division === activeDivision,
                      );
                      const averages = peers
                        .map((student) => {
                          const result = results
                            .filter((item) => item.studentId === student.id)
                            .sort((a, b) => (a.term < b.term ? -1 : 1))
                            .pop();
                          return { student, average: result ? averageFor(result) : -1 };
                        })
                        .filter((row) => row.average >= 0)
                        .sort((a, b) => b.average - a.average);
                      const classAverage = averages.length
                        ? Math.round(averages.reduce((sum, row) => sum + row.average, 0) / averages.length)
                        : 0;
                      return (
                        <tr key={className} className="border-t border-black/5">
                          <td className="px-4 py-3 font-semibold text-brand-ink">{className}</td>
                          <td className="px-4 py-3 text-slate-500">{peers.length}</td>
                          <td className="px-4 py-3 font-bold text-brand-ink">{averages.length ? `${classAverage}%` : '—'}</td>
                          <td className="px-4 py-3 text-right text-slate-500">{averages[0] ? fullName(averages[0].student) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}

function ProgressRow({
  icon,
  label,
  value,
  percent,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  percent: number;
  tone: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-2 font-semibold text-slate-600">
          <span className="text-slate-400">{icon}</span>
          {label}
        </span>
        <span className="font-bold text-brand-ink">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={cn('h-full rounded-full', tone)} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
      </div>
    </div>
  );
}
