import { useMemo, useState } from 'react';
import { Save, Search, ShieldCheck, UserCog, Users } from 'lucide-react';
import { fullName, teacherClassNames, useDataStore } from '@/store/useDataStore';
import { DEMO_ACCOUNTS, DIVISION_LABELS, ROLE_LABELS, useAuthStore } from '@/store/useAuthStore';
import { Badge, EmptyState, Field, Panel, fieldClass } from '@/components/portal/ui';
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
  const [tab, setTab] = useState<'students' | 'parents' | 'staff' | 'teachers'>('students');
  const [q, setQ] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { className: string; subjects: string }>>({});
  const [msg, setMsg] = useState('');

  const staffAccounts = useMemo(() => DEMO_ACCOUNTS.filter((a) => !['PARENT', 'STUDENT'].includes(a.user.role)), []);
  const teacherAccounts = useMemo(() => DEMO_ACCOUNTS.filter((a) => a.user.role === 'TEACHER'), []);
  const parentAccounts = useMemo(() => DEMO_ACCOUNTS.filter((a) => a.user.role === 'PARENT'), []);

  const filteredStudents = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return students;
    return students.filter((st) => `${fullName(st)} ${st.admissionNo} ${st.className} ${st.guardianName} ${st.guardianEmail ?? ''}`.toLowerCase().includes(needle));
  }, [students, q]);

  const filteredParents = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return parentAccounts.filter((a) => {
      const wards = students.filter((st) => (a.user.linkedStudentIds ?? []).includes(st.id));
      const hay = `${a.user.name} ${a.email} ${wards.map((w) => fullName(w)).join(' ')}`.toLowerCase();
      return !needle || hay.includes(needle);
    });
  }, [parentAccounts, students, q]);

  const filteredStaff = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return staffAccounts.filter((a) => !needle || `${a.user.name} ${a.email} ${ROLE_LABELS[a.user.role]} ${DIVISION_LABELS[a.user.division]}`.toLowerCase().includes(needle));
  }, [staffAccounts, q]);

  const filteredTeachers = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return teacherAccounts.filter((a) => {
      const asg = teacherAssignments.find((x) => x.userId === a.user.id);
      const classes = teacherClassNames(asg).join(' ');
      const subjects = (asg?.subjects ?? []).join(' ');
      const hay = `${a.user.name} ${a.email} ${DIVISION_LABELS[a.user.division]} ${classes} ${subjects}`.toLowerCase();
      return !needle || hay.includes(needle);
    });
  }, [teacherAccounts, teacherAssignments, q]);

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
        <h1 className="font-display text-2xl font-bold text-brand-ink">Students, Parents, Staff & Teachers Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage students, parents, staff and teachers from one place. Admins can review people records, access scope, and assign teachers to classes/subjects.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Students', value: students.length },
          { label: 'Parents', value: parentAccounts.length },
          { label: 'Staff', value: staffAccounts.length },
          { label: 'Teachers', value: teacherAccounts.length },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{s.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-brand-ink">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel bodyClassName="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {([
              { key: 'students', label: 'Students' },
              { key: 'parents', label: 'Parents' },
              { key: 'staff', label: 'Staff' },
              { key: 'teachers', label: 'Teachers' },
            ] as const).map((t) => (
              <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === t.key ? 'border-brand-red bg-brand-red text-white' : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red'}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'students' ? 'Search student, class, guardian...' : tab === 'parents' ? 'Search parent or ward...' : tab === 'teachers' ? 'Search teacher, class, subject...' : 'Search staff name, role...'} className={`${fieldClass} pl-10`} />
          </div>
        </div>
      </Panel>

      {tab === 'students' && (
        <Panel title="Students" description="Student records available to admins for management and oversight" action={<a href="/portal/students" className="text-[11px] font-semibold text-brand-red hover:underline">Open student directory</a>} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Guardian</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((st) => (
                  <tr key={st.id} className="border-t border-black/5">
                    <td className="px-4 py-3"><span className="font-bold text-brand-ink">{fullName(st)}</span><span className="block text-[10px] text-slate-400">{st.admissionNo}</span></td>
                    <td className="px-4 py-3 text-slate-600">{st.className}</td>
                    <td className="px-4 py-3 text-slate-500"><span className="block">{st.guardianName}</span><span className="block text-[10px] text-slate-400">{st.guardianEmail ?? st.guardianPhone}</span></td>
                    <td className="px-4 py-3 text-slate-500">{DIVISION_LABELS[st.division]}</td>
                    <td className="px-4 py-3"><Badge tone={st.status === 'Active' ? 'emerald' : 'slate'}>{st.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredStudents.length === 0 && <div className="p-4"><EmptyState icon="Users" title="No students found" description="Try a different search." /></div>}
        </Panel>
      )}

      {tab === 'parents' && (
        <Panel title="Parents" description="Parent portal accounts and linked wards" action={<Users className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Linked wards</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredParents.map((a) => {
                  const wards = students.filter((st) => (a.user.linkedStudentIds ?? []).includes(st.id));
                  return (
                    <tr key={a.user.id} className="border-t border-black/5">
                      <td className="px-4 py-3"><span className="font-bold text-brand-ink">{a.user.name}</span><span className="block text-[10px] text-slate-400">{a.user.title}</span></td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{a.email}</td>
                      <td className="px-4 py-3 text-slate-600">{wards.length ? wards.map((w) => `${fullName(w)} (${w.className})`).join(', ') : '—'}</td>
                      <td className="px-4 py-3"><Badge tone="emerald">Active</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredParents.length === 0 && <div className="p-4"><EmptyState icon="Users" title="No parents found" description="Try a different search." /></div>}
        </Panel>
      )}

      {tab === 'staff' && (
        <Panel title="Staff accounts" description="Administrative and support staff portal users" action={<UserCog className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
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
                {filteredStaff.map((account) => (
                  <tr key={account.user.id} className="border-t border-black/5">
                    <td className="px-4 py-3"><span className="font-bold text-brand-ink">{account.user.name}</span><span className="block text-[10px] text-slate-400">{account.user.title}</span></td>
                    <td className="px-4 py-3"><Badge tone="gold">{ROLE_LABELS[account.user.role]}</Badge></td>
                    <td className="px-4 py-3 text-slate-500">{DIVISION_LABELS[account.user.division]}</td>
                    <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{account.email}</td>
                    <td className="px-4 py-3"><Badge tone="emerald">Active</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredStaff.length === 0 && <div className="p-4"><EmptyState icon="UserCog" title="No staff found" description="Try a different search." /></div>}
        </Panel>
      )}

      {tab === 'teachers' && (
        <Panel title="Teachers & class/subject assignments" description="Primary teachers are class-based (one class). Secondary teachers are subject-based (classes + subjects). This controls which students and result subjects a teacher can manage." bodyClassName="p-4">
        {msg && <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>}
        <div className="space-y-3">
          {filteredTeachers.map((t) => {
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
          {filteredTeachers.length === 0 && <EmptyState icon="UserCog" title="No teachers found" description="Try a different search." />}
        </div>
        {!canEdit && <p className="mt-3 text-[11px] text-slate-400">Only admins can change teacher assignments.</p>}
      </Panel>
      )}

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
