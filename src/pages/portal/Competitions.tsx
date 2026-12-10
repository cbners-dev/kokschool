import { useMemo, useState } from 'react';
import {
  Crown,
  Flag,
  Medal,
  Plus,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  useDataStore,
  type Competition,
} from '@/store/useDataStore';
import { Badge, EmptyState, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { ALL_CLASSES, divisionForClass, formatDate, ordinal } from '@/lib/engagement';
import { cn } from '@/lib/cn';

const emptyForm = {
  title: '',
  term: 'First Term',
  description: '',
  rules: '',
  subjects: 'Mathematics, English Language, General Knowledge',
  classes: ['JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'],
  opensAt: new Date().toISOString().slice(0, 10),
  status: 'Announced' as Competition['status'],
  prize: '',
  prepMaterials: '',
};

export default function PortalCompetitions() {
  const user = useAuthStore((s) => s.user);
  const {
    students,
    competitions,
    competitionScores,
    addCompetition,
    recordCompetitionScore,
    addAnnouncement,
  } = useDataStore();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [scoreForm, setScoreForm] = useState({ className: 'SSS 2', score: 0 });
  const [message, setMessage] = useState('');

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const canManage =
    user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN' || user?.role === 'TEACHER';

  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => canAccessDivision(user.division, s.division));
  }, [students, user, isFamily]);

  const familyClasses = useMemo(() => new Set(scopedStudents.map((s) => s.className)), [scopedStudents]);

  const scopedCompetitions = useMemo(() => {
    if (!user) return [];
    if (isFamily) {
      return competitions.filter(
        (competition) =>
          competition.classes.some((className) => familyClasses.has(className)) ||
          scopedStudents.some((student) => competition.classes.includes(student.className)),
      );
    }
    return competitions.filter((competition) =>
      competition.classes.some((className) => canAccessDivision(user.division, divisionForClass(className))),
    );
  }, [competitions, user, isFamily, familyClasses, scopedStudents]);

  const active = scopedCompetitions.find((competition) => competition.id === activeId) ?? null;

  const scoresFor = (competitionId: string) => {
    const grouped = new Map<string, { className: string; division: ReturnType<typeof divisionForClass>; score: number; entries: number }>();
    competitionScores
      .filter((score) => score.competitionId === competitionId)
      .forEach((score) => {
        const existing = grouped.get(score.className);
        if (existing) {
          existing.score += score.score;
          existing.entries += 1;
        } else {
          grouped.set(score.className, {
            className: score.className,
            division: score.division,
            score: score.score,
            entries: 1,
          });
        }
      });
    return [...grouped.values()].sort((a, b) => b.score - a.score);
  };

  const activeScores = active ? scoresFor(active.id) : [];
  const leader = activeScores[0];

  const termLeaderboard = useMemo(() => {
    const grouped = new Map<string, { className: string; score: number }>();
    competitionScores.forEach((score) => {
      const competition = competitions.find((item) => item.id === score.competitionId);
      if (!competition) return;
      const existing = grouped.get(score.className);
      if (existing) existing.score += score.score;
      else grouped.set(score.className, { className: score.className, score: score.score });
    });
    return [...grouped.values()].sort((a, b) => b.score - a.score);
  }, [competitionScores, competitions]);

  const myClassPosition = isFamily && scopedStudents[0]
    ? termLeaderboard.findIndex((row) => row.className === scopedStudents[0].className) + 1
    : 0;

  const createCompetition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || form.classes.length === 0) return;
    addCompetition({
      title: form.title,
      term: form.term,
      description: form.description,
      rules: form.rules,
      subjects: form.subjects.split(',').map((subject) => subject.trim()).filter(Boolean),
      classes: form.classes,
      opensAt: form.opensAt,
      status: form.status,
      prize: form.prize,
      prepMaterials: form.prepMaterials,
    });
    addAnnouncement({
      title: `${form.title} — announced`,
      body: `${form.description}\n\nParticipating classes: ${form.classes.join(', ')}.\n\nSubjects: ${form.subjects}.\n\n${form.rules ? `Rules: ${form.rules}\n\n` : ''}${form.prize ? `Prize: ${form.prize}` : ''}`,
      audience: 'Everyone',
      division: 'ALL',
      category: 'Competition',
      author: user?.name ?? 'Academic Office',
    });
    setShowCreate(false);
    setForm(emptyForm);
    setMessage('Competition created and announced to the school.');
  };

  const submitScore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    recordCompetitionScore({
      competitionId: active.id,
      className: scoreForm.className,
      division: divisionForClass(scoreForm.className),
      score: Math.max(0, scoreForm.score),
    });
    setMessage(`Score recorded for ${scoreForm.className}.`);
    setScoreForm({ ...scoreForm, score: 0 });
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">King of Kings inter-class academic challenge</h1>
          <p className="mt-1 text-sm text-slate-500">
            A termly, team-based competition announced at the start of term, with published rules, preparation materials and class rankings.
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={() => setShowCreate(true)} className="btn-primary !py-2.5 text-[13px]">
            <Plus className="h-4 w-4" /> Create competition
          </button>
        )}
      </div>

      {message && (
        <button
          type="button"
          onClick={() => setMessage('')}
          className="flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-left text-[12px] font-semibold text-emerald-800"
        >
          <ShieldCheck className="h-4 w-4" /> {message}
        </button>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary icon={<Swords className="h-5 w-5" />} label="Competitions" value={scopedCompetitions.length} hint="This academic term" tone="gold" />
        <Summary icon={<Flag className="h-5 w-5" />} label="In progress" value={scopedCompetitions.filter((competition) => competition.status === 'In progress').length} hint="Scores being recorded" tone="sky" />
        <Summary icon={<Users className="h-5 w-5" />} label="Classes taking part" value={new Set(scopedCompetitions.flatMap((competition) => competition.classes)).size} hint="Across all challenges" tone="emerald" />
        <Summary icon={<Crown className="h-5 w-5" />} label={isFamily ? 'My class position' : 'Term leader'} value={isFamily ? (myClassPosition ? ordinal(myClassPosition) : '—') : (termLeaderboard[0]?.className ?? '—')} hint={isFamily ? scopedStudents[0]?.className ?? '' : `${termLeaderboard[0]?.score ?? 0} points`} tone="red" />
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel title="Competitions this term" description="Open a competition to read the rules, preparation materials and rankings." bodyClassName="p-0">
          <div className="divide-y divide-black/5">
            {scopedCompetitions.map((competition) => {
              const scores = scoresFor(competition.id);
              return (
                <button
                  key={competition.id}
                  type="button"
                  onClick={() => {
                    setActiveId(competition.id);
                    setScoreForm({ ...scoreForm, className: competition.classes[0] ?? 'SSS 2' });
                  }}
                  className="flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-red/10 text-brand-red">
                      <Swords className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-brand-ink">{competition.title}</p>
                        <Badge tone={competition.status === 'In progress' ? 'emerald' : competition.status === 'Completed' ? 'slate' : 'amber'}>{competition.status}</Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {competition.term} · Opens {formatDate(competition.opensAt)} · {competition.classes.length} classes
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {competition.subjects.slice(0, 4).map((subject) => (
                          <span key={subject} className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">{subject}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] font-bold text-brand-ink">{scores[0]?.className ?? 'No scores yet'}</p>
                    <p className="text-[10px] text-slate-400">{scores[0] ? `${scores[0].score} points` : 'Awaiting results'}</p>
                  </div>
                </button>
              );
            })}
            {scopedCompetitions.length === 0 && (
              <div className="p-4">
                <EmptyState icon="Swords" title="No competitions announced" description="The school will announce the termly academic challenge here at the start of term." />
              </div>
            )}
          </div>
        </Panel>

        <Panel title="Termly class leaderboard" description="Aggregated across every competition this term." bodyClassName="p-0">
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">Pos</th>
                  <th className="px-3 py-2.5">Class</th>
                  <th className="px-4 py-2.5 text-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {termLeaderboard.map((row, index) => (
                  <tr key={row.className} className={cn('border-t border-black/5', scopedStudents[0]?.className === row.className && 'bg-brand-gold/10')}>
                    <td className="px-4 py-2.5 font-bold text-slate-400">
                      {index === 0 ? <Trophy className="h-4 w-4 text-brand-gold-dark" /> : index === 1 ? <Medal className="h-4 w-4 text-slate-400" /> : ordinal(index + 1)}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-brand-ink">{row.className}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-brand-ink">{row.score}</td>
                  </tr>
                ))}
                {termLeaderboard.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-10 text-center text-slate-400">The term leaderboard will appear after the first scores are recorded.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-black/5 p-4 text-[10px] leading-5 text-slate-400">
            Team scores are cumulative. The winning class receives school-approved prizes and recognition at assembly.
          </div>
        </Panel>
      </div>

      <Modal open={Boolean(active)} onClose={() => setActiveId(null)} title={active?.title ?? ''} description={active ? `${active.term} · Opens ${formatDate(active.opensAt)}` : undefined} wide>
        {active && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-black/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</p>
                <p className="mt-1 text-[12px] font-bold text-brand-ink">{active.status}</p>
              </div>
              <div className="rounded-xl border border-black/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Classes</p>
                <p className="mt-1 text-[12px] font-bold text-brand-ink">{active.classes.join(', ')}</p>
              </div>
              <div className="rounded-xl border border-black/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Prize</p>
                <p className="mt-1 text-[12px] font-bold text-brand-ink">{active.prize || 'Recognition at assembly'}</p>
              </div>
            </div>

            <div className="rounded-xl bg-brand-cream p-4">
              <p className="text-[12px] leading-6 text-slate-600">{active.description}</p>
              {active.rules && (
                <>
                  <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Competition rules</p>
                  <p className="mt-1 text-[12px] leading-6 text-slate-600">{active.rules}</p>
                </>
              )}
              {active.prepMaterials && (
                <>
                  <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">Preparation materials</p>
                  <p className="mt-1 whitespace-pre-line text-[12px] leading-6 text-slate-600">{active.prepMaterials}</p>
                </>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {active.subjects.map((subject) => (
                  <Badge key={subject} tone="gold">{subject}</Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-brand-ink">
                <Trophy className="h-4 w-4 text-brand-gold-dark" /> Class rankings
              </p>
              <div className="overflow-hidden rounded-xl border border-black/5">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50">
                    <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-2.5">Pos</th>
                      <th className="px-3 py-2.5">Class</th>
                      <th className="px-3 py-2.5">Division</th>
                      <th className="px-4 py-2.5 text-right">Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeScores.map((row, index) => (
                      <tr key={row.className} className="border-t border-black/5">
                        <td className="px-4 py-2.5 font-bold text-slate-400">{index === 0 ? <Crown className="h-4 w-4 text-brand-gold-dark" /> : ordinal(index + 1)}</td>
                        <td className="px-3 py-2.5 font-semibold text-brand-ink">{row.className}</td>
                        <td className="px-3 py-2.5 text-slate-500">{row.division === 'NURSERY_PRIMARY' ? 'Nursery & Primary' : 'High School'}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-brand-ink">{row.score}</td>
                      </tr>
                    ))}
                    {activeScores.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-slate-400">No scores recorded yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {leader && (
                <p className="mt-2 text-[11px] text-slate-500">
                  Currently leading: <strong className="text-brand-ink">{leader.className}</strong> with {leader.score} points.
                </p>
              )}
            </div>

            {canManage && (
              <form onSubmit={submitScore} className="rounded-xl border border-brand-gold/40 bg-brand-cream p-4">
                <p className="text-[11px] font-bold text-brand-ink">Record a class score</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_130px_auto]">
                  <select value={scoreForm.className} onChange={(e) => setScoreForm({ ...scoreForm, className: e.target.value })} className={fieldClass}>
                    {active.classes.map((className) => (
                      <option key={className} value={className}>{className}</option>
                    ))}
                  </select>
                  <input type="number" min={0} value={scoreForm.score} onChange={(e) => setScoreForm({ ...scoreForm, score: Number(e.target.value) })} className={fieldClass} placeholder="Score" />
                  <button type="submit" className="btn-dark !px-4 !py-2.5 text-[12px]">Add score</button>
                </div>
                <p className="mt-2 text-[10px] text-slate-400">Scores are added together across rounds and competitions.</p>
              </form>
            )}
          </div>
        )}
      </Modal>

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create a termly competition" description="It will be announced to the school and appear on the academic calendar." wide>
        <form onSubmit={createCompetition} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Competition title" required className="sm:col-span-2">
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Term" required>
              <input value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Opening date" required>
              <input type="date" value={form.opensAt} onChange={(e) => setForm({ ...form, opensAt: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Description" required className="sm:col-span-2">
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Rules" required className="sm:col-span-2">
              <textarea rows={3} value={form.rules} onChange={(e) => setForm({ ...form, rules: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Subjects" hint="Separate with commas." className="sm:col-span-2">
              <input value={form.subjects} onChange={(e) => setForm({ ...form, subjects: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Prize / recognition" className="sm:col-span-2">
              <input value={form.prize} onChange={(e) => setForm({ ...form, prize: e.target.value })} className={fieldClass} placeholder="e.g. Class trophy and certificates" />
            </Field>
            <Field label="Preparation materials" className="sm:col-span-2">
              <textarea rows={3} value={form.prepMaterials} onChange={(e) => setForm({ ...form, prepMaterials: e.target.value })} className={fieldClass} placeholder="Topics to revise, past questions, recommended links…" />
            </Field>
            <Field label="Status" required>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Competition['status'] })} className={fieldClass}>
                <option>Announced</option>
                <option>In progress</option>
                <option>Completed</option>
              </select>
            </Field>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-brand-ink">Participating classes</p>
            <div className="flex flex-wrap gap-2">
              {ALL_CLASSES.map((className) => {
                const checked = form.classes.includes(className);
                return (
                  <label
                    key={className}
                    className={cn(
                      'flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold',
                      checked ? 'border-brand-red bg-brand-red/5 text-brand-red' : 'border-black/10 text-slate-500',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setForm({
                          ...form,
                          classes: checked
                            ? form.classes.filter((item) => item !== className)
                            : [...form.classes, className],
                        })
                      }
                      className="h-3 w-3 accent-brand-red"
                    />
                    {className}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowCreate(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">
              <Swords className="h-4 w-4" /> Create &amp; announce
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Summary({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  hint: string;
  tone: 'gold' | 'red' | 'ink' | 'emerald' | 'sky';
}) {
  const toneClass =
    tone === 'red'
      ? 'bg-brand-red/10 text-brand-red'
      : tone === 'ink'
        ? 'bg-brand-ink text-brand-gold'
        : tone === 'emerald'
          ? 'bg-emerald-50 text-emerald-600'
          : tone === 'sky'
            ? 'bg-sky-50 text-sky-600'
            : 'bg-brand-gold/20 text-brand-gold-dark';
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold text-brand-ink">{value}</p>
          <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
        </div>
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', toneClass)}>{icon}</span>
      </div>
    </div>
  );
}
