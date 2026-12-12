import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coins, Layers, Pencil, Plus, Power, Search, Tags, Trash2, Wallet } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  divisionName,
  naira,
  seedFeeCategories,
  useDataStore,
  type DivisionKey,
  type FeeCategory,
  type FeeCategoryType,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { canAccessFeature, canManage } from '@/lib/access';
import { cn } from '@/lib/cn';

const TYPE_LABELS: Record<FeeCategoryType, string> = {
  tuition: 'Tuition',
  exam: 'Examination',
  library: 'Library',
  activity: 'Activity',
  boarding: 'Boarding',
  other: 'Other',
};

const TYPE_TONES: Record<FeeCategoryType, string> = {
  tuition: 'gold',
  exam: 'sky',
  library: 'emerald',
  activity: 'orange',
  boarding: 'rose',
  other: 'slate',
};

const TYPE_ORDER: FeeCategoryType[] = ['tuition', 'exam', 'library', 'activity', 'boarding', 'other'];

interface Draft {
  id: string | null;
  name: string;
  type: FeeCategoryType;
  division: 'ALL' | DivisionKey;
  className: string;
  amount: string;
  isActive: boolean;
  description: string;
  resultGatePercent: string;
}

const blankDraft = (division: 'ALL' | DivisionKey = 'ALL'): Draft => ({
  id: null,
  name: '',
  type: 'tuition',
  division,
  className: '',
  amount: '',
  isActive: true,
  description: '',
  resultGatePercent: '',
});

