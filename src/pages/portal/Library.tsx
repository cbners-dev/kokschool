import { useMemo, useState } from 'react';
import { BookMarked, LibraryBig, Plus, Search, Trash2 } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { divisionName, useDataStore, type DivisionKey, type LibraryResource } from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { cn } from '@/lib/cn';

const TYPES: Array<'All' | LibraryResource['type']> = ['All', 'Book', 'E-book', 'Journal', 'Past Questions', 'Video'];

const emptyResource = {
  title: '',
  author: '',
  type: 'Book' as LibraryResource['type'],
  subject: '',
  division: 'NURSERY_PRIMARY' as DivisionKey,
  copies: 1,
  available: 1,
};

export default function PortalLibrary() {
  const user = useAuthStore((s) => s.user);
  const { resources, addResource, removeResource, borrowResource } = useDataStore();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<(typeof TYPES)[number]>('All');
  const [division, setDivision] = useState<'ALL' | DivisionKey>(
    user?.division === 'ALL' ? 'ALL' : (user?.division ?? 'ALL'),
  );
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptyResource);
  const [notice, setNotice] = useState('');

  const canManage = user?.role === 'LIBRARIAN' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const visible = useMemo(
    () =>
      resources
        .filter((r) => (user && user.division !== 'ALL' ? r.division === user.division : true))
        .filter((r) => (division === 'ALL' ? true : r.division === division))
        .filter((r) => (type === 'All' ? true : r.type === type))
        .filter((r) => {
          const q = search.trim().toLowerCase();
          if (!q) return true;
          return `${r.title} ${r.author} ${r.subject}`.toLowerCase().includes(q);
        }),
    [resources, user, division, type, search],
  );

  const borrow = (r: LibraryResource) => {
    const ok = borrowResource(r.id);
    setNotice(ok ? `“${r.title}” has been reserved. Collect it from the library desk.` : 'No copies are currently available.');
    window.setTimeout(() => setNotice(''), 5000);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.author.trim() || !form.subject.trim()) return;
    addResource(form);
    setShowAdd(false);
    setForm(emptyResource);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Digital library</h1>
          <p className="mt-1 text-sm text-slate-500">Books, e-resources, journals and past questions across both divisions.</p>
        </div>
        {canManage && (
          <button type="button" className="btn-primary !py-2.5 text-[13px]" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" /> Add resource
          </button>
        )}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
          {notice}
        </div>
      )}

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, author or subject" className={`${fieldClass} pl-10`} />
            </div>
            {user?.division === 'ALL' && (
              <select value={division} onChange={(e) => setDivision(e.target.value as typeof division)} className={`${fieldClass} sm:w-56`}>
                <option value="ALL">Both divisions</option>
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">High School</option>
              </select>
            )}
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {TYPES.map((t) => (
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

        <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((r) => (
            <article key={r.id} className="group flex flex-col rounded-xl border border-black/5 p-4 transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-2">
                <span className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-xl',
                  r.type === 'E-book' || r.type === 'Video' ? 'bg-brand-ink text-brand-gold' : 'bg-brand-gold/20 text-brand-gold-dark',
                )}>
                  <LibraryBig className="h-5 w-5" />
                </span>
                <div className="flex items-center gap-1.5">
                  <Badge tone={r.available > 0 ? 'emerald' : 'rose'}>{r.available > 0 ? `${r.available} available` : 'Out'}</Badge>
                  {canManage && (
                    <button type="button" onClick={() => removeResource(r.id)} className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-brand-red/5 hover:text-brand-red" aria-label={`Remove ${r.title}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <h3 className="mt-3 text-sm font-bold leading-5 text-brand-ink">{r.title}</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">{r.author}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{r.type}</span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{r.subject}</span>
                <span className="rounded-md bg-brand-cream px-2 py-0.5 text-[10px] font-semibold text-brand-gold-dark">{divisionName(r.division)}</span>
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-black/5 pt-3">
                <span className="text-[10px] text-slate-400">{r.copies} {r.copies === 1 ? 'copy' : 'copies'}</span>
                <button
                  type="button"
                  onClick={() => borrow(r)}
                  disabled={r.available <= 0}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand-ink px-2.5 py-1.5 text-[10px] font-bold text-white transition-colors hover:bg-brand-slate disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <BookMarked className="h-3 w-3" /> Reserve
                </button>
              </div>
            </article>
          ))}
          {visible.length === 0 && (
            <div className="col-span-full py-12 text-center text-sm text-slate-400">No resources match your filters.</div>
          )}
        </div>
      </Panel>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add a library resource" description="Publish a book or digital resource to the catalogue." wide>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required className="sm:col-span-2">
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Author" required>
              <input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Subject" required>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Type" required>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as LibraryResource['type'] })} className={fieldClass}>
                {TYPES.filter((t) => t !== 'All').map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Division" required>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value as DivisionKey })} className={fieldClass}>
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">International High School</option>
              </select>
            </Field>
            <Field label="Total copies">
              <input type="number" min={1} value={form.copies} onChange={(e) => {
                const copies = Number(e.target.value);
                setForm({ ...form, copies, available: copies });
              }} className={fieldClass} />
            </Field>
            <Field label="Available copies">
              <input type="number" min={0} value={form.available} onChange={(e) => setForm({ ...form, available: Number(e.target.value) })} className={fieldClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <LibraryBig className="h-4 w-4" /> Add to catalogue
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
