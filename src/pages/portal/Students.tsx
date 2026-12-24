import { useMemo, useState } from 'react';
import { CheckCircle2, GraduationCap, Loader2, Pencil, Search, Upload, UserPlus, Users, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useEntitlementStore } from '@/store/useEntitlementStore';
import {
  divisionName,
  feeBalance,
  feeStatus,
  fullName,
  getTeacherAssignment,
  naira,
  teacherClassNames,
  useDataStore,
  type DivisionKey,
  type Student,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass, statusTone } from '@/components/portal/ui';
import { StudentImportModal } from '@/components/portal/StudentImportModal';
import { StudentPromotionModal } from '@/components/portal/StudentPromotionModal';
import { canAccessFeature, canManage } from '@/lib/access';
import { flushDataNow } from '@/lib/dataSync';
import { useActiveDivision } from '@/lib/division';
import { CLASSES_BY_DIVISION as classesByDivision } from '@/lib/classes';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const emptyStudent = {
  firstName: '',
  surname: '',
  gender: 'Female' as 'Female' | 'Male',
  division: 'NURSERY_PRIMARY' as DivisionKey,
  className: 'Primary 1',
  arm: 'Gold',
  dateOfBirth: '',
  address: '',
  previousSchool: '',
  guardianName: '',
  guardianEmail: '',
  guardianPhone: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  medicalNotes: '',
  status: 'Active' as Student['status'],
  feesTotal: 0,
};