export default function PortalFeeCategories() {
  const user = useAuthStore((s) => s.user);
  const { feeCategories, addFeeCategory, updateFeeCategory, removeFeeCategory } = useDataStore();
  const [search, setSearch] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<'ALL' | DivisionKey>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | FeeCategoryType>('ALL');
  const [editing, setEditing] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<FeeCategory | null>(null);
  const [notice, setNotice] = useState('');

  const canEdit = canManage(user?.role, 'fee-categories');
  const seesBothDivisions = user?.division === 'ALL';

  const scoped = useMemo(() => {
    if (!user) return [];
    if (seesBothDivisions) return feeCategories;
    return feeCategories.filter((category) => category.division === user.division);
  }, [feeCategories, user, seesBothDivisions]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped
      .filter((category) => (divisionFilter === 'ALL' ? true : (category.division ?? 'ALL') === divisionFilter))
      .filter((category) => (typeFilter === 'ALL' ? true : category.type === typeFilter))
      .filter((category) => {
        if (!q) return true;
        return `${category.name} ${category.description ?? ''} ${category.className ?? ''}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const divisionOrder = (value?: DivisionKey) => (value === 'NURSERY_PRIMARY' ? 0 : value === 'HIGH_SCHOOL' ? 1 : 2);
        const byDivision = divisionOrder(a.division) - divisionOrder(b.division);
        if (byDivision !== 0) return byDivision;
        const byType = TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type);
        if (byType !== 0) return byType;
        return a.name.localeCompare(b.name);
      });
  }, [scoped, divisionFilter, typeFilter, search]);

  const active = scoped.filter((category) => category.isActive);
  const totalFor = (division: DivisionKey) =>
    active
      .filter((category) => !category.division || category.division === division)
      .reduce((sum, category) => sum + category.amount, 0);

  const openNew = () => setEditing(blankDraft(seesBothDivisions ? 'ALL' : (user?.division ?? 'ALL')));

  const openEdit = (category: FeeCategory) =>
    setEditing({
      id: category.id,
      name: category.name,
      type: category.type,
      division: category.division ?? 'ALL',
      className: category.className ?? '',
      amount: String(category.amount),
      isActive: category.isActive,
      description: category.description ?? '',
      resultGatePercent: category.resultGatePercent != null ? String(category.resultGatePercent) : '',
    });

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 4000);
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;

    const name = editing.name.trim();
    const amount = Number(editing.amount);
    if (!name || !Number.isFinite(amount) || amount <= 0) return;
    const gateRaw = editing.resultGatePercent.trim();
    const gateNum = gateRaw === '' ? undefined : Math.max(0, Math.min(100, Math.round(Number(gateRaw))));
    const resultGatePercent = gateNum !== undefined && Number.isFinite(gateNum) && gateNum > 0 ? gateNum : undefined;

    const payload = {
      name,
      type: editing.type,
      division: editing.division === 'ALL' ? undefined : (editing.division as DivisionKey),
      className: editing.className.trim() || undefined,
      amount,
      isActive: editing.isActive,
      description: editing.description.trim() || undefined,
      resultGatePercent,
    };

    if (editing.id) {
      updateFeeCategory(editing.id, payload);
      flash(`“${name}” updated.`);
    } else {
      addFeeCategory(payload);
      flash(`“${name}” added to the fee schedule.`);
    }
    setEditing(null);
  };

  const confirmDelete = () => {
    if (!deleting) return;
    removeFeeCategory(deleting.id);
    flash(`“${deleting.name}” removed.`);
    setDeleting(null);
  };

  const restoreDefaults = () => {
    const exists = new Set(scoped.map((category) => `${category.name}|${category.division ?? 'ALL'}`));
    const missing = seedFeeCategories.filter((seed) => {
      if (!seesBothDivisions && seed.division !== user?.division) return false;
      return !exists.has(`${seed.name}|${seed.division ?? 'ALL'}`);
    });
    if (!missing.length) {
      flash('Every default category is already on the schedule.');
      return;
    }
    for (const seed of missing) {
      addFeeCategory({
        name: seed.name,
        type: seed.type,
        division: seed.division,
        className: seed.className,
        amount: seed.amount,
        isActive: seed.isActive,
        description: seed.description,
      });
    }
    flash(`${missing.length} default ${missing.length === 1 ? 'category' : 'categories'} restored.`);
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Fee categories</h1>
          <p className="mt-1 text-sm text-slate-500">
            {canEdit
              ? 'Set the fee schedule published to each division. Changes save to every signed-in device.'
              : 'View the published fee schedule. Only administrators and the accountant can edit it.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!canEdit && <Badge tone="slate">View only</Badge>}
          {canEdit && (
            <button type="button" onClick={openNew} className="btn-primary !px-4 !py-2.5 text-[12px]">
              <Plus className="h-4 w-4" /> New category
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {[
          { label: 'Categories', value: String(scoped.length), icon: Tags, tone: 'text-brand-ink' },
          { label: 'Active', value: String(active.length), icon: Power, tone: 'text-emerald-600' },
          {
            label: 'Nursery & Primary total',
            value: naira(totalFor('NURSERY_PRIMARY')),
            icon: Coins,
            tone: 'text-brand-gold-dark',
          },
          {
            label: 'High School total',
            value: naira(totalFor('HIGH_SCHOOL')),
            icon: Wallet,
            tone: 'text-brand-red',
          },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl border border-black/5 bg-white p-3 sm:p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 leading-tight">{kpi.label}</p>
                <p className={cn('mt-1 sm:mt-1.5 truncate font-display text-base sm:text-xl font-bold', kpi.tone)}>{kpi.value}</p>
              </div>
              <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-400">
                <kpi.icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </span>
            </div>
          </div>
        ))}
      </div>

      {scoped.length === 0 ? (
        <Panel
          title="No categories yet"
          description="Start from the school's default fee schedule, then adjust the amounts."
        >
          <EmptyState
            icon="Tags"
            title="This fee schedule is empty"
            description="Load the ten default categories (tuition, examination, library, activity, boarding and development levy) and edit them from there."
          />
          {canEdit && (
            <div className="mt-4 flex justify-center">
              <button type="button" onClick={restoreDefaults} className="btn-primary !px-4 !py-2.5 text-[12px]">
                <Layers className="h-4 w-4" /> Load default categories
              </button>
            </div>
          )}
        </Panel>
      ) : (
        <Panel bodyClassName="p-0">
          <div className="flex flex-col gap-3 border-b border-black/5 p-4 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search category or description"
                className={`${fieldClass} pl-10`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 lg:flex">
              {seesBothDivisions && (
                <select
                  value={divisionFilter}
                  onChange={(e) => setDivisionFilter(e.target.value as typeof divisionFilter)}
                  className={`${fieldClass} lg:w-48`}
                  aria-label="Filter by division"
                >
                  <option value="ALL">Both divisions</option>
                  <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                  <option value="HIGH_SCHOOL">High School</option>
                </select>
              )}
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                className={`${fieldClass} lg:w-44`}
                aria-label="Filter by fee type"
              >
                <option value="ALL">All fee types</option>
                {TYPE_ORDER.map((type) => (
                  <option key={type} value={type}>
                    {TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Result gate</th>
                  <th className="px-4 py-3">Status</th>
                  {canEdit && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {visible.map((category) => (
                  <tr key={category.id} className="border-t border-black/5 hover:bg-slate-50/70">
                    <td className="max-w-[280px] px-4 py-3">
                      <span className="block truncate font-bold text-brand-ink">{category.name}</span>
                      <span className="block truncate text-[10px] text-slate-400">
                        {category.description || (category.className ? `Applies to ${category.className}` : 'No description')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={TYPE_TONES[category.type]}>
                        {TYPE_LABELS[category.type]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {category.division ? divisionName(category.division) : 'Both divisions'}
                    </td>
                    <td className="px-4 py-3 font-semibold text-brand-ink">{naira(category.amount)}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {category.resultGatePercent != null ? (
                        <span className="font-semibold text-brand-ink">{category.resultGatePercent}% <span className="font-normal text-slate-400">({naira(Math.round((category.amount * category.resultGatePercent) / 100))})</span></span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={category.isActive ? 'emerald' : 'slate'}>
                        {category.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateFeeCategory(category.id, { isActive: !category.isActive })}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 transition-colors hover:border-brand-red/40 hover:text-brand-red"
                            aria-label={category.isActive ? `Deactivate ${category.name}` : `Activate ${category.name}`}
                            title={category.isActive ? 'Deactivate' : 'Activate'}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(category)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 transition-colors hover:border-brand-red/40 hover:text-brand-red"
                            aria-label={`Edit ${category.name}`}
                            title="Edit"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(category)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 text-slate-400 transition-colors hover:border-brand-red/40 hover:text-brand-red"
                            aria-label={`Delete ${category.name}`}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {visible.length === 0 && (
            <div className="p-4">
              <EmptyState
                icon="Search"
                title="No categories match"
                description="Try a different search term, fee type or division."
              />
            </div>
          )}
        </Panel>
      )}

      <p className="text-[11px] leading-5 text-slate-400">
        Category totals are the published amounts per division and are not a bill for any individual pupil. Actual
        student balances stay on the{' '}
        {canAccessFeature(user.role, 'fees') ? (
          <Link to="/portal/fees" className="font-semibold text-brand-red hover:underline">
            Fees &amp; payments
          </Link>
        ) : (
          <span className="font-semibold text-slate-500">Fees &amp; payments</span>
        )}{' '}
        page.
      </p>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit fee category' : 'New fee category'}
        description="Amounts are in Nigerian naira and apply immediately across the portal."
        wide
      >
        {editing && (
          <form className="space-y-4" onSubmit={save}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category name" required>
                <input
                  className={fieldClass}
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Tuition Fee"
                  required
                />
              </Field>
              <Field label="Fee type" required>
                <select
                  className={fieldClass}
                  value={editing.type}
                  onChange={(e) => setEditing({ ...editing, type: e.target.value as FeeCategoryType })}
                >
                  {TYPE_ORDER.map((type) => (
                    <option key={type} value={type}>
                      {TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Division" required hint={seesBothDivisions ? 'Choose “Both divisions” for a shared levy.' : undefined}>
                <select
                  className={fieldClass}
                  value={editing.division}
                  onChange={(e) => setEditing({ ...editing, division: e.target.value as Draft['division'] })}
                >
                  {seesBothDivisions && <option value="ALL">Both divisions</option>}
                  {(seesBothDivisions || user?.division === 'NURSERY_PRIMARY') && (
                    <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                  )}
                  {(seesBothDivisions || user?.division === 'HIGH_SCHOOL') && (
                    <option value="HIGH_SCHOOL">High School</option>
                  )}
                </select>
              </Field>
              <Field label="Amount (NGN)" required>
                <input
                  className={fieldClass}
                  type="number"
                  min={0}
                  step={500}
                  inputMode="numeric"
                  value={editing.amount}
                  onChange={(e) => setEditing({ ...editing, amount: e.target.value })}
                  placeholder="e.g. 250000"
                  required
                />
              </Field>
              <Field label="Class (optional)" hint="Leave empty to apply to the whole division.">
                <input
                  className={fieldClass}
                  value={editing.className}
                  onChange={(e) => setEditing({ ...editing, className: e.target.value })}
                  placeholder="e.g. JSS 2"
                />
              </Field>
              <Field label="Result access gate (%)" hint="Optional. Students must pay at least this % of this fee before viewing/printing results. Leave blank for no gate.">
                <input
                  className={fieldClass}
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  inputMode="numeric"
                  value={editing.resultGatePercent}
                  onChange={(e) => setEditing({ ...editing, resultGatePercent: e.target.value })}
                  placeholder="e.g. 60"
                />
              </Field>
              <label className="flex items-end gap-3 pb-1 sm:col-span-2">
                <span className="flex items-center gap-3 rounded-xl border border-black/10 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-brand-ink">
                  <input
                    type="checkbox"
                    checked={editing.isActive}
                    onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                    className="h-4 w-4 accent-brand-red"
                  />
                  Active on the schedule
                </span>
              </label>
            </div>
            <Field label="Description (optional)">
              <textarea
                className={fieldClass}
                rows={3}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="What this fee covers"
              />
            </Field>
            <div className="flex flex-wrap justify-end gap-2 border-t border-black/5 pt-4">
              <button type="button" onClick={() => setEditing(null)} className="btn-outline !px-3.5 !py-2 text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary !px-3.5 !py-2 text-xs">
                <Plus className="h-3.5 w-3.5" /> {editing.id ? 'Save changes' : 'Add category'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete fee category"
        description="This removes the category from the published fee schedule."
      >
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Delete <span className="font-semibold text-brand-ink">{deleting.name}</span>
              {deleting.division ? ` (${divisionName(deleting.division)})` : ' (both divisions)'}? Existing student
              balances and payments are not affected.
            </p>
            <div className="flex flex-wrap justify-end gap-2 border-t border-black/5 pt-4">
              <button type="button" onClick={() => setDeleting(null)} className="btn-outline !px-3.5 !py-2 text-xs">
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-red px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-red/90"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete category
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
