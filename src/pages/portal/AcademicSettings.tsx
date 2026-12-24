import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  History,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useDataStore, type PlatformSettings } from '@/store/useDataStore';
import { flushDataNow } from '@/lib/dataSync';
import { cn } from '@/lib/cn';

const TERMS = ['First Term', 'Second Term', 'Third Term'] as const;

const PRESET_SESSIONS = [
  '2024/2025',
  '2025/2026',
  '2026/2027',
  '2027/2028',
  '2028/2029',
  '2029/2030',
  '2030/2031',
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Busy = 'save' | 'add' | 'remove' | null;

export default function PortalAcademicSettings() {
  const { platformSettings } = useDataStore();

  const [form, setForm] = useState({
    currentSession: platformSettings?.currentSession ?? '2026/2027',
    currentTerm: platformSettings?.currentTerm ?? 'First Term',
  });
  const [draft, setDraft] = useState({ session: '', term: 'First Term' });
  const [sessions, setSessions] = useState<{ session: string; term: string }[]>(
    platformSettings?.sessionHistory?.length
      ? platformSettings.sessionHistory
      : [{ session: '2026/2027', term: 'First Term' }],
  );
  const [busy, setBusy] = useState<Busy>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const noticeTimer = useRef<number | null>(null);

  // Keep the local form in step with hydration / changes from another admin.
  useEffect(() => {
    if (!platformSettings) return;
    setForm({
      currentSession: platformSettings.currentSession,
      currentTerm: platformSettings.currentTerm,
    });
    if (platformSettings.sessionHistory?.length) {
      setSessions(platformSettings.sessionHistory);
    }
  }, [platformSettings]);

  // Auto-dismiss the success banner, matching the global save toast.
  useEffect(() => {
    if (!notice) return;
    if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 5000);
    return () => {
      if (noticeTimer.current !== null) window.clearTimeout(noticeTimer.current);
    };
  }, [notice]);

  const flash = (message: string) => {
    setError(null);
    setNotice(message);
  };

  const persist = async (next: PlatformSettings, startedAt: number) => {
    useDataStore.setState({ platformSettings: next });
    const ok = await flushDataNow();
    // Keep the spinner on screen long enough to be noticed, even on fast links.
    await wait(Math.max(0, 650 - (Date.now() - startedAt)));
    return ok;
  };

  const saveCurrent = async (event: React.FormEvent) => {
    event.preventDefault();
    const session = form.currentSession.trim();
    const term = form.currentTerm.trim();
    if (!session || !term) {
      setError('Enter a session and choose a term before saving.');
      return;
    }

    const startedAt = Date.now();
    setBusy('save');
    setError(null);
    setNotice(null);

    const nextHistory = sessions.some((s) => s.session === session && s.term === term)
      ? sessions
      : [...sessions, { session, term }];
    setSessions(nextHistory);

    const ok = await persist(
      { currentSession: session, currentTerm: term, sessionHistory: nextHistory },
      startedAt,
    );
    setBusy(null);
    if (!ok) {
      setError('Saved on this device, but the cloud write failed. It will retry automatically.');
      return;
    }
    flash(`${session} · ${term} is now the current session and term.`);
  };

  const addToHistory = async () => {
    const session = draft.session.trim();
    const term = draft.term;
    if (!session) {
      setError('Type a session first — for example 2028/2029 or any custom label.');
      return;
    }
    if (sessions.some((s) => s.session === session && s.term === term)) {
      flash(`${session} · ${term} is already in the session history.`);
      return;
    }

    const startedAt = Date.now();
    setBusy('add');
    setError(null);
    setNotice(null);

    const nextHistory = [...sessions, { session, term }];
    setSessions(nextHistory);
    // Adding a new session makes it current straight away.
    const next = { currentSession: session, currentTerm: term, sessionHistory: nextHistory };
    setForm({ currentSession: session, currentTerm: term });

    const ok = await persist(next, startedAt);
    setBusy(null);
    setDraft({ session: '', term: 'First Term' });
    if (!ok) {
      setError('Saved on this device, but the cloud write failed. It will retry automatically.');
      return;
    }
    flash(`${session} · ${term} added and set as the current session and term.`);
  };

  const removeFromHistory = async (session: string, term: string) => {
    if (sessions.length <= 1) {
      setError('Keep at least one session in the history.');
      return;
    }

    const startedAt = Date.now();
    setBusy('remove');
    setError(null);
    setNotice(null);

    const nextHistory = sessions.filter((s) => !(s.session === session && s.term === term));
    const removingCurrent = form.currentSession === session && form.currentTerm === term;
    const nextForm = removingCurrent
      ? { currentSession: nextHistory[0].session, currentTerm: nextHistory[0].term }
      : { ...form, currentSession: form.currentSession, currentTerm: form.currentTerm };

    setSessions(nextHistory);
    if (removingCurrent) setForm(nextForm);

    const ok = await persist({ ...nextForm, sessionHistory: nextHistory }, startedAt);
    setBusy(null);
    if (!ok) {
      setError('Removed on this device, but the cloud write failed. It will retry automatically.');
      return;
    }
    flash(`${session} · ${term} removed from the session history.`);
  };

  const suggestions = Array.from(
    new Set([...PRESET_SESSIONS, ...sessions.map((s) => s.session)]),
  ).sort();

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-black/5 bg-brand-ink p-6 text-white shadow-sm sm:p-8">
        <div className="crest-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-gold/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">
              <Sparkles className="h-3.5 w-3.5" /> Administration
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Academic session &amp; term</h1>
            <p className="mt-2 max-w-xl text-[13px] leading-6 text-white/70">
              Set the session and term used across the dashboard, fees, results and notifications.
              Type any session you need — there is no fixed year list — and it is saved to every
              signed-in device.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gold/20 text-brand-gold">
              <GraduationCap className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">Currently active</p>
              <p className="font-display text-sm font-bold text-white">
                {form.currentSession || '—'} · {form.currentTerm || '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Feedback banners */}
      {error && (
        <div
          className="sync-toast flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] text-rose-800"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <div className="flex-1">
            <p className="font-bold">Something needs attention</p>
            <p className="mt-0.5 leading-5">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="rounded-lg px-2 py-0.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div
          className="sync-toast flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] text-emerald-800"
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 className="sync-pop mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <div className="flex-1">
            <p className="font-bold">Saved successfully</p>
            <p className="mt-0.5 leading-5">{notice}</p>
          </div>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Current session card */}
        <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gold/20 text-brand-gold-dark">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-brand-ink">Current session &amp; term</h2>
              <p className="text-[11px] text-slate-500">This is what the whole portal shows right now.</p>
            </div>
          </div>

          <form onSubmit={saveCurrent} className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Session
              </span>
              <input
                value={form.currentSession}
                onChange={(e) => setForm({ ...form, currentSession: e.target.value })}
                list="academic-session-suggestions"
                placeholder="e.g. 2028/2029"
                autoComplete="off"
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-brand-ink placeholder:font-normal placeholder:text-slate-400 focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20"
              />
              <span className="mt-1 block text-[10px] text-slate-400">
                Free text — type any label you like, such as 2031/2032 or “2028/2029 (Bridge)”.
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Term
              </span>
              <select
                value={form.currentTerm}
                onChange={(e) => setForm({ ...form, currentTerm: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-brand-ink focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20"
              >
                {TERMS.map((term) => (
                  <option key={term} value={term}>
                    {term}
                  </option>
                ))}
                {!TERMS.includes(form.currentTerm as (typeof TERMS)[number]) && form.currentTerm && (
                  <option value={form.currentTerm}>{form.currentTerm}</option>
                )}
              </select>
            </label>

            <button
              type="submit"
              disabled={busy !== null}
              className="btn-primary w-full !py-2.5 text-[13px] disabled:opacity-70"
            >
              {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {busy === 'save' ? 'Saving…' : 'Save settings'}
            </button>
          </form>
        </section>

        {/* Add session card */}
        <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-red/10 text-brand-red">
              <Plus className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-brand-ink">Add a new session/term</h2>
              <p className="text-[11px] text-slate-500">For next year or any future term — type it in full.</p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                New session
              </span>
              <input
                value={draft.session}
                onChange={(e) => setDraft({ ...draft, session: e.target.value })}
                list="academic-session-suggestions"
                placeholder="e.g. 2028/2029, 2029/2030"
                autoComplete="off"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-brand-ink placeholder:font-normal placeholder:text-slate-400 focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Term
              </span>
              <select
                value={draft.term}
                onChange={(e) => setDraft({ ...draft, term: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-brand-ink focus:border-brand-red focus:outline-none focus:ring-2 focus:ring-brand-red/20"
              >
                {TERMS.map((term) => (
                  <option key={term} value={term}>
                    {term}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={addToHistory}
              disabled={busy !== null || !draft.session.trim()}
              className="btn-dark w-full !py-2.5 text-[13px] disabled:opacity-50"
            >
              {busy === 'add' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {busy === 'add' ? 'Adding…' : 'Add & set as current'}
            </button>
            <p className="text-center text-[10px] leading-4 text-slate-400">
              The new session/term is added to the history and becomes the current one immediately.
            </p>
          </div>
        </section>
      </div>

      {/* History */}
      <section className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <History className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-brand-ink">Session history</h2>
              <p className="text-[11px] text-slate-500">{sessions.length} saved session/term combinations</p>
            </div>
          </div>
          {busy === 'remove' && (
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Removing…
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {sessions.map((s) => {
            const active = s.session === form.currentSession && s.term === form.currentTerm;
            return (
              <div
                key={`${s.session}|${s.term}`}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors',
                  active ? 'border-brand-gold/60 bg-brand-cream' : 'border-black/5 bg-slate-50',
                )}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-brand-ink">{s.session}</p>
                  <p className="text-[11px] text-slate-500">{s.term}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {active ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      Current
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setForm({ currentSession: s.session, currentTerm: s.term })}
                      className="rounded-lg border border-black/10 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-500 hover:border-brand-red/40 hover:text-brand-red"
                    >
                      Use
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeFromHistory(s.session, s.term)}
                    disabled={busy !== null || sessions.length <= 1}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-black/10 bg-white text-slate-400 hover:border-rose-300 hover:text-rose-600 disabled:opacity-40"
                    title="Remove from history"
                    aria-label={`Remove ${s.session} ${s.term} from history`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-[11px] leading-5 text-slate-400">
          Keep old sessions for reference or remove them. The active session is what students,
          parents and staff see across the dashboard, fee statements, results and notifications.
        </p>
      </section>

      <datalist id="academic-session-suggestions">
        {suggestions.map((session) => (
          <option key={session} value={session} />
        ))}
      </datalist>
    </div>
  );
}
