import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileQuestion,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Timer,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  fullName,
  getTeacherAssignment,
  teacherClassNames,
  useDataStore,
  type CbtAttempt,
  type CbtTest,
  type DivisionKey,
  type LearningQuestion,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { QuestionBuilder, QuestionPlayer } from '@/components/portal/Learning';
import { blankQuestion } from '@/lib/questions';
import { CBT_BULK_SAMPLE, formatCountdown, parseBulkQuestions } from '@/lib/cbt';
import { useActiveDivision } from '@/lib/division';
import {
  CLASSES_BY_DIVISION,
  formatDateTime,
  ordinal,
  quizStatus,
  shuffleWithSeed,
} from '@/lib/engagement';
import { canManage as canManageFeature } from '@/lib/access';
import { cn } from '@/lib/cn';

const TERM_OPTIONS = ['First Term', 'Second Term', 'Third Term'];

const toLocalInput = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const defaultWindow = () => {
  const opens = new Date();
  const closes = new Date(opens.getTime() + 24 * 60 * 60 * 1000);
  return { opensAt: toLocalInput(opens), closesAt: toLocalInput(closes) };
};

const blankForm = (division: DivisionKey, session: string, term: string) => {
  const window = defaultWindow();
  return {
    title: '',
    subject: '',
    division,
    className: CLASSES_BY_DIVISION[division][0] ?? '',
    session,
    term,
    opensAt: window.opensAt,
    closesAt: window.closesAt,
    durationMinutes: 30,
    passMark: 50,
    attemptsAllowed: 1,
    shuffleQuestions: true,
    shuffleOptions: true,
    showScoreImmediately: true,
    instructions:
      'Answer all questions. Do not refresh or leave the page while the test is in progress.',
    published: true,
  };
};

const statusTone = (status: 'open' | 'upcoming' | 'closed') =>
  status === 'open' ? 'emerald' : status === 'upcoming' ? 'amber' : 'slate';

const percentOf = (attempt: { score: number; total: number }) =>
  Math.round((attempt.score / Math.max(1, attempt.total)) * 100);

