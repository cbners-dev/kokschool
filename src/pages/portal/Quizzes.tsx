import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  FileQuestion,
  Lock,
  Plus,
  ShieldCheck,
  Timer,
  Trophy,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  fullName,
  getTeacherAssignment,
  teacherClassNames,
  useDataStore,
  type DivisionKey,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { QuestionBuilder, QuestionPlayer } from '@/components/portal/Learning';
import { blankQuestion } from '@/lib/questions';
import {
  CLASSES_BY_DIVISION,
  formatDateTime,
  ordinal,
  quizRanking,
  quizStatus,
  shuffleWithSeed,
  termQuizRanking,
} from '@/lib/engagement';
import { cn } from '@/lib/cn';

const emptyForm = {
  title: '',
  weekLabel: 'Week 7',
  subject: 'Mathematics',
  division: 'HIGH_SCHOOL' as DivisionKey,
  className: 'SSS 2',
  opensAt: '',
  closesAt: '',
  durationMinutes: 10,
  passMark: 60,
};

const toLocalInput = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const defaultWindow = () => {
  const opens = new Date();
  opens.setHours(16, 0, 0, 0);
  const closes = new Date(opens.getTime() + 2 * 60 * 60 * 1000);
  return { opensAt: toLocalInput(opens), closesAt: toLocalInput(closes) };
};

