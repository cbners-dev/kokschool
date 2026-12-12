import { useState } from 'react';
import { Save, ShieldCheck, UserCog } from 'lucide-react';
import { useDataStore, teacherClassNames } from '@/store/useDataStore';
import { DEMO_ACCOUNTS, DIVISION_LABELS, ROLE_LABELS, useAuthStore } from '@/store/useAuthStore';
import { Badge, Field, Panel, fieldClass } from '@/components/portal/ui';
import { STAFF_PERMISSION_ROWS, canManage } from '@/lib/access';

const staffColumns = [
  { role: 'ADMIN', label: 'Admin' },
  { role: 'REGISTRAR', label: 'Registrar' },
  { role: 'ACCOUNTANT', label: 'Accountant' },
  { role: 'LIBRARIAN', label: 'Librarian' },
  { role: 'TEACHER', label: 'Teacher' },
] as const;

export default function PortalTeam() {
  const user = useAuthStore((s) => s.user);
  const { students, teacherAssignments, upsertTeacherAssignment } = useDataStore();
  const canEdit = canManage(user?.role, 'team');
  const teachers = DEMO_ACCOUNTS.filter((a) => a.user.role === 'TEACHER');
  const [drafts, setDrafts] = useState<Record<string, { className: string; subjects: string }>>({});
  const [msg, setMsg] = useState('');

  const getDraft = (userId: string) => {
    if (drafts[userId]) return drafts[userId];
    const current = teacherAssignments.find((a) => a.userId === userId);
    const names = teacherClassNames(current);
    return {
      className: names.join(', '),
      subjects: (current?.subjects ?? []).join(', '),
    };
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Team & roles</h1>
        <p className="mt-1 text-sm text-slate-500">
          Portal access is scoped by role and division, so staff only see the students and records they are responsible
          for.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Portal users', value: DEMO_ACCOUNTS.length },
          { label: 'Students on roll', value: students.length },
          { label: 'Divisions', value: 2 },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{s.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-brand-ink">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel title="Portal users" description="Demo accounts available on this deployment" action={<UserCog className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Division scope</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_ACCOUNTS.map((account) => (
                <tr key={account.user.id} className="border-t border-black/5">
                  <td className="px-4 py-3">
                    <span className="font-bold text-brand-ink">{account.user.name}</span>
                    <span className="block text-[10px] text-slate-400">{account.user.title}</span>
                  </td>
                  <td className="px-4 py-3"><Badge tone="gold">{ROLE_LABELS[account.user.role]}</Badge></td>
                  <td className="px-4 py-3 text-slate-500">{DIVISION_LABELS[account.user.division]}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{account.email}</td>
                  <td className="px-4 py-3"><Badge tone="emerald">Active</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Teacher class/subject assignments" description="Primary teachers are class-based (one class). Secondary teachers are subject-based (classes + subjects). This controls which students and result subjects a teacher can manage." bodyClassName="p-4">
        {msg && <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>}
        <div className="space-y-3">
          {teachers.map((t) => {
            const d = getDraft(t.user.id);
            const isPrimary = t.user.division === 'NURSERY_PRIMARY';
            return (
              <div key={t.user.id} className="rounded-xl border border-black/5 bg-slate-50/60 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-brand-ink">{t.user.name}</p>
                    <p className="text-[11px] text-slate-500">{DIVISION_LABELS[t.user.division]} • {t.email}</p>
                  </div>
                  <Badge tone={isPrimary ? 'gold' : 'slate'}>{isPrimary ? 'Class teacher' : 'Subject teacher'}</Badge>
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-[280px_1fr_auto]">
                  <Field label={isPrimary ? 'Assigned class' : 'Assigned classes (comma-separated)'} hint={isPrimary ? 'One class only for primary class teachers.' : 'Example: JSS 1, JSS 2, SSS 1'}>
                    <input className={fieldClass} disabled={!canEdit} value={d.className} onChange={(e)=>setDrafts((p)=>({ ...p, [t.user.id]: { ...getDraft(t.user.id), className: e.target.value } }))} placeholder={isPrimary ? 'Primary 3' : 'JSS 1, JSS 2, SSS 1'} />
                  </Field>
                  <Field label={isPrimary ? 'Subjects (leave blank = class teacher)' : 'Subjects (comma-separated)'} hint={isPrimary ? 'Primary class teacher can record all subjects for the class.' : 'Example: Mathematics, Further Mathematics'}>
                    <input className={fieldClass} disabled={!canEdit} value={d.subjects} onChange={(e)=>setDrafts((p)=>({ ...p, [t.user.id]: { ...getDraft(t.user.id), subjects: e.target.value } }))} placeholder={isPrimary ? 'Leave blank' : 'Mathematics, English Language'} />
                  </Field>
                  <div className="flex items-end">
                    <button type="button" disabled={!canEdit} className="btn-primary !py-2.5 text-[12px] disabled:opacity-50" onClick={()=>{
                      const draft = getDraft(t.user.id);
                      const classNames = draft.className.split(',').map((x)=>x.trim()).filter(Boolean);
                      const subjects = draft.subjects.split(',').map((x)=>x.trim()).filter(Boolean);
                      upsertTeacherAssignment({ userId: t.user.id, className: classNames[0], classNames, subjects });
                      setMsg('Saved assignment for ' + t.user.name + '.');
                      window.setTimeout(()=>setMsg(''), 3000);
                    }}><Save className="h-4 w-4" /> Save</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {!canEdit && <p className="mt-3 text-[11px] text-slate-400">Only admins can change teacher assignments.</p>}
      </Panel>

            <Panel title="Role permissions" description="What each staff role can access in the portal" action={<ShieldCheck className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-center text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3 text-left">Area</th>
                <th className="px-3 py-3">Admin</th>
                <th className="px-3 py-3">Registrar</th>
                <th className="px-3 py-3">Accountant</th>
                <th className="px-3 py-3">Librarian</th>
                <th className="px-3 py-3">Teacher</th>
              </tr>
            </thead>
            <tbody>
              {STAFF_PERMISSION_ROWS.map((permission) => {
                const allowed = permission.allowed;
                return (
                  <tr key={permission.area} className="border-t border-black/5">
                    <td className="px-4 py-2.5 text-left">
                      <span className="block font-medium text-brand-ink">{permission.area}</span>
                      <span className="block text-[10px] text-slate-400">{permission.description}</span>
                    </td>
                    {staffColumns.map((column) => {
                      const isAllowed = allowed.includes(column.role);
                      return (
                        <td key={column.role} className="px-3 py-2.5">
                          <span className={isAllowed ? 'font-bold text-emerald-600' : 'text-slate-300'}>
                            {isAllowed ? 'Yes' : '—'}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="rounded-2xl border border-brand-gold/40 bg-brand-cream p-5">
        <h2 className="text-sm font-bold text-brand-ink">Division-scoped administration</h2>
        <p className="mt-1.5 text-[13px] leading-6 text-slate-600">
          A Head of Nursery &amp; Primary or Head of High School can be given an <strong>ADMIN</strong> account scoped to
          their division. They see admissions, students, fees and results for their division only — while the whole-school
          administrator retains access to both. This is a KOK enhancement not present in the base EduMachine system.
        </p>
      </div>
    </div>
  );
}
