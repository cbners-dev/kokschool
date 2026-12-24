import { useMemo, useState } from 'react';
import { CalendarDays, Clock, MapPin, Plus, Trash2, UserRound } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  divisionName,
  fullName,
  getTeacherAssignment,
  teacherClassNames,
  useDataStore,
  type DivisionKey,
  type TimetableSlot,
  type Weekday,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { canManage as canManageFeature } from '@/lib/access';
import { useActiveDivision } from '@/lib/division';
import { cn } from '@/lib/cn';

const DAYS: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const classesByDivision: Record<DivisionKey, string[]> = {
  NURSERY_PRIMARY: ['Nursery 1', 'Nursery 2', 'Kindergarten', 'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
  HIGH_SCHOOL: ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'],
};

const emptySlot = {
  day: 'Monday' as Weekday,
  start: '08:00',
  end: '08:45',
  subject: '',
  teacher: '',
  room: '',
  className: 'Primary 1',
  division: 'NURSERY_PRIMARY' as DivisionKey,
};

export default function PortalTimetable() {
  const user = useAuthStore((s) => s.user);
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const { students, timetable, addTimetableSlot, removeTimetableSlot, teacherAssignments } = useDataStore();
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(emptySlot);

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canManage = canManageFeature(user?.role, 'timetable');

  const myAssignment = getTeacherAssignment(teacherAssignments, user?.id, user?.legacyId);
  const myClasses = teacherClassNames(myAssignment);
  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily)
      return students.filter(
        (s) => (user.linkedStudentIds ?? []).includes(s.id) && (!canSwitch || s.division === activeDivision),
      );
    return students.filter((s) => {
      if (s.division !== activeDivision) return false;
      if (user.role === 'TEACHER' && myClasses.length > 0) return myClasses.includes(s.className);
      return true;
    });
  }, [students, user, isFamily, myClasses, activeDivision, canSwitch]);

  const classes = useMemo(
    () => [...new Set(scopedStudents.map((s) => s.className))].sort(),
    [scopedStudents],
  );

  const activeClass = selectedClass || classes[0] || '';

  const slots = timetable.filter((slot) => slot.className === activeClass && slot.division === activeDivision);
  const times = [...new Set(slots.map((s) => `${s.start}|${s.end}`))]
    .sort()
    .map((t) => {
      const [start, end] = t.split('|');
      return { start, end };
    });

  const today = DAYS[new Date().getDay() === 0 || new Date().getDay() === 6 ? 0 : new Date().getDay() - 1];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.teacher.trim()) return;
    addTimetableSlot({ ...form, division: activeDivision, room: form.room || `Block ${activeDivision === 'NURSERY_PRIMARY' ? 'A' : 'B'}` });
    setShowAdd(false);
    setForm(emptySlot);
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Timetable</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isFamily
              ? `Weekly timetable for ${scopedStudents.map(fullName).join(' and ') || 'your class'}.`
              : 'Teaching timetable by class, with subject teachers and rooms.'}
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className="btn-primary !py-2.5 text-[13px]"
            onClick={() => {
              setForm({ ...emptySlot, division: activeDivision, className: classesByDivision[activeDivision][0] });
              setShowAdd(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add lesson
          </button>
        )}
      </div>

      <Panel bodyClassName="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 p-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-brand-red" />
            <h2 className="text-sm font-bold text-brand-ink">Weekly schedule</h2>
          </div>
          {classes.length > 0 && (
            <select value={activeClass} onChange={(e) => setSelectedClass(e.target.value)} className={`${fieldClass} sm:w-48`}>
              {classes.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}
        </div>

        {times.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-slate-400">
            No timetable has been published for {activeClass || 'this class'} yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="w-24 border-b border-black/5 px-4 py-3">
                    <Clock className="h-3.5 w-3.5" />
                  </th>
                  {DAYS.map((day) => (
                    <th key={day} className={cn('border-b border-black/5 px-3 py-3', day === today && 'bg-brand-gold/15 text-brand-gold-dark')}>
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {times.map(({ start, end }) => (
                  <tr key={start} className="border-b border-black/5 last:border-0">
                    <td className="whitespace-nowrap bg-slate-50/60 px-4 py-3 align-top">
                      <span className="block font-bold text-brand-ink">{start}</span>
                      <span className="text-[10px] text-slate-400">{end}</span>
                    </td>
                    {DAYS.map((day) => {
                      const slot = slots.find((s) => s.day === day && s.start === start);
                      return (
                        <td key={day} className={cn('px-3 py-2 align-top', day === today && 'bg-brand-gold/5')}>
                          {slot ? <LessonCell slot={slot} canManage={canManage} onRemove={removeTimetableSlot} /> : <span className="text-slate-300">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
        <Badge tone="gold">{divisionName(activeDivision)}</Badge>
        <span>{slots.length} lessons scheduled for {activeClass}. Today is {today}.</span>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add a lesson" description="Publish a lesson to the class timetable." wide>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Division" required>
              <input value={divisionName(activeDivision)} readOnly className={`${fieldClass} bg-slate-50 text-slate-500`} />
            </Field>
            <Field label="Class" required>
              <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} className={fieldClass}>
                {classesByDivision[form.division].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Day" required>
              <select value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value as Weekday })} className={fieldClass}>
                {DAYS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </Field>
            <Field label="Subject" required>
              <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Start time" required>
              <input type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="End time" required>
              <input type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Teacher" required>
              <input value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Room">
              <input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} className={fieldClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <CalendarDays className="h-4 w-4" /> Add lesson
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function LessonCell({
  slot,
  canManage,
  onRemove,
}: {
  slot: TimetableSlot;
  canManage: boolean;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="group relative rounded-lg border border-black/5 bg-white p-2.5 shadow-sm">
      <p className="text-[11px] font-bold text-brand-ink">{slot.subject}</p>
      <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
        <UserRound className="h-2.5 w-2.5" /> {slot.teacher}
      </p>
      <p className="flex items-center gap-1 text-[10px] text-slate-400">
        <MapPin className="h-2.5 w-2.5" /> {slot.room}
      </p>
      {canManage && (
        <button
          type="button"
          onClick={() => onRemove(slot.id)}
          className="absolute right-1 top-1 hidden h-5 w-5 items-center justify-center rounded text-slate-300 hover:bg-brand-red/5 hover:text-brand-red group-hover:flex"
          aria-label={`Remove ${slot.subject}`}
        >
          <Trash2 className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
