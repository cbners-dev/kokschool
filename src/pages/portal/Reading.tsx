import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  Link2,
  Plus,
  Search,
  Trash2,
  Trophy,
  Video,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  fullName,
  useDataStore,
  type DivisionKey,
  type ReadingCategory,
  type ReadingResource,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { QuestionBuilder, QuestionPlayer } from '@/components/portal/Learning';
import { blankQuestion } from '@/lib/questions';
import { formatDate } from '@/lib/engagement';
import { cn } from '@/lib/cn';

const categories: ReadingCategory[] = [
  'African folktale',
  'Educational story',
  'Moral instruction',
  'Science & discovery',
  'General knowledge',
  'Christian literature',
  'Comprehension',
];

const emptyForm = {
  title: '',
  author: '',
  category: 'African folktale' as ReadingCategory,
  division: 'NURSERY_PRIMARY' as DivisionKey,
  format: 'Text' as ReadingResource['format'],
  summary: '',
  content: '',
  link: '',
  points: 10,
  weekend: true,
};

const formatIcon = {
  Text: FileText,
  PDF: FileText,
  Audio: Headphones,
  Video: Video,
};

export default function PortalReading() {
  const user = useAuthStore((s) => s.user);
  const {
    students,
    readingResources,
    readingSubmissions,
    addReadingResource,
    removeReadingResource,
    submitReadingChallenge,
    awardBadge,
    engagementSettings,
  } = useDataStore();

  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | ReadingCategory>('All');
  const [weekendOnly, setWeekendOnly] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [questions, setQuestions] = useState([blankQuestion('Multiple choice')]);

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canManage =
    user?.role === 'LIBRARIAN' ||
    user?.role === 'TEACHER' ||
    user?.role === 'ADMIN' ||
    user?.role === 'SUPER_ADMIN';

  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => canAccessDivision(user.division, s.division));
  }, [students, user, isFamily]);

  const activeStudent = isFamily
    ? scopedStudents.find((s) => s.id === familyStudentId) ?? scopedStudents[0] ?? null
    : null;

  const divisionSet = useMemo(
    () => new Set(scopedStudents.map((s) => s.division)),
    [scopedStudents],
  );

  const scopedResources = useMemo(() => {
    if (!user) return [];
    if (isFamily) return readingResources.filter((resource) => divisionSet.has(resource.division));
    return readingResources.filter((resource) => canAccessDivision(user.division, resource.division));
  }, [readingResources, user, isFamily, divisionSet]);

  const visible = scopedResources
    .filter((resource) => (category === 'All' ? true : resource.category === category))
    .filter((resource) => (weekendOnly ? resource.weekend : true))
    .filter((resource) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${resource.title} ${resource.author} ${resource.summary} ${resource.category}`.toLowerCase().includes(q);
    });

  const active = scopedResources.find((resource) => resource.id === activeId) ?? null;
  const activeSubmission = active && activeStudent
    ? readingSubmissions.find((submission) => submission.resourceId === active.id && submission.studentId === activeStudent.id)
    : undefined;

  const mySubmissions = activeStudent
    ? readingSubmissions.filter((submission) => submission.studentId === activeStudent.id)
    : [];
  const myPoints = mySubmissions.reduce((sum, submission) => sum + submission.score, 0);

  const submitChallenge = () => {
    if (!active || !activeStudent) return;
    const submission = submitReadingChallenge({
      resourceId: active.id,
      studentId: activeStudent.id,
      answers,
    });
    if (submission) {
      setAnswers({});
      awardBadge(activeStudent.id, 'badge-reading', `Completed reading challenge: ${active.title}`);
    }
  };

  const openResource = (resource: ReadingResource) => {
    setActiveId(resource.id);
    const submission = activeStudent
      ? readingSubmissions.find((item) => item.resourceId === resource.id && item.studentId === activeStudent.id)
      : undefined;
    setAnswers(submission?.answers ?? {});
  };

  const createResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim() || !form.summary.trim()) return;
    addReadingResource({
      title: form.title,
      author: form.author || 'King of Kings Digital Library',
      category: form.category,
      division: form.division,
      format: form.format,
      summary: form.summary,
      content: form.content,
      link: form.link || undefined,
      points: form.points,
      weekend: form.weekend,
      questions: questions.filter((question) => question.prompt.trim()),
    });
    setShowAdd(false);
    setForm(emptyForm);
    setQuestions([blankQuestion('Multiple choice')]);
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">King of Kings digital library & reading club</h1>
          <p className="mt-1 text-sm text-slate-500">
            Weekend and holiday reading, comprehension challenges and approved digital books. {engagementSettings.readingClub}.
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={() => setShowAdd(true)} className="btn-primary !py-2.5 text-[13px]">
            <Plus className="h-4 w-4" /> Publish reading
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

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary icon={<BookOpen className="h-5 w-5" />} label="Reading resources" value={scopedResources.length} hint="Approved for your level" tone="gold" />
        <Summary icon={<Clock className="h-5 w-5" />} label="Weekend picks" value={scopedResources.filter((r) => r.weekend).length} hint="Reading club material" tone="sky" />
        <Summary icon={<CheckCircle2 className="h-5 w-5" />} label={isFamily ? 'Challenges completed' : 'Submissions'} value={isFamily ? mySubmissions.length : readingSubmissions.length} hint="With comprehension answers" tone="emerald" />
        <Summary icon={<Trophy className="h-5 w-5" />} label={isFamily ? 'Reading score' : 'Active readers'} value={isFamily ? myPoints : new Set(readingSubmissions.map((s) => s.studentId)).size} hint={isFamily ? 'Questions answered correctly' : 'Students participating'} tone="red" />
      </section>

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search stories, subjects or authors" className={`${fieldClass} pl-10`} />
            </div>
            <label className="flex items-center gap-2 rounded-xl border border-black/10 px-3 text-[11px] font-semibold text-slate-600">
              <input type="checkbox" checked={weekendOnly} onChange={(e) => setWeekendOnly(e.target.checked)} className="h-3.5 w-3.5 accent-brand-red" />
              Weekend / holiday only
            </label>
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {(['All', ...categories] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                  category === item
                    ? 'border-brand-red bg-brand-red text-white'
                    : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red',
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((resource) => {
            const Icon = formatIcon[resource.format];
            const submission = activeStudent
              ? readingSubmissions.find((item) => item.resourceId === resource.id && item.studentId === activeStudent.id)
              : undefined;
            return (
              <button
                key={resource.id}
                type="button"
                onClick={() => openResource(resource)}
                className="flex flex-col rounded-xl border border-black/5 p-4 text-left transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gold/20 text-brand-gold-dark">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {resource.weekend && <Badge tone="emerald">Weekend</Badge>}
                    <Badge tone="sky">{resource.format}</Badge>
                  </div>
                </div>
                <h3 className="mt-3 text-sm font-bold leading-5 text-brand-ink">{resource.title}</h3>
                <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-400">{resource.author}</p>
                <p className="mt-2 line-clamp-3 text-[11px] leading-5 text-slate-500">{resource.summary}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3">
                  <span className="text-[10px] font-semibold text-slate-400">{resource.points} points</span>
                  {submission ? (
                    <Badge tone="emerald">{submission.score}/{submission.total} correct</Badge>
                  ) : (
                    <span className="text-[10px] font-bold text-brand-red">Read & answer →</span>
                  )}
                </div>
              </button>
            );
          })}
          {visible.length === 0 && (
            <div className="col-span-full">
              <EmptyState icon="BookOpen" title="No reading material here yet" description="The digital library will publish weekend stories, comprehension passages and approved books here." />
            </div>
          )}
        </div>
      </Panel>

      {!isFamily && (
        <Panel title="Reading participation" description="Track reading challenge completion across the school." bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Reading resource</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Completed</th>
                </tr>
              </thead>
              <tbody>
                {readingSubmissions
                  .filter((submission) => scopedStudents.some((student) => student.id === submission.studentId))
                  .map((submission) => {
                    const student = students.find((s) => s.id === submission.studentId);
                    const resource = readingResources.find((r) => r.id === submission.resourceId);
                    if (!student) return null;
                    return (
                      <tr key={submission.id} className="border-t border-black/5">
                        <td className="px-4 py-3 font-semibold text-brand-ink">{fullName(student)}</td>
                        <td className="px-4 py-3 text-slate-500">{student.className}</td>
                        <td className="px-4 py-3 text-slate-500">{resource?.title ?? 'Reading resource'}</td>
                        <td className="px-4 py-3"><Badge tone="emerald">{submission.score}/{submission.total}</Badge></td>
                        <td className="px-4 py-3 text-slate-400">{formatDate(submission.submittedAt)}</td>
                      </tr>
                    );
                  })}
                {readingSubmissions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">No reading challenges completed yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Modal open={Boolean(active)} onClose={() => setActiveId(null)} title={active?.title ?? ''} description={active ? `${active.author} · ${active.category} · ${active.points} points` : undefined} wide>
        {active && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="gold">{active.category}</Badge>
              <Badge tone="sky">{active.format}</Badge>
              {active.weekend && <Badge tone="emerald">Weekend / holiday</Badge>}
            </div>
            {active.link && (
              <a href={active.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-red hover:underline">
                <Link2 className="h-3.5 w-3.5" /> Open the approved external resource
              </a>
            )}
            <div className="max-h-[320px] overflow-y-auto rounded-xl border border-black/5 bg-brand-cream/50 p-4 text-[12px] leading-7 text-slate-700">
              <p className="whitespace-pre-line">{active.content}</p>
            </div>

            {active.questions.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold text-brand-ink">Comprehension challenge</p>
                {activeSubmission ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                      <p className="flex items-center gap-2 text-[12px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" /> Challenge completed {formatDate(activeSubmission.submittedAt)}
                      </p>
                      <Badge tone="emerald">{activeSubmission.score}/{activeSubmission.total}</Badge>
                    </div>
                    <QuestionPlayer questions={active.questions} answers={activeSubmission.answers} onChange={() => undefined} readOnly revealAnswers />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <QuestionPlayer questions={active.questions} answers={answers} onChange={setAnswers} />
                    <div className="flex justify-end">
                      <button type="button" onClick={submitChallenge} className="btn-primary !py-2.5 text-[13px]">
                        <CheckCircle2 className="h-4 w-4" /> Submit reading challenge
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {canManage && (
              <div className="flex justify-end border-t border-black/5 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    removeReadingResource(active.id);
                    setActiveId(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-red hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove from library
                </button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Publish a reading resource" description="Add an approved story, article or comprehension passage to the digital library." wide>
        <form onSubmit={createResource} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Author / source">
              <input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Category" required>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as ReadingCategory })} className={fieldClass}>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="Division" required>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value as DivisionKey })} className={fieldClass}>
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">International High School</option>
              </select>
            </Field>
            <Field label="Format" required>
              <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value as ReadingResource['format'] })} className={fieldClass}>
                <option>Text</option>
                <option>PDF</option>
                <option>Audio</option>
                <option>Video</option>
              </select>
            </Field>
            <Field label="Points">
              <input type="number" min={1} value={form.points} onChange={(e) => setForm({ ...form, points: Math.max(1, Number(e.target.value)) })} className={fieldClass} />
            </Field>
            <Field label="Weekend / holiday reading">
              <select value={form.weekend ? 'Yes' : 'No'} onChange={(e) => setForm({ ...form, weekend: e.target.value === 'Yes' })} className={fieldClass}>
                <option>Yes</option>
                <option>No</option>
              </select>
            </Field>
            <Field label="Approved link" hint="Optional PDF, audio or video link.">
              <input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Summary" required className="sm:col-span-2">
              <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Reading content" required className="sm:col-span-2">
              <textarea rows={7} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className={fieldClass} placeholder="Paste the story or article text here. Line breaks are preserved." />
            </Field>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold text-brand-ink">Comprehension questions</p>
            <QuestionBuilder questions={questions} onChange={setQuestions} />
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <BookOpen className="h-4 w-4" /> Publish to library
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
