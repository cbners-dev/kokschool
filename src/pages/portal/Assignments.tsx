import { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  FileUp,
  GraduationCap,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  fullName,
  getTeacherAssignment,
  teacherClassNames,
  useDataStore,
  type Assignment,
  type DivisionKey,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { QuestionBuilder, QuestionPlayer } from '@/components/portal/Learning';
import { blankQuestion } from '@/lib/questions';
import { CLASSES_BY_DIVISION, daysUntil, formatDate, formatDateTime } from '@/lib/engagement';
import { cn } from '@/lib/cn';

const DRAFT_PREFIX = 'kok:assignment-draft:';
const draftKeyFor = (studentId: string, assignmentId: string) =>
  `${DRAFT_PREFIX}${studentId}:${assignmentId}`;

const readDraft = (studentId: string, assignmentId: string) => {
  try {
    const raw = localStorage.getItem(draftKeyFor(studentId, assignmentId));
    return raw ? (JSON.parse(raw) as { answers?: Record<string, string>; fileName?: string }) : null;
  } catch {
    return null;
  }
};

const clearDraft = (studentId: string, assignmentId: string) => {
  try {
    localStorage.removeItem(draftKeyFor(studentId, assignmentId));
  } catch {
    /* storage may be unavailable in private mode */
  }
};

const emptyForm = {
  title: '',
  instructions: '',
  subject: '',
  division: 'HIGH_SCHOOL' as DivisionKey,
  className: 'SSS 2',
  dueDate: '',
  points: 10,
  allowFileUpload: true,
};

export default function PortalAssignments() {
  const user = useAuthStore((s) => s.user);
  const {
    students,
    assignments,
    submissions,
    addAssignment,
    removeAssignment,
    submitAssignment,
    gradeSubmission,
    pointEntries,
    awardBadge,
    teacherAssignments,
  } = useDataStore();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Submitted' | 'Graded' | 'Overdue'>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [questions, setQuestions] = useState([blankQuestion('Multiple choice')]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState('');
  const [grades, setGrades] = useState<Record<string, { score: string; feedback: string }>>({});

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

  const scopedAssignments = useMemo(() => {
    if (!user) return [];
    if (isFamily) return assignments.filter((a) => classSet.has(a.className));
    return assignments.filter((a) => {
      if (!canAccessDivision(user.division, a.division)) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(a.className);
      return true;
    });
  }, [assignments, user, isFamily, classSet, myClasses]);

  const classes = useMemo(
    () => [...new Set(scopedStudents.map((s) => s.className))].sort(),
    [scopedStudents],
  );

  const submissionFor = (assignmentId: string, studentId?: string) =>
    submissions.find(
      (s) => s.assignmentId === assignmentId && s.studentId === (studentId ?? activeStudent?.id),
    );

  const visible = scopedAssignments
    .filter((a) => (classFilter === 'ALL' ? true : a.className === classFilter))
    .filter((a) => {
      if (!isFamily || statusFilter === 'All') return true;
      const submission = submissionFor(a.id);
      if (statusFilter === 'Submitted') return Boolean(submission);
      if (statusFilter === 'Graded') return Boolean(submission?.score !== undefined);
      if (statusFilter === 'Overdue') return !submission && daysUntil(a.dueDate) < 0;
      if (statusFilter === 'Pending') return !submission && daysUntil(a.dueDate) >= 0;
      return true;
    })
    .filter((a) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${a.title} ${a.subject} ${a.className} ${a.teacher}`.toLowerCase().includes(q);
    })
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));

  const active = scopedAssignments.find((a) => a.id === activeId) ?? null;
  const activeSubmission = active ? submissionFor(active.id) : undefined;
  const draftKey =
    active && activeStudent && !activeSubmission
      ? draftKeyFor(activeStudent.id, active.id)
      : null;

  useEffect(() => {
    if (!draftKey) return;
    const hasContent =
      Object.values(answers).some((value) => value?.trim()) || Boolean(fileName);
    if (!hasContent) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ answers, fileName }));
    } catch {
      /* storage may be unavailable in private mode */
    }
  }, [draftKey, answers, fileName]);
  const submittedCount = active
    ? submissions.filter((s) => s.assignmentId === active.id).length
    : 0;
  const classCount = active ? students.filter((s) => s.className === active.className).length : 0;

  const pendingForFamily = scopedAssignments.filter(
    (a) => !submissionFor(a.id) && daysUntil(a.dueDate) >= 0,
  ).length;
  const gradedForFamily = submissions.filter(
    (s) => s.studentId === activeStudent?.id && s.score !== undefined,
  ).length;
  const averageForFamily = (() => {
    const scored = submissions.filter(
      (s) => s.studentId === activeStudent?.id && s.score !== undefined,
    );
    if (!scored.length) return 0;
    const assignmentPoints = scored.map(
      (s) => assignments.find((a) => a.id === s.assignmentId)?.points ?? 10,
    );
    const totalPossible = assignmentPoints.reduce((n, p) => n + p, 0);
    return totalPossible
      ? Math.round((scored.reduce((n, s) => n + (s.score ?? 0), 0) / totalPossible) * 100)
      : 0;
  })();

  const pendingGrading = submissions.filter((s) => s.score === undefined).length;

  const resetForm = () => {
    setForm(emptyForm);
    setQuestions([blankQuestion('Multiple choice')]);
  };

  const createAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.subject.trim() || !form.dueDate) return;
    const cleanQuestions = questions.filter((q) => q.prompt.trim());
    addAssignment({
      title: form.title,
      instructions: form.instructions,
      subject: form.subject,
      division: form.division,
      className: form.className,
      teacher: user?.name ?? 'Subject teacher',
      dueDate: form.dueDate,
      points: form.points,
      allowFileUpload: form.allowFileUpload,
      questions: cleanQuestions,
    });
    setShowAdd(false);
    resetForm();
  };

  const submit = () => {
    if (!active || !activeStudent) return;
    const result = submitAssignment({
      assignmentId: active.id,
      studentId: activeStudent.id,
      answers,
      fileName: fileName || undefined,
    });
    if (result) {
      if (activeStudent) clearDraft(activeStudent.id, active.id);
      setAnswers({});
      setFileName('');
      if (active.points >= 10) {
        awardBadge(activeStudent.id, 'badge-assignment', `Completed ${active.title}`);
      }
    }
  };

  const openAssignment = (assignment: Assignment) => {
    setActiveId(assignment.id);
    const submission = submissionFor(assignment.id);
    const draft = !submission && activeStudent ? readDraft(activeStudent.id, assignment.id) : null;
    setAnswers(submission?.answers ?? draft?.answers ?? {});
    setFileName(submission?.fileName ?? draft?.fileName ?? '');
    setGrades({});
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Daily class assignments</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isFamily
              ? 'Daily work set by teachers, with submission, scores and feedback in one place.'
              : 'Publish daily work to a class, mark submissions and give feedback.'}
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={() => setShowAdd(true)} className="btn-primary !py-2.5 text-[13px]">
            <Plus className="h-4 w-4" /> New assignment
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
              {fullName(student)} Â· {student.className}
            </button>
          ))}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isFamily ? (
          <>
            <Summary label="Pending" value={pendingForFamily} hint="Due now or later" tone="gold" />
            <Summary label="Submitted" value={submissions.filter((s) => s.studentId === activeStudent?.id).length} hint="Assignments handed in" tone="emerald" />
            <Summary label="Graded" value={gradedForFamily} hint="With teacher feedback" tone="sky" />
            <Summary label="Average score" value={`${averageForFamily}%`} hint="Across graded work" tone="red" />
          </>
        ) : (
          <>
            <Summary label="Assignments" value={scopedAssignments.length} hint="In your division" tone="gold" />
            <Summary label="Submissions" value={submissions.length} hint="Across all classes" tone="emerald" />
            <Summary label="Awaiting marking" value={pendingGrading} hint="Teacher action needed" tone="red" />
            <Summary label="Points awarded" value={pointEntries.filter((p) => p.category === 'Assignment').length * 10} hint="For completed work" tone="ink" />
          </>
        )}
      </section>

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search assignment, subject or class"
                className={`${fieldClass} pl-10`}
              />
            </div>
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={`${fieldClass} sm:w-48`}>
              <option value="ALL">All classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          {isFamily && (
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {(['All', 'Pending', 'Submitted', 'Graded', 'Overdue'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                    statusFilter === status
                      ? 'border-brand-red bg-brand-red text-white'
                      : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red',
                  )}
                >
                  {status}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((assignment) => {
            const submission = submissionFor(assignment.id);
            const due = daysUntil(assignment.dueDate);
            const overdue = !submission && due < 0;
            const submittedCount = submissions.filter((x) => x.assignmentId === assignment.id).length;
            const classCount = students.filter((x) => x.className === assignment.className).length;
            return (
              <button
                key={assignment.id}
                type="button"
                onClick={() => openAssignment(assignment)}
                className="flex h-full w-full flex-col gap-3 rounded-2xl border border-black/5 bg-white p-4 text-left shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gold/20 text-brand-gold-dark">
                    <ClipboardList className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-brand-ink">{assignment.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {assignment.subject} Â· {assignment.className} Â· {assignment.teacher}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={overdue ? 'rose' : due <= 1 && !submission ? 'amber' : 'slate'}>
                    <CalendarClock className="h-3 w-3" /> {formatDate(assignment.dueDate)}
                  </Badge>
                  <Badge tone="gold">{assignment.points} points</Badge>
                  {assignment.allowFileUpload && <Badge tone="sky">File upload</Badge>}
                  {submission && <Badge tone={submission.score !== undefined ? 'emerald' : 'amber'}>{submission.score !== undefined ? `Scored ${submission.score}/${assignment.points}` : 'Submitted'}</Badge>}
                  {overdue && <Badge tone="rose">Overdue</Badge>}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-black/5 pt-3">
                  <p className="text-[11px] text-slate-400">{assignment.questions.length} question{assignment.questions.length === 1 ? '' : 's'}</p>
                  {canManage ? (
                    <p className="text-[11px] font-semibold text-brand-ink">{submittedCount}/{classCount} <span className="font-normal text-slate-400">submitted</span></p>
                  ) : (
                    <p className="text-[11px] font-semibold text-brand-red">Open</p>
                  )}
                </div>
              </button>
            );
          })}
          {visible.length === 0 && (
            <div className="col-span-full p-2">
              <EmptyState
                icon="ClipboardList"
                title="No assignments here"
                description={isFamily ? 'New work from your teachers will appear automatically.' : 'Publish the first daily assignment for a class.'}
              />
            </div>
          )}
        </div>
      </Panel>

      {/* Assignment detail / submission / grading */}
      <Modal
        open={Boolean(active)}
        onClose={() => setActiveId(null)}
        title={active?.title ?? ''}
        description={active ? `${active.subject} Â· ${active.className} Â· Due ${formatDate(active.dueDate)}` : undefined}
        wide
      >
        {active && (
          <div className="space-y-5">
            <div className="rounded-xl bg-brand-cream p-4">
              <p className="text-[12px] leading-6 text-slate-600">{active.instructions}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="gold">{active.points} points</Badge>
                <Badge tone="slate">Published {formatDate(active.publishedAt)}</Badge>
                <Badge tone="sky">{active.questions.length} questions</Badge>
                {active.allowFileUpload && <Badge tone="emerald">Document upload allowed</Badge>}
              </div>
            </div>

            {isFamily ? (
              <>
                {activeSubmission ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <p className="flex items-center gap-2 text-[12px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" /> Submitted {formatDateTime(activeSubmission.submittedAt)}
                      </p>
                      {activeSubmission.score !== undefined ? (
                        <Badge tone="emerald">Score: {activeSubmission.score}/{active.points}</Badge>
                      ) : (
                        <Badge tone="amber">Awaiting marking</Badge>
                      )}
                    </div>
                    {activeSubmission.feedback && (
                      <div className="rounded-xl border border-black/5 bg-slate-50 p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Teacher feedback</p>
                        <p className="mt-1 text-[12px] leading-6 text-slate-600">{activeSubmission.feedback}</p>
                      </div>
                    )}
                    {activeSubmission.fileName && (
                      <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                        <FileUp className="h-3.5 w-3.5" /> Attached: {activeSubmission.fileName}
                      </p>
                    )}
                    <QuestionPlayer
                      questions={active.questions}
                      answers={activeSubmission.answers}
                      onChange={() => undefined}
                      readOnly
                      revealAnswers={activeSubmission.score !== undefined}
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    {daysUntil(active.dueDate) < 0 && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[12px] text-rose-700">
                        This assignment is past its deadline. You can still submit, but your teacher will see the late submission time.
                      </p>
                    )}
                    <QuestionPlayer questions={active.questions} answers={answers} onChange={setAnswers} />
                    {active.allowFileUpload && (
                      <Field label="Attach a document or photograph" hint="Choose a file from this device. In the live app this uploads securely to storage.">
                        <input
                          type="file"
                          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? '')}
                          className="block w-full rounded-xl border border-black/10 bg-white p-2 text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-ink file:px-3 file:py-2 file:text-[11px] file:font-bold file:text-white"
                        />
                      </Field>
                    )}
                    {draftKey &&
                      (Object.values(answers).some((value) => value?.trim()) || fileName) && (
                        <p className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Draft saved on this device â€” you can close and
                          finish later, even with limited connectivity.
                        </p>
                      )}
                    <div className="flex justify-end border-t border-black/5 pt-4">
                      <button type="button" onClick={submit} className="btn-primary !py-2.5 text-[13px]">
                        <CheckCircle2 className="h-4 w-4" /> Submit assignment
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/5 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-[12px] text-slate-600">
                    <Users className="h-4 w-4 text-slate-400" /> {submittedCount} of {classCount} students submitted
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      removeAssignment(active.id);
                      setActiveId(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-red hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete assignment
                  </button>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-brand-ink">Submissions</h3>
                  {submissions.filter((s) => s.assignmentId === active.id).map((submission) => {
                    const student = students.find((s) => s.id === submission.studentId);
                    if (!student) return null;
                    const grade = grades[submission.id] ?? {
                      score: submission.score !== undefined ? String(submission.score) : '',
                      feedback: submission.feedback ?? '',
                    };
                    return (
                      <div key={submission.id} className="rounded-xl border border-black/10 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[12px] font-bold text-brand-ink">{fullName(student)}</p>
                            <p className="text-[10px] text-slate-400">
                              {student.className} Â· Submitted {formatDateTime(submission.submittedAt)}
                            </p>
                          </div>
                          <Badge tone={submission.score !== undefined ? 'emerald' : 'amber'}>
                            {submission.score !== undefined ? `${submission.score}/${active.points}` : 'Ungraded'}
                          </Badge>
                        </div>
                        {submission.fileName && (
                          <p className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
                            <FileUp className="h-3.5 w-3.5" /> {submission.fileName}
                          </p>
                        )}
                        <details className="mt-3">
                          <summary className="cursor-pointer text-[11px] font-bold text-brand-red">View answers</summary>
                          <div className="mt-2">
                            <QuestionPlayer questions={active.questions} answers={submission.answers} onChange={() => undefined} readOnly />
                          </div>
                        </details>
                        <div className="mt-3 grid gap-2 sm:grid-cols-[110px_1fr_auto]">
                          <input
                            type="number"
                            min={0}
                            max={active.points}
                            value={grade.score}
                            onChange={(e) =>
                              setGrades({
                                ...grades,
                                [submission.id]: { ...grade, score: e.target.value },
                              })
                            }
                            placeholder={`/ ${active.points}`}
                            className={fieldClass}
                          />
                          <input
                            value={grade.feedback}
                            onChange={(e) =>
                              setGrades({
                                ...grades,
                                [submission.id]: { ...grade, feedback: e.target.value },
                              })
                            }
                            placeholder="Feedback and corrections"
                            className={fieldClass}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const score = Math.max(0, Math.min(active.points, Number(grade.score) || 0));
                              gradeSubmission(submission.id, score, grade.feedback);
                            }}
                            className="btn-dark !px-4 !py-2.5 text-[12px]"
                          >
                            Save mark
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {submittedCount === 0 && (
                    <EmptyState
                      icon="GraduationCap"
                      title="No submissions yet"
                      description="Students in this class will see the assignment as soon as they sign in."
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create assignment */}
      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="Publish a daily assignment"
        description="It will appear immediately on every student dashboard in the selected class."
        wide
      >
        <form onSubmit={createAssignment} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required className="sm:col-span-2">
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Subject" required>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={fieldClass} placeholder="e.g. Mathematics" />
            </Field>
            <Field label="Due date" required>
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={fieldClass} />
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
            <Field label="Points">
              <input type="number" min={1} value={form.points} onChange={(e) => setForm({ ...form, points: Math.max(1, Number(e.target.value)) })} className={fieldClass} />
            </Field>
            <Field label="Allow document upload">
              <select value={form.allowFileUpload ? 'Yes' : 'No'} onChange={(e) => setForm({ ...form, allowFileUpload: e.target.value === 'Yes' })} className={fieldClass}>
                <option>Yes</option>
                <option>No</option>
              </select>
            </Field>
            <Field label="Instructions" required className="sm:col-span-2">
              <textarea rows={3} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} className={fieldClass} />
            </Field>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-brand-ink">Questions</p>
            <QuestionBuilder questions={questions} onChange={setQuestions} />
          </div>

          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <ClipboardList className="h-4 w-4" /> Publish assignment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Summary({
  label,
  value,
  hint,
  tone,
}: {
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
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', toneClass)}>
          <GraduationCap className="h-5 w-5" />
        </span>
      </div>
    </div>
  );
}

