import { useMemo, useState } from 'react';
import { Pencil, Plus, Save, Search, ShieldCheck, Trash2, UserCog, Users } from 'lucide-react';
import { fullName, teacherClassNames, useDataStore, type PortalPerson } from '@/store/useDataStore';
import { DEMO_ACCOUNTS, DIVISION_LABELS, ROLE_LABELS, useAuthStore, type Division } from '@/store/useAuthStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { STAFF_PERMISSION_ROWS, canManage } from '@/lib/access';
import { divisionMatches, useActiveDivision } from '@/lib/division';
import { addressedName, embeddedTitleOf, normaliseSalutation, SALUTATION_OPTIONS } from '@/lib/names';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/cn';

const staffColumns = [
  { role: 'ADMIN', label: 'Admin' },
  { role: 'REGISTRAR', label: 'Registrar' },
  { role: 'ACCOUNTANT', label: 'Accountant' },
  { role: 'LIBRARIAN', label: 'Librarian' },
  { role: 'TEACHER', label: 'Teacher' },
] as const;

const PERSON_ROLES: PortalPerson['role'][] = ['ADMIN','ADMIN_PRIMARY','ADMIN_SECONDARY','REGISTRAR','ACCOUNTANT','LIBRARIAN','TEACHER','PARENT','STUDENT'];

type PersonDraft = {
  id: string | null;
  name: string;
  email: string;
  role: PortalPerson['role'];
  division: Division;
  salutation: string;
  title: string;
  phone: string;
  linkedStudentIds: string;
  active: boolean;
};

const emptyPerson = (role: PortalPerson['role'], division: Division = 'ALL'): PersonDraft => ({
  id: null, name: '', email: '', role,
  division:
    role === 'ADMIN_PRIMARY' ? 'NURSERY_PRIMARY'
      : role === 'ADMIN_SECONDARY' ? 'HIGH_SCHOOL'
        : role === 'TEACHER' ? division
          : 'ALL',
  salutation: '', title: '', phone: '', linkedStudentIds: '', active: true,
});

