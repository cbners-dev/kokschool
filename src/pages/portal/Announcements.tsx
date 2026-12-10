import { useMemo, useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  useDataStore,
  type Announcement,
  type AnnouncementCategory,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { DIVISION_LABELS, type Division } from '@/store/useAuthStore';
import { ALL_CLASSES, CLASSES_BY_DIVISION } from '@/lib/engagement';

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

const empty = {
  title: '',
  body: '',
  audience: 'Everyone' as Announcement['audience'],
  division: 'ALL' as Division,
  className: '',
  category: 'General notice' as AnnouncementCategory,
};

export default function PortalAnnouncements() {
  const user = useAuthStore((s) => s.user);
  const { announcements, addAnnouncement, removeAnnouncement, students } = useDataStore();
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(empty);
  const [categoryFilter, setCategoryFilter] = useState<'All' | AnnouncementCategory>('All');

  const canPost = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN' || user?.role === 'REGISTRAR' || user?.role === 'TEACHER';

  const familyClasses = useMemo(() => {
    if (!user) return new Set<string>();
    if (user.role !== 'PARENT' && user.role !== 'STUDENT') return new Set<string>();
    return new Set(
      students
        .filter((student) => (user.linkedStudentIds ?? []).includes(student.id))
        .map((student) => student.className),
    );
  }, [students, user]);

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
        if (user.division !== 'ALL') return a.division === 'ALL' || a.division === user.division;
        return true;
      })
      .filter((a) => (categoryFilter === 'All' ? true : (a.category ?? 'General notice') === categoryFilter))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [announcements, user, familyClasses, categoryFilter]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    addAnnouncement({
      title: form.title,
      body: form.body,
      audience: form.audience,
      division: form.division,
      className: form.className || undefined,
      category: form.category,
      author: user?.name ?? 'School Administration',
    });
    setShowNew(false);
    setForm(empty);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Announcements</h1>
          <p className="mt-1 text-sm text-slate-500">School notices, reminders and updates for your community.</p>
        </div>
        {canPost && (
          <button type="button" onClick={() => setShowNew(true)} className="btn-primary !py-2.5 text-[13px]">
            <Plus className="h-4 w-4" /> New announcement
          </button>
        )}
      </div>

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
                    {a.className && <Badge tone="sky">{a.className}</Badge>}
                    {a.category && <Badge tone="gold">{a.category}</Badge>}
                    <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                      {new Date(a.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-brand-ink">{a.title}</h2>
                </div>
              </div>
              {canPost && (
                <button type="button" onClick={() => removeAnnouncement(a.id)} className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-brand-red/5 hover:text-brand-red" aria-label={`Delete ${a.title}`}>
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

      <Modal open={showNew} onClose={() => setShowNew(false)} title="New announcement" description="Publish a notice to parents, students or staff." wide>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Title" required>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} />
          </Field>
          <Field label="Message" required>
            <textarea rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className={fieldClass} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Audience" required>
              <select value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as Announcement['audience'] })} className={fieldClass}>
                <option>Everyone</option>
                <option>Parents</option>
                <option>Students</option>
                <option>Staff</option>
              </select>
            </Field>
            <Field label="Category" required>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AnnouncementCategory })} className={fieldClass}>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </Field>
            <Field label="Division" required>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value as Division, className: '' })} className={fieldClass}>
                <option value="ALL">Both divisions</option>
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">International High School</option>
              </select>
            </Field>
            <Field label="Class targeting" hint="Leave blank to reach the whole division.">
              <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} className={fieldClass}>
                <option value="">All classes</option>
                {(form.division === 'ALL' ? ALL_CLASSES : CLASSES_BY_DIVISION[form.division]).map((className) => (
                  <option key={className} value={className}>{className}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowNew(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <Megaphone className="h-4 w-4" /> Publish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