const formatSeconds = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export default function PortalQuizzes() {
  const user = useAuthStore((s) => s.user);
  const {
    students,
    quizzes,
    quizAttempts,
    addQuiz,
    removeQuiz,
    submitQuizAttempt,
    awardBadge,
    pointsConfig,
    teacherAssignments,
  } = useDataStore();

  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ ...emptyForm, ...defaultWindow() });
  const [questions, setQuestions] = useState([blankQuestion('Multiple choice')]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [attemptStarted, setAttemptStarted] = useState(false);
  const [startedAt, setStartedAt] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [justSubmitted, setJustSubmitted] = useState(false);
  const answersRef = useRef<Record<string, string>>({});

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canManage =
    user?.role === 'TEACHER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id);
  const myClasses = teacherClassNames(myAssignment);
  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => {
      if (!canAccessDivision(user.division, s.division)) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(s.className);
      return true;
    });
  }, [students, user, isFamily, myClasses]);

  const activeStudent = isFamily
    ? scopedStudents.find((s) => s.id === familyStudentId) ?? scopedStudents[0] ?? null
    : null;

  const classSet = useMemo(() => new Set(scopedStudents.map((s) => s.className)), [scopedStudents]);

  const scopedQuizzes = useMemo(() => {
    if (!user) return [];
    if (isFamily) return quizzes.filter((quiz) => classSet.has(quiz.className));
    return quizzes.filter((quiz) => {
      if (!canAccessDivision(user.division, quiz.division)) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(quiz.className);
      return true;
    });
  }, [quizzes, user, isFamily, classSet, myClasses]);

  const selectedQuiz =
    scopedQuizzes.find((quiz) => quiz.id === selectedQuizId) ?? scopedQuizzes[0] ?? null;
  const activeQuiz = scopedQuizzes.find((quiz) => quiz.id === activeId) ?? null;

  const existingAttempt = activeQuiz && activeStudent
    ? quizAttempts.find((a) => a.quizId === activeQuiz.id && a.studentId === activeStudent.id)
    : undefined;

  const displayedQuestions = useMemo(() => {
    if (!activeQuiz || !activeStudent) return [];
    return shuffleWithSeed(activeQuiz.questions, activeStudent.id);
  }, [activeQuiz, activeStudent]);

  const ranking = selectedQuiz ? quizRanking(selectedQuiz, students, quizAttempts) : [];
  const familyRanking = activeStudent && selectedQuiz
    ? quizRanking(
        selectedQuiz,
        students.filter((s) => s.className === activeStudent.className),
        quizAttempts,
      )
    : [];
  const myRank = familyRanking.find((row) => row.student.id === activeStudent?.id);

  const termRows = useMemo(() => {
    if (isFamily && activeStudent) {
      return termQuizRanking(
        activeStudent.className,
        activeStudent.division,
        quizzes,
        students,
        quizAttempts,
      );
    }
    if (!selectedQuiz) return [];
    return termQuizRanking(
      selectedQuiz.className,
      selectedQuiz.division,
      quizzes,
      students,
      quizAttempts,
    );
  }, [isFamily, activeStudent, selectedQuiz, quizzes, students, quizAttempts]);

  const myTermRow = termRows.find((row) => row.student.id === activeStudent?.id);

  // Countdown and automatic submission when the allocated time expires.
  useEffect(() => {
    if (!attemptStarted || !activeQuiz || !activeStudent || !startedAt) return;
    if (remaining <= 0) {
      const attempt = submitQuizAttempt({
        quizId: activeQuiz.id,
        studentId: activeStudent.id,
        answers: answersRef.current,
        startedAt,
        timeSpentSeconds: activeQuiz.durationMinutes * 60,
      });
      if (attempt) {
        setJustSubmitted(true);
        if (attempt.score === attempt.total && attempt.total > 0) {
          awardBadge(activeStudent.id, 'badge-quiz', 'Topped the weekly quiz challenge');
        }
      }
      setAttemptStarted(false);
      return;
    }
    const timer = window.setTimeout(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [attemptStarted, remaining, activeQuiz, activeStudent, startedAt, submitQuizAttempt, awardBadge]);

  const setAnswerMap = (value: Record<string, string>) => {
    setAnswers(value);
    answersRef.current = value;
  };

  const beginQuiz = () => {
    if (!activeQuiz || !activeStudent) return;
    if (quizStatus(activeQuiz) !== 'open') return;
    if (quizAttempts.some((a) => a.quizId === activeQuiz.id && a.studentId === activeStudent.id)) return;
    setStartedAt(new Date().toISOString());
    setRemaining(activeQuiz.durationMinutes * 60);
    setAnswerMap({});
    setJustSubmitted(false);
    setAttemptStarted(true);
  };

  const finishQuiz = () => {
    if (!activeQuiz || !activeStudent || !startedAt) return;
    const elapsed = Math.max(
      1,
      Math.min(
        activeQuiz.durationMinutes * 60,
        Math.round((Date.now() - new Date(startedAt).getTime()) / 1000),
      ),
    );
    const attempt = submitQuizAttempt({
      quizId: activeQuiz.id,
      studentId: activeStudent.id,
      answers: answersRef.current,
      startedAt,
      timeSpentSeconds: elapsed,
    });
    if (attempt) {
      setJustSubmitted(true);
      if (attempt.score === attempt.total && attempt.total > 0) {
        awardBadge(activeStudent.id, 'badge-quiz', 'Topped the weekly quiz challenge');
      }
    }
    setAttemptStarted(false);
  };

  const closeQuizModal = () => {
    setActiveId(null);
    setAttemptStarted(false);
    setAnswers({});
    answersRef.current = {};
    setJustSubmitted(false);
  };

  const createQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.opensAt || !form.closesAt) return;
    const opens = new Date(form.opensAt);
    const closes = new Date(form.closesAt);
    if (closes <= opens) return;
    addQuiz({
      title: form.title,
      weekLabel: form.weekLabel,
      subject: form.subject,
      division: form.division,
      className: form.className,
      opensAt: opens.toISOString(),
      closesAt: closes.toISOString(),
      durationMinutes: form.durationMinutes,
      passMark: form.passMark,
      published: true,
      questions: questions.filter((q) => q.prompt.trim()),
    });
    setShowCreate(false);
    setForm({ ...emptyForm, ...defaultWindow() });
    setQuestions([blankQuestion('Multiple choice')]);
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">King of Kings weekly quiz challenge</h1>
          <p className="mt-1 text-sm text-slate-500">
            Every Friday after school. One attempt per student, timed automatically, with weekly and termly rankings.
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={() => setShowCreate(true)} className="btn-primary !py-2.5 text-[13px]">
            <Plus className="h-4 w-4" /> Schedule quiz
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary icon={<FileQuestion className="h-5 w-5" />} label="Quizzes" value={scopedQuizzes.length} hint="Scheduled this term" tone="gold" />
        <Summary icon={<Clock className="h-5 w-5" />} label="Open now" value={scopedQuizzes.filter((q) => quizStatus(q) === 'open').length} hint="Available to start" tone="emerald" />
        <Summary icon={<Award className="h-5 w-5" />} label="My best score" value={isFamily ? `${Math.max(0, ...quizAttempts.filter((a) => a.studentId === activeStudent?.id).map((a) => a.score))}%` : `${pointsConfig.perfectQuiz} pts`} hint={isFamily ? 'Across weekly quizzes' : 'For a perfect quiz'} tone="sky" />
        <Summary icon={<Trophy className="h-5 w-5" />} label={isFamily ? 'Current rank' : 'Participants'} value={isFamily ? (myRank ? ordinal(myRank.position) : '—') : quizAttempts.length} hint={isFamily ? `${activeStudent?.className ?? ''} class` : 'Attempts recorded'} tone="red" />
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel title="Quiz timetable" description="Quizzes open and close automatically at the scheduled time." bodyClassName="p-0">
          <div className="divide-y divide-black/5">
            {scopedQuizzes.map((quiz) => {
              const status = quizStatus(quiz);
              const attempt = quizAttempts.find(
                (a) => a.quizId === quiz.id && a.studentId === activeStudent?.id,
              );
              return (
                <div key={quiz.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-brand-ink">{quiz.title}</p>
                      <Badge tone={status === 'open' ? 'emerald' : status === 'upcoming' ? 'amber' : 'slate'}>{status}</Badge>
                      {!quiz.published && <Badge tone="rose">Draft</Badge>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {quiz.subject} · {quiz.className} · {quiz.durationMinutes} min · {quiz.questions.reduce((n, q) => n + q.marks, 0)} marks
                    </p>
                    <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      {formatDateTime(quiz.opensAt)} — {formatDateTime(quiz.closesAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {isFamily ? (
                      attempt ? (
                        <Badge tone={attempt.score >= quiz.passMark ? 'emerald' : 'amber'}>
                          Score {attempt.score}/{attempt.total}
                        </Badge>
                      ) : (
                        <button
                          type="button"
                          disabled={status !== 'open'}
                          onClick={() => {
                            setActiveId(quiz.id);
                            setJustSubmitted(false);
                          }}
                          className={cn(
                            'rounded-lg px-3 py-2 text-[11px] font-bold',
                            status === 'open'
                              ? 'bg-brand-red text-white hover:bg-brand-red-dark'
                              : 'cursor-not-allowed bg-slate-100 text-slate-400',
                          )}
                        >
                          {status === 'open' ? 'Start quiz' : status === 'upcoming' ? 'Opens later' : 'Missed'}
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedQuizId(quiz.id)}
                        className="rounded-lg border border-black/10 px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
                      >
                        View leaderboard
                      </button>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => removeQuiz(quiz.id)}
                        className="rounded-lg px-2 py-2 text-[11px] font-bold text-slate-400 hover:bg-brand-red/5 hover:text-brand-red"
                        aria-label={`Remove ${quiz.title}`}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {scopedQuizzes.length === 0 && (
              <div className="p-4">
                <EmptyState icon="FileQuestion" title="No quizzes scheduled" description="The school will announce each class quiz timetable here." />
              </div>
            )}
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel
            title={selectedQuiz ? `${selectedQuiz.title} — leaderboard` : 'Leaderboard'}
            description="Scores, class positions and completion times."
            bodyClassName="p-0"
          >
            <div className="max-h-[360px] overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Pos</th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Score</th>
                    <th className="px-4 py-2.5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((row) => (
                    <tr key={row.student.id} className={cn('border-t border-black/5', row.student.id === activeStudent?.id && 'bg-brand-gold/10')}>
                      <td className="px-4 py-2.5 font-bold text-slate-400">{ordinal(row.position)}</td>
                      <td className="px-3 py-2.5">
                        <span className="font-semibold text-brand-ink">{fullName(row.student)}</span>
                        {row.attempts === 0 && <span className="ml-1 text-[10px] text-rose-500">missed</span>}
                      </td>
                      <td className="px-3 py-2.5 font-bold text-brand-ink">{row.score}</td>
                      <td className="px-4 py-2.5 text-right text-slate-400">
                        {row.attempts ? formatSeconds(row.timeSpentSeconds) : '—'}
                      </td>
                    </tr>
                  ))}
                  {ranking.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">No students in this class yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Cumulative term standings" description="Sum of every weekly quiz score this term." bodyClassName="p-0">
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Pos</th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Total</th>
                    <th className="px-4 py-2.5 text-right">Quizzes</th>
                  </tr>
                </thead>
                <tbody>
                  {termRows.map((row) => (
                    <tr key={row.student.id} className={cn('border-t border-black/5', row.student.id === activeStudent?.id && 'bg-brand-gold/10')}>
                      <td className="px-4 py-2.5 font-bold text-slate-400">{ordinal(row.position)}</td>
                      <td className="px-3 py-2.5 font-semibold text-brand-ink">{fullName(row.student)}</td>
                      <td className="px-3 py-2.5 font-bold text-brand-ink">{row.score}</td>
                      <td className="px-4 py-2.5 text-right text-slate-400">{row.attempts}</td>
                    </tr>
                  ))}
                  {termRows.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">Standings appear after the first quiz.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {myTermRow && (
              <p className="border-t border-black/5 px-4 py-3 text-[11px] text-slate-500">
                Your current term position: <strong className="text-brand-ink">{ordinal(myTermRow.position)}</strong> with <strong className="text-brand-ink">{myTermRow.score}</strong> points.
              </p>
            )}
            <p className="border-t border-black/5 px-4 py-3 text-[10px] leading-5 text-slate-400">
              End-of-term prizes: the first, second and third positions in each class are recognised at assembly with
              school-approved prizes.
            </p>
          </Panel>
        </div>
      </div>

      <div className="rounded-2xl border border-brand-gold/40 bg-brand-cream p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
          <ShieldCheck className="h-4 w-4 text-brand-gold-dark" /> Fair play and anti-cheating measures
        </h2>
        <ul className="mt-2 grid gap-1.5 text-[12px] leading-6 text-slate-600 sm:grid-cols-2">
          <li>• Questions and answer options are shuffled for every student.</li>
          <li>• One attempt only; opening and submission times are recorded.</li>
          <li>• The quiz closes and submits automatically when time expires.</li>
          <li>• Students who miss the window score zero unless the school authorises an adjustment.</li>
        </ul>
      </div>

      {/* Take quiz */}
      <Modal
        open={Boolean(activeQuiz)}
        onClose={closeQuizModal}
        title={activeQuiz?.title ?? ''}
        description={activeQuiz ? `${activeQuiz.subject} · ${activeQuiz.className} · ${activeQuiz.durationMinutes} minutes` : undefined}
        wide
      >
        {activeQuiz && activeStudent && (
          <div className="space-y-4">
            {attemptStarted ? (
              <>
                <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-ink px-4 py-3 text-white">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-gold">Time remaining</p>
                    <p className="font-display text-2xl font-bold text-white">{formatSeconds(remaining)}</p>
                  </div>
                  <div className="text-right text-[11px] text-white/60">
                    <p>{fullName(activeStudent)} · {activeStudent.className}</p>
                    <p>{displayedQuestions.length} questions · {displayedQuestions.reduce((n, q) => n + q.marks, 0)} marks</p>
                  </div>
                </div>
                <QuestionPlayer
                  questions={displayedQuestions}
                  answers={answers}
                  onChange={setAnswerMap}
                  shuffleSeed={activeStudent.id}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-4">
                  <p className="text-[11px] text-slate-400">Your answers save as you go. The quiz submits automatically at zero.</p>
                  <button type="button" onClick={finishQuiz} className="btn-primary !py-2.5 text-[13px]">
                    <CheckCircle2 className="h-4 w-4" /> Submit now
                  </button>
                </div>
              </>
            ) : existingAttempt ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-brand-ink p-5 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-brand-gold">Your result</p>
                  <p className="mt-1 font-display text-3xl font-bold text-white">
                    {existingAttempt.score}/{existingAttempt.total}
                  </p>
                  <p className="mt-1 text-[12px] text-white/60">
                    {Math.round((existingAttempt.score / Math.max(1, existingAttempt.total)) * 100)}% · {existingAttempt.score >= activeQuiz.passMark ? 'Passed' : 'Below pass mark'} · submitted {formatDateTime(existingAttempt.submittedAt)}
                  </p>
                </div>
                <QuestionPlayer
                  questions={activeQuiz.questions}
                  answers={existingAttempt.answers}
                  onChange={() => undefined}
                  readOnly
                  revealAnswers
                />
                <div className="flex justify-end">
                  <button type="button" onClick={closeQuizModal} className="btn-outline !py-2.5 text-[13px]">Close</button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-brand-gold/40 bg-brand-cream p-4 text-[12px] leading-6 text-slate-600">
                  <p className="font-bold text-brand-ink">Before you begin</p>
                  <p className="mt-1">
                    This is a timed quiz with one attempt. The quiz will open at the scheduled time and submit automatically when your time expires.
                    Questions and options are in a different order for each student.
                  </p>
                  <ul className="mt-2 space-y-1">
                    <li>• Duration: {activeQuiz.durationMinutes} minutes</li>
                    <li>• Questions: {activeQuiz.questions.length}</li>
                    <li>• Total marks: {activeQuiz.questions.reduce((n, q) => n + q.marks, 0)}</li>
                    <li>• Pass mark: {activeQuiz.passMark}%</li>
                  </ul>
                </div>
                {quizStatus(activeQuiz) === 'open' ? (
                  <div className="flex justify-end">
                    <button type="button" onClick={beginQuiz} className="btn-primary !py-2.5 text-[13px]">
                      <Timer className="h-4 w-4" /> Start quiz
                    </button>
                  </div>
                ) : (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-800">
                    <Lock className="mr-1 inline h-3.5 w-3.5" />
                    This quiz is {quizStatus(activeQuiz)}. It opens {formatDateTime(activeQuiz.opensAt)}.
                  </p>
                )}
              </div>
            )}
            {justSubmitted && !attemptStarted && existingAttempt && (
              <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[12px] font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> Submitted successfully. Your score and ranking have been updated.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Create quiz */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Schedule a weekly quiz" description="Set the class window, duration, marks and questions. Students cannot start before opening time." wide>
        <form onSubmit={createQuiz} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Quiz title" required className="sm:col-span-2">
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} placeholder="e.g. Friday Mathematics Challenge" />
            </Field>
            <Field label="Week label" required>
              <input value={form.weekLabel} onChange={(e) => setForm({ ...form, weekLabel: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Subject" required>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Division" required>
              <select
                value={form.division}
                onChange={(e) => {
                  const division = e.target.value as DivisionKey;
                  setForm({ ...form, division, className: CLASSES_BY_DIVISION[division][0] });
                }}
                className={fieldClass}
              >
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">International High School</option>
              </select>
            </Field>
            <Field label="Class" required>
              <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} className={fieldClass}>
                {CLASSES_BY_DIVISION[form.division].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Opens at" required>
              <input type="datetime-local" value={form.opensAt} onChange={(e) => setForm({ ...form, opensAt: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Closes at" required>
              <input type="datetime-local" value={form.closesAt} onChange={(e) => setForm({ ...form, closesAt: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Duration (minutes)" required>
              <input type="number" min={1} value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Math.max(1, Number(e.target.value)) })} className={fieldClass} />
            </Field>
            <Field label="Pass mark (%)" required>
              <input type="number" min={0} max={100} value={form.passMark} onChange={(e) => setForm({ ...form, passMark: Math.max(0, Math.min(100, Number(e.target.value))) })} className={fieldClass} />
            </Field>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold text-brand-ink">Questions</p>
            <p className="mb-3 text-[11px] text-slate-400">Objective questions are marked automatically. Written answers can be reviewed by the teacher.</p>
            <QuestionBuilder questions={questions} onChange={setQuestions} />
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <FileQuestion className="h-4 w-4" /> Schedule quiz
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Summary({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint: string;
  tone: 'gold' | 'red' | 'ink' | 'emerald' | 'sky';
}) {
  const toneClass =
    tone === 'red'
      ? 'bg-brand-red/10 text-brand-red'
      : tone === 'ink'
        ? 'bg-brand-ink text-brand-gold'
        : tone === 'emerald'
          ? 'bg-emerald-50 text-emerald-600'
          : tone === 'sky'
            ? 'bg-sky-50 text-sky-600'
            : 'bg-brand-gold/20 text-brand-gold-dark';
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold text-brand-ink">{value}</p>
          <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
        </div>
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', toneClass)}>{icon}</span>
      </div>
    </div>
  );
}
