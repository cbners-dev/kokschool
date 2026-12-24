import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Bot,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  LibraryBig,
  ListChecks,
  Megaphone,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useEntitlementStore } from '@/store/useEntitlementStore';
import {
  currentSession,
  currentTerm,
  divisionName,
  feeBalance,
  feeStatus,
  getTeacherAssignment,
  naira,
  teacherClassNames,
  useDataStore,
} from '@/store/useDataStore';
import { Badge, statusTone } from '@/components/portal/ui';
import { daysUntil, formatDateTime, ordinal, pointsBalance, quizStatus } from '@/lib/engagement';
import { canAccessFeature } from '@/lib/access';
import { cn } from '@/lib/cn';
import { addressedName, firstNameOf } from '@/lib/names';
import { useActiveDivision, divisionMatches } from '@/lib/division';

export default function PortalDashboard() {
  const user = useAuthStore((s) => s.user);
  const features = useEntitlementStore((s) => s.features);
  const {
    students,
    applications,
    announcements,
    attendance,
    resources,
    assignments,
    submissions,
    quizzes,
    quizAttempts,
    pointEntries,
    redemptions,
    studentBadges,
    badges,
    readingSubmissions,
    timetable,
    results,
    teacherAssignments,
    payments,
    people,
    platformSettings,
  } = useDataStore();
  const session = platformSettings?.currentSession || currentSession;
  const term = platformSettings?.currentTerm || currentTerm;

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const { division: activeDivision, canSwitch } = useActiveDivision();

  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id, user?.legacyId);
  const myClasses = teacherClassNames(myAssignment);
  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) {
      const linked = user.linkedStudentIds ?? [];
      return students.filter(
        (s) => linked.includes(s.id) && (!canSwitch || s.division === activeDivision),
      );
    }
    return students.filter((s) => {
      if (s.division !== activeDivision) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(s.className);
      return true;
    });
  }, [students, user, isFamily, myClasses, activeDivision, canSwitch]);

  const scopedIds = useMemo(() => new Set(scopedStudents.map((s) => s.id)), [scopedStudents]);

  const [dailyFilterDate] = useState(() => new Date().toISOString().slice(0, 10));

  const scopedPayments = useMemo(
    () => payments.filter((p) => scopedIds.has(p.studentId)),
    [payments, scopedIds],
  );

  const dailyPayments = scopedPayments.filter((p) => p.date.slice(0, 10) === dailyFilterDate);
  const dailyTotal = dailyPayments.reduce((sum, p) => sum + p.amount, 0);

  const scopedApplications = useMemo(() => {
    if (!user) return [];
    if (isFamily) return [];
    return applications.filter((a) => a.division === activeDivision);
  }, [applications, user, isFamily, activeDivision]);

  const totalBilled = scopedStudents.reduce((sum, s) => sum + s.feesTotal, 0);
  const totalPaid = scopedStudents.reduce((sum, s) => sum + s.feesPaid, 0);
  const outstanding = scopedStudents.reduce((sum, s) => sum + feeBalance(s), 0);
  const collectionRate = totalBilled ? Math.round((totalPaid / totalBilled) * 100) : 0;

  const scopedAttendance = attendance.filter((a) => scopedIds.has(a.studentId));
  const attendanceRate = scopedAttendance.length
    ? Math.round(
        (scopedAttendance.reduce((sum, a) => sum + a.present, 0) /
          scopedAttendance.reduce((sum, a) => sum + a.total, 0)) *
          100,
      )
    : 0;

  const pendingApplications = scopedApplications.filter((a) =>
    ['Pending', 'Under Review', 'Assessment'].includes(a.status),
  ).length;

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const familyLearning = useMemo(
    () =>
      scopedStudents.map((student) => {
        const classAssignments = assignments.filter(
          (assignment) => assignment.className === student.className,
        );
        const studentSubmissions = submissions.filter(
          (submission) => submission.studentId === student.id,
        );
        const pendingAssignments = classAssignments.filter(
          (assignment) =>
            daysUntil(assignment.dueDate) >= 0 &&
            !studentSubmissions.some((submission) => submission.assignmentId === assignment.id),
        );
        const studentQuizzes = quizzes
          .filter((quiz) => quiz.className === student.className)
          .sort((a, b) => (a.opensAt < b.opensAt ? -1 : 1));
        const nextQuiz =
          studentQuizzes.find((quiz) => quizStatus(quiz) === 'open') ??
          studentQuizzes.find((quiz) => quizStatus(quiz) === 'upcoming') ??
          null;
        const points = pointsBalance(student.id, pointEntries, redemptions);
        const badgeCount = studentBadges.filter((item) => item.studentId === student.id).length;
        const readingCount = readingSubmissions.filter(
          (submission) => submission.studentId === student.id,
        ).length;
        const attempts = quizAttempts.filter((attempt) => attempt.studentId === student.id);
        const quizAverage = attempts.length
          ? Math.round(
              (attempts.reduce((sum, attempt) => sum + attempt.score, 0) /
                Math.max(1, attempts.reduce((sum, attempt) => sum + attempt.total, 0))) *
                100,
            )
          : 0;
        const classmates = students.filter(
          (peer) =>
            peer.className === student.className && peer.division === student.division,
        );
        const classRank =
          classmates
            .map((peer) => ({
              id: peer.id,
              points: pointsBalance(peer.id, pointEntries, redemptions).balance,
            }))
            .sort((a, b) => b.points - a.points)
            .findIndex((row) => row.id === student.id) + 1;
        const todaySlots = timetable
          .filter((slot) => slot.className === student.className && slot.day === todayName)
          .sort((a, b) => a.start.localeCompare(b.start))
          // .slice(0, 4);
        const latestAttempt = [...attempts].sort((a, b) =>
          b.submittedAt.localeCompare(a.submittedAt),
        )[0];
        const latestGrade = studentSubmissions
          .filter((submission) => submission.score !== undefined)
          .sort((a, b) =>
            (b.gradedAt ?? b.submittedAt).localeCompare(a.gradedAt ?? a.submittedAt),
          )[0];
        const latestAssignment = latestGrade
          ? assignments.find((assignment) => assignment.id === latestGrade.assignmentId)
          : null;
        const termResult = results.find((result) => result.studentId === student.id);
        const termAverage = termResult?.subjects.length
          ? Math.round(
              termResult.subjects.reduce((sum, subject) => sum + ((subject.ca1 ?? 0) + (subject.ca2 ?? 0) + (subject.ca3 ?? 0) + (subject.ca ?? 0)) + (subject.exam ?? 0), 0) /
                termResult.subjects.length,
            )
          : null;
        const studentAttendance = attendance.filter((record) => record.studentId === student.id);
        const attendanceTotal = studentAttendance.reduce((sum, record) => sum + record.total, 0);
        const childAttendanceRate = attendanceTotal
          ? Math.round(
              (studentAttendance.reduce((sum, record) => sum + record.present, 0) /
                attendanceTotal) *
                100,
            )
          : null;
        return {
          student,
          pendingAssignments,
          classAssignments,
          nextQuiz,
          points,
          badgeCount,
          readingCount,
          quizAverage,
          classRank,
          todaySlots,
          latestAttempt,
          latestGrade,
          latestAssignment,
          termAverage,
          childAttendanceRate,
        };
      }),
    [
      scopedStudents,
      attendance,
      assignments,
      submissions,
      quizzes,
      pointEntries,
      redemptions,
      studentBadges,
      readingSubmissions,
      quizAttempts,
      students,
      timetable,
      results,
      todayName,
    ],
  );

  const scopedSubmissions = submissions.filter((submission) =>
    scopedIds.has(submission.studentId),
  );
  const pendingGrading = scopedSubmissions.filter(
    (submission) => submission.score === undefined,
  ).length;
  const readingCompletions = readingSubmissions.filter((submission) =>
    scopedIds.has(submission.studentId),
  ).length;

  const familyClassSet = new Set(scopedStudents.map((student) => student.className));

  const visibleAnnouncements = announcements
    .filter((a) => {
      if (!user) return false;
      if (isFamily) {
        const audience = user.role === 'PARENT' ? 'Parents' : 'Students';
        if (a.audience !== 'Everyone' && a.audience !== audience) return false;
        if (a.className && !familyClassSet.has(a.className)) return false;
      }
      return divisionMatches(activeDivision, a.division);
    })
    .slice(0, 4);

  if (!user) return null;

  const myStudent = user.role === 'STUDENT' ? scopedStudents[0] : undefined;

  const canSee = (feature: Parameters<typeof canAccessFeature>[1]) =>
    canAccessFeature(user.role, feature, features);
  const familyHubVisible =
    canSee('assignments') ||
    canSee('quizzes') ||
    canSee('lms') ||
    canSee('tutor') ||
    canSee('reading') ||
    canSee('progress') ||
    canSee('achievements');
  const parentMonitorVisible =
    canSee('progress') ||
    canSee('results') ||
    canSee('attendance') ||
    canSee('timetable') ||
    canSee('fees');
  const libraryKpisAllowed = canSee('library');
  const readingKpisAllowed = canSee('reading');

  const staffKpis: Array<{
    label: string;
    value: string | number;
    hint: string;
    icon: React.ReactNode;
    tone: 'gold' | 'red' | 'ink' | 'emerald';
    to: string;
  }> = [];
  if (user.role === 'LIBRARIAN') {
    const libraryTitles = resources.filter((r) => r.division === activeDivision);
    if (libraryKpisAllowed) {
      staffKpis.push(
        { label: 'Library titles', value: libraryTitles.length, hint: `${libraryTitles.reduce((n, r) => n + r.available, 0)} copies available`, icon: <LibraryBig className="h-5 w-5" />, tone: 'gold', to: '/portal/library' },
        { label: 'Digital resources', value: libraryTitles.filter((r) => r.type === 'E-book' || r.type === 'Video').length, hint: 'E-books and videos', icon: <BookOpen className="h-5 w-5" />, tone: 'ink', to: '/portal/library' },
      );
    }
    if (readingKpisAllowed) {
      staffKpis.push({ label: 'Reading completions', value: readingCompletions, hint: divisionName(activeDivision), icon: <Award className="h-5 w-5" />, tone: 'emerald', to: '/portal/reading' });
    }
  } else {
    if (canSee('students')) {
      staffKpis.push({ label: 'My Students', value: scopedStudents.length, hint: `Active in ${divisionName(activeDivision)}`, icon: <Users className="h-5 w-5" />, tone: 'gold', to: '/portal/students' });
    }
    if (canSee('fees')) {
      staffKpis.push(
        { label: 'Fees collected', value: naira(totalPaid), hint: `${collectionRate}% of billed fees`, icon: <Wallet className="h-5 w-5" />, tone: 'emerald', to: canSee('fee-analytics') ? '/portal/fee-analytics' : '/portal/fees' },
        { label: 'Outstanding fees', value: naira(outstanding), hint: `${scopedStudents.filter((s) => feeBalance(s) > 0).length} students with arrears`, icon: <Wallet className="h-5 w-5" />, tone: 'red', to: '/portal/fees' },
      );
    }
    if (canSee('admissions')) {
      staffKpis.push({ label: 'Open applications', value: pendingApplications, hint: `${scopedApplications.length} total applications`, icon: <ClipboardList className="h-5 w-5" />, tone: 'ink', to: '/portal/admissions' });
    }
    if (canSee('attendance')) {
      staffKpis.push({ label: 'Attendance rate', value: `${attendanceRate}%`, hint: 'Across your students', icon: <CalendarCheck2 className="h-5 w-5" />, tone: 'ink', to: '/portal/attendance' });
    }
    if (canSee('assignments')) {
      staffKpis.push({ label: 'Awaiting marking', value: pendingGrading, hint: 'Submitted work to grade', icon: <ListChecks className="h-5 w-5" />, tone: 'red', to: '/portal/assignments' });
    }
    if (
      canSee('announcements') &&
      (user.role === 'ADMIN' ||
        user.role === 'ADMIN_PRIMARY' ||
        user.role === 'ADMIN_SECONDARY' ||
        user.role === 'TEACHER')
    ) {
      staffKpis.push({
        label: 'Announcements',
        value: announcements.filter((a) => divisionMatches(activeDivision, a.division)).length,
        hint: 'Published school notices',
        icon: <Megaphone className="h-5 w-5" />,
        tone: 'gold',
        to: '/portal/announcements',
      });
    }
// Daily collection KPI - links to Fee Analytics where detailed daily records with print receipts are available
    if (canSee('fee-analytics')) {
      staffKpis.push({
        label: 'Daily Fees Collection Records',
        value: dailyTotal > 0 ? naira(dailyTotal) : '—',
        hint: `Total collected on ${new Date(dailyFilterDate).toLocaleDateString('en-GB')}`,
        icon: <Wallet className="h-5 w-5" />,
        tone: 'emerald',
        to: '/portal/fee-analytics',
      });
    }
  }

  if (staffKpis.length === 0) {
    staffKpis.push({ label: 'Profile', value: 'Complete', hint: 'Keep your details up to date', icon: <Users className="h-5 w-5" />, tone: 'gold', to: '/portal/profile' });
  }

  const admissionListVisible = canSee('admissions');

  const personOverride = people.find(
    (person) =>
      person.email.toLowerCase() === user.email.toLowerCase() ||
      person.id === user.legacyId ||
      person.id === user.id,
  );
  const firstName = firstNameOf(user.name);
  // Students keep their friendly first-name greeting. Parents and staff are
  // addressed formally by their title and surname (e.g. "Mrs. Adeyemi").
  const salutation =
    user.role === 'STUDENT'
      ? firstName
      : addressedName(user.name, user.salutation || personOverride?.salutation);
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  const announcementPanel = (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
          <Megaphone className="h-4 w-4 text-brand-red" /> Announcements
        </h2>
        <Link to="/portal/announcements" className="text-[11px] font-bold text-brand-red hover:underline">
          View all
        </Link>
      </div>
      <div className="mt-4 space-y-3">
        {visibleAnnouncements.map((a) => (
          <Link key={a.id} to="/portal/announcements" className="block rounded-xl border border-black/5 p-3 transition-colors hover:bg-slate-50">
            <p className="text-[12px] font-bold leading-5 text-brand-ink">{a.title}</p>
            <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
              {new Date(a.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {a.audience}
            </p>
          </Link>
        ))}
        {visibleAnnouncements.length === 0 && (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400">No announcements yet.</p>
        )}
      </div>
    </>
  );

  return (
    <div className="space-y-6">
      {/* Greeting banner (students see it merged into the student profile card) */}
      {!myStudent && (
      <section className="relative overflow-hidden rounded-xl bg-brand-ink px-4 py-3.5 text-white sm:rounded-2xl sm:px-5 sm:py-4">
        <div className="absolute inset-0 crest-grid opacity-40" />
        <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-brand-red/25 blur-2xl sm:h-32 sm:w-32" />
        <div className="relative">
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-brand-gold sm:text-[10px]">{greeting}</p>
          <h1 className="mt-0.5 font-display text-[15px] font-bold leading-tight text-white sm:text-lg">
            {isFamily ? `Welcome, ${salutation}` : `${salutation}, here's your school today`}
          </h1>
          <p className="mt-0.5 max-w-xl text-[11px] leading-5 text-white/60 sm:text-xs">
            You are viewing {divisionName(activeDivision)}.
            {canSwitch ? ' Use the school switch in the top bar to change school.' : ''}
          </p>
        </div>
      </section>
      )}

      {/* Staff KPI / analytical cards */}
      {!isFamily && staffKpis.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
          {staffKpis.map((kpi) => (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="group rounded-xl border border-black/5 bg-white p-2.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-red/20 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/30 sm:rounded-2xl sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[9px] font-bold uppercase tracking-wide text-slate-600 sm:text-[10px] sm:tracking-wider">{kpi.label}</p>
                  <p className={cn('mt-0.5 truncate font-display text-[15px] font-bold leading-tight sm:mt-2 sm:text-2xl', kpi.tone === 'red' ? 'text-brand-red' : kpi.tone === 'gold' ? 'text-brand-gold-dark' : kpi.tone === 'emerald' ? 'text-emerald-600' : 'text-brand-ink')}>
                    {kpi.value}
                  </p>
                  <p className="mt-1 hidden truncate text-[11px] text-slate-500 sm:block">{kpi.hint}</p>
                </div>
                <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-brand-red transition-colors group-hover:bg-brand-red group-hover:text-white sm:flex">
                  {kpi.icon}
                </span>
              </div>
              <span className="mt-3 hidden items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 transition-colors group-hover:text-brand-red sm:inline-flex">
                Open <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Student welcome card + My Fees (merged into one card) */}
      {myStudent && (
        <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-4">
            <img
              src={user?.avatarUrl || '/brand/avatar-placeholder.svg'}
              alt={`${myStudent.firstName} ${myStudent.surname}`}
              className="h-16 w-16 shrink-0 rounded-2xl object-cover"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-gold">{greeting}</p>
              <h2 className="mt-1 font-display text-xl font-bold text-brand-ink">
                {isFamily ? `Welcome, ${salutation}` : `${salutation}, here's your school today`}
              </h2>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ['Sex', myStudent.gender],
              ['Class', `${myStudent.className}${myStudent.arm ? ` · ${myStudent.arm}` : ''}`],
              ['Admission number', myStudent.admissionNo],
              ['Session', session],
              ['Term', term],
              ['Status', myStudent.status],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 px-2.5 py-2">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                <p className="mt-0.5 truncate text-[12px] font-semibold text-brand-ink">{value}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 border-t border-black/5 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                <Wallet className="h-4 w-4 text-brand-red" /> My Fees
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <Link to="/portal/fees" className="btn-primary !py-1.5 text-[11px]">
                  <Wallet className="h-3.5 w-3.5" /> Make Payment
                </Link>
                <Link to="/portal/fees" className="btn-outline !py-1.5 text-[11px]">
                  See details <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <div className="flex items-center gap-2 rounded-xl border border-black/5 bg-slate-50 px-3 py-1.5">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Payment status</span>
                  <span className={cn('text-[11px] font-bold', feeBalance(myStudent) > 0 ? 'text-brand-red' : 'text-emerald-600')}>
                    {feeBalance(myStudent) > 0 ? 'Owing' : 'Cleared'}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Fees billed</span>
                <span className="font-bold text-brand-ink">{naira(myStudent.feesTotal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Paid</span>
                <span className="font-bold text-emerald-600">{naira(myStudent.feesPaid)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-black/5 pt-2.5">
                <span className="text-slate-500">Balance</span>
                <span className="font-bold text-brand-red">{naira(feeBalance(myStudent))}</span>
              </div>
            </div>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <span
                className="block h-full rounded-full bg-emerald-500"
                style={{ width: `${myStudent.feesTotal ? Math.min(100, Math.round((myStudent.feesPaid / myStudent.feesTotal) * 100)) : 0}%` }}
              />
            </div>
            <p className="mt-1.5 text-[10px] text-slate-400">
              {myStudent.feesTotal
                ? `${Math.min(100, Math.round((myStudent.feesPaid / myStudent.feesTotal) * 100))}% of this session's fees paid`
                : 'No fees billed yet.'}
            </p>
          </div>
        </section>
      )}

      {/* Parent monitoring hub — results, attendance, fees and schedules for
          each child; the learning tools stay with the student account. */}
      {user.role === 'PARENT' && parentMonitorVisible && (
        <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                <TrendingUp className="h-4 w-4 text-brand-red" /> Monitoring &amp; performance
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Progress, attendance, fees and daily schedules for each child.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canSee('progress') && (
                <Link to="/portal/progress" className="btn-dark !py-2 text-[11px]">Progress tracker</Link>
              )}
              {canSee('results') && (
                <Link to="/portal/results" className="btn-outline !py-2 text-[11px]">Results</Link>
              )}
              {canSee('attendance') && (
                <Link to="/portal/attendance" className="btn-outline !py-2 text-[11px]">Attendance</Link>
              )}
              {canSee('fees') && (
                <Link to="/portal/fees" className="btn-outline !py-2 text-[11px]">Fees</Link>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {familyLearning.map((row) => (
              <div key={row.student.id} className="rounded-xl border border-black/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-gold/20 text-[11px] font-extrabold text-brand-gold-dark">
                      {row.student.firstName[0]}{row.student.surname[0]}
                    </span>
                    <div>
                      <p className="text-[12px] font-bold text-brand-ink">{row.student.firstName} {row.student.surname}</p>
                      <p className="text-[10px] text-slate-400">{row.student.className}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {canSee('progress') && row.classRank > 0 && <Badge tone="sky">{ordinal(row.classRank)} in class</Badge>}
                    {canSee('fees') && <Badge tone={statusTone(feeStatus(row.student))}>{feeStatus(row.student)}</Badge>}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <MiniStat label="Attendance" value={row.childAttendanceRate !== null ? `${row.childAttendanceRate}%` : '—'} tone="emerald" to={canSee('attendance') ? '/portal/attendance' : undefined} />
                  <MiniStat label="Term average" value={row.termAverage !== null ? `${row.termAverage}%` : '—'} tone="gold" to={canSee('progress') ? '/portal/progress' : canSee('results') ? '/portal/results' : undefined} />
                  <MiniStat label="Class position" value={row.classRank > 0 ? ordinal(row.classRank) : '—'} tone="ink" to={canSee('progress') ? '/portal/progress' : undefined} />
                  <MiniStat label="Fee balance" value={naira(feeBalance(row.student))} tone={feeBalance(row.student) > 0 ? 'red' : 'emerald'} to={canSee('fees') ? '/portal/fees' : undefined} />
                </div>

                <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[10px] leading-5 text-slate-500">
                  {feeBalance(row.student) > 0 ? (
                    <>
                      <strong className="text-brand-ink">{naira(feeBalance(row.student))} fee balance</strong>
                      {' · '}
                      {row.student.feesTotal
                        ? `${Math.min(100, Math.round((row.student.feesPaid / row.student.feesTotal) * 100))}% of session fees paid`
                        : 'No fees billed yet'}
                    </>
                  ) : (
                    <>
                      <strong className="text-brand-ink">Fees cleared</strong>
                      {' · '}
                      {row.student.feesTotal ? '100% of session fees paid' : 'No fees billed yet'}
                    </>
                  )}
                  {' · '}
                  Attendance <strong className="text-brand-ink">{row.childAttendanceRate !== null ? `${row.childAttendanceRate}%` : '—'}</strong>
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-black/5 p-2.5">
                    <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      <CalendarDays className="h-3 w-3" /> Today · {todayName}
                    </p>
                    {row.todaySlots.length ? (
                      <ul className="mt-1 space-y-0.5">
                        {row.todaySlots.map((slot) => (
                          <li key={slot.id} className="flex items-center justify-between gap-2 text-[10px] text-slate-600">
                            <span className="truncate font-semibold">{slot.start} · {slot.subject}</span>
                            <span className="shrink-0 text-slate-400">{slot.room}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-[10px] text-slate-400">
                        {todayName === 'Saturday' || todayName === 'Sunday'
                          ? 'Weekend — no lessons scheduled.'
                          : 'No lessons scheduled today.'}
                      </p>
                    )}
                  </div>
                  <div className="rounded-lg border border-black/5 p-2.5">
                    <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      <Award className="h-3 w-3" /> Results snapshot
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[10px] text-slate-600">
                      {row.termAverage !== null && (
                        <li>Term average · <strong className="text-brand-ink">{row.termAverage}%</strong></li>
                      )}
                      {row.classRank > 0 && (
                        <li>Class position · <strong className="text-brand-ink">{ordinal(row.classRank)}</strong></li>
                      )}
                      {row.childAttendanceRate !== null && (
                        <li>Attendance · <strong className="text-brand-ink">{row.childAttendanceRate}%</strong></li>
                      )}
                      {row.termAverage === null && row.classRank <= 0 && row.childAttendanceRate === null && (
                        <li className="text-slate-400">Published results will appear here.</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
            {familyLearning.length === 0 && (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400">
                Linked student profiles will appear here.
              </p>
            )}
            {canSee('announcements') && (
              <div className="rounded-xl border border-black/5 p-4">{announcementPanel}</div>
            )}
          </div>
        </section>
      )}

      {/* Student daily learning hub — matches the parent portal card structure
          but keeps the learner tools on the student account only. */}
      {user.role === 'STUDENT' && familyHubVisible && (
        <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                <ListChecks className="h-4 w-4 text-brand-red" /> Today&apos;s learning
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Assignments, quizzes, CBTs, reading, points and the AI tutor for each child.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {canSee('assignments') && (
                <Link to="/portal/assignments" className="btn-outline !py-2 text-[11px]">Assignments</Link>
              )}
              {canSee('quizzes') && (
                <Link to="/portal/quiz" className="btn-outline !py-2 text-[11px]">Weekly quiz</Link>
              )}
              {canSee('lms') && (
                <Link to="/portal/lms?type=CBT" className="btn-outline !py-2 text-[11px]">CBT</Link>
              )}
              {canSee('tutor') && (
                <Link to="/portal/tutor" className="btn-dark !py-2 text-[11px]"><Bot className="h-3.5 w-3.5" /> Ask the tutor</Link>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {familyLearning.map((row) => (
              <div key={row.student.id} className="rounded-xl border border-black/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-gold/20 text-[11px] font-extrabold text-brand-gold-dark">
                      {row.student.firstName[0]}{row.student.surname[0]}
                    </span>
                    <div>
                      <p className="text-[12px] font-bold text-brand-ink">{row.student.firstName} {row.student.surname}</p>
                      <p className="text-[10px] text-slate-400">{row.student.className}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {canSee('achievements') && <Badge tone="gold">{row.points.balance} pts</Badge>}
                    {canSee('achievements') && <Badge tone="emerald">{row.badgeCount}/{badges.length} badges</Badge>}
                    {canSee('progress') && row.classRank > 0 && <Badge tone="sky">{ordinal(row.classRank)} in class</Badge>}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <MiniStat label="Pending work" value={row.pendingAssignments.length} tone="red" to={canSee('assignments') ? '/portal/assignments' : undefined} />
                  <MiniStat label="Reading" value={row.readingCount} tone="gold" to={canSee('reading') ? '/portal/reading' : undefined} />
                  <MiniStat label="Quiz average" value={`${row.quizAverage}%`} tone="emerald" to={canSee('quizzes') ? '/portal/quiz' : undefined} />
                  <MiniStat label="Tutor" value={canSee('tutor') ? 'Ready' : '—'} tone="ink" to={canSee('tutor') ? '/portal/tutor' : undefined} />
                </div>

                <div className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[10px] leading-5 text-slate-500">
                  {row.nextQuiz ? (
                    <>
                      <strong className="text-brand-ink">{row.nextQuiz.title}</strong> · {quizStatus(row.nextQuiz) === 'open' ? 'Open now' : `opens ${formatDateTime(row.nextQuiz.opensAt)}`} · {row.nextQuiz.durationMinutes} min
                    </>
                  ) : row.pendingAssignments[0] ? (
                    <>
                      Next due: <strong className="text-brand-ink">{row.pendingAssignments[0].title}</strong> · {row.pendingAssignments[0].subject}
                    </>
                  ) : (
                    'No pending assignments or quizzes — a good time for weekend reading.'
                  )}
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-black/5 p-2.5">
                    <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      <CalendarDays className="h-3 w-3" /> Today · {todayName}
                    </p>
                    {row.todaySlots.length ? (
                      <ul className="mt-1 space-y-0.5">
                        {row.todaySlots.map((slot) => (
                          <li key={slot.id} className="flex items-center justify-between gap-2 text-[10px] text-slate-600">
                            <span className="truncate font-semibold">{slot.start} · {slot.subject}</span>
                            <span className="shrink-0 text-slate-400">{slot.room}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1 text-[10px] text-slate-400">
                        {todayName === 'Saturday' || todayName === 'Sunday'
                          ? 'Weekend — a good time for the reading club.'
                          : 'No lessons scheduled today.'}
                      </p>
                    )}
                  </div>
                  <div className="rounded-lg border border-black/5 p-2.5">
                    <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      <Award className="h-3 w-3" /> Latest results
                    </p>
                    <ul className="mt-1 space-y-0.5 text-[10px] text-slate-600">
                      {row.latestAttempt && (
                        <li>Quiz · <strong className="text-brand-ink">{row.latestAttempt.score}/{row.latestAttempt.total}</strong></li>
                      )}
                      {row.latestGrade && row.latestAssignment && (
                        <li className="truncate">Assignment · <strong className="text-brand-ink">{row.latestGrade.score}/{row.latestAssignment.points}</strong></li>
                      )}
                      {row.termAverage !== null && (
                        <li>Term average · <strong className="text-brand-ink">{row.termAverage}%</strong></li>
                      )}
                      {!row.latestAttempt && !row.latestGrade && row.termAverage === null && (
                        <li className="text-slate-400">Scores appear after the first quiz or graded assignment.</li>
                      )}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
            {familyLearning.length === 0 && (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400">
                Linked student profiles will appear here.
              </p>
            )}
            {canSee('announcements') && (
              <div className="rounded-xl border border-black/5 p-4">{announcementPanel}</div>
            )}
          </div>
        </section>
      )}

      {user.role !== 'STUDENT' && user.role !== 'PARENT' && (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Role-specific main list */}
        {user.role === 'LIBRARIAN' && canSee('library') ? (
          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-brand-ink">Library at a glance</h2>
              <Link to="/portal/library" className="link-underline text-xs">
                Library <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Titles', value: resources.length },
                { label: 'Copies available', value: resources.reduce((n, r) => n + r.available, 0) },
                { label: 'Digital resources', value: resources.filter((r) => r.type === 'E-book' || r.type === 'Video').length },
              ].map((item) => (
                <Link
                  key={item.label}
                  to="/portal/library"
                  className="rounded-xl bg-slate-50 p-4 transition-colors hover:bg-white hover:ring-1 hover:ring-brand-red/20"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold text-brand-ink">{item.value}</p>
                </Link>
              ))}
            </div>
            <Link to="/portal/library" className="btn-dark mt-4 w-full !py-2.5 text-[13px]">
              <LibraryBig className="h-4 w-4" /> Manage library
            </Link>
          </section>
        ) : admissionListVisible ? (
          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-brand-ink">Recent applications</h2>
              <Link to="/portal/admissions" className="link-underline text-xs">
                All applications <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead>
                  <tr className="border-b border-black/5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">Applicant</th>
                    <th className="py-2.5 pr-3">Class</th>
                    <th className="py-2.5 pr-3">Division</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5">Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedApplications.slice(0, 5).map((a) => (
                    <tr key={a.id} className="border-b border-black/5 last:border-0">
                      <td className="py-2.5 pr-3">
                        <Link to="/portal/admissions" className="font-bold text-brand-ink hover:text-brand-red hover:underline">
                          {a.firstName} {a.surname}
                        </Link>
                        <span className="block text-[10px] text-slate-400">{a.reference}</span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-500">{a.classApplyingFor}</td>
                      <td className="py-2.5 pr-3 text-slate-500">{divisionName(a.division)}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                      </td>
                      <td className="py-2.5 text-slate-400">
                        {new Date(a.submittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      </td>
                    </tr>
                  ))}
                  {scopedApplications.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                        No applications submitted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : canSee('fees') ? (
          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-brand-ink">Fee balances</h2>
              <Link to="/portal/fees" className="link-underline text-xs">
                Manage fees <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 space-y-2">
              {scopedStudents.slice(0, 5).map((s) => (
                <Link
                  key={s.id}
                  to="/portal/fees"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 px-4 py-3 transition-colors hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-semibold text-brand-ink">{s.firstName} {s.surname}</p>
                    <p className="text-[11px] text-slate-400">{s.className}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={statusTone(feeStatus(s))}>{feeStatus(s)}</Badge>
                    <span className="text-xs font-bold text-brand-ink">{naira(feeBalance(s))}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : canSee('assignments') ? (
          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-brand-ink">Marking queue</h2>
              <Link to="/portal/assignments" className="link-underline text-xs">
                Open assignments <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 space-y-2">
              {submissions
                .filter((submission) => scopedIds.has(submission.studentId) && submission.score === undefined)
                .slice(0, 5)
                .map((submission) => {
                  const student = students.find((item) => item.id === submission.studentId);
                  const assignment = assignments.find((item) => item.id === submission.assignmentId);
                  return (
                    <Link
                      key={submission.id}
                      to="/portal/assignments"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 px-4 py-3 transition-colors hover:bg-slate-50"
                    >
                      <div>
                        <p className="text-sm font-semibold text-brand-ink">
                          {student ? `${student.firstName} ${student.surname}` : 'Student'}
                        </p>
                        <p className="text-[11px] text-slate-400">{assignment?.title ?? 'Assignment'}</p>
                      </div>
                      <Badge tone="amber">Awaiting mark</Badge>
                    </Link>
                  );
                })}
              {submissions.filter((submission) => scopedIds.has(submission.studentId) && submission.score === undefined).length === 0 && (
                <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-400">
                  Nothing waiting to be marked.
                </p>
              )}
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
            <h2 className="text-sm font-bold text-brand-ink">Your workspace</h2>
            <p className="mt-2 text-[13px] leading-6 text-slate-500">
              Use the menu to open the areas assigned to your role. If you need access to another area, ask a school
              administrator to update your permissions.
            </p>
          </section>
        )}

        {/* Announcements */}
        {canSee('announcements') && (
          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
            {announcementPanel}
          </section>
        )}
      </div>
      )}


    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
  to,
}: {
  label: string;
  value: string | number;
  tone: 'red' | 'gold' | 'emerald' | 'ink';
  to?: string;
}) {
  const toneClass =
    tone === 'red'
      ? 'text-brand-red'
      : tone === 'gold'
        ? 'text-brand-gold-dark'
        : tone === 'emerald'
          ? 'text-emerald-600'
          : 'text-brand-ink';
  const body = (
    <>
      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={cn('mt-0.5 text-sm font-bold', toneClass)}>{value}</p>
    </>
  );
  if (to) {
    return (
      <Link
        to={to}
        className="rounded-lg bg-slate-50 px-2.5 py-2 transition-colors hover:bg-white hover:ring-1 hover:ring-brand-red/20"
      >
        {body}
      </Link>
    );
  }
  return <div className="rounded-lg bg-slate-50 px-2.5 py-2">{body}</div>;
}