export function CbtWorkspace() {
  const user = useAuthStore((s) => s.user);
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const {
    students,
    cbtTests,
    cbtAttempts,
    addCbtTest,
    updateCbtTest,
    removeCbtTest,
    submitCbtAttempt,
    teacherAssignments,
    platformSettings,
  } = useDataStore();

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canManage = canManageFeature(user?.role, 'cbt');

  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id, user?.legacyId);
  const myClasses = teacherClassNames(myAssignment);

  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(() =>
    blankForm(activeDivision, platformSettings?.currentSession || '2026/2027', platformSettings?.currentTerm || 'First Term'),
  );
  const [questions, setQuestions] = useState<LearningQuestion[]>([blankQuestion('Multiple choice')]);
  const [formError, setFormError] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);
  const [showBulk, setShowBulk] = useState(false);
  const [resultsTestId, setResultsTestId] = useState<string | null>(null);

  const [activeTestId, setActiveTestId] = useState<string | null>(null);
  const [attemptStarted, setAttemptStarted] = useState(false);
  const [startedAt, setStartedAt] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [justSubmitted, setJustSubmitted] = useState(false);
  const answersRef = useRef<Record<string, string>>({});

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
    : null;

  const scopedTests = useMemo(() => {
    if (!user) return [];
    if (isFamily) {
      if (!activeStudent) return [];
      return cbtTests.filter(
        (test) =>
          test.published &&
          test.className === activeStudent.className &&
          test.division === activeStudent.division,
      );
    }
    return cbtTests.filter((test) => {
      if (test.division !== activeDivision) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(test.className);
      return true;
    });
  }, [cbtTests, user, isFamily, activeStudent, myClasses, activeDivision]);

  const activeTest = scopedTests.find((test) => test.id === activeTestId) ?? null;
  const resultsTest = scopedTests.find((test) => test.id === resultsTestId) ?? null;

  const activeTestAttempts = useMemo(() => {
    if (!activeTest || !activeStudent) return [];
    return cbtAttempts
      .filter((a) => a.testId === activeTest.id && a.studentId === activeStudent.id)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  }, [activeTest, activeStudent, cbtAttempts]);

  const latestAttempt = activeTestAttempts[0];
  const maxAttempts = activeTest ? Math.max(1, activeTest.attemptsAllowed) : 1;
  const canRetake = activeTest ? activeTestAttempts.length < maxAttempts : false;

  const displayedQuestions = useMemo(() => {
    if (!activeTest || !activeStudent) return [];
    if (!activeTest.shuffleQuestions) return activeTest.questions;
    return shuffleWithSeed(activeTest.questions, `${activeTest.id}-${activeStudent.id}`);
  }, [activeTest, activeStudent]);

  const resultsRows = useMemo(() => {
    if (!resultsTest) return [];
    const byStudent = new Map<string, CbtAttempt[]>();
    for (const attempt of cbtAttempts) {
      if (attempt.testId !== resultsTest.id) continue;
      const list = byStudent.get(attempt.studentId) ?? [];
      list.push(attempt);
      byStudent.set(attempt.studentId, list);
    }
    return [...byStudent.entries()]
      .map(([studentId, attempts]) => {
        const sorted = [...attempts].sort(
          (a, b) => b.score - a.score || a.timeSpentSeconds - b.timeSpentSeconds,
        );
        return {
          student: students.find((s) => s.id === studentId),
          attempts,
          best: sorted[0],
        };
      })
      .sort(
        (a, b) =>
          percentOf(b.best) - percentOf(a.best) ||
          a.best.timeSpentSeconds - b.best.timeSpentSeconds,
      );
  }, [resultsTest, cbtAttempts, students]);

  const resultsAverage =
    resultsRows.length > 0
      ? Math.round(resultsRows.reduce((sum, row) => sum + percentOf(row.best), 0) / resultsRows.length)
      : 0;
  const resultsPassed = resultsTest
    ? resultsRows.filter((row) => percentOf(row.best) >= resultsTest.passMark).length
    : 0;

  const setAnswerMap = (value: Record<string, string>) => {
    setAnswers(value);
    answersRef.current = value;
  };

  // Countdown and automatic submission when the allocated time expires.
  useEffect(() => {
    if (!attemptStarted || !activeTest || !activeStudent || !startedAt) return;
    if (remaining <= 0) {
      const attempt = submitCbtAttempt({
        testId: activeTest.id,
        studentId: activeStudent.id,
        answers: answersRef.current,
        startedAt,
        timeSpentSeconds: activeTest.durationMinutes * 60,
      });
      if (attempt) setJustSubmitted(true);
      setAttemptStarted(false);
      return;
    }
    const timer = window.setTimeout(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [attemptStarted, remaining, activeTest, activeStudent, startedAt, submitCbtAttempt]);

  const beginTest = () => {
    if (!activeTest || !activeStudent) return;
    if (quizStatus(activeTest) !== 'open') return;
    if (!canRetake) return;
    setStartedAt(new Date().toISOString());
    setRemaining(activeTest.durationMinutes * 60);
    setAnswerMap({});
    setJustSubmitted(false);
    setAttemptStarted(true);
  };

  const finishTest = () => {
    if (!activeTest || !activeStudent || !startedAt) return;
    const elapsed = Math.max(
      1,
      Math.min(
        activeTest.durationMinutes * 60,
        Math.round((Date.now() - new Date(startedAt).getTime()) / 1000),
      ),
    );
    const attempt = submitCbtAttempt({
      testId: activeTest.id,
      studentId: activeStudent.id,
      answers: answersRef.current,
      startedAt,
      timeSpentSeconds: elapsed,
    });
    if (attempt) setJustSubmitted(true);
    setAttemptStarted(false);
  };

  const openTest = (testId: string) => {
    setActiveTestId(testId);
    setJustSubmitted(false);
  };

  const closeTestModal = () => {
    if (attemptStarted) return;
    setActiveTestId(null);
    setAttemptStarted(false);
    setAnswerMap({});
    setJustSubmitted(false);
    setStartedAt('');
  };

  const resetFormState = () => {
    setFormError('');
    setBulkText('');
    setBulkErrors([]);
    setShowBulk(false);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(
      blankForm(
        activeDivision,
        platformSettings?.currentSession || '2026/2027',
        platformSettings?.currentTerm || 'First Term',
      ),
    );
    setQuestions([blankQuestion('Multiple choice')]);
    resetFormState();
    setShowForm(true);
  };

  const openEdit = (test: CbtTest) => {
    setEditingId(test.id);
    setForm({
      title: test.title,
      subject: test.subject,
      division: test.division,
      className: test.className,
      session: test.session,
      term: test.term,
      opensAt: toLocalInput(new Date(test.opensAt)),
      closesAt: toLocalInput(new Date(test.closesAt)),
      durationMinutes: test.durationMinutes,
      passMark: test.passMark,
      attemptsAllowed: test.attemptsAllowed,
      shuffleQuestions: test.shuffleQuestions,
      shuffleOptions: test.shuffleOptions,
      showScoreImmediately: test.showScoreImmediately,
      instructions: test.instructions,
      published: test.published,
    });
    setQuestions(test.questions.map((q) => ({ ...q, options: q.options ? [...q.options] : undefined })));
    resetFormState();
    setShowForm(true);
  };

  const downloadTemplate = () => {
    const blob = new Blob([CBT_BULK_SAMPLE], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kok-cbt-question-template.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const importBulkQuestions = () => {
    const { questions: parsed, errors } = parseBulkQuestions(bulkText);
    setBulkErrors(errors);
    if (errors.length > 0 || parsed.length === 0) return;
    setQuestions((previous) => [...previous.filter((q) => q.prompt.trim()), ...parsed]);
    setBulkText('');
    setShowBulk(false);
  };

  const onBulkFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBulkText(String(reader.result ?? ''));
    reader.readAsText(file);
    event.target.value = '';
  };

  const submitTest = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Enter a test title.');
      return;
    }
    if (!form.subject.trim()) {
      setFormError('Enter a subject.');
      return;
    }
    const opens = new Date(form.opensAt);
    const closes = new Date(form.closesAt);
    if (
      !form.opensAt ||
      !form.closesAt ||
      Number.isNaN(opens.getTime()) ||
      Number.isNaN(closes.getTime())
    ) {
      setFormError('Set valid opening and closing times.');
      return;
    }
    if (closes <= opens) {
      setFormError('Closing time must be after opening time.');
      return;
    }
    const cleanQuestions: LearningQuestion[] = questions
      .filter((q) => q.prompt.trim())
      .map((q) => {
        if (q.type === 'Multiple choice') {
          return {
            ...q,
            prompt: q.prompt.trim(),
            options: (q.options ?? []).map((option) => option.trim()).filter(Boolean),
            answer: (q.answer ?? '').trim(),
          };
        }
        if (q.type === 'True or false') {
          return { ...q, prompt: q.prompt.trim(), options: ['True', 'False'], answer: (q.answer ?? '').trim() };
        }
        return { ...q, prompt: q.prompt.trim(), answer: (q.answer ?? '').trim() };
      });
    if (cleanQuestions.length === 0) {
      setFormError('Add at least one question.');
      return;
    }
    if (cleanQuestions.some((q) => !q.answer)) {
      setFormError('Every question needs a correct answer or marking guidance.');
      return;
    }
    const invalidChoice = cleanQuestions.find(
      (q) =>
        q.type === 'Multiple choice' &&
        ((q.options ?? []).length < 2 || !(q.options ?? []).includes(q.answer ?? '')),
    );
    if (invalidChoice) {
      setFormError('Each multiple-choice question needs at least two options and a selected correct option.');
      return;
    }

    const payload = {
      ...form,
      title: form.title.trim(),
      subject: form.subject.trim(),
      instructions: form.instructions.trim(),
      opensAt: opens.toISOString(),
      closesAt: closes.toISOString(),
      durationMinutes: Math.max(1, form.durationMinutes),
      passMark: Math.max(0, Math.min(100, form.passMark)),
      attemptsAllowed: Math.max(1, form.attemptsAllowed),
      questions: cleanQuestions,
    };

    if (editingId) {
      updateCbtTest(editingId, payload);
    } else {
      addCbtTest({ ...payload, createdBy: user?.id ?? '' });
    }
    setShowForm(false);
    setEditingId(null);
    resetFormState();
  };

  if (!user) return null;

  const sessionOptions = Array.from(
    new Set(
      [
        form.session,
        platformSettings?.currentSession,
        ...(platformSettings?.sessionHistory ?? []).map((item) => item.session),
        '2026/2027',
      ].filter(Boolean) as string[],
    ),
  );

  const stats = canManage
    ? {
        total: scopedTests.length,
        open: scopedTests.filter((test) => quizStatus(test) === 'open' && test.published).length,
        questions: scopedTests.reduce((sum, test) => sum + test.questions.length, 0),
        submitted: cbtAttempts.filter((attempt) => scopedTests.some((test) => test.id === attempt.testId)).length,
      }
    : null;

  return (
    <div className="space-y-5">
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

      {stats && (
        <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
          {[
            { label: 'CBT tests', value: stats.total },
            { label: 'Open now', value: stats.open },
            { label: 'Questions ready', value: stats.questions },
            { label: 'Submissions', value: stats.submitted },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-black/5 bg-white p-2.5 shadow-sm sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:text-[11px]">
                {stat.label}
              </p>
              <p className="mt-1 font-display text-xl font-bold text-brand-ink sm:text-2xl">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      <Panel
        title={canManage ? 'Scheduled CBT tests' : 'Your CBT tests'}
        description={
          canManage
            ? 'Publish, edit timing, manage questions and review submissions.'
            : 'Open tests can be started within the scheduled window; submitted answers are marked automatically.'
        }
        action={
          canManage ? (
            <button type="button" onClick={openCreate} className="btn-primary !py-2 text-[12px]">
              <Plus className="h-3.5 w-3.5" /> New CBT
            </button>
          ) : undefined
        }
        bodyClassName="p-0"
      >
        <div className="divide-y divide-black/5">
          {scopedTests.map((test) => {
            const status = quizStatus(test);
            const myAttempts = activeStudent
              ? cbtAttempts
                  .filter((a) => a.testId === test.id && a.studentId === activeStudent.id)
                  .sort(
                    (a, b) =>
                      new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
                  )
              : [];
            const latest = myAttempts[0];
            const attemptsLeft = Math.max(0, Math.max(1, test.attemptsAllowed) - myAttempts.length);
            const submissionCount = cbtAttempts.filter((a) => a.testId === test.id).length;
            return (
              <div key={test.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-brand-ink">{test.title}</p>
                    <Badge tone={test.published ? statusTone(status) : 'slate'}>
                      {test.published ? status : 'draft'}
                    </Badge>
                    {canManage && !test.published && <Badge tone="rose">Hidden from students</Badge>}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {test.subject} · {test.className} · {test.session} · {test.term} ·{' '}
                    {test.durationMinutes} min · {test.questions.length} questions ·{' '}
                    {test.questions.reduce((n, q) => n + q.marks, 0)} marks
                  </p>
                  <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    {formatDateTime(test.opensAt)} — {formatDateTime(test.closesAt)}
                  </p>
                  {canManage && submissionCount > 0 && (
                    <p className="mt-1 text-[11px] font-semibold text-slate-500">
                      {submissionCount} submission{submissionCount === 1 ? '' : 's'} recorded
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {isFamily ? (
                    <>
                      {latest && (
                        <Badge
                          tone={
                            test.showScoreImmediately
                              ? percentOf(latest) >= test.passMark
                                ? 'emerald'
                                : 'amber'
                              : 'sky'
                          }
                        >
                          {test.showScoreImmediately
                            ? `Score ${latest.score}/${latest.total}`
                            : 'Submitted'}
                        </Badge>
                      )}
                      <button
                        type="button"
                        disabled={status !== 'open' && !latest}
                        onClick={() => openTest(test.id)}
                        className={cn(
                          'rounded-lg px-3 py-2 text-[11px] font-bold',
                          status === 'open' || latest
                            ? 'bg-brand-red text-white hover:bg-brand-red-dark'
                            : 'cursor-not-allowed bg-slate-100 text-slate-400',
                        )}
                      >
                        {status === 'open'
                          ? latest
                            ? attemptsLeft > 0
                              ? `Retake (${attemptsLeft} left)`
                              : 'View result'
                            : 'Start test'
                          : latest
                            ? 'View result'
                            : status === 'upcoming'
                              ? 'Opens later'
                              : 'Missed'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setResultsTestId(test.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
                      >
                        <Users className="h-3.5 w-3.5" /> Results ({submissionCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(test)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCbtTest(test.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-bold text-slate-400 hover:bg-brand-red/5 hover:text-brand-red"
                        aria-label={`Remove ${test.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {scopedTests.length === 0 && (
            <div className="p-4">
              <EmptyState
                icon="FileQuestion"
                title="No CBT tests yet"
                description={
                  canManage
                    ? 'Create a CBT to upload questions, set timing and publish it to a class.'
                    : 'Your teachers have not scheduled a CBT for this class yet.'
                }
              />
            </div>
          )}
        </div>
      </Panel>

      <div className="rounded-2xl border border-brand-gold/40 bg-brand-cream p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-brand-ink">
          <ShieldCheck className="h-4 w-4 text-brand-gold-dark" /> CBT rules and integrity
        </h2>
        <ul className="mt-2 grid gap-1.5 text-[12px] leading-6 text-slate-600 sm:grid-cols-2">
          <li>• The timer starts when the student begins and submits automatically at zero.</li>
          <li>• Question and option shuffling can be enabled for each test.</li>
          <li>• Each test records its session, term, class, attempt limit and pass mark.</li>
          <li>• Objective answers are marked instantly; scores can be released immediately or withheld.</li>
        </ul>
      </div>

      {/* Take test (family) */}
      <Modal
        open={Boolean(activeTest)}
        onClose={closeTestModal}
        title={activeTest?.title ?? ''}
        description={
          activeTest
            ? `${activeTest.subject} · ${activeTest.className} · ${activeTest.durationMinutes} minutes`
            : undefined
        }
        wide
      >
        {activeTest && activeStudent && (
          <div className="space-y-4">
            {attemptStarted ? (
              <>
                <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-ink px-4 py-3 text-white">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-gold">
                      Time remaining
                    </p>
                    <p className="font-display text-2xl font-bold text-white">
                      {formatCountdown(remaining)}
                    </p>
                  </div>
                  <div className="text-right text-[11px] text-white/60">
                    <p>{fullName(activeStudent)} · {activeStudent.className}</p>
                    <p>
                      {displayedQuestions.length} questions ·{' '}
                      {displayedQuestions.reduce((n, q) => n + q.marks, 0)} marks
                    </p>
                  </div>
                </div>
                <QuestionPlayer
                  questions={displayedQuestions}
                  answers={answers}
                  onChange={setAnswerMap}
                  shuffleSeed={
                    activeTest.shuffleOptions ? `${activeTest.id}-${activeStudent.id}` : undefined
                  }
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-4">
                  <p className="text-[11px] text-slate-400">
                    Answers save as you go. The test submits automatically when the timer reaches
                    zero.
                  </p>
                  <button type="button" onClick={finishTest} className="btn-primary !py-2.5 text-[13px]">
                    <CheckCircle2 className="h-4 w-4" /> Submit test
                  </button>
                </div>
              </>
            ) : latestAttempt ? (
              <div className="space-y-4">
                {justSubmitted && (
                  <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[12px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" /> Submitted successfully. Your answers have
                    been recorded.
                  </p>
                )}
                {activeTest.showScoreImmediately ? (
                  <>
                    <div className="rounded-xl bg-brand-ink p-5 text-white">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-brand-gold">
                        Your result · Attempt {activeTestAttempts.length} of {maxAttempts}
                      </p>
                      <p className="mt-1 font-display text-3xl font-bold text-white">
                        {latestAttempt.score}/{latestAttempt.total}
                      </p>
                      <p className="mt-1 text-[12px] text-white/60">
                        {percentOf(latestAttempt)}% ·{' '}
                        {percentOf(latestAttempt) >= activeTest.passMark ? 'Passed' : 'Below pass mark'}{' '}
                        · submitted {formatDateTime(latestAttempt.submittedAt)}
                      </p>
                    </div>
                    <QuestionPlayer
                      questions={activeTest.questions}
                      answers={latestAttempt.answers}
                      onChange={() => undefined}
                      readOnly
                      revealAnswers
                    />
                  </>
                ) : (
                  <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-[12px] leading-6 text-sky-900">
                    <p className="flex items-center gap-2 font-bold">
                      <CheckCircle2 className="h-4 w-4" /> Test submitted
                    </p>
                    <p className="mt-1">
                      Your responses were recorded. Your teacher has chosen to release scores
                      later, so your result will appear here after marking is released.
                    </p>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-4">
                  {canRetake && quizStatus(activeTest) === 'open' ? (
                    <button
                      type="button"
                      onClick={beginTest}
                      className="btn-primary !py-2.5 text-[13px]"
                    >
                      <Timer className="h-4 w-4" /> Start attempt {activeTestAttempts.length + 1}
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      {canRetake
                        ? `The test ${quizStatus(activeTest)} — retakes open at ${formatDateTime(activeTest.opensAt)}.`
                        : 'No attempts remaining for this test.'}
                    </span>
                  )}
                  <button type="button" onClick={closeTestModal} className="btn-outline !py-2.5 text-[13px]">
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {justSubmitted && (
                  <p className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[12px] font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" /> Submitted successfully.
                  </p>
                )}
                <div className="rounded-xl border border-brand-gold/40 bg-brand-cream p-4 text-[12px] leading-6 text-slate-600">
                  <p className="font-bold text-brand-ink">Before you begin</p>
                  {activeTest.instructions && <p className="mt-1">{activeTest.instructions}</p>}
                  <ul className="mt-2 space-y-1">
                    <li>• Duration: {activeTest.durationMinutes} minutes</li>
                    <li>• Questions: {activeTest.questions.length}</li>
                    <li>• Total marks: {activeTest.questions.reduce((n, q) => n + q.marks, 0)}</li>
                    <li>• Pass mark: {activeTest.passMark}%</li>
                    <li>
                      • Attempts allowed: {maxAttempts} ({activeTestAttempts.length} used)
                    </li>
                    <li>• Term: {activeTest.session} · {activeTest.term}</li>
                  </ul>
                </div>
                {quizStatus(activeTest) === 'open' && canRetake ? (
                  <div className="flex justify-end">
                    <button type="button" onClick={beginTest} className="btn-primary !py-2.5 text-[13px]">
                      <Timer className="h-4 w-4" /> Start test
                    </button>
                  </div>
                ) : (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-800">
                    <Lock className="mr-1 inline h-3.5 w-3.5" />
                    {canRetake
                      ? `This test is ${quizStatus(activeTest)}. It opens ${formatDateTime(activeTest.opensAt)} and closes ${formatDateTime(activeTest.closesAt)}.`
                      : 'You have used all allowed attempts for this test.'}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Results (staff) */}
      <Modal
        open={Boolean(resultsTest)}
        onClose={() => setResultsTestId(null)}
        title={resultsTest ? `${resultsTest.title} — results` : 'Results'}
        description={
          resultsTest
            ? `${resultsTest.subject} · ${resultsTest.className} · pass mark ${resultsTest.passMark}%`
            : undefined
        }
        wide
      >
        {resultsTest && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-xl border border-black/5 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Submitted</p>
                <p className="mt-1 font-display text-xl font-bold text-brand-ink">{resultsRows.length}</p>
              </div>
              <div className="rounded-xl border border-black/5 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Average</p>
                <p className="mt-1 font-display text-xl font-bold text-brand-ink">{resultsAverage}%</p>
              </div>
              <div className="rounded-xl border border-black/5 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Passed</p>
                <p className="mt-1 font-display text-xl font-bold text-brand-ink">{resultsPassed}</p>
              </div>
            </div>
            <div className="max-h-[360px] overflow-auto rounded-xl border border-black/5">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-3 py-2.5">Pos</th>
                    <th className="px-3 py-2.5">Student</th>
                    <th className="px-3 py-2.5">Best score</th>
                    <th className="px-3 py-2.5">Result</th>
                    <th className="px-3 py-2.5">Attempts</th>
                    <th className="px-3 py-2.5 text-right">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {resultsRows.map((row, index) => {
                    const percent = percentOf(row.best);
                    const passed = percent >= resultsTest.passMark;
                    return (
                      <tr key={row.student?.id ?? index} className="border-t border-black/5">
                        <td className="px-3 py-2.5 font-bold text-slate-400">{ordinal(index + 1)}</td>
                        <td className="px-3 py-2.5 font-semibold text-brand-ink">
                          {row.student ? fullName(row.student) : 'Unknown student'}
                        </td>
                        <td className="px-3 py-2.5 font-bold text-brand-ink">
                          {row.best.score}/{row.best.total} ({percent}%)
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge tone={passed ? 'emerald' : 'amber'}>
                            {passed ? 'Passed' : 'Below pass'}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{row.attempts.length}</td>
                        <td className="px-3 py-2.5 text-right text-slate-400">
                          {formatCountdown(row.best.timeSpentSeconds)}
                        </td>
                      </tr>
                    );
                  })}
                  {resultsRows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                        No student has submitted this CBT yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setResultsTestId(null)}
                className="btn-outline !py-2.5 text-[13px]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / edit CBT */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title={editingId ? 'Edit CBT' : 'Create a CBT'}
        description="Set the class, session, term, timing, attempt rules and questions. Students see it once published."
        wide
      >
        <form onSubmit={submitTest} className="space-y-4">
          {formError && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[12px] font-semibold text-rose-700">
              {formError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Test title" required className="sm:col-span-2">
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={fieldClass}
                placeholder="e.g. First Term Computer Science CBT"
              />
            </Field>
            <Field label="Subject" required>
              <input
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className={fieldClass}
                placeholder="e.g. Computer Science"
              />
            </Field>
            <Field label="Division" required>
              <input
                value={activeDivision === 'NURSERY_PRIMARY' ? 'Nursery & Primary' : 'International High School'}
                readOnly
                className={`${fieldClass} bg-slate-50 text-slate-500`}
              />
            </Field>
            <Field label="Class" required>
              <select
                value={form.className}
                onChange={(e) => setForm({ ...form, className: e.target.value })}
                className={fieldClass}
              >
                {CLASSES_BY_DIVISION[form.division].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Session" required>
              <select
                value={form.session}
                onChange={(e) => setForm({ ...form, session: e.target.value })}
                className={fieldClass}
              >
                {sessionOptions.map((session) => (
                  <option key={session} value={session}>
                    {session}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Term" required>
              <select
                value={form.term}
                onChange={(e) => setForm({ ...form, term: e.target.value })}
                className={fieldClass}
              >
                {TERM_OPTIONS.map((term) => (
                  <option key={term} value={term}>
                    {term}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Opens at" required>
              <input
                type="datetime-local"
                value={form.opensAt}
                onChange={(e) => setForm({ ...form, opensAt: e.target.value })}
                className={fieldClass}
              />
            </Field>
            <Field label="Closes at" required>
              <input
                type="datetime-local"
                value={form.closesAt}
                onChange={(e) => setForm({ ...form, closesAt: e.target.value })}
                className={fieldClass}
              />
            </Field>
            <Field label="Duration (minutes)" required>
              <input
                type="number"
                min={1}
                value={form.durationMinutes}
                onChange={(e) =>
                  setForm({ ...form, durationMinutes: Math.max(1, Number(e.target.value)) })
                }
                className={fieldClass}
              />
            </Field>
            <Field label="Pass mark (%)" required>
              <input
                type="number"
                min={0}
                max={100}
                value={form.passMark}
                onChange={(e) =>
                  setForm({ ...form, passMark: Math.max(0, Math.min(100, Number(e.target.value))) })
                }
                className={fieldClass}
              />
            </Field>
            <Field label="Attempts allowed" required>
              <input
                type="number"
                min={1}
                max={10}
                value={form.attemptsAllowed}
                onChange={(e) =>
                  setForm({ ...form, attemptsAllowed: Math.max(1, Number(e.target.value)) })
                }
                className={fieldClass}
              />
            </Field>
            <Field label="Status">
              <label className="flex items-center gap-2 rounded-xl border border-black/10 px-3 py-2.5 text-[12px] font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm({ ...form, published: e.target.checked })}
                  className="h-4 w-4 accent-brand-red"
                />
                Publish to students in this class
              </label>
            </Field>
            <Field label="Instructions for students" className="sm:col-span-2">
              <textarea
                rows={3}
                value={form.instructions}
                onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                className={fieldClass}
                placeholder="Shown to students before they start the test."
              />
            </Field>
          </div>

          <div className="grid gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
            <label className="flex items-center gap-2 text-[12px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={form.shuffleQuestions}
                onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })}
                className="h-4 w-4 accent-brand-red"
              />
              Shuffle questions
            </label>
            <label className="flex items-center gap-2 text-[12px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={form.shuffleOptions}
                onChange={(e) => setForm({ ...form, shuffleOptions: e.target.checked })}
                className="h-4 w-4 accent-brand-red"
              />
              Shuffle options
            </label>
            <label className="flex items-center gap-2 text-[12px] font-medium text-slate-600">
              <input
                type="checkbox"
                checked={form.showScoreImmediately}
                onChange={(e) =>
                  setForm({ ...form, showScoreImmediately: e.target.checked })
                }
                className="h-4 w-4 accent-brand-red"
              />
              Show score immediately
            </label>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-brand-ink">Questions</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Build questions one by one, or upload/paste multiple questions in bulk.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-brand-red/30 bg-white px-3 py-2 text-[11px] font-bold text-brand-red hover:bg-brand-red/5"
                >
                  <Download className="h-3.5 w-3.5" /> Download question template
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowBulk((value) => !value);
                    setBulkErrors([]);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
                >
                  <Upload className="h-3.5 w-3.5" />{' '}
                  {showBulk ? 'Hide bulk upload' : 'Upload / paste questions'}
                </button>
              </div>
            </div>

            {showBulk && (
              <div className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
                <p className="text-[11px] leading-5 text-slate-600">
                  One question per block, separated by a blank line. Use <strong>A.</strong>{' '}
                  <strong>B.</strong> … for options, <strong>Answer: B</strong> (or the answer text)
                  for the correct answer and optional <strong>Marks: 2</strong>. Questions without
                  options become fill-in-the-gap questions.
                </p>
                <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-[11px] leading-5 text-slate-500">
                  {CBT_BULK_SAMPLE}
                </pre>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red">
                    <Upload className="h-3.5 w-3.5" /> Choose .txt file
                    <input
                      type="file"
                      accept=".txt,.text,text/plain"
                      onChange={onBulkFile}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setBulkText(CBT_BULK_SAMPLE)}
                    className="rounded-lg border border-black/10 bg-white px-3 py-2 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
                  >
                    Load sample format
                  </button>
                  <button
                    type="button"
                    onClick={() => setBulkText('')}
                    className="rounded-lg px-3 py-2 text-[11px] font-bold text-slate-500 hover:text-brand-red"
                  >
                    Clear
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  className={fieldClass}
                  placeholder="Paste your questions here…"
                />
                {bulkErrors.length > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-[11px] leading-5 text-rose-700">
                    {bulkErrors.map((error) => (
                      <p key={error}>• {error}</p>
                    ))}
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={importBulkQuestions}
                    disabled={!bulkText.trim()}
                    className="btn-primary !py-2 text-[12px] disabled:opacity-50"
                  >
                    <FileQuestion className="h-3.5 w-3.5" /> Add questions
                  </button>
                </div>
              </div>
            )}

            <p className="mb-3 text-[11px] text-slate-400">
              Objective questions (multiple choice, true/false, fill in the gap, calculation) are
              marked automatically.
            </p>
            <QuestionBuilder questions={questions} onChange={setQuestions} />
          </div>

          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-outline !py-2.5 text-[13px]"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <FileQuestion className="h-4 w-4" /> {editingId ? 'Save changes' : 'Publish CBT'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
