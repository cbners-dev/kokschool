import { useMemo, useState } from 'react';
import { Eye, EyeOff, Globe2, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Badge, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { saveSiteSection } from '@/lib/siteContentSync';
import { useSiteContentStore } from '@/store/useSiteContentStore';
import type { SiteContent, SiteSection } from '@/data/siteContent';
import { cn } from '@/lib/cn';

type Row = Record<string, unknown> & { id: string; published: boolean };

interface FieldDef {
  key: string;
  label: string;
  type?: 'text' | 'date' | 'time' | 'url' | 'textarea';
  required?: boolean;
  hint?: string;
}

const TABS: Array<{ id: SiteSection; label: string; hint: string }> = [
  { id: 'news', label: 'News', hint: 'Articles shown on the home page and news page' },
  { id: 'events', label: 'Events', hint: 'Upcoming dates on the calendar' },
  { id: 'gallery', label: 'Gallery', hint: 'Photo categories and images' },
  { id: 'testimonials', label: 'Testimonials', hint: 'Parent and pupil quotes' },
  { id: 'leadership', label: 'Leadership', hint: 'Messages from school leaders' },
  { id: 'settings', label: 'Site settings', hint: 'Hero, contact details and banners' },
];

const FORMS: Record<Exclude<SiteSection, 'settings'>, FieldDef[]> = {
  news: [
    { key: 'title', label: 'Headline', required: true },
    { key: 'category', label: 'Category', required: true, hint: 'e.g. Academic, Sports, Admissions' },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'excerpt', label: 'Summary', type: 'textarea', required: true },
  ],
  events: [
    { key: 'title', label: 'Event title', required: true },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'time', label: 'Time', type: 'text', hint: 'e.g. 9:00 am - 12:00 pm' },
    { key: 'location', label: 'Location' },
    { key: 'description', label: 'Description', type: 'textarea' },
  ],
  gallery: [
    { key: 'category', label: 'Category', required: true, hint: 'Items with the same category share a filter button' },
    { key: 'title', label: 'Title', required: true },
    { key: 'imageUrl', label: 'Image URL', type: 'url', hint: 'Leave empty for a branded tile' },
    { key: 'caption', label: 'Caption' },
  ],
  testimonials: [
    { key: 'quote', label: 'Quote', type: 'textarea', required: true },
    { key: 'author', label: 'Author', required: true },
    { key: 'detail', label: 'Relationship', hint: 'e.g. Parent, Primary 3' },
  ],
  leadership: [
    { key: 'role', label: 'Role', required: true },
    { key: 'name', label: 'Name', required: true },
    { key: 'message', label: 'Message', type: 'textarea', required: true },
  ],
};

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || `item-${Date.now()}`;

