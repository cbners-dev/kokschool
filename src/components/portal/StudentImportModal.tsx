import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, FileUp, Loader2, Upload } from 'lucide-react';
import {
  divisionName,
  useDataStore,
  type DivisionKey,
  type Student,
} from '@/store/useDataStore';
import { Badge, Field, Modal, fieldClass } from '@/components/portal/ui';
import { flushDataNow } from '@/lib/dataSync';
import {
  isValidIsoDate,
  type ParsedPupil,
  type PupilGender,
  type PupilRegisterParseResult,
} from '@/lib/pupilImport';
import { parsePupilRegisterPdf } from '@/lib/pupilImportApi';
import { cn } from '@/lib/cn';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const MAX_PDF_BYTES = 8 * 1024 * 1024;
const GUARDIAN_PLACEHOLDER = 'Parent / Guardian';
const DEFAULT_ANNUAL_FEES = 0;

type ImportDraft = {
  key: string;
  row: number;
  serial: string;
  include: boolean;
  surname: string;
  firstName: string;
  middleName: string;
  gender: PupilGender;
  dateOfBirth: string;
  rawDateOfBirth: string;
  address: string;
  phone: string;
  notes: string[];
};

type StudentDraftInput = {
  firstName: string;
  surname: string;
  middleName: string;
  gender: PupilGender;
  dateOfBirth: string;
};

function normalizeNamePart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function samePupil(a: StudentDraftInput, b: StudentDraftInput): boolean {
  if (!normalizeNamePart(a.surname) || !normalizeNamePart(a.firstName)) return false;
  if (normalizeNamePart(a.surname) !== normalizeNamePart(b.surname)) return false;
  if (normalizeNamePart(a.firstName) !== normalizeNamePart(b.firstName)) return false;
  const aDob = a.dateOfBirth.trim();
  const bDob = b.dateOfBirth.trim();
  return !aDob || !bDob || aDob === bDob;
}

function draftProblems(draft: ImportDraft): string[] {
  const problems: string[] = [];
  if (!draft.surname.trim()) problems.push('Surname is required');
  if (!draft.firstName.trim()) problems.push('First name is required');
  if (!draft.gender) problems.push('Choose a sex');
  if (draft.dateOfBirth && !isValidIsoDate(draft.dateOfBirth)) problems.push('Date of birth is not a valid date');
  return problems;
}

function buildDrafts(pupils: ParsedPupil[], existing: Student[], division: DivisionKey): ImportDraft[] {
  const existingInDivision = existing.filter((student) => student.division === division);
  const drafts: ImportDraft[] = [];

  for (const pupil of pupils) {
    const draft: ImportDraft = {
      key: `pupil-${pupil.row}-${pupil.serial}`,
      row: pupil.row,
      serial: pupil.serial,
      include: true,
      surname: pupil.surname,
      firstName: pupil.firstName,
      middleName: pupil.middleName,
      gender: pupil.gender,
      dateOfBirth: pupil.dateOfBirth,
      rawDateOfBirth: pupil.rawDateOfBirth,
      address: pupil.address,
      phone: pupil.phone,
      notes: pupil.notes,
    };
    const duplicateExisting = existingInDivision.some((student) =>
      samePupil(draft, {
        firstName: student.firstName,
        surname: student.surname,
        middleName: student.middleName ?? '',
        gender: student.gender,
        dateOfBirth: student.dateOfBirth ?? '',
      }),
    );
    const duplicateRow = drafts.some((other) => samePupil(draft, other));
    if (duplicateExisting || duplicateRow) draft.include = false;
    drafts.push(draft);
  }

  return drafts;
}