export default function PortalStudents() {
  const user = useAuthStore((s) => s.user);
  const features = useEntitlementStore((s) => s.features);
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const { students, addStudent, updateStudent, attendance, results, teacherAssignments } = useDataStore();
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importNotice, setImportNotice] = useState('');
  const [showPromotion, setShowPromotion] = useState(false);
  const [promotionNotice, setPromotionNotice] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Student | null>(null);
  const [form, setForm] = useState(emptyStudent);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const myTeacherAssignment = getTeacherAssignment(teacherAssignments, user?.id, user?.legacyId);
  const myTeacherClasses = teacherClassNames(myTeacherAssignment);
  const classOptions = useMemo(() => {
    const pool = students.filter((st) => st.division === activeDivision)
      .filter((st) => (user?.role === 'TEACHER' && myTeacherClasses.length > 0 ? myTeacherClasses.includes(st.className) : true));
    return [...new Set(pool.map((st) => st.className))].sort();
  }, [students, activeDivision, myTeacherClasses, user?.role]);

  const visible = useMemo(() => {
    return students
      .filter((s) => s.division === activeDivision)
      .filter((s) => (classFilter === 'ALL' ? true : s.className === classFilter))
      .filter((s) => {
        if (user?.role === 'TEACHER' && myTeacherClasses.length > 0) {
          return myTeacherClasses.includes(s.className);
        }
        return true;
      })
      .filter((s) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return `${s.firstName} ${s.surname} ${s.admissionNo} ${s.className} ${s.guardianName}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.surname.localeCompare(b.surname));
  }, [students, activeDivision, classFilter, search, myTeacherClasses, user?.role]);

  const canAdd = canManage(user?.role, 'students');
  const showFees = canAccessFeature(user?.role, 'fees', features);
  const showAcademic =
    canAccessFeature(user?.role, 'results', features) ||
    canAccessFeature(user?.role, 'attendance', features);

  const openAdd = () => {
    setImportNotice('');
    setEditId(null);
    setFormError('');
    setForm({ ...emptyStudent, division: activeDivision, className: classesByDivision[activeDivision][0] });
    setShowAdd(true);
  };

  const openEdit = (student: Student) => {
    setEditId(student.id);
    setFormError('');
    setForm({
      firstName: student.firstName,
      surname: student.surname,
      gender: student.gender,
      division: student.division,
      className: student.className,
      arm: student.arm ?? '',
      dateOfBirth: student.dateOfBirth ?? '',
      address: student.address ?? '',
      previousSchool: student.previousSchool ?? '',
      guardianName: student.guardianName,
      guardianEmail: student.guardianEmail,
      guardianPhone: student.guardianPhone,
      emergencyContactName: student.emergencyContactName ?? '',
      emergencyContactPhone: student.emergencyContactPhone ?? '',
      medicalNotes: student.medicalNotes ?? '',
      status: student.status,
      feesTotal: student.feesTotal,
    });
    setSelected(null);
    setShowAdd(true);
  };

  const closeForm = () => {
    if (saving) return;
    setShowAdd(false);
    setEditId(null);
    setFormError('');
    setForm(emptyStudent);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!form.firstName.trim() || !form.surname.trim() || !form.guardianName.trim()) {
      setFormError('First name, surname and guardian name are required.');
      return;
    }

    const startedAt = Date.now();
    setSaving(true);
    setFormError('');
    if (editId) {
      updateStudent(editId, form);
    } else {
      addStudent(form);
    }

    const ok = await flushDataNow();
    // Keep the spinner visible long enough to register even on a fast link.
    await wait(Math.max(0, 650 - (Date.now() - startedAt)));
    setSaving(false);

    if (!ok) {
      setFormError('Saved on this device, but the cloud write failed. It will retry automatically.');
      return;
    }

    setShowAdd(false);
    setEditId(null);
    setForm(emptyStudent);
  };

  const selectedAttendance = selected ? attendance.find((a) => a.studentId === selected.id) : undefined;
  const selectedResult = selected ? results.find((r) => r.studentId === selected.id) : undefined;
  const selectedAverage = selectedResult
    ? Math.round(
        (selectedResult.subjects.reduce((n, s) => n + ((s.ca1 ?? 0) + (s.ca2 ?? 0) + (s.ca3 ?? 0) + (s.ca ?? 0)) + (s.exam ?? 0), 0) / selectedResult.subjects.length) * 10,
      ) / 10
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Student directory</h1>
          <p className="mt-1 text-sm text-slate-500">
            {visible.length} students in view — {divisionName(activeDivision)}
            {canSwitch ? '. Switch school above to view the other directory.' : ''}
          </p>
        </div>
        {canAdd && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-outline !py-2.5 text-[13px]"
              onClick={() => {
                setPromotionNotice('');
                setShowPromotion(true);
              }}
              title="Promote pupils to their next class for the new session"
            >
              <GraduationCap className="h-4 w-4" /> Promote pupils
            </button>
            <button
              type="button"
              className="btn-outline !py-2.5 text-[13px]"
              onClick={() => {
                setImportNotice('');
                setShowImport(true);
              }}
            >
              <Upload className="h-4 w-4" /> Import PDF
            </button>
            <button
              type="button"
              className="btn-primary !py-2.5 text-[13px]"
              onClick={openAdd}
            >
              <UserPlus className="h-4 w-4" /> Add student
            </button>
          </div>
        )}
      </div>

      {importNotice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] font-medium text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1">{importNotice}</p>
          <button
            type="button"
            onClick={() => setImportNotice('')}
            className="rounded p-0.5 text-emerald-700/70 hover:bg-emerald-100 hover:text-emerald-900"
            aria-label="Dismiss import message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {promotionNotice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] font-medium text-emerald-800"
        >
          <GraduationCap className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="flex-1">{promotionNotice}</p>
          <button
            type="button"
            onClick={() => setPromotionNotice('')}
            className="rounded p-0.5 text-emerald-700/70 hover:bg-emerald-100 hover:text-emerald-900"
            aria-label="Dismiss promotion message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, admission number, class or guardian"
              className={`${fieldClass} pl-10`}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={`${fieldClass} sm:w-52`}>
              <option value="ALL">All classes</option>
              {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Division</th>
                <th className="px-4 py-3">Guardian</th>
                <th className="px-4 py-3">Status</th>
                {showFees && <th className="px-4 py-3">Fee balance</th>}
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((s) => (
                <tr key={s.id} className="border-t border-black/5 hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-gold/20 text-[10px] font-extrabold text-brand-gold-dark">
                        {s.firstName[0]}{s.surname[0]}
                      </span>
                      <div>
                        <span className="font-bold text-brand-ink">{fullName(s)}</span>
                        <span className="block font-mono text-[10px] text-slate-400">{s.admissionNo}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{s.className}</td>
                  <td className="px-4 py-3 text-slate-500">{divisionName(s.division)}</td>
                  <td className="px-4 py-3">
                    <span className="text-slate-600">{s.guardianName}</span>
                    <span className="block text-[10px] text-slate-400">{s.guardianPhone}</span>
                  </td>
                  <td className="px-4 py-3"><Badge tone={statusTone(s.status)}>{s.status}</Badge></td>
                  {showFees && (
                    <td className="px-4 py-3">
                      <span className={feeBalance(s) > 0 ? 'font-bold text-brand-red' : 'font-bold text-emerald-600'}>
                        {naira(feeBalance(s))}
                      </span>
                      <span className="block text-[10px] text-slate-400">{feeStatus(s)}</span>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {canAdd && (
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-500 hover:border-brand-red/40 hover:text-brand-red"
                          title="Edit student details"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelected(s)}
                        className="rounded-lg border border-black/10 px-3 py-1.5 text-[11px] font-bold text-brand-ink hover:border-brand-red/40 hover:text-brand-red"
                      >
                        Profile
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={showFees ? 7 : 6} className="px-4 py-12 text-center text-sm text-slate-400">
                    No students match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Student detail */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? fullName(selected) : ''} description={selected?.admissionNo} wide>
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center gap-4 rounded-xl bg-brand-ink p-5 text-white">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-gold/20 text-lg font-extrabold text-brand-gold">
                {selected.firstName[0]}{selected.surname[0]}
              </span>
              <div>
                <p className="font-display text-xl font-bold text-white">{fullName(selected)}</p>
                <p className="text-xs text-white/60">{selected.className} · {divisionName(selected.division)}</p>
                <p className="mt-1 text-[10px] uppercase tracking-wider text-brand-gold">{selected.status} student</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['Admission number', selected.admissionNo],
                  ['Gender', selected.gender],
                  ['Class & arm', `${selected.className}${selected.arm ? ` · ${selected.arm}` : ''}`],
                  ['Date of birth', selected.dateOfBirth ? new Date(selected.dateOfBirth).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : undefined],
                  ['Admitted', new Date(selected.enrolledAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })],
                  ['Session', selected.session],
                  ['Home address', selected.address],
                  ['Previous school', selected.previousSchool],
                  ['Guardian', selected.guardianName],
                  ['Guardian email', selected.guardianEmail],
                  ['Guardian phone', selected.guardianPhone],
                  ['Emergency contact', selected.emergencyContactName ? `${selected.emergencyContactName}${selected.emergencyContactPhone ? ` · ${selected.emergencyContactPhone}` : ''}` : undefined],
                  ['Medical notes', selected.medicalNotes],
                ] as Array<[string, string | undefined]>
              )
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <div key={label} className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                    <p className="mt-0.5 break-words text-[13px] font-medium text-brand-ink">{value}</p>
                  </div>
                ))}
            </div>

            {showFees && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-black/5 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fees billed</p>
                  <p className="mt-1 text-sm font-bold text-brand-ink">{naira(selected.feesTotal)}</p>
                </div>
                <div className="rounded-xl border border-black/5 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Paid</p>
                  <p className="mt-1 text-sm font-bold text-emerald-600">{naira(selected.feesPaid)}</p>
                </div>
                <div className="rounded-xl border border-black/5 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Balance</p>
                  <p className="mt-1 text-sm font-bold text-brand-red">{naira(feeBalance(selected))}</p>
                </div>
              </div>
            )}

            {showAcademic && selectedAttendance && (
              <div className="rounded-xl border border-black/5 p-4">
                <p className="text-xs font-bold text-brand-ink">Attendance this term</p>
                <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <span className="bg-emerald-500" style={{ width: `${(selectedAttendance.present / selectedAttendance.total) * 100}%` }} />
                  <span className="bg-amber-400" style={{ width: `${(selectedAttendance.late / selectedAttendance.total) * 100}%` }} />
                  <span className="bg-rose-500" style={{ width: `${(selectedAttendance.absent / selectedAttendance.total) * 100}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-[10px] text-slate-500">
                  <span>{selectedAttendance.present} present</span>
                  <span>{selectedAttendance.late} late</span>
                  <span>{selectedAttendance.absent} absent</span>
                </div>
              </div>
            )}

            {showAcademic && (
            <div className="rounded-xl border border-black/5 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-brand-ink">Academic record</p>
                {selectedResult && <Badge tone="emerald">{selectedResult.session} · {selectedResult.term}</Badge>}
              </div>
              {selectedResult ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Average</p>
                    <p className="mt-0.5 text-lg font-bold text-brand-ink">{selectedAverage}%</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Subjects</p>
                    <p className="mt-0.5 text-lg font-bold text-brand-ink">{selectedResult.subjects.length}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Best subject</p>
                    <p className="mt-0.5 truncate text-sm font-bold text-brand-ink">
                      {[...selectedResult.subjects].sort((a, b) => (((b.ca1??0)+(b.ca2??0)+(b.ca3??0)+(b.ca??0))+(b.exam??0)) - (((a.ca1??0)+(a.ca2??0)+(a.ca3??0)+(a.ca??0))+(a.exam??0)))[0]?.subject}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-slate-400">No published results for the current term yet.</p>
              )}
            </div>
            )}

            {selected.promotionHistory && selected.promotionHistory.length > 0 && (
              <div className="rounded-xl border border-black/5 p-4">
                <p className="text-xs font-bold text-brand-ink">Promotion history</p>
                <div className="mt-3 space-y-2">
                  {[...selected.promotionHistory].reverse().map((entry, index) => (
                    <div
                      key={`${entry.session}-${entry.at}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-[12px] font-bold text-brand-ink">
                          {entry.fromClass} → {entry.toClass}
                          {entry.toDivision !== entry.fromDivision ? ` · ${divisionName(entry.toDivision)}` : ''}
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {entry.session} · {new Date(entry.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                          {entry.by ? ` · ${entry.by}` : ''}
                        </p>
                      </div>
                      <Badge tone={entry.outcome === 'Graduated' ? 'gold' : 'emerald'}>{entry.outcome}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-4">
              {canAdd ? (
                <button
                  type="button"
                  onClick={() => openEdit(selected)}
                  className="btn-outline !py-2.5 text-[13px]"
                >
                  <Pencil className="h-4 w-4" /> Edit details
                </button>
              ) : (
                <span />
              )}
              <button type="button" onClick={() => setSelected(null)} className="btn-dark !py-2.5 text-[13px]">Close</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / edit student */}
      <Modal
        open={showAdd}
        onClose={closeForm}
        title={editId ? 'Edit student details' : 'Add a student'}
        description={editId ? 'Update this pupil’s record. Changes sync to every signed-in device.' : 'Create a student record and class placement.'}
        wide
      >
        <form onSubmit={submit} className="space-y-4">
          {formError && (
            <div className="sync-toast flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-medium text-rose-700" role="alert">
              <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
              <p>{formError}</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" required>
              <input value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Surname" required>
              <input value={form.surname} onChange={(e) => setForm({ ...form, surname: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Gender" required>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'Female' | 'Male' })} className={fieldClass}>
                <option>Female</option>
                <option>Male</option>
              </select>
            </Field>
            <Field label="Division" required hint={editId ? 'Division is fixed once a student is admitted.' : undefined}>
              <input value={divisionName(form.division)} readOnly className={`${fieldClass} bg-slate-50 text-slate-500`} />
            </Field>
            <Field label="Class" required>
              <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} className={fieldClass}>
                {classesByDivision[form.division].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Class arm">
              <input value={form.arm} onChange={(e) => setForm({ ...form, arm: e.target.value })} placeholder="e.g. Gold / Science A" className={fieldClass} />
            </Field>
            <Field label="Date of birth">
              <input type="date" value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className={fieldClass} />
            </Field>
            {showFees && (
              <Field label="Annual fees (₦)" required>
                <input type="number" value={form.feesTotal} onChange={(e) => setForm({ ...form, feesTotal: Number(e.target.value) })} className={fieldClass} />
              </Field>
            )}
            <Field label="Home address" className="sm:col-span-2">
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Previous school">
              <input value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Guardian name" required>
              <input value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Guardian email" required>
              <input type="email" value={form.guardianEmail} onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Guardian phone" required>
              <input value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Emergency contact name">
              <input value={form.emergencyContactName} onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Emergency contact phone">
              <input value={form.emergencyContactPhone} onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Medical / allergy notes" className="sm:col-span-2">
              <textarea rows={2} value={form.medicalNotes} onChange={(e) => setForm({ ...form, medicalNotes: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Status">
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Student['status'] })} className={fieldClass}>
                <option>Active</option>
                <option>Graduated</option>
                <option>Transferred</option>
                <option>Withdrawn</option>
                <option>Suspended</option>
              </select>
            </Field>
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={closeForm} disabled={saving} className="btn-outline !py-2.5 text-[13px] disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary min-w-[150px] !py-2.5 text-[13px] disabled:opacity-70">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4" />}
              {saving ? 'Saving…' : editId ? 'Save changes' : 'Save student'}
            </button>
          </div>
        </form>
      </Modal>
      <StudentImportModal
        open={showImport}
        onClose={() => setShowImport(false)}
        division={activeDivision}
        classes={classesByDivision[activeDivision]}
        onImported={(count, className) => {
          setImportNotice(
            `Imported ${count} pupil${count === 1 ? '' : 's'} into ${divisionName(activeDivision)} · ${className}. Guardian emails are blank — add them from Edit when available.`,
          );
          setClassFilter('ALL');
          setSearch('');
        }}
      />
      <StudentPromotionModal
        open={showPromotion}
        onClose={() => setShowPromotion(false)}
        division={activeDivision}
        onPromoted={(summary) => {
          const moved = summary.promoted + summary.graduated;
          const extra = summary.skipped > 0 ? ` ${summary.skipped} skipped.` : '';
          setPromotionNotice(
            moved === 0
              ? `No pupils were moved into ${summary.session}.${extra}`
              : `Promoted ${summary.promoted} pupil${summary.promoted === 1 ? '' : 's'}${summary.graduated > 0 ? ` and marked ${summary.graduated} as Graduated` : ''} into ${summary.session}.${extra}`,
          );
          setClassFilter('ALL');
          setSearch('');
        }}
      />
    </div>
  );
}