import { useMemo, useState } from 'react';
import { CalendarCheck2, Check, Clock, Search, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  divisionName,
  fullName,
  getTeacherAssignment,
  teacherClassNames,
  useDataStore,
  type Student,
} from '@/store/useDataStore';
import { Badge, Panel, fieldClass } from '@/components/portal/ui';
import { canManage as canManageFeature } from '@/lib/access';
import { cn } from '@/lib/cn';

export default function PortalAttendance() {
  const user = useAuthStore((s) => s.user);
  const { students, attendance, recordAttendance, teacherAssignments } = useDataStore();
  const [search, setSearch] = useState('');
  const [className, setClassName] = useState('ALL');
  const [notice, setNotice] = useState('');

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canMark = canManageFeature(user?.role, 'attendance');

  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id);
  const myClasses = teacherClassNames(myAssignment);
  const scoped = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => {
      if (!canAccessDivision(user.division, s.division)) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(s.className);
      return true;
    });
  }, [students, user, isFamily, myClasses]);

  const classes = [...new Set(scoped.map((s) => s.className))].sort();

  const visible = scoped
    .filter((s) => (className === 'ALL' ? true : s.className === className))
    .filter((s) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${s.firstName} ${s.surname} ${s.className}`.toLowerCase().includes(q);
    })
    .sort((a, b) => a.surname.localeCompare(b.surname));

  const rows = visible.map((s) => ({
    student: s,
    record: attendance.find((a) => a.studentId === s.id) ?? { studentId: s.id, present: 0, absent: 0, late: 0, total: 0 },
  }));

  const totals = rows.reduce(
    (acc, r) => ({
      present: acc.present + r.record.present,
      absent: acc.absent + r.record.absent,
      late: acc.late + r.record.late,
      total: acc.total + r.record.total,
    }),
    { present: 0, absent: 0, late: 0, total: 0 },
  );
  const rate = totals.total ? Math.round((totals.present / totals.total) * 100) : 0;

  const mark = (student: Student, status: 'present' | 'absent' | 'late') => {
    recordAttendance(student.id, status);
    setNotice(`Marked ${fullName(student)} as ${status}.`);
    window.setTimeout(() => setNotice(''), 3000);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Attendance</h1>
        <p className="mt-1 text-sm text-slate-500">Daily attendance, punctuality and absence tracking for the current term.</p>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">{notice}</div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Attendance rate', value: `${rate}%`, icon: CalendarCheck2, tone: 'bg-brand-gold/20 text-brand-gold-dark' },
          { label: 'Present', value: totals.present, icon: Check, tone: 'bg-emerald-50 text-emerald-600' },
          { label: 'Late', value: totals.late, icon: Clock, tone: 'bg-amber-50 text-amber-600' },
          { label: 'Absent', value: totals.absent, icon: X, tone: 'bg-rose-50 text-rose-600' },
        ].map((k) => (
          <div key={k.label} className="flex items-center justify-between rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k.label}</p>
              <p className="mt-1.5 font-display text-xl font-bold text-brand-ink">{k.value}</p>
            </div>
            <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', k.tone)}>
              <k.icon className="h-5 w-5" />
            </span>
          </div>
        ))}
      </div>

      <Panel bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-black/5 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search student" className={`${fieldClass} pl-10`} />
          </div>
          {classes.length > 1 && (
            <select value={className} onChange={(e) => setClassName(e.target.value)} className={`${fieldClass} sm:w-44`}>
              <option value="ALL">All classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Division</th>
                <th className="px-4 py-3">Present</th>
                <th className="px-4 py-3">Late</th>
                <th className="px-4 py-3">Absent</th>
                <th className="px-4 py-3">Rate</th>
                {canMark && <th className="px-4 py-3 text-right">Mark today</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ student, record }) => {
                const studentRate = record.total ? Math.round((record.present / record.total) * 100) : 0;
                return (
                  <tr key={student.id} className="border-t border-black/5 hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <span className="font-bold text-brand-ink">{fullName(student)}</span>
                      <span className="block font-mono text-[10px] text-slate-400">{student.admissionNo}</span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{student.className}</td>
                    <td className="px-4 py-3 text-slate-500">{divisionName(student.division)}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">{record.present}</td>
                    <td className="px-4 py-3 font-semibold text-amber-600">{record.late}</td>
                    <td className="px-4 py-3 font-semibold text-rose-600">{record.absent}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div className={cn('h-full rounded-full', studentRate >= 90 ? 'bg-emerald-500' : studentRate >= 75 ? 'bg-amber-400' : 'bg-rose-500')} style={{ width: `${studentRate}%` }} />
                        </div>
                        <span className="text-[10px] font-bold text-slate-500">{studentRate}%</span>
                      </div>
                    </td>
                    {canMark && (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => mark(student, 'present')} className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100" aria-label={`Mark ${fullName(student)} present`}>
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => mark(student, 'late')} className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100" aria-label={`Mark ${fullName(student)} late`}>
                            <Clock className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => mark(student, 'absent')} className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100" aria-label={`Mark ${fullName(student)} absent`}>
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr><td colSpan={canMark ? 8 : 7} className="px-4 py-12 text-center text-sm text-slate-400">No attendance records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
        <Badge tone="emerald">90%+ excellent</Badge>
        <Badge tone="amber">75–89% monitor</Badge>
        <Badge tone="rose">Below 75% follow up</Badge>
        <span>Teachers can mark attendance daily; parents and students see a live summary.</span>
      </div>
    </div>
  );
}