export function StudentImportModal({
  open,
  onClose,
  division,
  classes,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  division: DivisionKey;
  classes: string[];
  onImported?: (count: number, className: string) => void;
}) {
  const { students, addStudents } = useDataStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<'choose' | 'review'>('choose');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<PupilRegisterParseResult | null>(null);
  const [drafts, setDrafts] = useState<ImportDraft[]>([]);
  const [targetClass, setTargetClass] = useState('');
  const [arm, setArm] = useState('Gold');
  const [annualFees, setAnnualFees] = useState(String(DEFAULT_ANNUAL_FEES));
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (!open) return;
    setPhase('choose');
    setParsing(false);
    setError('');
    setFileName('');
    setParsed(null);
    setDrafts([]);
    setTargetClass(classes[0] ?? '');
    setArm('Gold');
    setAnnualFees(String(DEFAULT_ANNUAL_FEES));
    setImporting(false);
    setImportError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    // Reset only when the dialog opens; `classes` is a stable constant array
    // from the Students page for the active division.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, division]);

  const existingInDivision = useMemo(
    () => students.filter((student) => student.division === division),
    [students, division],
  );

  const duplicateReason = (draft: ImportDraft, index: number): string => {
    if (
      existingInDivision.some((student) =>
        samePupil(draft, {
          firstName: student.firstName,
          surname: student.surname,
          middleName: student.middleName ?? '',
          gender: student.gender,
          dateOfBirth: student.dateOfBirth ?? '',
        }),
      )
    ) {
      return 'Already in the student directory';
    }
    if (drafts.slice(0, index).some((other) => samePupil(draft, other))) {
      return 'Duplicate row in this PDF';
    }
    return '';
  };

  const divisionMismatch = Boolean(parsed?.divisionHint && parsed.divisionHint !== division);
  const selectedDrafts = drafts.filter((draft) => draft.include);
  const duplicateSelected = drafts.filter(
    (draft, index) => draft.include && Boolean(duplicateReason(draft, index)),
  );
  const invalidSelected = selectedDrafts.filter((draft) => draftProblems(draft).length > 0);
  const blockingSelected = new Set([...duplicateSelected, ...invalidSelected]);
  const feesValue = Number(annualFees);
  const feesValid = annualFees.trim() !== '' && Number.isFinite(feesValue) && feesValue >= 0;
  const canImport =
    phase === 'review' &&
    !parsing &&
    !importing &&
    !divisionMismatch &&
    Boolean(targetClass) &&
    feesValid &&
    selectedDrafts.length > 0 &&
    blockingSelected.size === 0 &&
    drafts.length > 0;

  const resetToChoose = () => {
    if (importing) return;
    setPhase('choose');
    setError('');
    setFileName('');
    setParsed(null);
    setDrafts([]);
    setImportError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setImportError('');
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setError('Choose a PDF file in the pupil register format.');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError('The PDF must be 8 MB or smaller.');
      return;
    }

    setParsing(true);
    setFileName(file.name);
    try {
      const result = await parsePupilRegisterPdf(file);
      const suggestedClass = classes.includes(result.classNameHint)
        ? result.classNameHint
        : classes[0] ?? '';
      setParsed(result);
      setTargetClass(suggestedClass);
      setDrafts(buildDrafts(result.pupils, students, division));
      setPhase('review');
    } catch (err) {
      setParsed(null);
      setDrafts([]);
      setError(err instanceof Error ? err.message : 'Could not read this PDF. Check the file and try again.');
    } finally {
      setParsing(false);
    }
  };

  const updateDraft = (key: string, patch: Partial<ImportDraft>) => {
    setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  };

  const setAllIncluded = (include: boolean) => {
    setDrafts((current) =>
      current.map((draft, index) => ({
        ...draft,
        include: include && !duplicateReason(draft, index),
      })),
    );
  };

  const handleClose = () => {
    if (importing) return;
    onClose();
  };

  const runImport = async () => {
    if (!canImport || importing) return;
    setImportError('');
    setImporting(true);
    const startedAt = Date.now();
    const feesTotal = Math.max(0, Number(annualFees) || 0);
    const rows: Array<Omit<Student, 'id' | 'admissionNo' | 'feesPaid' | 'enrolledAt'>> = selectedDrafts.map(
      (draft) => ({
        firstName: draft.firstName.trim(),
        surname: draft.surname.trim(),
        middleName: draft.middleName.trim() || undefined,
        gender: draft.gender as 'Female' | 'Male',
        division,
        className: targetClass,
        arm: arm.trim() || undefined,
        dateOfBirth: draft.dateOfBirth || undefined,
        address: draft.address.trim() || undefined,
        guardianName: GUARDIAN_PLACEHOLDER,
        guardianEmail: '',
        guardianPhone: draft.phone.trim(),
        status: 'Active',
        feesTotal,
      }),
    );

    addStudents(rows);
    const ok = await flushDataNow();
    await wait(Math.max(0, 650 - (Date.now() - startedAt)));
    setImporting(false);

    if (!ok) {
      setDrafts([]);
      setImportError(
        `${rows.length} pupil${rows.length === 1 ? '' : 's'} saved on this device, but the cloud write failed. It will retry automatically — close this window and do not re-import.`,
      );
      return;
    }

    onImported?.(rows.length, targetClass);
    onClose();
  };

  const compactField = cn(fieldClass, '!px-2.5 !py-2 !text-xs');
  const compactLabel = 'mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400';

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Import pupils from PDF"
      description="Upload a pupil register PDF, check the parsed pupils, then add them to this division."
      wide
    >
      {phase === 'choose' && (
        <div className="space-y-4">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-black/15 bg-slate-50/70 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-brand-red shadow-sm">
              {parsing ? <Loader2 className="h-6 w-6 animate-spin" /> : <FileUp className="h-6 w-6" />}
            </span>
            <p className="mt-3 text-sm font-bold text-brand-ink">
              {parsing ? 'Reading pupil register…' : 'Choose pupil register PDF'}
            </p>
            <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">
              Expected table columns: S/N, Surname, Other Name(s), Date of Birth, Sex, Address and Phone Number.
              The class is suggested from the title, for example <span className="font-semibold">Kindergarten</span>.
            </p>
            <input
              ref={fileInputRef}
              id="pupil-import-file"
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              disabled={parsing}
              onChange={(event) => {
                const file = event.target.files?.[0];
                void handleFile(file);
                event.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={parsing}
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary mt-4 !py-2.5 text-[13px] disabled:opacity-70"
            >
              {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {parsing ? 'Reading…' : 'Select PDF'}
            </button>
          </div>

          {error && (
            <div
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-medium text-rose-700"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}

          <ul className="space-y-1 rounded-xl border border-black/5 bg-white px-4 py-3 text-[11px] leading-5 text-slate-500">
            <li>• Nothing is added until you review the list and confirm the import.</li>
            <li>• Works with text-based PDFs in this register format (a scanned image PDF has no extractable text).</li>
            <li>• Pupils are added to <span className="font-semibold text-brand-ink">{divisionName(division)}</span>.</li>
          </ul>

          <div className="flex justify-end border-t border-black/5 pt-4">
            <button type="button" onClick={handleClose} disabled={parsing} className="btn-outline !py-2.5 text-[13px] disabled:opacity-50">
              Cancel
            </button>
          </div>
        </div>
      )}

      {phase === 'review' && parsed && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-black/5 bg-slate-50/70 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-brand-ink">
                {parsed.title || fileName}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {parsed.pupils.length} pupil{parsed.pupils.length === 1 ? '' : 's'} found in{' '}
                <span className="font-semibold">{fileName}</span>
                {parsed.classNameHint ? ` · class hint: ${parsed.classNameHint}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={resetToChoose}
              disabled={importing}
              className="btn-outline !px-3 !py-2 text-[11px] disabled:opacity-50"
            >
              Choose another PDF
            </button>
          </div>

          {parsed.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-medium text-amber-800">
              {parsed.warnings.map((warning) => (
                <p key={warning}>{warning}</p>
              ))}
            </div>
          )}

          {divisionMismatch && (
            <div
              className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-medium text-amber-800"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p>
                This register looks like <span className="font-bold">{parsed.classNameHint}</span> ({divisionName(parsed.divisionHint as DivisionKey)}), but you are importing into{' '}
                <span className="font-bold">{divisionName(division)}</span>. Switch to the correct school division first, then upload the PDF again.
              </p>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[11px] leading-5 text-sky-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p>
              This PDF does not contain guardian names or email addresses. Imported pupils will use{' '}
              <span className="font-semibold">“{GUARDIAN_PLACEHOLDER}”</span> as the guardian name and the phone
              number printed for each pupil. Add guardian emails later from Edit so parents can be linked to their
              children.
            </p>
          </div>

          <div className="grid gap-3 rounded-xl border border-black/5 p-3.5 sm:grid-cols-3">
            <Field label="School division">
              <input value={divisionName(division)} readOnly className={cn(fieldClass, 'bg-slate-50 text-slate-500')} />
            </Field>
            <Field label="Import into class" required>
              <select
                value={targetClass}
                onChange={(event) => setTargetClass(event.target.value)}
                className={fieldClass}
                disabled={importing || divisionMismatch}
              >
                {classes.map((className) => (
                  <option key={className} value={className}>
                    {className}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Class arm">
              <input
                value={arm}
                onChange={(event) => setArm(event.target.value)}
                placeholder="e.g. Gold / A"
                className={fieldClass}
                disabled={importing || divisionMismatch}
              />
            </Field>
            <Field
              label="Annual fees per pupil (₦)"
              required
              hint={
                feesValid
                  ? 'Applied to every pupil imported now. Fees can be edited per pupil later.'
                  : 'Enter an annual fee of 0 or more.'
              }
              className="sm:col-span-3"
            >
              <input
                type="number"
                min={0}
                step={500}
                value={annualFees}
                onChange={(event) => setAnnualFees(event.target.value)}
                className={fieldClass}
                disabled={importing || divisionMismatch}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-brand-ink">
              Review pupils <span className="font-normal text-slate-400">({drafts.length})</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAllIncluded(true)}
                disabled={importing || drafts.length === 0}
                className="rounded-lg border border-black/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-red/40 hover:text-brand-red disabled:opacity-40"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => setAllIncluded(false)}
                disabled={importing || drafts.length === 0}
                className="rounded-lg border border-black/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:border-brand-red/40 hover:text-brand-red disabled:opacity-40"
              >
                Clear selection
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {drafts.map((draft, index) => {
              const problems = draftProblems(draft);
              const duplicate = duplicateReason(draft, index);
              return (
                <div
                  key={draft.key}
                  className={cn(
                    'rounded-xl border p-3.5 transition-colors',
                    draft.include ? 'border-black/10 bg-white' : 'border-black/5 bg-slate-50/60',
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <label
                      className={cn(
                        'flex min-w-0 items-start gap-2',
                        duplicate ? 'cursor-default' : 'cursor-pointer',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={draft.include}
                        disabled={importing || Boolean(duplicate)}
                        title={duplicate || undefined}
                        onChange={(event) => updateDraft(draft.key, { include: event.target.checked })}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-black/20 text-brand-red focus:ring-brand-red disabled:opacity-50"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-brand-ink">
                          {draft.serial || draft.row}. {draft.surname || '—'} {draft.firstName} {draft.middleName}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-slate-400">
                          {draft.gender || 'Sex not set'}
                          {draft.dateOfBirth ? ` · Born ${draft.dateOfBirth}` : ' · Date of birth not set'}
                          {draft.phone ? ` · ${draft.phone}` : ' · No phone'}
                        </span>
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {duplicate && <Badge tone="amber">{duplicate}</Badge>}
                      {draft.include && problems.length > 0 && (
                        <Badge tone="rose">
                          {problems.length} to fix
                        </Badge>
                      )}
                    </div>
                  </div>

                  {draft.include && (
                    <>
                      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                        <label className="block">
                          <span className={compactLabel}>Surname *</span>
                          <input
                            value={draft.surname}
                            disabled={importing}
                            onChange={(event) => updateDraft(draft.key, { surname: event.target.value })}
                            className={compactField}
                          />
                        </label>
                        <label className="block">
                          <span className={compactLabel}>First name *</span>
                          <input
                            value={draft.firstName}
                            disabled={importing}
                            onChange={(event) => updateDraft(draft.key, { firstName: event.target.value })}
                            className={compactField}
                          />
                        </label>
                        <label className="block">
                          <span className={compactLabel}>Middle / other name</span>
                          <input
                            value={draft.middleName}
                            disabled={importing}
                            onChange={(event) => updateDraft(draft.key, { middleName: event.target.value })}
                            className={compactField}
                          />
                        </label>
                        <label className="block">
                          <span className={compactLabel}>
                            Date of birth {draft.rawDateOfBirth && !draft.dateOfBirth ? `(PDF: “${draft.rawDateOfBirth}”)` : ''}
                          </span>
                          <input
                            type="date"
                            value={draft.dateOfBirth}
                            disabled={importing}
                            onChange={(event) => updateDraft(draft.key, { dateOfBirth: event.target.value })}
                            className={compactField}
                          />
                        </label>
                        <label className="block">
                          <span className={compactLabel}>Sex *</span>
                          <select
                            value={draft.gender}
                            disabled={importing}
                            onChange={(event) => updateDraft(draft.key, { gender: event.target.value as PupilGender })}
                            className={compactField}
                          >
                            <option value="">Select…</option>
                            <option value="Female">Female</option>
                            <option value="Male">Male</option>
                          </select>
                        </label>
                        <label className="block">
                          <span className={compactLabel}>Phone number</span>
                          <input
                            value={draft.phone}
                            disabled={importing}
                            onChange={(event) => updateDraft(draft.key, { phone: event.target.value })}
                            className={compactField}
                          />
                        </label>
                        <label className="block sm:col-span-2 md:col-span-3">
                          <span className={compactLabel}>Home address</span>
                          <input
                            value={draft.address}
                            disabled={importing}
                            onChange={(event) => updateDraft(draft.key, { address: event.target.value })}
                            className={compactField}
                          />
                        </label>
                      </div>

                      {problems.length > 0 && (
                        <p className="mt-2 text-[11px] font-medium text-rose-700">
                          {problems.join(' · ')}
                        </p>
                      )}
                      {draft.notes.length > 0 && (
                        <ul className="mt-2 space-y-0.5 text-[11px] leading-5 text-amber-700">
                          {draft.notes.map((note) => (
                            <li key={note}>PDF note: {note}</li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {importError && (
            <div
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-medium text-rose-700"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <p>{importError}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-4">
            <p className="text-[11px] text-slate-500">
              {blockingSelected.size > 0
                ? `${blockingSelected.size} selected pupil${blockingSelected.size === 1 ? '' : 's'} need attention before importing.`
                : `${selectedDrafts.length} of ${drafts.length} pupil${drafts.length === 1 ? '' : 's'} selected`}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={importing}
                className="btn-outline !py-2.5 text-[13px] disabled:opacity-50"
              >
                {drafts.length === 0 && importError ? 'Close' : 'Cancel'}
              </button>
              {drafts.length > 0 && (
                <button
                  type="button"
                  onClick={() => void runImport()}
                  disabled={!canImport}
                  className="btn-primary min-w-[160px] !py-2.5 text-[13px] disabled:opacity-50"
                >
                  {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {importing
                    ? 'Importing…'
                    : `Import ${selectedDrafts.length} pupil${selectedDrafts.length === 1 ? '' : 's'}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
