import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  divisionName,
  fullName,
  useDataStore,
  type DivisionKey,
  type Student,
} from '@/store/useDataStore';
import { Badge, Field, Modal, fieldClass } from '@/components/portal/ui';
import {
  CLASSES_BY_DIVISION,
  nextSessionLabel,
  promotionTarget,
  type PromotionTarget,
} from '@/lib/classes';
import { promoteStudents, type PromotionApiResult } from '@/lib/promotionApi';
import { applyServerStudentUpdates } from '@/lib/dataSync';
import { cn } from '@/lib/cn';

export interface PromotionSummary {
  session: string;
  promoted: number;
  graduated: number;
  skipped: number;
  skippedReasons: string[];
}

type SelectedEntry = { student: Student; target: PromotionTarget };

function nextClassLabel(target: PromotionTarget, division: DivisionKey): string {
  if (target.outcome === 'Graduated') return 'Graduated';
  if (target.toDivision !== division) return `${target.toClass} · ${divisionName(target.toDivision)}`;
  return target.toClass;
}

export function StudentPromotionModal({
  open,
  onClose,
  division,
  onPromoted,
}: {
  open: boolean;
  onClose: () => void;
  division: DivisionKey;
  onPromoted?: (summary: PromotionSummary) => void;
}) {
  const { students, platformSettings } = useDataStore();
  const [phase, setPhase] = useState<'select' | 'review' | 'result'>('select');
  const [targetSession, setTargetSession] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PromotionApiResult | null>(null);
  const [summary, setSummary] = useState<PromotionSummary | null>(null);

  const currentSession = platformSettings?.currentSession ?? '';

  useEffect(() => {
    if (!open) return;
    setPhase('select');
    setTargetSession(nextSessionLabel(platformSettings?.currentSession));
    setSelectedIds([]);
    setConfirmed(false);
    setSubmitting(false);
    setError('');
    setResult(null);
    setSummary(null);
    // Reset only when the dialog opens; `platformSettings` can hydrate or change
    // elsewhere without discarding the admin's in-progress selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, division]);

  const classOrder = useMemo(() => {
    const order = new Map<string, number>();
    CLASSES_BY_DIVISION[division].forEach((className, index) => order.set(className, index));
    return order;
  }, [division]);

  const activeStudents = useMemo(() => {
    return students
      .filter((student) => student.division === division && student.status === 'Active')
      .sort((a, b) => {
        const orderA = classOrder.get(a.className) ?? Number.MAX_SAFE_INTEGER;
        const orderB = classOrder.get(b.className) ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return `${a.surname} ${a.firstName}`.localeCompare(`${b.surname} ${b.firstName}`);
      });
  }, [students, division, classOrder]);

  const selectable = useMemo(
    () =>
      activeStudents.filter((student) => {
        const target = promotionTarget(student.className);
        return Boolean(target && target.fromDivision === division);
      }),
    [activeStudents, division],
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedEntries = useMemo<SelectedEntry[]>(() => {
    return activeStudents
      .filter((student) => selectedSet.has(student.id))
      .map((student) => ({ student, target: promotionTarget(student.className) }))
      .filter((entry): entry is SelectedEntry => Boolean(entry.target && entry.target.fromDivision === division));
  }, [activeStudents, selectedSet, division]);

  const allSelectableSelected =
    selectable.length > 0 && selectable.every((student) => selectedSet.has(student.id));

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (allSelectableSelected) {
      setSelectedIds((prev) => prev.filter((id) => !selectable.some((student) => student.id === id)));
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const student of selectable) next.add(student.id);
        return [...next];
      });
    }
  };

  const sessionValue = targetSession.trim();
  const sessionValid = sessionValue.length > 0 && sessionValue.length <= 80;
  const canPreview = !submitting && selectedEntries.length > 0 && sessionValid;

  const transitions = useMemo(() => {
    const groups = new Map<
      string,
      { fromClass: string; label: string; count: number; movesDivision: boolean; graduated: boolean }
    >();
    for (const { student, target } of selectedEntries) {
      const movesDivision = target.toDivision !== division;
      const graduated = target.outcome === 'Graduated';
      const key = `${student.className}->${target.toClass}->${target.toDivision}`;
      const existing = groups.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        groups.set(key, {
          fromClass: student.className,
          label: nextClassLabel(target, division),
          count: 1,
          movesDivision,
          graduated,
        });
      }
    }
    return [...groups.values()].sort((a, b) => {
      const orderA = classOrder.get(a.fromClass) ?? Number.MAX_SAFE_INTEGER;
      const orderB = classOrder.get(b.fromClass) ?? Number.MAX_SAFE_INTEGER;
      return orderA - orderB || a.label.localeCompare(b.label);
    });
  }, [selectedEntries, division, classOrder]);

  const movingCount = selectedEntries.filter((entry) => entry.target.toDivision !== division).length;
  const graduatingCount = selectedEntries.filter((entry) => entry.target.outcome === 'Graduated').length;

  const handleClose = () => {
    if (submitting) return;
    onClose();
  };

  const goReview = () => {
    if (!canPreview) {
      if (!sessionValid) setError('Enter the session pupils are being promoted into.');
      else if (selectedEntries.length === 0) setError('Select at least one pupil to promote.');
      return;
    }
    setError('');
    setConfirmed(false);
    setPhase('review');
  };

  const runPromotion = async () => {
    if (submitting || !confirmed || selectedEntries.length === 0 || !sessionValid) return;
    setError('');
    setSubmitting(true);
    try {
      const response = await promoteStudents(
        selectedEntries.map((entry) => entry.student.id),
        sessionValue,
      );
      applyServerStudentUpdates(response.updated);
      const graduated = response.updated.filter((row) => row.data.status === 'Graduated').length;
      const nextSummary: PromotionSummary = {
        session: response.session,
        promoted: Math.max(0, response.updated.length - graduated),
        graduated,
        skipped: response.skipped.length,
        skippedReasons: response.skipped.map((row) => row.reason),
      };
      setResult(response);
      setSummary(nextSummary);
      setPhase('result');
      onPromoted?.(nextSummary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not promote the selected pupils. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  const studentName = (id: string) => {
    const student = students.find((item) => item.id === id);
    return student ? fullName(student) : id;
  };

  const stepTitles: Record<typeof phase, string> = {
    select: 'Student promotion',
    review: 'Review promotion',
    result: 'Promotion complete',
  };
  const stepDescriptions: Record<typeof phase, string> = {
    select: 'Advance selected active pupils to their next class at the end of the session.',
    review: 'Check every move before confirming. Promotion history is written for each pupil.',
    result: 'The server confirmed the changes and the portal has been updated.',
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={stepTitles[phase]}
      description={stepDescriptions[phase]}
      wide
    >
      {error && (
        <div
          className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-medium text-rose-700"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p className="flex-1">{error}</p>
        </div>
      )}

      {phase === 'select' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-black/5 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              <Field
                label="Promote into session"
                required
                hint={
                  currentSession
                    ? `Current session is ${currentSession}. One promotion per pupil per session is enforced.`
                    : 'One promotion per pupil per session is enforced.'
                }
                className="min-w-[220px] flex-1"
              >
                <input
                  value={targetSession}
                  onChange={(event) => setTargetSession(event.target.value)}
                  placeholder="e.g. 2027/2028"
                  autoComplete="off"
                  maxLength={80}
                  disabled={submitting}
                  className={fieldClass}
                />
              </Field>
              <div className="pb-0.5 text-right text-[11px] leading-5 text-slate-500">
                <p>
                  <span className="font-bold text-brand-ink">{divisionName(division)}</span>
                </p>
                <p>
                  {selectable.length} active pupil{selectable.length === 1 ? '' : 's'} eligible
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-brand-ink">
                Choose pupils <span className="font-normal text-slate-400">({selectedEntries.length} selected)</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Nursery 1 → Nursery 2 → Kindergarten → Primary 1 … Primary 6 → JSS 1.
                SSS 3 marks the pupil as Graduated.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleAll}
                disabled={submitting || selectable.length === 0}
                className="rounded-lg border border-black/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-red/40 hover:text-brand-red disabled:opacity-40"
              >
                {allSelectableSelected ? 'Clear selection' : 'Select all active'}
              </button>
            </div>
          </div>

          {activeStudents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-black/10 bg-slate-50/70 px-6 py-10 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm">
                <Users className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-bold text-brand-ink">
                No active pupils in {divisionName(division)}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Add or import pupils into this division first, then return here at the end of the session.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-black/5">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="bg-slate-50">
                  <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={allSelectableSelected}
                        onChange={toggleAll}
                        disabled={submitting || selectable.length === 0}
                        aria-label="Select all eligible active pupils"
                        className="h-4 w-4 accent-brand-red"
                      />
                    </th>
                    <th className="px-3 py-2.5">Pupil</th>
                    <th className="px-3 py-2.5">Current class</th>
                    <th className="px-3 py-2.5">Next</th>
                  </tr>
                </thead>
                <tbody>
                  {activeStudents.map((student) => {
                    const target = promotionTarget(student.className);
                    const eligible = Boolean(target && target.fromDivision === division);
                    const checked = selectedSet.has(student.id);
                    return (
                      <tr
                        key={student.id}
                        className={cn(
                          'border-t border-black/5',
                          eligible ? 'hover:bg-slate-50/70' : 'bg-slate-50/60 text-slate-400',
                        )}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={eligible && checked}
                            onChange={() => toggleStudent(student.id)}
                            disabled={submitting || !eligible}
                            aria-label={`Select ${fullName(student)}`}
                            className="h-4 w-4 accent-brand-red"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="font-bold text-brand-ink">{fullName(student)}</span>
                          <span className="block font-mono text-[10px] text-slate-400">{student.admissionNo}</span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">{student.className}</td>
                        <td className="px-3 py-2.5">
                          {eligible && target ? (
                            target.outcome === 'Graduated' ? (
                              <Badge tone="gold">Graduated</Badge>
                            ) : (
                              <span className="font-semibold text-brand-ink">{nextClassLabel(target, division)}</span>
                            )
                          ) : (
                            <span className="text-[11px] text-slate-400">Not in progression — skipped</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-4">
            <p className="text-[11px] text-slate-500">Nothing changes until you review and confirm.</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="btn-outline !py-2.5 text-[13px] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={goReview}
                disabled={!canPreview}
                className="btn-primary !py-2.5 text-[13px] disabled:opacity-50"
              >
                Preview promotion <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === 'review' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/5 bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-sm font-bold text-brand-ink">
                {selectedEntries.length} pupil{selectedEntries.length === 1 ? '' : 's'} → {sessionValue}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {divisionName(division)} · {selectedEntries.length} selected
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setError('');
                setPhase('select');
              }}
              disabled={submitting}
              className="btn-outline !px-3 !py-2 text-[11px] disabled:opacity-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to selection
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {transitions.map((transition) => (
              <div
                key={`${transition.fromClass}-${transition.label}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-black/5 bg-white px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-brand-ink">
                    {transition.fromClass} → {transition.label}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {transition.count} pupil{transition.count === 1 ? '' : 's'}
                    {transition.graduated ? ' · marks as Graduated' : ''}
                  </p>
                </div>
                {transition.graduated ? (
                  <GraduationCap className="h-5 w-5 shrink-0 text-brand-gold-dark" />
                ) : (
                  <Badge tone="emerald">{transition.count}</Badge>
                )}
              </div>
            ))}
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border border-black/5">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-3 py-2.5">Pupil</th>
                  <th className="px-3 py-2.5">Current class</th>
                  <th className="px-3 py-2.5">Next</th>
                </tr>
              </thead>
              <tbody>
                {selectedEntries.map(({ student, target }) => (
                  <tr key={student.id} className="border-t border-black/5">
                    <td className="px-3 py-2.5">
                      <span className="font-semibold text-brand-ink">{fullName(student)}</span>
                      <span className="block font-mono text-[10px] text-slate-400">{student.admissionNo}</span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{student.className}</td>
                    <td className="px-3 py-2.5 font-semibold text-brand-ink">
                      {nextClassLabel(target, division)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(movingCount > 0 || graduatingCount > 0) && (
            <div className="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[11px] leading-5 text-sky-800">
              {movingCount > 0 && (
                <p className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {movingCount} pupil{movingCount === 1 ? '' : 's'} move from {divisionName(division)} to{' '}
                    {divisionName('HIGH_SCHOOL')}. Their records follow them and stay visible to staff who can access
                    the High School.
                  </span>
                </p>
              )}
              {graduatingCount > 0 && (
                <p className="flex items-start gap-2">
                  <GraduationCap className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {graduatingCount} pupil{graduatingCount === 1 ? '' : 's'} will be marked Graduated. Their record and
                    history are kept.
                  </span>
                </p>
              )}
            </div>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-black/10 bg-white px-3.5 py-3 text-[11px] leading-5 text-slate-600">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
              disabled={submitting}
              className="mt-0.5 h-4 w-4 accent-brand-red"
            />
            <span>
              I have checked the list and want to promote these {selectedEntries.length} pupil
              {selectedEntries.length === 1 ? '' : 's'} into <span className="font-bold text-brand-ink">{sessionValue}</span>.
              Promoting the same session again will not advance them twice.
            </span>
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-black/5 pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="btn-outline !py-2.5 text-[13px] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void runPromotion()}
              disabled={!confirmed || submitting || selectedEntries.length === 0}
              className="btn-primary min-w-[170px] !py-2.5 text-[13px] disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {submitting ? 'Promoting…' : 'Confirm & promote'}
            </button>
          </div>
        </div>
      )}

      {phase === 'result' && result && summary && (
        <div className="space-y-4">
          <div
            className={cn(
              'flex items-start gap-3 rounded-xl border px-4 py-3',
              summary.promoted + summary.graduated > 0
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900',
            )}
            role="status"
          >
            {summary.promoted + summary.graduated > 0 ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            )}
            <div>
              <p className="text-sm font-bold">
                {summary.promoted + summary.graduated > 0
                  ? `Promotion saved for ${summary.session}`
                  : `No pupils were moved for ${summary.session}`}
              </p>
              <p className="mt-1 text-[11px] leading-5">
                {summary.promoted} promoted
                {summary.graduated > 0 ? ` · ${summary.graduated} graduated` : ''}
                {summary.skipped > 0 ? ` · ${summary.skipped} skipped` : ''}
              </p>
            </div>
          </div>

          {summary.skipped > 0 && (
            <div className="rounded-xl border border-black/5">
              <p className="border-b border-black/5 bg-slate-50 px-3.5 py-2.5 text-[11px] font-bold text-slate-600">
                Skipped pupils
              </p>
              <ul className="divide-y divide-black/5">
                {result.skipped.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[11px]">
                    <span className="font-semibold text-brand-ink">{studentName(row.id)}</span>
                    <span className="text-slate-500">{row.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] leading-5 text-slate-500">
            Each pupil carries a promotion history entry for {summary.session}. To undo an individual move, edit that
            pupil&apos;s class from the directory.
          </p>

          <div className="flex justify-end border-t border-black/5 pt-4">
            <button type="button" onClick={handleClose} className="btn-primary !py-2.5 text-[13px]">
              Done
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