export default function PortalWebsiteContent() {
  const content = useSiteContentStore((s) => s.content);
  const updateSection = useSiteContentStore((s) => s.updateSection);
  const [tab, setTab] = useState<SiteSection>('news');
  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [editing, setEditing] = useState<{
    section: Exclude<SiteSection, 'settings'>;
    id: string | null;
    draft: Record<string, string>;
  } | null>(null);

  const settings = content.settings;
  const counts = useMemo(
    () => ({
      news: content.news.length,
      events: content.events.length,
      gallery: content.gallery.length,
      testimonials: content.testimonials.length,
      leadership: content.leadership.length,
      settings: 0,
    }),
    [content],
  );

  async function commit(section: SiteSection, value: unknown) {
    updateSection(section, value as never);
    setSaving(section);
    const result = await saveSiteSection(section, value as never);
    setSaving(null);
    setToast(
      result.ok
        ? 'Published. The public website now shows this update.'
        : `Saved on this device only - ${result.error ?? 'the server rejected the change.'}`,
    );
    window.setTimeout(() => setToast(''), 5000);
  }

  function rowsFor(section: Exclude<SiteSection, 'settings'>): Row[] {
    return content[section] as unknown as Row[];
  }

  function openNew(section: Exclude<SiteSection, 'settings'>) {
    const draft: Record<string, string> = {};
    for (const field of FORMS[section]) draft[field.key] = '';
    setEditing({ section, id: null, draft });
  }

  function openEdit(section: Exclude<SiteSection, 'settings'>, item: Row) {
    const draft: Record<string, string> = {};
    for (const field of FORMS[section]) draft[field.key] = String(item[field.key] ?? '');
    setEditing({ section, id: item.id, draft });
  }

  function saveItem() {
    if (!editing) return;
    const { section, id, draft } = editing;
    const fields = FORMS[section];
    const missing = fields.find((field) => field.required && !draft[field.key]?.trim());
    if (missing) {
      setToast(`Please add the ${missing.label.toLowerCase()}.`);
      window.setTimeout(() => setToast(''), 3500);
      return;
    }
    const items = rowsFor(section);
    const base = id ? items.find((item) => item.id === id) : undefined;
    const item: Row = {
      ...(base ?? { id: `${section}-${Date.now()}`, published: true }),
      ...draft,
    };
    if (section === 'news') item.slug = slugify(String(item.title));
    const next = id ? items.map((row) => (row.id === id ? item : row)) : [item, ...items];
    void commit(section, next);
    setEditing(null);
  }

  function togglePublished(section: Exclude<SiteSection, 'settings'>, item: Row) {
    const next = rowsFor(section).map((row) =>
      row.id === item.id ? { ...row, published: !row.published } : row,
    );
    void commit(section, next);
  }

  function removeItem(section: Exclude<SiteSection, 'settings'>, item: Row) {
    if (!window.confirm(`Delete "${String(item.title ?? item.quote ?? item.name ?? 'this item')}"?`)) {
      return;
    }
    const next = rowsFor(section).filter((row) => row.id !== item.id);
    void commit(section, next);
  }

  function patchSettings(patch: Partial<SiteContent['settings']>) {
    updateSection('settings', { ...settings, ...patch });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Website content</h1>
          <p className="mt-1 text-sm text-slate-500">
            Everything published here appears on the public website immediately for every visitor.
          </p>
        </div>
        <Badge tone="gold">
          <Globe2 className="h-3.5 w-3.5" /> Public site
        </Badge>
      </div>

      {toast && (
        <div className="rounded-xl border border-brand-gold/40 bg-brand-gold/10 px-4 py-3 text-sm font-medium text-brand-ink">
          {toast}
        </div>
      )}

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition-colors',
              tab === item.id
                ? 'border-brand-red bg-brand-red text-white'
                : 'border-black/10 bg-white text-slate-600 hover:border-brand-red/40 hover:text-brand-red',
            )}
          >
            {item.label}
            {item.id !== 'settings' && (
              <span className="ml-1.5 opacity-60">{counts[item.id as keyof typeof counts]}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'settings' ? (
        <Panel
          title="Site settings"
          description={TABS.find((item) => item.id === 'settings')?.hint}
          action={
            <button
              type="button"
              onClick={() => void commit('settings', settings)}
              disabled={saving === 'settings'}
              className="btn-primary !px-3.5 !py-2 text-xs disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" /> {saving === 'settings' ? 'Publishing…' : 'Publish settings'}
            </button>
          }
          bodyClassName="space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hero eyebrow">
              <input
                className={fieldClass}
                value={settings.heroEyebrow}
                onChange={(e) => patchSettings({ heroEyebrow: e.target.value })}
              />
            </Field>
            <Field label="Motto">
              <input
                className={fieldClass}
                value={settings.motto}
                onChange={(e) => patchSettings({ motto: e.target.value })}
              />
            </Field>
            <Field label="Hero heading">
              <input
                className={fieldClass}
                value={settings.heroTitle}
                onChange={(e) => patchSettings({ heroTitle: e.target.value })}
              />
            </Field>
            <Field label="Hero highlighted phrase">
              <input
                className={fieldClass}
                value={settings.heroAccent}
                onChange={(e) => patchSettings({ heroAccent: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Hero subtitle">
            <textarea
              className={fieldClass}
              rows={3}
              value={settings.heroSubtitle}
              onChange={(e) => patchSettings({ heroSubtitle: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Phone">
              <input
                className={fieldClass}
                value={settings.phone}
                onChange={(e) => patchSettings({ phone: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                className={fieldClass}
                value={settings.email}
                onChange={(e) => patchSettings({ email: e.target.value })}
              />
            </Field>
            <Field label="Admissions email">
              <input
                className={fieldClass}
                value={settings.admissionsEmail}
                onChange={(e) => patchSettings({ admissionsEmail: e.target.value })}
              />
            </Field>
            <Field label="Office hours">
              <input
                className={fieldClass}
                value={settings.hours}
                onChange={(e) => patchSettings({ hours: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Address">
            <input
              className={fieldClass}
              value={settings.address}
              onChange={(e) => patchSettings({ address: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Banner message" hint="Shown across the site when set">
              <input
                className={fieldClass}
                value={settings.banner}
                onChange={(e) => patchSettings({ banner: e.target.value })}
              />
            </Field>
            <label className="flex items-center gap-3 rounded-xl border border-black/10 bg-slate-50 px-4 py-3 text-sm font-semibold text-brand-ink">
              <input
                type="checkbox"
                checked={settings.admissionsOpen}
                onChange={(e) => patchSettings({ admissionsOpen: e.target.checked })}
                className="h-4 w-4 accent-brand-red"
              />
              Admissions are open
            </label>
          </div>
        </Panel>
      ) : (
        <Panel
          title={TABS.find((item) => item.id === tab)?.label}
          description={TABS.find((item) => item.id === tab)?.hint}
          action={
            <button
              type="button"
              onClick={() => openNew(tab)}
              className="btn-primary !px-3.5 !py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Add {tab === 'news' ? 'article' : tab.slice(0, -1)}
            </button>
          }
          bodyClassName="space-y-3"
        >
          {rowsFor(tab).map((item) => {
            const title = String(item.title ?? item.quote ?? item.name ?? item.category ?? 'Untitled');
            const detail =
              tab === 'news'
                ? `${String(item.category ?? '')} · ${String(item.date ?? '')}`
                : tab === 'events'
                  ? `${String(item.date ?? '')} · ${String(item.time ?? '')}`
                  : tab === 'gallery'
                    ? `${String(item.category ?? '')}${item.imageUrl ? ' · image' : ' · tile'}`
                    : tab === 'testimonials'
                      ? String(item.author ?? '')
                      : String(item.role ?? '');
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/5 bg-slate-50/60 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-brand-ink">{title}</p>
                    <Badge tone={item.published ? 'emerald' : 'slate'}>
                      {item.published ? 'Published' : 'Draft'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{detail}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => togglePublished(tab, item)}
                    className="rounded-lg border border-black/10 bg-white p-1.5 text-slate-500 hover:text-brand-ink"
                    aria-label={item.published ? 'Unpublish' : 'Publish'}
                    title={item.published ? 'Unpublish' : 'Publish'}
                  >
                    {item.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(tab, item)}
                    className="rounded-lg border border-black/10 bg-white p-1.5 text-slate-500 hover:text-brand-ink"
                    aria-label="Edit"
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(tab, item)}
                    className="rounded-lg border border-black/10 bg-white p-1.5 text-slate-500 hover:text-brand-red"
                    aria-label="Delete"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {rowsFor(tab).length === 0 && (
            <p className="rounded-xl border border-dashed border-black/10 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
              Nothing here yet. Use “Add” to create the first item.
            </p>
          )}
        </Panel>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`${editing?.id ? 'Edit' : 'Add'} ${editing ? TABS.find((item) => item.id === editing.section)?.label.toLowerCase() : ''}`}
        description="Changes are published to the live public website as soon as you save."
        wide
      >
        {editing && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveItem();
            }}
          >
            {FORMS[editing.section].map((field) => (
              <Field key={field.key} label={field.label} required={field.required} hint={field.hint}>
                {field.type === 'textarea' ? (
                  <textarea
                    className={fieldClass}
                    rows={3}
                    required={field.required}
                    value={editing.draft[field.key] ?? ''}
                    onChange={(e) =>
                      setEditing((state) =>
                        state ? { ...state, draft: { ...state.draft, [field.key]: e.target.value } } : state,
                      )
                    }
                  />
                ) : (
                  <input
                    className={fieldClass}
                    type={field.type ?? 'text'}
                    required={field.required}
                    value={editing.draft[field.key] ?? ''}
                    onChange={(e) =>
                      setEditing((state) =>
                        state ? { ...state, draft: { ...state.draft, [field.key]: e.target.value } } : state,
                      )
                    }
                  />
                )}
              </Field>
            ))}
            <div className="flex flex-wrap justify-end gap-2 border-t border-black/5 pt-4">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline !px-3.5 !py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary !px-3.5 !py-2 text-xs">
                <Save className="h-3.5 w-3.5" /> Save &amp; publish
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
