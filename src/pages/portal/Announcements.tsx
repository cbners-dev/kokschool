import { useMemo, useState } from 'react';
import { Info, Megaphone, Plus, Trash2 } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  getTeacherAssignment,
  teacherClassNames,
  useDataStore,
  type Announcement,
  type AnnouncementCategory,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { DIVISION_LABELS } from '@/store/useAuthStore';
import { CLASSES_BY_DIVISION } from '@/lib/engagement';
import { isAdminRole } from '@/lib/access';
import { divisionMatches, useActiveDivision } from '@/lib/division';

const categories: AnnouncementCategory[] = [
  'General notice',
  'Examination timetable',
  'School event',
  'Resumption',
  'Holiday',
  'Competition',
  'Excursion',
  'Academic achievement',
];

const teacherAudiences: Announcement['audience'][] = ['Everyone', 'Parents', 'Students'];
const allAudiences: Announcement['audience'][] = ['Everyone', 'Parents', 'Students', 'Staff'];

const empty = {
  title: '',
  body: '',
  audience: 'Everyone' as Announcement['audience'],
  division: 'NURSERY_PRIMARY' as Announcement['division'],
  className: '',
  category: 'General notice' as AnnouncementCategory,
};

export default function PortalAnnouncements() {
  const user = useAuthStore((s) => s.user);
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const {
    announcements,
    addAnnouncement,
    removeAnnouncement,
    students,
    teacherAssignments,
  } = useDataStore();
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(empty);
  const [formError, setFormError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>('All');

  const isTeacher = user?.role === 'TEACHER';
  // Admins (and the registrar, who already held announcement management
  // access) manage general announcements. Teachers only post to their classes.
  const isGeneralManager = isAdminRole(user?.role) || user?.role === 'REGISTRAR';
  const canPost = isGeneralManager || isTeacher;

  const assignedClasses = useMemo(() => {
    if (!isTeacher || !user) return [] as string[];
    const assignment = getTeacherAssignment(teacherAssignments, user.id, user.legacyId);
    const allowed = CLASSES_BY_DIVISION[activeDivision] ?? [];
    return [...new Set(teacherClassNames(assignment))].filter((name) => allowed.includes(name));
  }, [isTeacher, user, teacherAssignments, activeDivision]);

  const canPublish = canPost && (!isTeacher || assignedClasses.length > 0);
  const audienceOptions = isTeacher ? teacherAudiences : allAudiences;

  const familyClasses = useMemo(() => {
    if (!user) return new Set<string>();
    if (user.role !== 'PARENT' && user.role !== 'STUDENT') return new Set<string>();
    return new Set(
      students
        .filter(
          (student) =>
            (user.linkedStudentIds ?? []).includes(student.id) &&
            (!canSwitch || student.division === activeDivision),
        )
        .map((student) => student.className),
    );
  }, [students, user, canSwitch, activeDivision]);

  const visible = useMemo(() => {
    if (!user) return [];
    const isFamily = user.role === 'PARENT' || user.role === 'STUDENT';
    return announcements
      .filter((a) => {
        if (isFamily) {
          const audience = user.role === 'PARENT' ? 'Parents' : 'Students';
          if (a.audience !== 'Everyone' && a.audience !== audience) return false;
          if (a.className && !familyClasses.has(a.className)) return false;
        }
        return divisionMatches(activeDivision, a.division);
      })
      .filter((a) => (categoryFilter === 'All' ? true : (a.category ?? 'General notice') === categoryFilter))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [announcements, user, familyClasses, categoryFilter, activeDivision]);

  const canDeleteAnnouncement = (announcement: Announcement) => {
    if (!user) return false;
    if (isGeneralManager) return true;
    if (!isTeacher) return false;
    return Boolean(
      announcement.className &&
        assignedClasses.includes(announcement.className) &&
        divisionMatches(activeDivision, announcement.division) &&
        announcement.author === user.name,
    );
  };

  const openNew = () => {
    if (!canPublish) return;
    setForm({
      ...empty,
      division: activeDivision,
      className: isTeacher ? assignedClasses[0] ?? '' : '',
    });
    setFormError('');
    setShowNew(true);
  };

  const closeNew = () => {
    setShowNew(false);
    setFormError('');
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPublish) return;
    if (!form.title.trim() || !form.body.trim()) {
      setFormError('Enter a title and message before publishing.');
      return;
    }
    if (isTeacher) {
      if (!form.className || !assignedClasses.includes(form.className)) {
        setFormError('Choose one of your assigned classes.');
        return;
      }
      if (!teacherAudiences.includes(form.audience)) {
        setFormError('Choose a class audience (everyone, parents or students).');
        return;
      }
    }
    const targetDivision =
      isTeacher && user && user.division !== 'ALL' ? user.division : activeDivision;
    addAnnouncement({
      title: form.title.trim(),
      body: form.body.trim(),
      audience: form.audience,
      division: targetDivision,
      className: isTeacher ? form.className : form.className || undefined,
      category: form.category,
      author: user?.name ?? 'School Administration',
    });
    setShowNew(false);
    setFormError('');
    setForm({ ...empty, division: activeDivision });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Announcements</h1>
          <p className="mt-1 text-sm text-slate-500">School notices, reminders and updates for your community.</p>
        </div>
        {canPost && (
          <button
            type="button"
            onClick={openNew}
            disabled={!canPublish}
            title={
              isTeacher && assignedClasses.length === 0
                ? 'No classes assigned yet — contact an administrator'
                : undefined
            }
            className="btn-primary !py-2.5 text-[13px] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> New announcement
          </button>
        )}
      </div>

      {isTeacher && (
        <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[11px] leading-5 text-sky-800">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            {assignedClasses.length > 0 ? (
              <>
                You can post announcements to your assigned class
                {assignedClasses.length === 1 ? '' : 'es'}:{' '}
                <span className="font-bold">{assignedClasses.join(', ')}</span>. General announcements
                are managed by school administrators.
              </>
            ) : (
              <>
                No class is assigned to you yet. An administrator must assign your class in Team &amp;
                Roles before you can publish announcements. General announcements are managed by school
                administrators.
              </>
            )}
          </p>
        </div>
      )}

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {(['All', ...categories] as const).map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setCategoryFilter(category as 'All' | AnnouncementCategory)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              categoryFilter === category
                ? 'border-brand-red bg-brand-red text-white'
                : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red'
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {visible.map((a) => (
          <article key={a.id} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-red/10 text-brand-red">
                  <Megaphone className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">{a.audience}</Badge>
                    <Badge tone={a.division === 'ALL' ? 'slate' : a.division === 'NURSERY_PRIMARY' ? 'gold' : 'rose'}>
                      {DIVISION_LABELS[a.division]}
                    </Badge>
                    {a.className ? (
                      <Badge tone="sky">{a.className}</Badge>
                    ) : (
                      <Badge tone="slate">General</Badge>
                    )}
                    {a.category && <Badge tone="gold">{a.category}</Badge>}
                    <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      {new Date(a.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-brand-ink">{a.title}</h2>
                </div>
              </div>
              {canDeleteAnnouncement(a) && (
                <button
                  type="button"
                  onClick={() => removeAnnouncement(a.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-brand-red/5 hover:text-brand-red"
                  aria-label={`Delete ${a.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <p className="mt-4 text-[13px] leading-7 text-slate-600">{a.body}</p>
            <p className="mt-4 border-t border-black/5 pt-3 text-[11px] text-slate-400">Posted by {a.author}</p>
          </article>
        ))}
        {visible.length === 0 && (
          <Panel>
            <p className="py-10 text-center text-sm text-slate-400">No announcements for you right now.</p>
          </Panel>
        )}
      </div>

      <Modal
        open={showNew}
        onClose={closeNew}
        title="New announcement"
        description={
          isTeacher
            ? 'Publish a notice to one of your assigned classes.'
            : 'Publish a general notice or target a class in the division.'
        }
        wide
      >
        <form onSubmit={submit} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-medium text-rose-700"
            >
              {formError}
            </div>
          )}
          <Field label="Title" required>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <Field label="Message" required>
            <textarea
              rows={5}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className={fieldClass}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Audience" required>
              <select
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value as Announcement['audience'] })}
                className={fieldClass}
              >
                {audienceOptions.map((audience) => (
                  <option key={audience} value={audience}>
                    {audience}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Category" required>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as AnnouncementCategory })}
                className={fieldClass}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Division" required>
              <input value={DIVISION_LABELS[activeDivision]} readOnly className={`${fieldClass} bg-slate-50 text-slate-500`} />
            </Field>
            {isTeacher ? (
              <Field
                label="Class"
                required
                hint={
                  assignedClasses.length > 0
                    ? 'Only classes assigned to you can receive your announcement.'
                    : 'No class is assigned to your account yet.'
                }
              >
                <select
                  value={form.className}
                  onChange={(e) => setForm({ ...form, className: e.target.value })}
                  disabled={assignedClasses.length === 0}
                  className={fieldClass}
                >
                  {assignedClasses.length === 0 && <option value="">No class assigned</option>}
                  {assignedClasses.map((className) => (
                    <option key={className} value={className}>
                      {className}
                    </option>
                  ))}
                </select>
              </Field>
            ) : (
              <Field
                label="Class targeting"
                hint="Leave blank for a general announcement managed by administrators."
              >
                <select
                  value={form.className}
                  onChange={(e) => setForm({ ...form, className: e.target.value })}
                  className={fieldClass}
                >
                  <option value="">General announcement (whole division)</option>
                  {CLASSES_BY_DIVISION[activeDivision].map((className) => (
                    <option key={className} value={className}>
                      {className}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          {isTeacher && (
            <p className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[11px] leading-5 text-sky-800">
              This notice will only be shown to families and pupils in{' '}
              <span className="font-bold">{form.className || 'your assigned class'}</span>. General
              announcements are reserved for administrators.
            </p>
          )}
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={closeNew} className="btn-outline !py-2.5 text-[13px]">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canPublish}
              className="btn-primary !py-2.5 text-[13px] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Megaphone className="h-4 w-4" /> Publish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
