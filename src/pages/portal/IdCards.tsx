import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Download,
  GraduationCap,
  IdCard,
  Loader2,
  Printer,
  Search,
  UserRound,
  Users,
} from 'lucide-react';
import { DEMO_ACCOUNTS, useAuthStore } from '@/store/useAuthStore';
import { divisionName, useDataStore, type PortalPerson } from '@/store/useDataStore';
import { Badge, Panel, fieldClass } from '@/components/portal/ui';
import { useActiveDivision } from '@/lib/division';
import { divisionMatches } from '@/lib/division';
import { school } from '@/data/school';
import {
  buildStaffIdCard,
  buildStudentIdCard,
  makeQrDataUrl,
  printIdCard,
  printIdCardSheet,
  renderIdCardPng,
  type IdCardRecord,
  type IdCardSide,
} from '@/lib/idCards';
import { cn } from '@/lib/cn';

type Kind = 'students' | 'staff';

function IdCardPreview({ record, side }: { record: IdCardRecord; side: IdCardSide }) {
  const qrUrl = useMemo(() => makeQrDataUrl(record.qrPayload, 4, 1), [record.qrPayload]);
  if (side === 'front') {
    return (
      <div
        className="relative w-full max-w-[432px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B0B0F] via-[#1C1C22] to-[#050507] text-white shadow-2xl ring-1 ring-black/10"
        style={{ aspectRatio: '1012 / 638' }}
      >
        <div className="absolute inset-0 opacity-20" style={{ background: 'radial-gradient(circle at 92% 0%, #FED104 0%, transparent 46%)' }} />
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#FED104] via-[#FFF3B8] to-[#FED104]" />
        <div className="relative flex h-full flex-col p-4 sm:p-[4.5%]">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/kok-logo-256.png"
              alt="King of Kings International City Schools crest"
              className="paper-surface h-12 w-12 shrink-0 rounded-xl object-contain p-1 shadow-md sm:h-14 sm:w-14"
            />
            <div className="min-w-0">
              <p className="font-display text-[13px] font-bold leading-tight text-white sm:text-base">King of Kings International City Schools</p>
              <p className="mt-0.5 truncate text-[5.5px] font-bold tracking-[0.08em] text-[#FFF3B8] sm:text-[6.5px]">
                TWO SCHOOLS. ONE FAMILY. A WORLD OF OPPORTUNITY.
              </p>
              <p className="mt-0.5 text-[6px] font-semibold uppercase tracking-wider text-white/65 sm:text-[7px]">
                {record.divisionLabel}
              </p>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-[70px] w-[70px] shrink-0 items-center justify-center rounded-full border-[3px] border-[#FED104] bg-white/10 font-display text-xl font-bold text-[#FFF3B8] sm:h-[80px] sm:w-[80px] sm:text-2xl">
              {record.initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[15px] font-bold leading-tight text-white sm:text-lg">
                {record.fullName}
              </p>
              <p className="mt-0.5 truncate text-[9px] font-semibold text-[#FFF3B8] sm:text-[10px]">
                {record.roleLine}
              </p>
              <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
                {record.fields.slice(0, 2).map((field) => (
                  <div key={field.label} className="min-w-0">
                    <p className="text-[5.5px] font-bold uppercase tracking-wider text-white/50 sm:text-[6px]">{field.label}</p>
                    <p className="truncate text-[8.5px] font-semibold text-white sm:text-[9.5px]">{field.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-auto flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[5.5px] font-bold uppercase tracking-wider text-white/50">Card no.</p>
              <p className="truncate font-mono text-[8px] font-bold text-white sm:text-[9px]">{record.cardNumber}</p>
              <p className="mt-0.5 text-[5.5px] font-semibold uppercase tracking-wider text-[#FFF3B8]">
                Valid for session {record.session || '—'}
              </p>
            </div>
            <div className="paper-surface shrink-0 rounded-xl p-1.5 text-center shadow-lg">
              <img src={qrUrl} alt="Verification QR code" className="h-[64px] w-[64px] sm:h-[74px] sm:w-[74px]" />
              <p className="mt-0.5 text-[5px] font-bold tracking-wider text-[#0B0B0F]">SCAN TO VERIFY</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="paper-surface relative w-full max-w-[432px] overflow-hidden rounded-2xl text-[#0B0B0F] shadow-2xl ring-1 ring-black/10"
      style={{ aspectRatio: '1012 / 638' }}
    >
      <div className="relative bg-[#0B0B0F] px-4 py-3 text-white sm:px-[4.5%]">
        <div className="flex items-center gap-2.5">
          <img
            src="/brand/kok-logo-256.png"
            alt="King of Kings International City Schools crest"
            className="paper-surface h-9 w-9 rounded-lg object-contain p-0.5 sm:h-10 sm:w-10"
          />
          <div>
            <p className="font-display text-[12px] font-bold leading-tight text-white sm:text-sm">King of Kings International City Schools</p>
            <p className="mt-0.5 text-[6px] font-bold uppercase tracking-wider text-[#FFF3B8] sm:text-[7px]">
              {record.kind === 'student' ? 'Student' : 'Staff'} identity card · reverse
            </p>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-[#FED104]" />
      </div>

      <div className="grid grid-cols-[1fr_1.15fr] gap-3 p-4 sm:p-[4.5%]">
        <div className="min-w-0">
          <p className="truncate font-display text-[11px] font-bold text-[#0B0B0F] sm:text-xs">{record.fullName}</p>
          <p className="truncate text-[7px] font-semibold text-slate-500 sm:text-[8px]">{record.roleLine}</p>
          <div className="mt-2 space-y-1.5">
            {record.fields.map((field) => (
              <div key={field.label}>
                <p className="text-[5.5px] font-bold uppercase tracking-wider text-slate-400 sm:text-[6px]">{field.label}</p>
                <p className="truncate text-[7.5px] font-semibold text-[#0B0B0F] sm:text-[8.5px]">{field.value}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0">
          <p className="text-[7px] font-bold text-[#0B0B0F] sm:text-[8px]">School contact</p>
          <p className="mt-0.5 text-[6px] leading-[1.45] text-slate-600 sm:text-[7px]">
            {school.contact.address}
            <br />
            {school.contact.phone} · {school.contact.email}
          </p>
          {record.contactLine && (
            <>
              <p className="mt-1.5 text-[7px] font-bold text-[#0B0B0F] sm:text-[8px]">
                {record.kind === 'student' ? 'Parent / guardian' : 'Staff contact'}
              </p>
              <p className="text-[6px] text-slate-600 sm:text-[7px]">{record.contactLine}</p>
            </>
          )}
          <div className="mt-1.5 flex items-end gap-2">
            <img src={qrUrl} alt="Verification QR code" className="paper-surface h-12 w-12 shrink-0 rounded-md border border-black/10 p-0.5 sm:h-14 sm:w-14" />
            <div className="min-w-0 flex-1 border-t border-black/20 pb-0.5 pt-0.5 text-[5px] font-bold uppercase tracking-wider text-slate-400 sm:text-[5.5px]">
              Authorised signature
            </div>
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 h-1 bg-[#FED104]/80" />
    </div>
  );
}

export default function IdCardsPage() {
  const user = useAuthStore((s) => s.user);
  const { division: activeDivision } = useActiveDivision();
  const { students, people, platformSettings } = useDataStore();
  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const session = platformSettings?.currentSession || '2026/2027';

  const [kind, setKind] = useState<Kind>('students');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const scopedStudents = useMemo(() => {
    if (!user) return [];
    return students
      .filter((student) => divisionMatches(activeDivision, student.division))
      .filter((student) => !isFamily || (user.linkedStudentIds ?? []).includes(student.id))
      .sort((a, b) => `${a.firstName} ${a.surname}`.localeCompare(`${b.firstName} ${b.surname}`));
  }, [students, activeDivision, user, isFamily]);

  const staffPeople = useMemo(() => {
    const byEmail = new Map<string, PortalPerson>();
    for (const account of DEMO_ACCOUNTS) {
      const role = account.user.role;
      if (role === 'SOFTWARE_OWNER' || role === 'PARENT' || role === 'STUDENT') continue;
      byEmail.set(account.email.toLowerCase(), {
        id: account.user.id,
        name: account.user.name,
        email: account.email,
        role: role as PortalPerson['role'],
        division: account.user.division,
        title: account.user.title,
        phone: account.user.phone,
        active: true,
      });
    }
    for (const person of people ?? []) {
      if (person.role === 'PARENT' || person.role === 'STUDENT') continue;
      if ((person.role as string) === 'SOFTWARE_OWNER') continue;
      const current = byEmail.get(person.email.toLowerCase());
      byEmail.set(person.email.toLowerCase(), {
        ...(current ?? ({} as PortalPerson)),
        ...person,
        active: person.active !== false,
      });
    }
    return [...byEmail.values()]
      .filter((person) => person.active !== false && divisionMatches(activeDivision, person.division))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [people, activeDivision]);

  const effectiveKind: Kind = isFamily ? 'students' : kind;

  const allRecords = useMemo<IdCardRecord[]>(() => {
    if (effectiveKind === 'students') {
      return scopedStudents.map((student) => buildStudentIdCard(student, session));
    }
    return staffPeople.map((person) => buildStaffIdCard(person, session));
  }, [effectiveKind, scopedStudents, staffPeople, session]);

  const records = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return allRecords;
    return allRecords.filter((record) =>
      `${record.fullName} ${record.cardNumber} ${record.roleLine} ${record.divisionLabel} ${record.id}`
        .toLowerCase()
        .includes(needle),
    );
  }, [allRecords, search]);

  useEffect(() => {
    if (records.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !records.some((record) => record.id === selectedId)) {
      setSelectedId(records[0].id);
    }
  }, [records, selectedId]);

  useEffect(() => {
    setCheckedIds(new Set());
    setSearch('');
  }, [effectiveKind]);

  const previewRecord = records.find((record) => record.id === selectedId) ?? records[0] ?? null;
  const checkedRecords = records.filter((record) => checkedIds.has(record.id));

  const toggleChecked = (id: string) => {
    setCheckedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setCheckedIds((current) => {
      if (current.size === records.length && records.every((record) => current.has(record.id))) {
        return new Set();
      }
      return new Set(records.map((record) => record.id));
    });
  };

  const downloadSide = async (record: IdCardRecord, side: IdCardSide) => {
    setError(null);
    setDownloading(`${record.id}:${side}`);
    try {
      const blob = await renderIdCardPng(record, side);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kok-id-card-${record.kind}-${record.id}-${side}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'Could not create the ID card image.');
    } finally {
      setDownloading(null);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-brand-ink">
            <IdCard className="h-6 w-6 text-brand-red" /> ID card studio
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            {isFamily
              ? 'Preview, download and print the official King of Kings International City Schools identity card for your linked pupil(s).'
              : 'Generate official King of Kings International City Schools identity cards for pupils and staff. Each card carries the school crest, verified details, a scannable QR code and a printable reverse side.'}
          </p>
        </div>
        <Badge tone="gold">{divisionName(activeDivision)}</Badge>
      </div>

      {!isFamily && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setKind('students')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors',
              effectiveKind === 'students'
                ? 'bg-brand-ink text-white'
                : 'border border-black/10 bg-white text-slate-600 hover:border-brand-red/30 hover:text-brand-ink',
            )}
          >
            <GraduationCap className="h-4 w-4" /> Student cards
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] leading-none">{scopedStudents.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setKind('staff')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors',
              effectiveKind === 'staff'
                ? 'bg-brand-ink text-white'
                : 'border border-black/10 bg-white text-slate-600 hover:border-brand-red/30 hover:text-brand-ink',
            )}
          >
            <Users className="h-4 w-4" /> Staff cards
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] leading-none">{staffPeople.length}</span>
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-[12px] text-red-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <Panel title={effectiveKind === 'students' ? 'Students' : 'Staff'} description={`${records.length} card${records.length === 1 ? '' : 's'} available`} bodyClassName="p-0">
          <div className="border-b border-black/5 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={effectiveKind === 'students' ? 'Search pupil or admission no.' : 'Search staff, role or email'}
                className={`${fieldClass} pl-10`}
              />
            </div>
            {records.length > 1 && (
              <div className="mt-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={selectAllVisible}
                  className="text-[11px] font-bold text-brand-red hover:underline"
                >
                  {checkedIds.size === records.length && records.length > 0 ? 'Clear selection' : 'Select all visible'}
                </button>
                <span className="text-[10px] text-slate-400">{checkedIds.size} selected for batch print</span>
              </div>
            )}
          </div>
          <div className="max-h-[560px] divide-y divide-black/5 overflow-y-auto">
            {records.map((record) => {
              const active = previewRecord?.id === record.id;
              const checked = checkedIds.has(record.id);
              return (
                <div
                  key={record.id}
                  className={cn(
                    'flex items-center gap-2 px-3 py-2.5 transition-colors',
                    active ? 'bg-brand-cream/70' : 'hover:bg-slate-50',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleChecked(record.id)}
                    aria-label={`Select ${record.fullName} for batch print`}
                    className="h-3.5 w-3.5 shrink-0 accent-[#0B0B0F]"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedId(record.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-ink/5 font-display text-[11px] font-bold text-brand-ink">
                      {record.initials}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold text-brand-ink">{record.fullName}</span>
                      <span className="block truncate text-[10px] text-slate-500">
                        {record.roleLine} · {record.cardNumber}
                      </span>
                    </span>
                  </button>
                </div>
              );
            })}
            {records.length === 0 && (
              <div className="px-4 py-10 text-center text-xs text-slate-400">
                {effectiveKind === 'students'
                  ? isFamily
                    ? 'No linked pupils found for this account.'
                    : 'No student records match this search.'
                  : 'No staff records match this search.'}
              </div>
            )}
          </div>
        </Panel>

        <div className="space-y-4">
          {previewRecord ? (
            <>
              <Panel
                title="Card preview"
                description={`${previewRecord.kind === 'student' ? 'Student' : 'Staff'} · ${previewRecord.fullName} · ${previewRecord.cardNumber}`}
                action={<BadgeCheck className="h-4 w-4 text-emerald-600" />}
              >
                <div className="flex flex-col items-center gap-5">
                  <div className="w-full max-w-[432px]">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Front</p>
                    <IdCardPreview record={previewRecord} side="front" />
                  </div>
                  <div className="w-full max-w-[432px]">
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Back</p>
                    <IdCardPreview record={previewRecord} side="back" />
                  </div>
                </div>
              </Panel>

              <Panel title="Print & download" description="Cards print at CR80 size (85.6 mm × 54 mm).">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => printIdCard(previewRecord)}
                    className="btn-primary !py-2.5 text-[12px]"
                  >
                    <Printer className="h-4 w-4" /> Print this card
                  </button>
                  <button
                    type="button"
                    disabled={downloading !== null}
                    onClick={() => void downloadSide(previewRecord, 'front')}
                    className="btn-outline !py-2.5 text-[12px] disabled:opacity-60"
                  >
                    {downloading === `${previewRecord.id}:front` ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    Front PNG
                  </button>
                  <button
                    type="button"
                    disabled={downloading !== null}
                    onClick={() => void downloadSide(previewRecord, 'back')}
                    className="btn-outline !py-2.5 text-[12px] disabled:opacity-60"
                  >
                    {downloading === `${previewRecord.id}:back` ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    Back PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => printIdCardSheet(checkedRecords.length ? checkedRecords : [previewRecord])}
                    className="btn-outline !py-2.5 text-[12px]"
                  >
                    <Users className="h-4 w-4" />
                    Print batch sheet ({checkedRecords.length || 1})
                  </button>
                </div>
                <div className="mt-4 rounded-xl bg-brand-cream p-3.5 text-[11px] leading-5 text-slate-600">
                  <p className="flex items-start gap-2">
                    <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-red" />
                    <span>
                      The QR code stores a compact verification string (name, card number, division and session) with no
                      secret data. Use the batch sheet to print multiple cards for cutting; each card includes front and
                      reverse pages.
                    </span>
                  </p>
                </div>
              </Panel>
            </>
          ) : (
            <Panel>
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <IdCard className="h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-bold text-brand-ink">No ID card selected</p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  {isFamily
                    ? 'Your account is not linked to a pupil in this division yet. Please contact the school office.'
                    : 'Choose a student or staff member from the list to preview their card.'}
                </p>
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
