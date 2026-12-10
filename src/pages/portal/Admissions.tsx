import { useMemo, useState } from 'react';
import { FileText, Plus, Search, Printer, Filter } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  divisionName,
  useDataStore,
  type AdmissionApplication,
  type ApplicationStatus,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass, statusTone } from '@/components/portal/ui';
import { cn } from '@/lib/cn';

const STATUSES: ApplicationStatus[] = ['Pending', 'Under Review', 'Assessment', 'Offered', 'Accepted', 'Declined'];

const classesByDivision: Record<'NURSERY_PRIMARY' | 'HIGH_SCHOOL', string[]> = {
  NURSERY_PRIMARY: ['Nursery 1', 'Nursery 2', 'Kindergarten', 'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
  HIGH_SCHOOL: ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'],
};

const emptyNew = {
  surname: '',
  firstName: '',
  division: 'NURSERY_PRIMARY' as 'NURSERY_PRIMARY' | 'HIGH_SCHOOL',
  classApplyingFor: 'Primary 1',
  gender: 'Female',
  dateOfBirth: '',
  parentName: '',
  relationship: 'Mother',
  email: '',
  phone: '',
};

export default function PortalAdmissions() {
  const user = useAuthStore((s) => s.user);
  const { applications, setApplicationStatus, submitApplication } = useDataStore();

  const [search, setSearch] = useState('');
  const [division, setDivision] = useState<'ALL' | 'NURSERY_PRIMARY' | 'HIGH_SCHOOL'>(
    user?.division === 'ALL' ? 'ALL' : (user?.division ?? 'ALL'),
  );
  const [status, setStatus] = useState<'ALL' | ApplicationStatus>('ALL');
  const [selected, setSelected] = useState<AdmissionApplication | null>(null);
  const [draftStatus, setDraftStatus] = useState<ApplicationStatus>('Pending');
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState(emptyNew);

  const visible = useMemo(() => {
    return applications
      .filter((a) => (division === 'ALL' ? true : a.division === division))
      .filter((a) => (status === 'ALL' ? true : a.status === status))
      .filter((a) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return `${a.firstName} ${a.surname} ${a.reference} ${a.parentName} ${a.email}`.toLowerCase().includes(q);
      })
      .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
  }, [applications, division, status, search]);

  const counts = useMemo(
    () => ({
      total: visible.length,
      open: visible.filter((a) => ['Pending', 'Under Review', 'Assessment'].includes(a.status)).length,
      offered: visible.filter((a) => a.status === 'Offered').length,
      accepted: visible.filter((a) => a.status === 'Accepted').length,
    }),
    [visible],
  );

  const openManage = (application: AdmissionApplication) => {
    setSelected(application);
    setDraftStatus(application.status);
  };

  const saveStatus = () => {
    if (!selected) return;
    setApplicationStatus(selected.id, draftStatus);
    setSelected({ ...selected, status: draftStatus });
  };

  const createApplication = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.surname.trim() || !newForm.firstName.trim() || !newForm.parentName.trim() || !newForm.email.trim()) {
      return;
    }
    submitApplication(newForm);
    setShowNew(false);
    setNewForm(emptyNew);
  };

  const printLetter = (application: AdmissionApplication) => {
    const win = window.open('', '_blank', 'width=820,height=920');
    if (!win) return;
    const body = `<!doctype html><html><head><meta charset="utf-8" /><title>Admission Letter — ${application.reference}</title>
      <style>
        body{font-family:Georgia,'Times New Roman',serif;color:#111;margin:0;padding:40px;line-height:1.6}
        .wrap{max-width:720px;margin:0 auto;border:1px solid #e5e5e5;padding:48px}
        .head{display:flex;gap:20px;align-items:center;border-bottom:4px solid #FED104;padding-bottom:18px}
        .crest{width:74px;height:74px;border-radius:12px;background:#0b0b0f;color:#FED104;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:20px;letter-spacing:1px}
        h1{font-size:20px;margin:0}
        .sub{font-size:11px;letter-spacing:2px;color:#B80000;text-transform:uppercase;margin-top:4px}
        .meta{display:flex;justify-content:space-between;font-size:12px;color:#555;margin-top:22px}
        h2{font-size:16px;letter-spacing:1px;text-transform:uppercase;margin:34px 0 14px}
        p{font-size:14px;margin:0 0 12px}
        table{border-collapse:collapse;width:100%;margin:18px 0;font-size:13px}
        td{border:1px solid #e5e5e5;padding:9px 12px}
        td:first-child{background:#FAFAFA;width:42%;color:#555}
        .sign{margin-top:48px;display:flex;justify-content:space-between;gap:40px;font-size:12px}
        .line{border-top:1px solid #333;padding-top:6px;margin-top:48px}
        .gold{color:#B80000;font-weight:bold}
      </style></head><body>
      <div class="wrap">
        <div class="head">
          <div class="crest">KOK</div>
          <div><h1>King of Kings International City Schools</h1><div class="sub">Nursery &amp; Primary · International High School</div></div>
        </div>
        <div class="meta"><span>Ref: ${application.reference}</span><span>Date: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span></div>
        <h2>Offer of Admission</h2>
        <p>Dear ${application.parentName},</p>
        <p>Following your application and our assessment, we are pleased to offer <strong>${application.firstName} ${application.surname}</strong> a place at <strong>${divisionName(application.division)}</strong>.</p>
        <table>
          <tr><td>Applicant</td><td>${application.firstName} ${application.surname}</td></tr>
          <tr><td>Class offered</td><td>${application.classApplyingFor}</td></tr>
          <tr><td>Division</td><td>${divisionName(application.division)}</td></tr>
          <tr><td>Session</td><td>2026/2027 Academic Session</td></tr>
          <tr><td>Status</td><td class="gold">${application.status}</td></tr>
        </table>
        <p>To accept this offer, please pay the acceptance fee and complete enrolment through the school portal or at the school office within <strong>fourteen (14) days</strong> of the date of this letter. After this period, the place may be offered to another applicant.</p>
        <p>We look forward to welcoming your child into the King of Kings family and to a rewarding year of learning, character and community.</p>
        <div class="sign">
          <div><div class="line">Registrar</div></div>
          <div><div class="line">Head of School</div></div>
        </div>
      </div>
      <script>window.onload=function(){window.print()}</script>
      </body></html>`;
    win.document.open();
    win.document.write(body);
    win.document.close();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Admissions pipeline</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track applications from enquiry to acceptance across both divisions.
          </p>
        </div>
        <button type="button" className="btn-primary !py-2.5 text-[13px]" onClick={() => setShowNew(true)}>
          <Plus className="h-4 w-4" /> New application
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'In view', value: counts.total, tone: 'bg-slate-100 text-slate-700' },
          { label: 'In progress', value: counts.open, tone: 'bg-amber-50 text-amber-700' },
          { label: 'Offers out', value: counts.offered, tone: 'bg-sky-50 text-sky-700' },
          { label: 'Accepted', value: counts.accepted, tone: 'bg-emerald-50 text-emerald-700' },
        ].map((c) => (
          <div key={c.label} className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{c.label}</p>
              <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', c.tone)}>Live</span>
            </div>
            <p className="mt-1.5 font-display text-2xl font-bold text-brand-ink">{c.value}</p>
          </div>
        ))}
      </div>

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, reference, parent or email"
              className={`${fieldClass} pl-10`}
            />
          </div>
          <div className="flex gap-2">
            <label className="relative flex-1 sm:w-44">
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={`${fieldClass} pl-9`}>
                <option value="ALL">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            {user?.division === 'ALL' && (
              <select value={division} onChange={(e) => setDivision(e.target.value as typeof division)} className={`${fieldClass} sm:w-52`}>
                <option value="ALL">Both divisions</option>
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">High School</option>
              </select>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Applicant</th>
                <th className="px-4 py-3">Division / class</th>
                <th className="px-4 py-3">Parent / contact</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a.id} className="border-t border-black/5 hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <span className="font-bold text-brand-ink">{a.firstName} {a.surname}</span>
                    <span className="block font-mono text-[10px] text-slate-400">{a.reference}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-slate-600">{a.classApplyingFor}</span>
                    <span className="block text-[10px] text-slate-400">{divisionName(a.division)}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-slate-600">{a.parentName}</span>
                    <span className="block text-[10px] text-slate-400">{a.email}</span>
                  </td>
                  <td className="px-4 py-3"><Badge tone={statusTone(a.status)}>{a.status}</Badge></td>
                  <td className="px-4 py-3 text-slate-400">
                    {new Date(a.submittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => openManage(a)} className="rounded-lg border border-black/10 px-3 py-1.5 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red">
                      Manage
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-400">
                    No applications match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Manage modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.firstName} ${selected.surname}` : ''}
        description={selected ? `${selected.reference} · ${divisionName(selected.division)}` : undefined}
        wide
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ['Class applying for', selected.classApplyingFor],
                ['Gender', selected.gender],
                ['Date of birth', selected.dateOfBirth],
                ['Parent / guardian', selected.parentName],
                ['Email', selected.email],
                ['Phone', selected.phone],
                ['Address', selected.address || '—'],
                ['Previous school', selected.previousSchool || '—'],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                  <p className="mt-0.5 text-[13px] font-medium text-brand-ink">{value}</p>
                </div>
              ))}
            </div>

            {selected.notes && (
              <div className="rounded-xl border border-black/5 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Notes</p>
                <p className="mt-1 text-[13px] leading-6 text-slate-600">{selected.notes}</p>
              </div>
            )}

            <div className="rounded-xl border border-black/5 p-4">
              <p className="text-xs font-bold text-brand-ink">Update application status</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Moving to <strong>Offered</strong> enables the admission letter. Parents see status changes in the portal.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <select value={draftStatus} onChange={(e) => setDraftStatus(e.target.value as ApplicationStatus)} className={fieldClass}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <button type="button" onClick={saveStatus} className="btn-primary shrink-0 !py-2.5 text-[13px]">
                  Save status
                </button>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-black/5 pt-4">
              <button
                type="button"
                onClick={() => printLetter({ ...selected, status: draftStatus })}
                disabled={!['Offered', 'Accepted'].includes(draftStatus)}
                className="btn-outline !py-2.5 text-[13px]"
              >
                <Printer className="h-4 w-4" /> Admission letter
              </button>
              <button type="button" onClick={() => setSelected(null)} className="btn-dark !py-2.5 text-[13px]">
                Close
              </button>
            </div>
            {!['Offered', 'Accepted'].includes(draftStatus) && (
              <p className="text-right text-[10px] text-slate-400">
                Set the status to Offered or Accepted to generate an admission letter.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* New application modal */}
      <Modal
        open={showNew}
        onClose={() => setShowNew(false)}
        title="New admission application"
        description="Record an application received in person or by phone."
        wide
      >
        <form onSubmit={createApplication} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Child's surname" required>
              <input value={newForm.surname} onChange={(e) => setNewForm({ ...newForm, surname: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Child's first name" required>
              <input value={newForm.firstName} onChange={(e) => setNewForm({ ...newForm, firstName: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Division" required>
              <select
                value={newForm.division}
                onChange={(e) =>
                  setNewForm({
                    ...newForm,
                    division: e.target.value as 'NURSERY_PRIMARY' | 'HIGH_SCHOOL',
                    classApplyingFor: classesByDivision[e.target.value as 'NURSERY_PRIMARY' | 'HIGH_SCHOOL'][0],
                  })
                }
                className={fieldClass}
              >
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">International High School</option>
              </select>
            </Field>
            <Field label="Class applying for" required>
              <select value={newForm.classApplyingFor} onChange={(e) => setNewForm({ ...newForm, classApplyingFor: e.target.value })} className={fieldClass}>
                {classesByDivision[newForm.division].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Gender" required>
              <select value={newForm.gender} onChange={(e) => setNewForm({ ...newForm, gender: e.target.value })} className={fieldClass}>
                <option>Female</option>
                <option>Male</option>
              </select>
            </Field>
            <Field label="Date of birth" required>
              <input type="date" value={newForm.dateOfBirth} onChange={(e) => setNewForm({ ...newForm, dateOfBirth: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Parent / guardian name" required>
              <input value={newForm.parentName} onChange={(e) => setNewForm({ ...newForm, parentName: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Relationship">
              <select value={newForm.relationship} onChange={(e) => setNewForm({ ...newForm, relationship: e.target.value })} className={fieldClass}>
                <option>Mother</option>
                <option>Father</option>
                <option>Guardian</option>
                <option>Other</option>
              </select>
            </Field>
            <Field label="Email" required>
              <input type="email" value={newForm.email} onChange={(e) => setNewForm({ ...newForm, email: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Phone" required>
              <input value={newForm.phone} onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })} className={fieldClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowNew(false)} className="btn-outline !py-2.5 text-[13px]">
              Cancel
            </button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <FileText className="h-4 w-4" /> Create application
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
