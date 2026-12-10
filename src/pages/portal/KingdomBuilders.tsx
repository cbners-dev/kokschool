import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  HeartHandshake,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  fullName,
  useDataStore,
  type DivisionKey,
} from '@/store/useDataStore';
import { Badge, Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { formatDate, levelForClass } from '@/lib/engagement';
import { cn } from '@/lib/cn';

const characterStories = [
  { name: 'David', title: 'Courage with a shepherd’s heart', lesson: 'David faced Goliath with faith, not fear. Courage is doing the right thing even when it looks impossible.' },
  { name: 'Esther', title: 'Brave for others', lesson: 'Esther spoke up to protect her people. Using your voice for others is a sign of real strength.' },
  { name: 'Joseph', title: 'Forgiveness and integrity', lesson: 'Joseph chose to forgive his brothers and to do good even when life was unfair.' },
  { name: 'Ruth', title: 'Loyalty and kindness', lesson: 'Ruth stayed with Naomi and worked hard. Loyalty and kindness build strong relationships.' },
  { name: 'Daniel', title: 'Faithful under pressure', lesson: 'Daniel remained faithful and honest even when it was dangerous. Integrity does not change with the crowd.' },
];

const bibleQuiz = {
  nursery: [
    { question: 'Who built the ark?', options: ['Noah', 'Moses', 'David'], answer: 'Noah' },
    { question: 'Who was kept safe in a basket on the river?', options: ['Moses', 'Esther', 'Ruth'], answer: 'Moses' },
    { question: 'Who was a shepherd boy who defeated a giant?', options: ['David', 'Daniel', 'Joseph'], answer: 'David' },
    { question: 'Who was thrown into the lions’ den?', options: ['Daniel', 'Peter', 'Paul'], answer: 'Daniel' },
    { question: 'Who is the Good Shepherd?', options: ['Jesus', 'Noah', 'Abraham'], answer: 'Jesus' },
  ],
  primary: [
    { question: 'How many days and nights did it rain during the flood?', options: ['7', '40', '100'], answer: '40' },
    { question: 'Who was the queen who saved her people?', options: ['Esther', 'Ruth', 'Mary'], answer: 'Esther' },
    { question: 'What did Jesus say is the greatest commandment?', options: ['Love God and love your neighbour', 'Be the best in class', 'Never make a mistake'], answer: 'Love God and love your neighbour' },
    { question: 'Who denied Jesus three times?', options: ['Peter', 'John', 'Matthew'], answer: 'Peter' },
    { question: 'Which book comes first in the Bible?', options: ['Genesis', 'Exodus', 'Psalms'], answer: 'Genesis' },
  ],
  secondary: [
    { question: 'Which fruit of the Spirit comes first in Galatians 5:22?', options: ['Love', 'Joy', 'Patience'], answer: 'Love' },
    { question: 'Who wrote most of the New Testament letters?', options: ['Paul', 'Peter', 'Luke'], answer: 'Paul' },
    { question: 'What is the first book of the New Testament?', options: ['Matthew', 'Mark', 'Acts'], answer: 'Matthew' },
    { question: 'Which prophet was taken up in a whirlwind?', options: ['Elijah', 'Isaiah', 'Jeremiah'], answer: 'Elijah' },
    { question: 'What does “grace” mean?', options: ['Unmerited favour', 'Hard work', 'A reward for good behaviour'], answer: 'Unmerited favour' },
  ],
};

const emptyDevotional = {
  date: new Date().toISOString().slice(0, 10),
  title: '',
  verseRef: '',
  verse: '',
  body: '',
  reflection: '',
  prayer: '',
  division: 'ALL' as DivisionKey | 'ALL',
};

const emptyChallenge = {
  title: '',
  description: '',
  weekLabel: 'Week 7',
  dueDate: '',
  points: 10,
  division: 'ALL' as DivisionKey | 'ALL',
};

export default function PortalKingdomBuilders() {
  const user = useAuthStore((s) => s.user);
  const {
    students,
    devotionals,
    characterChallenges,
    characterEntries,
    characterNominations,
    submitCharacterChallenge,
    nominateCharacter,
    addDevotional,
    removeDevotional,
    addCharacterChallenge,
    removeCharacterChallenge,
    awardPoints,
    awardBadge,
    engagementSettings,
  } = useDataStore();

  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);
  const [showDevotional, setShowDevotional] = useState(false);
  const [showChallenge, setShowChallenge] = useState(false);
  const [devotionalForm, setDevotionalForm] = useState(emptyDevotional);
  const [challengeForm, setChallengeForm] = useState(emptyChallenge);
  const [activeChallengeId, setActiveChallengeId] = useState<string | null>(null);
  const [response, setResponse] = useState('');
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);
  const [quizScore, setQuizScore] = useState(0);
  const [nomination, setNomination] = useState({ studentId: '', note: '', points: 10 });
  const [message, setMessage] = useState('');

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  const canNominate =
    user?.role === 'TEACHER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => canAccessDivision(user.division, s.division));
  }, [students, user, isFamily]);

  const activeStudent = isFamily
    ? scopedStudents.find((s) => s.id === familyStudentId) ?? scopedStudents[0] ?? null
    : null;

  const visibleDevotionals = useMemo(
    () =>
      devotionals
        .filter((devotional) => {
          if (!user) return false;
          if (devotional.division !== 'ALL' && user.division !== 'ALL' && devotional.division !== user.division) return false;
          return true;
        })
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [devotionals, user],
  );
  const todayDevotional = visibleDevotionals[0];

  const visibleChallenges = characterChallenges.filter((challenge) => {
    if (!user) return false;
    if (challenge.division !== 'ALL' && user.division !== 'ALL' && challenge.division !== user.division) return false;
    return true;
  });

  const myEntries = activeStudent
    ? characterEntries.filter((entry) => entry.studentId === activeStudent.id)
    : [];
  const myNominations = activeStudent
    ? characterNominations.filter((item) => item.studentId === activeStudent.id)
    : [];
  const activeChallenge = visibleChallenges.find((challenge) => challenge.id === activeChallengeId) ?? null;
  const activeEntry = activeChallenge && activeStudent
    ? characterEntries.find((entry) => entry.challengeId === activeChallenge.id && entry.studentId === activeStudent.id)
    : undefined;

  const quizLevel = activeStudent ? levelForClass(activeStudent.className) : 'secondary';
  const quiz = bibleQuiz[quizLevel];
  const quizAnswered = quiz.filter((_, index) => answers[index]).length;

  const submitQuiz = () => {
    if (!activeStudent) return;
    const score = quiz.reduce((sum, question, index) => sum + (answers[index] === question.answer ? 1 : 0), 0);
    setQuizScore(score);
    setSubmittedQuiz(true);
    awardPoints(activeStudent.id, Math.max(5, score * 2), `Bible knowledge quiz — ${score}/${quiz.length}`, 'Challenge');
    if (score === quiz.length) {
      awardBadge(activeStudent.id, 'badge-consistent', 'Excellent Bible knowledge quiz result');
    }
    setMessage(`Bible quiz submitted. You scored ${score}/${quiz.length}.`);
  };

  const resetQuiz = () => {
    setAnswers({});
    setSubmittedQuiz(false);
    setQuizScore(0);
  };

  const submitChallengeResponse = () => {
    if (!activeChallenge || !activeStudent || !response.trim()) return;
    const entry = submitCharacterChallenge({
      challengeId: activeChallenge.id,
      studentId: activeStudent.id,
      response,
    });
    if (entry) {
      setMessage('Character challenge submitted. Your teacher will see your reflection.');
      setResponse('');
      setActiveChallengeId(null);
    }
  };

  const createDevotional = (e: React.FormEvent) => {
    e.preventDefault();
    if (!devotionalForm.title.trim() || !devotionalForm.body.trim()) return;
    addDevotional({ ...devotionalForm, verseRef: devotionalForm.verseRef || 'Bible' });
    setShowDevotional(false);
    setDevotionalForm(emptyDevotional);
    setMessage('Devotional published.');
  };

  const createChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeForm.title.trim() || !challengeForm.description.trim()) return;
    addCharacterChallenge(challengeForm);
    setShowChallenge(false);
    setChallengeForm(emptyChallenge);
    setMessage('Character challenge published.');
  };

  const submitNomination = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nomination.studentId || !nomination.note.trim()) return;
    nominateCharacter({
      studentId: nomination.studentId,
      teacher: user?.name ?? 'Teacher',
      note: nomination.note,
      points: nomination.points,
    });
    setNomination({ ...nomination, note: '' });
    setMessage('Character recognition recorded and points awarded.');
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Kingdom Builders — character & values</h1>
          <p className="mt-1 text-sm text-slate-500">
            Bible teaching, character challenges and recognition that reflect the Christian identity of King of Kings. {engagementSettings.kingdomBuilders}.
          </p>
        </div>
        {isAdmin && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowDevotional(true)} className="btn-outline !py-2.5 text-[13px]">
              <Plus className="h-4 w-4" /> Devotional
            </button>
            <button type="button" onClick={() => setShowChallenge(true)} className="btn-primary !py-2.5 text-[13px]">
              <Plus className="h-4 w-4" /> Challenge
            </button>
          </div>
        )}
      </div>

      {isFamily && scopedStudents.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {scopedStudents.map((student) => (
            <button
              key={student.id}
              type="button"
              onClick={() => {
                setFamilyStudentId(student.id);
                resetQuiz();
              }}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors',
                (activeStudent?.id ?? '') === student.id
                  ? 'border-brand-red bg-brand-red text-white'
                  : 'border-black/10 bg-white text-slate-500 hover:border-brand-red/40 hover:text-brand-red',
              )}
            >
              {fullName(student)} · {student.className}
            </button>
          ))}
        </div>
      )}

      {message && (
        <button type="button" onClick={() => setMessage('')} className="flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-left text-[12px] font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {message}
        </button>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Summary icon={<BookOpen className="h-5 w-5" />} label="Devotionals" value={visibleDevotionals.length} hint="Bible verse and reflection" tone="gold" />
        <Summary icon={<HeartHandshake className="h-5 w-5" />} label="Character challenges" value={visibleChallenges.length} hint="Practical kindness and values" tone="emerald" />
        <Summary icon={<Star className="h-5 w-5" />} label={isFamily ? 'My entries' : 'Entries received'} value={isFamily ? myEntries.length : characterEntries.length} hint="Reflections submitted" tone="sky" />
        <Summary icon={<Award className="h-5 w-5" />} label={isFamily ? 'Recognitions' : 'Teacher nominations'} value={isFamily ? myNominations.length : characterNominations.length} hint="Outstanding character" tone="red" />
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5">
          {todayDevotional && (
            <section className="relative overflow-hidden rounded-2xl bg-brand-ink p-6 text-white">
              <div className="absolute inset-0 crest-grid opacity-30" />
              <div className="absolute -right-14 -top-14 h-44 w-44 rounded-full bg-brand-gold/20 blur-2xl" />
              <div className="relative">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-gold">Bible verse of the day · {formatDate(todayDevotional.date)}</p>
                  {isAdmin && (
                    <button type="button" onClick={() => removeDevotional(todayDevotional.id)} className="rounded-lg p-1.5 text-white/40 hover:bg-white/10 hover:text-white" aria-label="Remove devotional">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-white">{todayDevotional.title}</h2>
                <p className="mt-2 text-[12px] font-semibold text-brand-gold">{todayDevotional.verseRef}</p>
                <p className="mt-1 text-[13px] italic leading-6 text-white/75">“{todayDevotional.verse}”</p>
                <p className="mt-3 whitespace-pre-line text-[12px] leading-6 text-white/70">{todayDevotional.body}</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-white/5 p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-brand-gold">Reflection</p>
                    <p className="mt-1 text-[11px] leading-5 text-white/70">{todayDevotional.reflection}</p>
                  </div>
                  <div className="rounded-xl bg-white/5 p-3">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-brand-gold">Prayer</p>
                    <p className="mt-1 text-[11px] leading-5 text-white/70">{todayDevotional.prayer}</p>
                  </div>
                </div>
              </div>
            </section>
          )}

          <Panel title="Character challenges" description="Practical ways to live out honesty, kindness, respect and responsibility." bodyClassName="p-0">
            <div className="divide-y divide-black/5">
              {visibleChallenges.map((challenge) => {
                const entry = activeStudent
                  ? characterEntries.find((item) => item.challengeId === challenge.id && item.studentId === activeStudent.id)
                  : undefined;
                return (
                  <div key={challenge.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[13px] font-bold text-brand-ink">{challenge.title}</p>
                        <Badge tone={entry ? 'emerald' : 'amber'}>{entry ? 'Completed' : `${challenge.points} points`}</Badge>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-5 text-slate-500">{challenge.description}</p>
                      <p className="mt-1 text-[10px] text-slate-400">{challenge.weekLabel} · Due {formatDate(challenge.dueDate)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {isFamily ? (
                        <button
                          type="button"
                          disabled={Boolean(entry)}
                          onClick={() => {
                            setActiveChallengeId(challenge.id);
                            setResponse('');
                          }}
                          className={cn(
                            'rounded-lg px-3 py-2 text-[11px] font-bold',
                            entry ? 'cursor-default bg-emerald-50 text-emerald-600' : 'bg-brand-red text-white hover:bg-brand-red-dark',
                          )}
                        >
                          {entry ? 'Reflection sent' : 'Take part'}
                        </button>
                      ) : isAdmin ? (
                        <button type="button" onClick={() => removeCharacterChallenge(challenge.id)} className="rounded-lg p-2 text-slate-400 hover:bg-brand-red/5 hover:text-brand-red" aria-label={`Remove ${challenge.title}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
              {visibleChallenges.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-slate-400">No challenges published right now.</p>
              )}
            </div>
          </Panel>

          <Panel title="Bible knowledge quiz" description={activeStudent ? `${activeStudent.className} level` : 'Secondary level preview'}>
            <div className="space-y-3">
              {quiz.map((question, index) => (
                <div key={question.question} className="rounded-xl border border-black/5 p-3">
                  <p className="text-[12px] font-semibold text-brand-ink">{index + 1}. {question.question}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {question.options.map((option) => {
                      const selected = answers[index] === option;
                      const correct = submittedQuiz && option === question.answer;
                      const wrong = submittedQuiz && selected && option !== question.answer;
                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={submittedQuiz || !activeStudent}
                          onClick={() => setAnswers({ ...answers, [index]: option })}
                          className={cn(
                            'rounded-lg border px-3 py-1.5 text-[11px] font-medium',
                            selected && !submittedQuiz && 'border-brand-red bg-brand-red/5 text-brand-red',
                            correct && 'border-emerald-300 bg-emerald-50 text-emerald-700',
                            wrong && 'border-rose-300 bg-rose-50 text-rose-700',
                            !selected && !correct && 'border-black/10 text-slate-600',
                          )}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3">
                <p className="text-[11px] text-slate-400">
                  {activeStudent ? (submittedQuiz ? `Score: ${quizScore}/${quiz.length}` : `${quizAnswered}/${quiz.length} answered`) : 'Select a student profile to take the quiz.'}
                </p>
                {submittedQuiz ? (
                  <button type="button" onClick={resetQuiz} className="btn-outline !py-2 text-[11px]">Try again</button>
                ) : (
                  <button type="button" disabled={!activeStudent || quizAnswered < quiz.length} onClick={submitQuiz} className="btn-primary !py-2 text-[11px] disabled:cursor-not-allowed disabled:opacity-50">
                    Submit quiz
                  </button>
                )}
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          {isFamily && activeStudent && (
            <Panel title={`${activeStudent.firstName}'s character record`} description="Entries, recognitions and points from Kingdom Builders.">
              <div className="space-y-2.5">
                {myEntries.map((entry) => {
                  const challenge = characterChallenges.find((item) => item.id === entry.challengeId);
                  return (
                    <div key={entry.id} className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                      <p className="text-[11px] font-bold text-emerald-800">{challenge?.title ?? 'Character challenge'}</p>
                      <p className="mt-1 text-[10px] leading-5 text-emerald-700">{entry.response}</p>
                    </div>
                  );
                })}
                {myNominations.map((item) => (
                  <div key={item.id} className="rounded-xl border border-brand-gold/40 bg-brand-cream p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-brand-gold-dark">Teacher recognition · +{item.points} points</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-600">{item.note}</p>
                    <p className="mt-1 text-[9px] text-slate-400">{item.teacher} · {formatDate(item.date)}</p>
                  </div>
                ))}
                {myEntries.length === 0 && myNominations.length === 0 && (
                  <p className="rounded-xl bg-slate-50 p-4 text-center text-[11px] text-slate-400">No character entries yet. Take part in a challenge to begin.</p>
                )}
              </div>
            </Panel>
          )}

          {canNominate && (
            <Panel title="Recognise outstanding character" description="Award points and a note for honesty, kindness, respect or responsibility.">
              <form onSubmit={submitNomination} className="space-y-3">
                <Field label="Student" required>
                  <select value={nomination.studentId} onChange={(e) => setNomination({ ...nomination, studentId: e.target.value })} className={fieldClass}>
                    <option value="">Select a student</option>
                    {scopedStudents.map((student) => (
                      <option key={student.id} value={student.id}>{fullName(student)} · {student.className}</option>
                    ))}
                  </select>
                </Field>
                <Field label="What did the student do?" required>
                  <textarea rows={3} value={nomination.note} onChange={(e) => setNomination({ ...nomination, note: e.target.value })} className={fieldClass} placeholder="Describe the character the student demonstrated…" />
                </Field>
                <Field label="Points">
                  <input type="number" min={1} value={nomination.points} onChange={(e) => setNomination({ ...nomination, points: Math.max(1, Number(e.target.value)) })} className={fieldClass} />
                </Field>
                <button type="submit" className="btn-dark w-full !py-2.5 text-[12px]">
                  <Award className="h-4 w-4" /> Record recognition
                </button>
              </form>
            </Panel>
          )}

          <Panel title="Bible character stories" description="Short stories with a character lesson." bodyClassName="p-0">
            <div className="divide-y divide-black/5">
              {characterStories.map((story) => (
                <details key={story.name} className="group px-4 py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
                    <div>
                      <p className="text-[12px] font-bold text-brand-ink">{story.name}</p>
                      <p className="text-[10px] text-slate-400">{story.title}</p>
                    </div>
                    <Sparkles className="h-4 w-4 text-brand-gold-dark" />
                  </summary>
                  <p className="mt-2 text-[11px] leading-5 text-slate-600">{story.lesson}</p>
                </details>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <Modal open={Boolean(activeChallenge)} onClose={() => setActiveChallengeId(null)} title={activeChallenge?.title ?? ''} description={activeChallenge ? `${activeChallenge.weekLabel} · Due ${formatDate(activeChallenge.dueDate)} · ${activeChallenge.points} points` : undefined}>
        {activeChallenge && (
          <div className="space-y-4">
            <div className="rounded-xl bg-brand-cream p-4 text-[12px] leading-6 text-slate-600">{activeChallenge.description}</div>
            {activeEntry ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-[11px] font-bold text-emerald-800">Your reflection</p>
                <p className="mt-1 text-[11px] leading-5 text-emerald-700">{activeEntry.response}</p>
              </div>
            ) : (
              <>
                <Field label="Describe what you did and what you learned" required>
                  <textarea rows={5} value={response} onChange={(e) => setResponse(e.target.value)} className={fieldClass} />
                </Field>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setActiveChallengeId(null)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
                  <button type="button" onClick={submitChallengeResponse} className="btn-primary !py-2.5 text-[13px]">
                    <CheckCircle2 className="h-4 w-4" /> Submit reflection
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      <Modal open={showDevotional} onClose={() => setShowDevotional(false)} title="Publish a devotional" description="Bible verse, short teaching, reflection and prayer." wide>
        <form onSubmit={createDevotional} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" required>
              <input type="date" value={devotionalForm.date} onChange={(e) => setDevotionalForm({ ...devotionalForm, date: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Division">
              <select value={devotionalForm.division} onChange={(e) => setDevotionalForm({ ...devotionalForm, division: e.target.value as DivisionKey | 'ALL' })} className={fieldClass}>
                <option value="ALL">All divisions</option>
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">International High School</option>
              </select>
            </Field>
            <Field label="Title" required className="sm:col-span-2">
              <input value={devotionalForm.title} onChange={(e) => setDevotionalForm({ ...devotionalForm, title: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Verse reference" required>
              <input value={devotionalForm.verseRef} onChange={(e) => setDevotionalForm({ ...devotionalForm, verseRef: e.target.value })} className={fieldClass} placeholder="e.g. James 1:19" />
            </Field>
            <Field label="Verse text" className="sm:col-span-2">
              <input value={devotionalForm.verse} onChange={(e) => setDevotionalForm({ ...devotionalForm, verse: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Body" required className="sm:col-span-2">
              <textarea rows={4} value={devotionalForm.body} onChange={(e) => setDevotionalForm({ ...devotionalForm, body: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Reflection question">
              <input value={devotionalForm.reflection} onChange={(e) => setDevotionalForm({ ...devotionalForm, reflection: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Prayer">
              <input value={devotionalForm.prayer} onChange={(e) => setDevotionalForm({ ...devotionalForm, prayer: e.target.value })} className={fieldClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowDevotional(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">Publish devotional</button>
          </div>
        </form>
      </Modal>

      <Modal open={showChallenge} onClose={() => setShowChallenge(false)} title="Publish a character challenge" description="A practical challenge students can complete and reflect on." wide>
        <form onSubmit={createChallenge} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required className="sm:col-span-2">
              <input value={challengeForm.title} onChange={(e) => setChallengeForm({ ...challengeForm, title: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Week label" required>
              <input value={challengeForm.weekLabel} onChange={(e) => setChallengeForm({ ...challengeForm, weekLabel: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Due date" required>
              <input type="date" value={challengeForm.dueDate} onChange={(e) => setChallengeForm({ ...challengeForm, dueDate: e.target.value })} className={fieldClass} />
            </Field>
            <Field label="Points">
              <input type="number" min={1} value={challengeForm.points} onChange={(e) => setChallengeForm({ ...challengeForm, points: Math.max(1, Number(e.target.value)) })} className={fieldClass} />
            </Field>
            <Field label="Division">
              <select value={challengeForm.division} onChange={(e) => setChallengeForm({ ...challengeForm, division: e.target.value as DivisionKey | 'ALL' })} className={fieldClass}>
                <option value="ALL">All divisions</option>
                <option value="NURSERY_PRIMARY">Nursery &amp; Primary</option>
                <option value="HIGH_SCHOOL">International High School</option>
              </select>
            </Field>
            <Field label="Description" required className="sm:col-span-2">
              <textarea rows={4} value={challengeForm.description} onChange={(e) => setChallengeForm({ ...challengeForm, description: e.target.value })} className={fieldClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowChallenge(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">Publish challenge</button>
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
