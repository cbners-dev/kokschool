import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Bot,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  Globe2,
  LibraryBig,
  ListChecks,
  Megaphone,
  Timer,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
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
import { canAccessFeature, canManage } from '@/lib/access';
import { cn } from '@/lib/cn';

export default function PortalDashboard() {
  const user = useAuthStore((s) => s.user);
  const {
    students,
    applications,
    payments,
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
  } = useDataStore();

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';

  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id);
  const myClasses = teacherClassNames(myAssignment);
  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) {
      const linked = user.linkedStudentIds ?? [];
      return students.filter((s) => linked.includes(s.id));
    }
    return students.filter((s) => {
      if (!canAccessDivision(user.division, s.division)) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(s.className);
      return true;
    });
  }, [students, user, isFamily, myClasses]);

  const scopedIds = useMemo(() => new Set(scopedStudents.map((s) => s.id)), [scopedStudents]);

  const scopedPayments = useMemo(
    () => payments.filter((p) => scopedIds.has(p.studentId)),
    [payments, scopedIds],
  );

  const scopedApplications = useMemo(() => {
    if (!user) return [];
    if (isFamily) return [];
    return applications.filter((a) => canAccessDivision(user.division, a.division));
  }, [applications, user, isFamily]);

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
          .slice(0, 4);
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
        };
      }),
    [
      scopedStudents,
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
  const totalPointsAwarded = pointEntries
    .filter((entry) => scopedIds.has(entry.studentId))
    .reduce((sum, entry) => sum + entry.points, 0);
  const openQuizzes = quizzes.filter(
    (quiz) => canAccessDivision(user?.division ?? 'ALL', quiz.division) && quizStatus(quiz) === 'open',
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
      if (user.division !== 'ALL') {
        return a.division === 'ALL' || a.division === user.division;
      }
      return true;
    })
    .slice(0, 4);

  const enrollmentData = useMemo(() => {
    const nursery = scopedStudents.filter((s) => s.division === 'NURSERY_PRIMARY').length;
    const high = scopedStudents.filter((s) => s.division === 'HIGH_SCHOOL').length;
    return [
      { name: 'Nursery & Primary', value: nursery, color: '#FED104' },
      { name: 'High School', value: high, color: '#EE0101' },
    ];
  }, [scopedStudents]);

  const collectionData = useMemo(() => {
    const months = ['Sep', 'Oct', 'Nov', 'Dec'];
    const totals = months.map((m) => ({ month: m, collected: 0 }));
    for (const p of scopedPayments) {
      const month = new Date(p.date).toLocaleDateString('en-GB', { month: 'short' });
      const row = totals.find((t) => t.month === month);
      if (row) row.collected += p.amount;
    }
    return totals;
  }, [scopedPayments]);

  if (!user) return null;

  const canSee = (feature: Parameters<typeof canAccessFeature>[1]) => canAccessFeature(user.role, feature);
  const familyCanSeeFees = canSee('fees');

  const staffKpis: Array<{
    label: string;
    value: string | number;
    hint: string;
    icon: React.ReactNode;
    tone: 'gold' | 'red' | 'ink' | 'emerald';
  }> = [];
  if (user.role === 'LIBRARIAN') {
    staffKpis.push(
      { label: 'Library titles', value: resources.length, hint: `${resources.reduce((n, r) => n + r.available, 0)} copies available`, icon: <LibraryBig className="h-5 w-5" />, tone: 'gold' },
      { label: 'Digital resources', value: resources.filter((r) => r.type === 'E-book' || r.type === 'Video').length, hint: 'E-books and videos', icon: <BookOpen className="h-5 w-5" />, tone: 'ink' },
      { label: 'Reading completions', value: readingCompletions, hint: 'Across the school', icon: <Award className="h-5 w-5" />, tone: 'emerald' },
      { label: 'Announcements', value: announcements.length, hint: 'Library notices and updates', icon: <Megaphone className="h-5 w-5" />, tone: 'red' },
    );
  } else {
    if (canSee('students')) {
      staffKpis.push({ label: 'Students', value: scopedStudents.length, hint: `${enrollmentData[0].value} nursery & primary · ${enrollmentData[1].value} high school`, icon: <Users className="h-5 w-5" />, tone: 'gold' });
    }
    if (canSee('fees')) {
      staffKpis.push(
        { label: 'Fees collected', value: naira(totalPaid), hint: `${collectionRate}% of billed fees`, icon: <Wallet className="h-5 w-5" />, tone: 'emerald' },
        { label: 'Outstanding fees', value: naira(outstanding), hint: `${scopedStudents.filter((s) => feeBalance(s) > 0).length} students with arrears`, icon: <Wallet className="h-5 w-5" />, tone: 'red' },
      );
    }
    if (canSee('admissions')) {
      staffKpis.push({ label: 'Open applications', value: pendingApplications, hint: `${scopedApplications.length} total applications`, icon: <ClipboardList className="h-5 w-5" />, tone: 'ink' });
    }
    if (canSee('attendance')) {
      staffKpis.push({ label: 'Attendance rate', value: `${attendanceRate}%`, hint: 'Across your students', icon: <CalendarCheck2 className="h-5 w-5" />, tone: 'ink' });
    }
    if (canSee('assignments')) {
      staffKpis.push({ label: 'Awaiting marking', value: pendingGrading, hint: 'Submitted work to grade', icon: <ListChecks className="h-5 w-5" />, tone: 'red' });
    }
    if (canSee('announcements') && staffKpis.length < 4) {
      staffKpis.push({ label: 'Announcements', value: announcements.length, hint: 'Published school notices', icon: <Megaphone className="h-5 w-5" />, tone: 'gold' });
    }
  }

  if (staffKpis.length === 0) {
    staffKpis.push({ label: 'Profile', value: 'Complete', hint: 'Keep your details up to date', icon: <Users className="h-5 w-5" />, tone: 'gold' });
  }

  const engagementCards = [
    { feature: 'assignments' as const, icon: <ListChecks className="h-5 w-5" />, label: 'Assignments', value: assignments.filter((assignment) => canAccessDivision(user.division, assignment.division)).length, hint: `${pendingGrading} awaiting marking`, to: '/portal/assignments', tone: 'bg-brand-red text-white' },
    { feature: 'quizzes' as const, icon: <Timer className="h-5 w-5" />, label: 'Quizzes open', value: openQuizzes, hint: `${quizAttempts.length} attempts recorded`, to: '/portal/quiz', tone: 'bg-brand-ink text-white' },
    { feature: 'achievements' as const, icon: <Award className="h-5 w-5" />, label: 'Points awarded', value: totalPointsAwarded, hint: `${readingCompletions} reading challenges`, to: '/portal/achievements', tone: 'bg-brand-gold text-brand-ink' },
    { feature: 'competitions' as const, icon: <Trophy className="h-5 w-5" />, label: 'Competitions', value: scopedStudents.length, hint: 'Inter-class challenge', to: '/portal/competitions', tone: 'bg-white text-brand-ink border border-black/10' },
    { feature: 'library' as const, icon: <LibraryBig className="h-5 w-5" />, label: 'Library titles', value: resources.length, hint: `${resources.reduce((n, r) => n + r.available, 0)} copies available`, to: '/portal/library', tone: 'bg-white text-brand-ink border border-black/10' },
    { feature: 'reading' as const, icon: <BookOpen className="h-5 w-5" />, label: 'Reading club', value: readingCompletions, hint: 'Completed challenges', to: '/portal/reading', tone: 'bg-brand-gold text-brand-ink' },
  ].filter((card) => canSee(card.feature));

  const quickLinks: Array<{ label: string; to: string; icon: React.ReactNode; tone: string }> = [];
  if (isFamily) {
    quickLinks.push({ label: 'View results', to: '/portal/results', icon: <Award className="h-4 w-4" />, tone: 'bg-brand-gold text-brand-ink' });
    if (familyCanSeeFees) quickLinks.push({ label: 'Pay fees', to: '/portal/fees', icon: <Wallet className="h-4 w-4" />, tone: 'bg-white text-brand-ink border border-black/10' });
    quickLinks.push({ label: 'Assignments', to: '/portal/assignments', icon: <ListChecks className="h-4 w-4" />, tone: 'bg-white text-brand-ink border border-black/10' });
  } else {
    if (canSee('admissions')) quickLinks.push({ label: 'Review admissions', to: '/portal/admissions', icon: <ClipboardList className="h-4 w-4" />, tone: 'bg-brand-red text-white' });
    if (canSee('fees') && canManage(user.role, 'fees')) quickLinks.push({ label: 'Record a payment', to: '/portal/fees', icon: <Wallet className="h-4 w-4" />, tone: 'bg-brand-gold text-brand-ink' });
    if (canSee('students')) quickLinks.push({ label: 'Student directory', to: '/portal/students', icon: <Users className="h-4 w-4" />, tone: 'bg-brand-ink text-white' });
    if (canSee('assignments') && canManage(user.role, 'assignments')) quickLinks.push({ label: 'Set assignments', to: '/portal/assignments', icon: <ListChecks className="h-4 w-4" />, tone: 'bg-white text-brand-ink border border-black/10' });
    if (canSee('attendance') && canManage(user.role, 'attendance')) quickLinks.push({ label: 'Mark attendance', to: '/portal/attendance', icon: <CalendarCheck2 className="h-4 w-4" />, tone: 'bg-white text-brand-ink border border-black/10' });
    if (canSee('library')) quickLinks.push({ label: 'Library resources', to: '/portal/library', icon: <LibraryBig className="h-4 w-4" />, tone: 'bg-white text-brand-ink border border-black/10' });
    if (canSee('announcements') && canManage(user.role, 'announcements')) quickLinks.push({ label: 'Post announcement', to: '/portal/announcements', icon: <Megaphone className="h-4 w-4" />, tone: 'bg-brand-ink text-white' });
    if (canSee('website')) quickLinks.push({ label: 'Website content', to: '/portal/website', icon: <Globe2 className="h-4 w-4" />, tone: 'bg-white text-brand-ink border border-black/10' });
  }

  const admissionListVisible = canSee('admissions');

  const firstName = user.name.split(' ')[0];
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6">
      {/* Greeting banner */}
      <section className="relative overflow-hidden rounded-2xl bg-brand-ink px-6 py-6 text-white sm:px-8 sm:py-7">
        <div className="absolute inset-0 crest-grid opacity-40" />
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-red/25 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-gold">{greeting}</p>
            <h1 className="mt-1.5 font-display text-2xl font-bold text-white sm:text-3xl">
              {isFamily ? `Welcome, ${firstName}` : `${firstName}, here's your school today`}
            </h1>
            <p className="mt-1.5 max-w-xl text-[13px] leading-6 text-white/60">
              {user.division === 'ALL'
                ? 'You have access to both the Nursery & Primary School and the International High School.'
                : `You are viewing ${divisionName(user.division)}.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {quickLinks.map((action) => (
              <Link
                key={action.to}
                to={action.to}
                className={cn('btn !px-4 !py-2.5 text-[13px]', action.tone)}
              >
                {action.icon} {action.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* KPI cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {isFamily ? (
          <>
            <Kpi label={user.role === 'PARENT' ? 'Children enrolled' : 'My class'} value={scopedStudents.length} hint={scopedStudents.map((s) => s.className).join(', ') || '—'} icon={<Users className="h-5 w-5" />} tone="gold" />
            {familyCanSeeFees ? (
              <Kpi label="Total billed" value={naira(totalBilled)} hint="Current session" icon={<Wallet className="h-5 w-5" />} tone="red" />
            ) : (
              <Kpi label="Points" value={familyLearning.reduce((n, row) => n + row.points.balance, 0)} hint="Reward points earned" icon={<Award className="h-5 w-5" />} tone="red" />
            )}
            {familyCanSeeFees ? (
              <Kpi label="Outstanding" value={naira(outstanding)} hint={outstanding > 0 ? 'Payment required' : 'All settled'} icon={<Wallet className="h-5 w-5" />} tone="ink" />
            ) : (
              <Kpi label="Pending work" value={familyLearning.reduce((n, row) => n + row.pendingAssignments.length, 0)} hint="Assignments to submit" icon={<ListChecks className="h-5 w-5" />} tone="ink" />
            )}
            <Kpi label="Attendance" value={`${attendanceRate}%`} hint="This term" icon={<CalendarCheck2 className="h-5 w-5" />} tone="emerald" />
          </>
        ) : (
          staffKpis.slice(0, 4).map((kpi) => (
            <Kpi
              key={kpi.label}
              label={kpi.label}
              value={kpi.value}
              hint={kpi.hint}
              icon={kpi.icon}
              tone={kpi.tone}
            />
          ))
        )}
      </section>

      {/* Daily learning hub */}
      {isFamily ? (
        <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                <ListChecks className="h-4 w-4 text-brand-red" /> Today&apos;s learning
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Assignments, quizzes, reading, points and the AI tutor for each child.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/portal/assignments" className="btn-outline !py-2 text-[11px]">Assignments</Link>
              <Link to="/portal/quiz" className="btn-outline !py-2 text-[11px]">Weekly quiz</Link>
              <Link to="/portal/tutor" className="btn-dark !py-2 text-[11px]"><Bot className="h-3.5 w-3.5" /> Ask the tutor</Link>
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
                    <Badge tone="gold">{row.points.balance} pts</Badge>
                    <Badge tone="emerald">{row.badgeCount}/{badges.length} badges</Badge>
                    {row.classRank > 0 && <Badge tone="sky">{ordinal(row.classRank)} in class</Badge>}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                  <MiniStat label="Pending work" value={row.pendingAssignments.length} tone="red" />
                  <MiniStat label="Reading" value={row.readingCount} tone="gold" />
                  <MiniStat label="Quiz average" value={`${row.quizAverage}%`} tone="emerald" />
                  <MiniStat label="Tutor" value="Ready" tone="ink" />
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
          </div>
        </section>
      ) : engagementCards.length > 0 ? (
        <section className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {engagementCards.slice(0, 4).map((card) => (
            <EngagementCard
              key={card.to + card.label}
              icon={card.icon}
              label={card.label}
              value={card.value}
              hint={card.hint}
              to={card.to}
              tone={card.tone}
            />
          ))}
        </section>
      ) : null}

      {(isFamily || canSee('fees') || canSee('students')) && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Fee collection chart - only for roles that manage or pay fees */}
          {canSee('fees') && (
            <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-brand-ink">Fee collection trend</h2>
                  <p className="mt-0.5 text-xs text-slate-400">Recorded payments by month</p>
                </div>
                <Link to="/portal/fees" className="link-underline text-xs">
                  View fees <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-5 h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={collectionData} barSize={38} margin={{ top: 5, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(value) => [naira(Number(value)), 'Collected']}
                      contentStyle={{ borderRadius: 12, border: '1px solid rgba(0,0,0,0.06)', fontSize: 12 }}
                    />
                    <Bar dataKey="collected" fill="#EE0101" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}

          {/* Enrollment split */}
          {(isFamily || canSee('students')) && (
            <section
              className={cn(
                'rounded-2xl border border-black/5 bg-white p-5 shadow-sm',
                !canSee('fees') && 'xl:col-span-3',
              )}
            >
              <h2 className="text-sm font-bold text-brand-ink">Enrollment by division</h2>
              <p className="mt-0.5 text-xs text-slate-400">Active students in your scope</p>
              <div className="mt-2 h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={enrollmentData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={74} paddingAngle={3} strokeWidth={0}>
                      {enrollmentData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid rgba(0,0,0,0.06)', fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {enrollmentData.map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-500">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                      {d.name}
                    </span>
                    <span className="font-bold text-brand-ink">{d.value}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Role-specific main list */}
        {isFamily ? (
          <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm xl:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-brand-ink">
                {user.role === 'PARENT' ? 'My children' : 'My learning'}
              </h2>
              <Link to="/portal/results" className="link-underline text-xs">
                Results <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {scopedStudents.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/5 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gold/20 text-sm font-extrabold text-brand-gold-dark">
                      {s.firstName[0]}
                      {s.surname[0]}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-brand-ink">
                        {s.firstName} {s.surname}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {s.className} · {divisionName(s.division)}
                      </p>
                    </div>
                  </div>
                  {familyCanSeeFees ? (
                    <div className="flex items-center gap-3">
                      <Badge tone={statusTone(feeStatus(s))}>{feeStatus(s)}</Badge>
                      <span className="text-xs font-bold text-brand-ink">{naira(feeBalance(s))}</span>
                      <Link to="/portal/fees" className="text-[11px] font-bold text-brand-red hover:underline">
                        Fees
                      </Link>
                    </div>
                  ) : (
                    <Link to="/portal/results" className="text-[11px] font-bold text-brand-red hover:underline">
                      View results
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </section>
        ) : user.role === 'LIBRARIAN' ? (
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
                <div key={item.label} className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{item.label}</p>
                  <p className="mt-1 font-display text-2xl font-bold text-brand-ink">{item.value}</p>
                </div>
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
                        <span className="font-bold text-brand-ink">
                          {a.firstName} {a.surname}
                        </span>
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
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-brand-ink">{s.firstName} {s.surname}</p>
                    <p className="text-[11px] text-slate-400">{s.className}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={statusTone(feeStatus(s))}>{feeStatus(s)}</Badge>
                    <span className="text-xs font-bold text-brand-ink">{naira(feeBalance(s))}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : canSee('attendance') ? (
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
                    <div key={submission.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 px-4 py-3">
                      <div>
                        <p className="text-sm font-semibold text-brand-ink">
                          {student ? `${student.firstName} ${student.surname}` : 'Student'}
                        </p>
                        <p className="text-[11px] text-slate-400">{assignment?.title ?? 'Assignment'}</p>
                      </div>
                      <Badge tone="amber">Awaiting mark</Badge>
                    </div>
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
        <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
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
        </section>
      </div>

      {/* Quick actions */}
      {quickLinks.length > 0 && (
        <section className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {quickLinks.slice(0, 4).map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className={cn(
                'flex items-center justify-between rounded-2xl px-5 py-4 text-[13px] font-bold shadow-sm transition-transform hover:-translate-y-0.5',
                action.tone,
              )}
            >
              <span className="flex items-center gap-3">
                {action.icon}
                {action.label}
              </span>
              <ArrowUpRight className="h-4 w-4 opacity-60" />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

function EngagementCard({
  icon,
  label,
  value,
  hint,
  to,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint: string;
  to: string;
  tone: string;
}) {
  return (
    <Link
      to={to}
      className={cn('rounded-2xl p-5 shadow-sm transition-transform hover:-translate-y-0.5', tone)}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-60">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold">{value}</p>
          <p className="mt-1 text-[11px] opacity-60">{hint}</p>
        </div>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">{icon}</span>
      </div>
    </Link>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone: 'red' | 'gold' | 'emerald' | 'ink';
}) {
  const toneClass =
    tone === 'red'
      ? 'text-brand-red'
      : tone === 'gold'
        ? 'text-brand-gold-dark'
        : tone === 'emerald'
          ? 'text-emerald-600'
          : 'text-brand-ink';
  return (
    <div className="rounded-lg bg-slate-50 px-2.5 py-2">
      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={cn('mt-0.5 text-sm font-bold', toneClass)}>{value}</p>
    </div>
  );
}

function Kpi({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  tone: 'gold' | 'red' | 'ink' | 'emerald';
}) {
  const toneClass =
    tone === 'red'
      ? 'bg-brand-red/10 text-brand-red'
      : tone === 'ink'
        ? 'bg-brand-ink text-brand-gold'
        : tone === 'emerald'
          ? 'bg-emerald-50 text-emerald-600'
          : 'bg-brand-gold/20 text-brand-gold-dark';
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
          <p className="mt-2 truncate font-display text-2xl font-bold text-brand-ink">{value}</p>
          {hint && <p className="mt-1 truncate text-[11px] text-slate-400">{hint}</p>}
        </div>
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', toneClass)}>{icon}</span>
      </div>
    </div>
  );
}
