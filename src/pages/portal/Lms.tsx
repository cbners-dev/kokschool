import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  CalendarClock,
  ClipboardList,
  ExternalLink,
  FileQuestion,
  FileText,
  GraduationCap,
  MonitorCheck,
  PlayCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  divisionName,
  fullName,
  useDataStore,
  type DivisionKey,
  type MaterialType,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { CbtWorkspace } from '@/pages/portal/Cbt';
import { canManage as canManageFeature } from '@/lib/access';
import { useActiveDivision } from '@/lib/division';
import { cn } from '@/lib/cn';
import { CLASSES_BY_DIVISION as classesByDivision } from '@/lib/classes';

const TYPES: MaterialType[] = ['Note', 'Video', 'Assignment', 'Quiz', 'Practice Test', 'CBT'];
/** CBTs are configured and taken through the CBT engine tab, not added as static materials. */
const MATERIAL_TYPES: MaterialType[] = TYPES.filter((t) => t !== 'CBT');

const typeMeta: Record<MaterialType, { icon: typeof BookOpen; tone: string }> = {
  Note: { icon: FileText, tone: 'bg-brand-gold/20 text-brand-gold-dark' },
  Video: { icon: PlayCircle, tone: 'bg-brand-red/10 text-brand-red' },
  Assignment: { icon: ClipboardList, tone: 'bg-sky-50 text-sky-600' },
  Quiz: { icon: FileQuestion, tone: 'bg-violet-50 text-violet-600' },
  'Practice Test': { icon: GraduationCap, tone: 'bg-emerald-50 text-emerald-600' },
  CBT: { icon: MonitorCheck, tone: 'bg-indigo-50 text-indigo-600' },
};

const emptyMaterial = {
  title: '',
  description: '',
  type: 'Note' as MaterialType,
  subject: '',
  className: 'Primary 1',
  division: 'NURSERY_PRIMARY' as DivisionKey,
  dueDate: '',
  link: '',
};