export default function PortalTeam() {
  const user = useAuthStore((s) => s.user);
  const { division: activeDivision } = useActiveDivision();
  const { students, teacherAssignments, upsertTeacherAssignment, people, upsertPerson, removePerson, updateStudent, removeStudent } = useDataStore();
  const canEdit = canManage(user?.role, 'team');
  const [tab, setTab] = useState<'students' | 'parents' | 'staff' | 'teachers'>('students');
  const [q, setQ] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { className: string; subjects: string }>>({});
  const [msg, setMsg] = useState('');
  const [editingPerson, setEditingPerson] = useState<PersonDraft | null>(null);
  const [deletingPerson, setDeletingPerson] = useState<PortalPerson | null>(null);

  const allPeople = useMemo(() => {
    // merge demo accounts as base + store people overrides/additions
    const byEmail = new Map<string, PortalPerson & { roleLabel?: string }>();
    for (const a of DEMO_ACCOUNTS) {
      if (a.user.role === 'SUPER_ADMIN') continue; // managed separately
      byEmail.set(a.email.toLowerCase(), {
        id: a.user.id, name: a.user.name, email: a.email, role: a.user.role as PortalPerson['role'], division: a.user.division,
        salutation: a.user.salutation ?? embeddedTitleOf(a.user.name),
        title: a.user.title, phone: a.user.phone, linkedStudentIds: a.user.linkedStudentIds, active: true,
      });
    }
    for (const p of people) byEmail.set(p.email.toLowerCase(), { ...(byEmail.get(p.email.toLowerCase()) as PortalPerson), ...p, active: p.active !== false });
    return [...byEmail.values()].sort((a,b)=>a.name.localeCompare(b.name));
  }, [people]);

  const divisionStudents = useMemo(
    () => students.filter((st) => st.division === activeDivision),
    [students, activeDivision],
  );

  const staffAccounts = useMemo(
    () => allPeople.filter((a) => !['PARENT', 'STUDENT'].includes(a.role) && divisionMatches(activeDivision, a.division)),
    [allPeople, activeDivision],
  );
  const teacherAccounts = useMemo(
    () => allPeople.filter((a) => a.role === 'TEACHER' && divisionMatches(activeDivision, a.division)),
    [allPeople, activeDivision],
  );
  const parentAccounts = useMemo(
    () =>
      allPeople.filter((a) => {
        if (a.role !== 'PARENT') return false;
        const ids = new Set(a.linkedStudentIds ?? []);
        return divisionStudents.some(
          (st) => ids.has(st.id) || st.guardianEmail?.toLowerCase() === a.email.toLowerCase(),
        );
      }),
    [allPeople, divisionStudents],
  );

  const filteredStudents = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return divisionStudents;
    return divisionStudents.filter((st) => `${fullName(st)} ${st.admissionNo} ${st.className} ${st.guardianName} ${st.guardianEmail ?? ''}`.toLowerCase().includes(needle));
  }, [divisionStudents, q]);

  const filteredParents = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return parentAccounts.filter((a) => {
      const wards = divisionStudents.filter((st) => (a.linkedStudentIds ?? []).includes(st.id) || st.guardianEmail?.toLowerCase() === a.email.toLowerCase());
      const hay = `${a.salutation ?? ''} ${a.name} ${a.email} ${wards.map((w) => fullName(w)).join(' ')}`.toLowerCase();
      return !needle || hay.includes(needle);
    });
  }, [parentAccounts, divisionStudents, q]);

  const filteredStaff = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return staffAccounts.filter((a) => !needle || `${a.salutation ?? ''} ${a.name} ${a.email} ${ROLE_LABELS[a.role]} ${DIVISION_LABELS[a.division]}`.toLowerCase().includes(needle));
  }, [staffAccounts, q]);

  const filteredTeachers = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return teacherAccounts.filter((a) => {
      const asg = teacherAssignments.find((x) => x.userId === a.id);
      const classes = teacherClassNames(asg).join(' ');
      const subjects = (asg?.subjects ?? []).join(' ');
      const hay = `${a.salutation ?? ''} ${a.name} ${a.email} ${DIVISION_LABELS[a.division]} ${classes} ${subjects}`.toLowerCase();
      return !needle || hay.includes(needle);
    });
  }, [teacherAccounts, teacherAssignments, q]);

  const getDraft = (userId: string) => {
    if (drafts[userId]) return drafts[userId];
    const current = teacherAssignments.find((a) => a.userId === userId);
    const names = teacherClassNames(current);
    return { className: names.join(', '), subjects: (current?.subjects ?? []).join(', ') };
  };

  const saveAssignment = (teacherId: string, division: Division) => {
    const d = getDraft(teacherId);
    const classNames = d.className.split(',').map((s) => s.trim()).filter(Boolean);
    const subjects = d.subjects.split(',').map((s) => s.trim()).filter(Boolean);
    upsertTeacherAssignment({
      userId: teacherId,
      className: classNames[0],
      classNames: division === 'NURSERY_PRIMARY' ? (classNames[0] ? [classNames[0]] : []) : classNames,
      subjects: division === 'HIGH_SCHOOL' ? subjects : [],
    });
    setMsg('Teacher assignment saved.');
    window.setTimeout(() => setMsg(''), 2500);
  };

  const openAddPerson = () => {
    const role: PortalPerson['role'] = tab === 'parents' ? 'PARENT' : tab === 'teachers' ? 'TEACHER' : 'REGISTRAR';
    setEditingPerson(emptyPerson(role, activeDivision));
  };
  const openEditPerson = (p: PortalPerson) => {
    setEditingPerson({ id: p.id, name: p.name, email: p.email, role: p.role, division: p.division, salutation: p.salutation ?? embeddedTitleOf(p.name), title: p.title ?? '', phone: p.phone ?? '', linkedStudentIds: (p.linkedStudentIds ?? []).join(', '), active: p.active !== false });
  };
  const savePerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPerson) return;
    const name = editingPerson.name.trim();
    const email = editingPerson.email.trim().toLowerCase();
    if (!name || !email) return;
    const id = editingPerson.id || ('usr-' + editingPerson.role.toLowerCase() + '-' + Date.now());
    const linkedStudentIds = editingPerson.linkedStudentIds.split(',').map((s)=>s.trim()).filter(Boolean);
    const salutation = normaliseSalutation(editingPerson.salutation) || undefined;
    upsertPerson({ id, name, email, role: editingPerson.role, division: editingPerson.division, salutation, title: editingPerson.title.trim() || undefined, phone: editingPerson.phone.trim() || undefined, linkedStudentIds: linkedStudentIds.length ? linkedStudentIds : undefined, active: editingPerson.active });
    let syncFailed = false;
    if (supabase) {
      const { error } = await supabase.rpc('admin_set_profile_salutation', {
        p_email: email,
        p_salutation: salutation ?? '',
      });
      if (error) {
        syncFailed = true;
        console.warn('[team] could not sync profile title:', error.message);
      }
    }
    setMsg(
      (editingPerson.id ? 'Person updated.' : 'Person added.') +
        (syncFailed
          ? ' (Portal record saved; account title sync will retry after the database update.)'
          : ' (Portal record and title saved.)'),
    );
    window.setTimeout(() => setMsg(''), 3000);
    setEditingPerson(null);
  };
  const confirmDeletePerson = () => {
    if (!deletingPerson) return;
    removePerson(deletingPerson.id);
    setMsg('Person removed from portal records.');
    window.setTimeout(() => setMsg(''), 2500);
    setDeletingPerson(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Students, Parents, Staff & Teachers Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage students, parents, staff and teachers from one place. Admins can review people records, access scope, and assign teachers to classes/subjects.
        </p>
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
              <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${tab === t.key ? 'border-brand-red bg-brand-red text-white' : 'border-black/10 bg-white text-brand-ink hover:border-brand-red/40 hover:text-brand-red'}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row lg:max-w-xl">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'students' ? 'Search student, class, guardian...' : tab === 'parents' ? 'Search parent or ward...' : tab === 'teachers' ? 'Search teacher, class, subject...' : 'Search staff name, role...'} className={`${fieldClass} pl-10`} />
            </div>
            {canEdit && tab !== 'students' && (
              <button type="button" className="btn-primary !py-2.5 text-[12px]" onClick={openAddPerson}><Plus className="h-4 w-4" /> Add {tab === 'parents' ? 'parent' : tab === 'teachers' ? 'teacher' : 'staff'}</button>
            )}
            {canEdit && tab === 'students' && <a href="/portal/students" className="btn-outline !py-2.5 text-[12px]">Open full student directory</a>}
          </div>
        </div>
        {msg && <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700">{msg}</p>}
      </Panel>

      {tab === 'students' && (
        <Panel title="Students" description="Student records available to admins for management and oversight" action={<a href="/portal/students" className="text-[11px] font-semibold text-brand-red hover:underline">Open student directory</a>} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Guardian</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="px-4 py-3">Status</th>
                  {canEdit && <th className="px-4 py-3 text-right">Actions</th>}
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
                    {canEdit && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <select value={st.status} onChange={(e)=>updateStudent(st.id,{status: e.target.value as typeof st.status})} className="rounded-lg border border-black/10 bg-white px-2 py-1 text-[10px] text-brand-ink">
                            {['Active','Graduated','Transferred','Withdrawn','Suspended'].map((s)=><option key={s} value={s}>{s}</option>)}
                          </select>
                          <button type="button" onClick={()=>{ if(confirm('Remove this student record?')) removeStudent(st.id); }} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50"><Trash2 className="h-3 w-3" />Remove</button>
                        </div>
                      </td>
                    )}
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
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Linked wards</th>
                  <th className="px-4 py-3">Status</th>
                  {canEdit && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredParents.map((a) => {
                  const wards = divisionStudents.filter((st) => (a.linkedStudentIds ?? []).includes(st.id) || st.guardianEmail?.toLowerCase() === a.email.toLowerCase());
                  const formal = addressedName(a.name, a.salutation);
                  const title = a.salutation || embeddedTitleOf(a.name);
                  return (
                    <tr key={a.id} className="border-t border-black/5">
                      <td className="px-4 py-3 font-semibold text-brand-ink">{title || '—'}</td>
                      <td className="px-4 py-3"><span className="font-bold text-brand-ink">{formal}</span><span className="block text-[10px] text-slate-400">{formal !== a.name ? a.name : (a.title || 'Parent / Guardian')}</span></td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{a.email}</td>
                      <td className="px-4 py-3 text-slate-600">{wards.length ? wards.map((w) => `${fullName(w)} (${w.className})`).join(', ') : '—'}</td>
                      <td className="px-4 py-3"><Badge tone={a.active === false ? 'slate' : 'emerald'}>{a.active === false ? 'Inactive' : 'Active'}</Badge></td>
                      {canEdit && <td className="px-4 py-3 text-right"><div className="inline-flex gap-2"><button type="button" onClick={()=>openEditPerson(a)} className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="h-3 w-3"/>Edit</button><button type="button" onClick={()=>setDeletingPerson(a)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50"><Trash2 className="h-3 w-3"/>Remove</button></div></td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredParents.length === 0 && <div className="p-4"><EmptyState icon="Users" title="No parents found" description="Try a different search or add a parent record." /></div>}
        </Panel>
      )}

      {tab === 'staff' && (
        <Panel title="Staff accounts" description="Administrative and support staff portal users" action={<UserCog className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-xs">
              <thead className="bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Division scope</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Status</th>
                  {canEdit && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredStaff.map((account) => {
                  const formal = addressedName(account.name, account.salutation);
                  const title = account.salutation || embeddedTitleOf(account.name);
                  const subtitle = account.name !== formal ? `${account.name} · ${account.title || ROLE_LABELS[account.role]}` : (account.title || ROLE_LABELS[account.role]);
                  return (
                    <tr key={account.id} className="border-t border-black/5">
                      <td className="px-4 py-3 font-semibold text-brand-ink">{title || '—'}</td>
                      <td className="px-4 py-3"><span className="font-bold text-brand-ink">{formal}</span><span className="block text-[10px] text-slate-400">{subtitle}</span></td>
                      <td className="px-4 py-3"><Badge tone="gold">{ROLE_LABELS[account.role]}</Badge></td>
                      <td className="px-4 py-3 text-slate-500">{DIVISION_LABELS[account.division]}</td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{account.email}</td>
                      <td className="px-4 py-3"><Badge tone={account.active === false ? 'slate' : 'emerald'}>{account.active === false ? 'Inactive' : 'Active'}</Badge></td>
                      {canEdit && <td className="px-4 py-3 text-right"><div className="inline-flex gap-2"><button type="button" onClick={()=>openEditPerson(account)} className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:bg-slate-50"><Pencil className="h-3 w-3"/>Edit</button><button type="button" onClick={()=>setDeletingPerson(account)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50"><Trash2 className="h-3 w-3"/>Remove</button></div></td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredStaff.length === 0 && <div className="p-4"><EmptyState icon="UserCog" title="No staff found" description="Try a different search or add a staff record." /></div>}
        </Panel>
      )}

      {tab === 'teachers' && (
        <Panel title="Teachers & class/subject assignments" description="Primary teachers are class-based (one class). Secondary teachers are subject-based (classes + subjects). This controls which students and result subjects a teacher can manage." bodyClassName="p-4">
        {msg && <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-700">{msg}</p>}
        <div className="space-y-3">
          {filteredTeachers.map((t) => {
            const d = getDraft(t.id);
            const isPrimary = t.division === 'NURSERY_PRIMARY';
            return (
              <div key={t.id} className="rounded-2xl border border-black/10 bg-white p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-brand-ink">{t.name}</p>
                    <p className="text-[11px] text-slate-400">{t.title || 'Teacher'} · {DIVISION_LABELS[t.division]}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={isPrimary ? 'emerald' : 'sky'}>{isPrimary ? 'Class-based' : 'Subject-based'}</Badge>
                    {canEdit && <button type="button" onClick={()=>openEditPerson(t)} className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-white px-2 py-1 text-[10px] font-semibold text-brand-ink hover:bg-slate-50"><Pencil className="h-3 w-3"/>Edit</button>}
                  </div>
                </div>
                <div className={cn('grid gap-3', isPrimary ? 'sm:grid-cols-[1fr_auto]' : 'sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]')}>
                  <Field label={isPrimary ? 'Assigned class' : 'Assigned classes'} hint={isPrimary ? 'One class for primary teacher.' : 'Comma-separated (e.g. JSS 1, JSS 2, SSS 1).'}>
                    <input className={fieldClass} value={d.className} onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, className: e.target.value } })} placeholder={isPrimary ? 'e.g. Primary 3' : 'e.g. JSS 1, JSS 2, SSS 1'} />
                  </Field>
                  {!isPrimary && (
                    <Field label="Subjects" hint="Comma-separated subjects this teacher handles.">
                      <input className={fieldClass} value={d.subjects} onChange={(e) => setDrafts({ ...drafts, [t.id]: { ...d, subjects: e.target.value } })} placeholder="e.g. Mathematics, Further Mathematics" />
                    </Field>
                  )}
                  <div className="flex items-end">
                    <button type="button" disabled={!canEdit} onClick={() => saveAssignment(t.id, t.division)} className="btn-primary w-full !py-2.5 text-[12px] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
                      <Save className="h-4 w-4" /> Save
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredTeachers.length === 0 && <EmptyState icon="UserCog" title="No teachers found" description="Try a different search or add a teacher record." />}
        </div>
        {!canEdit && <p className="mt-3 text-[11px] text-slate-500">Only admins can change teacher assignments.</p>}
      </Panel>
      )}

      <Panel
        title="Permissions matrix"
        description="A clear view of what each operational role can do"
        action={<ShieldCheck className="h-4 w-4 text-slate-400" />}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Area</th>
                {staffColumns.map((c) => (
                  <th key={c.role} className="px-4 py-3">{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {STAFF_PERMISSION_ROWS.map((row) => (
                <tr key={row.area} className="border-t border-black/5 align-top">
                  <td className="px-4 py-3 font-semibold text-brand-ink">{row.area}</td>
                  {staffColumns.map((c) => {
                    const allowed = (row as { allowed?: readonly string[] }).allowed?.includes(c.role);
                    return <td key={c.role} className="px-4 py-3 text-slate-500">{allowed ? <span className="font-semibold text-emerald-700">Yes</span> : <span className="text-slate-300">No</span>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={!!editingPerson} title={editingPerson?.id ? 'Edit person' : 'Add person'} description="Manage portal person record (role, division, contact, linked students)." onClose={() => setEditingPerson(null)} wide>
        {editingPerson && (
          <form className="space-y-4" onSubmit={savePerson}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title" hint="Salutation used with their surname, e.g. Mr., Mrs., Dr.">
                <select className={fieldClass} value={editingPerson.salutation} onChange={(e)=>setEditingPerson({...editingPerson,salutation:e.target.value})}>
                  <option value="">No title</option>
                  {SALUTATION_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                  {editingPerson.salutation && !(SALUTATION_OPTIONS as readonly string[]).includes(editingPerson.salutation) && (
                    <option value={editingPerson.salutation}>{editingPerson.salutation}</option>
                  )}
                </select>
              </Field>
              <Field label="Full name" required><input className={fieldClass} value={editingPerson.name} onChange={(e)=>setEditingPerson({...editingPerson,name:e.target.value})} required /></Field>
              <Field label="Email" required><input type="email" className={fieldClass} value={editingPerson.email} onChange={(e)=>setEditingPerson({...editingPerson,email:e.target.value})} required /></Field>
              <Field label="Position / role"><input className={fieldClass} value={editingPerson.title} onChange={(e)=>setEditingPerson({...editingPerson,title:e.target.value})} placeholder="e.g. Class Teacher, Bursar" /></Field>
              <Field label="Role" required>
                <select className={fieldClass} value={editingPerson.role} onChange={(e)=>setEditingPerson({...editingPerson, role:e.target.value as PortalPerson['role']})}>
                  {PERSON_ROLES.map((r)=><option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
              </Field>
              <Field label="Division scope" required>
                <select className={fieldClass} value={editingPerson.division} onChange={(e)=>setEditingPerson({...editingPerson, division:e.target.value as Division})}>
                  <option value={activeDivision}>{DIVISION_LABELS[activeDivision]}</option>
                  <option value="ALL">All divisions</option>
                </select>
              </Field>
              <Field label="Phone"><input className={fieldClass} value={editingPerson.phone} onChange={(e)=>setEditingPerson({...editingPerson,phone:e.target.value})} /></Field>
              <Field label="Linked student IDs" hint="Comma-separated student IDs (for parent/student accounts), e.g. kok-1002, kok-1008">
                <input className={fieldClass} value={editingPerson.linkedStudentIds} onChange={(e)=>setEditingPerson({...editingPerson,linkedStudentIds:e.target.value})} placeholder="kok-1002" />
              </Field>
              <label className="flex items-end gap-3 pb-1">
                <span className="flex items-center gap-3 rounded-xl border border-black/10 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-brand-ink">
                  <input type="checkbox" checked={editingPerson.active} onChange={(e)=>setEditingPerson({...editingPerson,active:e.target.checked})} className="h-4 w-4 accent-brand-red" />
                  Active
                </span>
              </label>
            </div>
            <p className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">This saves the portal management record and syncs it to the portal data store. Creating a real Supabase login account/password for a new person still requires a server-side admin action (Supabase Auth).</p>
            <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
              <button type="button" className="btn-outline" onClick={()=>setEditingPerson(null)}>Cancel</button>
              <button type="submit" className="btn-primary">{editingPerson.id ? 'Save changes' : 'Add person'}</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={!!deletingPerson} title="Remove person record" description="This removes the person from portal management records." onClose={() => setDeletingPerson(null)} >
        {deletingPerson && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Remove <span className="font-semibold text-brand-ink">{deletingPerson.name}</span> ({deletingPerson.email})?</p>
            <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
              <button type="button" className="btn-outline" onClick={()=>setDeletingPerson(null)}>Cancel</button>
              <button type="button" className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700" onClick={confirmDeletePerson}>Remove</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