export default function PortalLms() {
  const user = useAuthStore((s) => s.user);
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const { students, materials, addMaterial, removeMaterial } = useDataStore();
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('type');
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'All' | MaterialType>(() =>
    requestedType && (TYPES as string[]).includes(requestedType)
      ? (requestedType as MaterialType)
      : 'All',
  );
  const [className, setClassName] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptyMaterial);
  const cbtView = type === 'CBT';

  useEffect(() => {
    if (requestedType && (TYPES as string[]).includes(requestedType)) {
      setType(requestedType as MaterialType);
    } else {
      setType('All');
    }
  }, [requestedType]);

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canManage = canManageFeature(user?.role, 'lms');

  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily)
      return students.filter(
        (s) => (user.linkedStudentIds ?? []).includes(s.id) && (!canSwitch || s.division === activeDivision),
      );
    return students.filter((s) => s.division === activeDivision);
  }, [students, user, isFamily, activeDivision, canSwitch]);

  const classes = useMemo(
    () => [...new Set(scopedStudents.map((s) => s.className))].sort(),
    [scopedStudents],
  );

  const scopedMaterials = useMemo(() => {
    if (!user) return [];
    if (isFamily) {
      const classSet = new Set(scopedStudents.map((s) => s.className));
      return materials.filter((m) => classSet.has(m.className) && (!canSwitch || m.division === activeDivision));
    }
    return materials.filter((m) => m.division === activeDivision);
  }, [materials, user, isFamily, scopedStudents, activeDivision, canSwitch]);

  const visible = scopedMaterials
    .filter((m) => (className === 'ALL' ? true : m.className === className))
    .filter((m) => (type === 'All' ? true : m.type === type))
    .filter((m) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${m.title} ${m.subject} ${m.className} ${m.author} ${m.description}`.toLowerCase().includes(q);
    })
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.subject.trim() || !form.description.trim()) return;
    addMaterial({ ...form, division: activeDivision, author: user?.name ?? 'Academic Office' });
    setShowAdd(false);
    setForm({ ...emptyMaterial, division: activeDivision, className: classesByDivision[activeDivision][0] });
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-brand-ink">
            {cbtView && <MonitorCheck className="h-6 w-6 text-indigo-600" />} Learning management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {cbtView
              ? isFamily
                ? `Timed computer-based tests scheduled for ${scopedStudents.map(fullName).join(', ') || 'your class'}.`
                : 'Set up CBT questions, timing, attempts and grading rules for each class.'
              : isFamily
                ? `Notes, videos, assignments, quizzes and practice tests for ${scopedStudents.map(fullName).join(', ') || 'your class'}.`
                : 'Class materials, assignments and assessments published by your teaching staff.'}
          </p>
        </div>
        {canManage && !cbtView && (
          <button type="button" className="btn-primary !py-2.5 text-[13px]" onClick={() => { setForm({ ...emptyMaterial, division: activeDivision, className: classesByDivision[activeDivision][0] }); setShowAdd(true); }}>
            <Plus className="h-4 w-4" /> Add material
          </button>
        )}
      </div>

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4">
          {!cbtView && (
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search title, subject or class"
                  className={`${fieldClass} pl-10`}
                />
              </div>
              <select value={className} onChange={(e) => setClassName(e.target.value)} className={`${fieldClass} sm:w-52`}>
                <option value="ALL">All classes</option>
                {classes.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          )}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {(['All', ...TYPES] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={cn(
                  'shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                  type === t
                    ? 'border-brand-red bg-brand-red text-white'
                    : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red',
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {cbtView && (
          <div className="bg-slate-50/40 p-4 sm:p-5">
            <CbtWorkspace />
          </div>
        )}

        {!cbtView && (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((m) => {
            const meta = typeMeta[m.type];
            const Icon = meta.icon;
            return (
              <article key={m.id} className="flex flex-col rounded-xl border border-black/5 p-4 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', meta.tone)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={m.type === 'Assignment' ? 'sky' : m.type === 'Quiz' ? 'slate' : 'gold'}>{m.type}</Badge>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => removeMaterial(m.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-brand-red/5 hover:text-brand-red"
                        aria-label={`Remove ${m.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <h3 className="mt-3 text-sm font-bold leading-5 text-brand-ink">{m.title}</h3>
                <p className="mt-1.5 line-clamp-3 text-[11px] leading-5 text-slate-500">{m.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{m.subject}</span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{m.className}</span>
                  <span className="rounded-md bg-brand-cream px-2 py-0.5 text-[10px] font-semibold text-brand-gold-dark">
                    {divisionName(m.division)}
                  </span>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-black/5 pt-3">
                  <span className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    {m.dueDate ? (
                      <>
                        <CalendarClock className="h-3 w-3" /> Due {new Date(m.dueDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      </>
                    ) : (
                      <>Posted {new Date(m.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</>
                    )}
                  </span>
                  {m.link ? (
                    <a
                      href={m.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-ink px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-brand-slate"
                    >
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-400">{m.author}</span>
                  )}
                </div>
              </article>
            );
          })}
          {visible.length === 0 && (
            <div className="col-span-full">
              <EmptyState
                icon="BookOpen"
                title="Nothing published yet"
                description="Learning materials assigned to your class will appear here."
              />
            </div>
          )}
          </div>
        )}
      </Panel>

      {!cbtView && (
        <div className="rounded-2xl border border-brand-gold/40 bg-brand-cream p-5">
          <h2 className="text-sm font-bold text-brand-ink">How Learning works</h2>
          <p className="mt-1.5 text-[13px] leading-6 text-slate-600">
            Teachers publish notes, videos, assignments, quizzes and practice tests to a class, and set up
            computer-based tests with timing and automatic marking under the CBT tab. Students and parents see only the
            materials and tests for their class. Submissions and grading connect to the same student record used by
            results and attendance, so progress is visible in one place.
          </p>
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add learning material" description="Publish a resource to a class." wide>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" required>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} />
          </Field>
          <Field label="Description" required>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={fieldClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" required>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as MaterialType })} className={fieldClass}>
                {MATERIAL_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Subject" required>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Division" required>
              <input value={divisionName(activeDivision)} readOnly className={`${fieldClass} bg-slate-50 text-slate-500`} />
            </Field>
            <Field label="Class" required>
              <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} className={fieldClass}>
                {classesByDivision[form.division].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Due date">
              <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Resource link" hint="Optional link to a video, document or quiz.">
              <input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} className={fieldClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <BookOpen className="h-4 w-4" /> Publish material
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
