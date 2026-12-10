import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Coins,
  Gift,
  Medal,
  Settings2,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import {
  canAccessDivision,
  fullName,
  useDataStore,
  type PointCategory,
} from '@/store/useDataStore';
import { Field, Modal, Panel, fieldClass } from '@/components/portal/ui';
import { Icon } from '@/components/ui/Icon';
import { formatDate, ordinal, pointsBalance } from '@/lib/engagement';
import { cn } from '@/lib/cn';

const categories: PointCategory[] = [
  'Assignment',
  'Quiz',
  'Reading',
  'Challenge',
  'Streak',
  'Conduct',
  'Admin',
];

export default function PortalAchievements() {
  const user = useAuthStore((s) => s.user);
  const {
    students,
    pointEntries,
    badges,
    studentBadges,
    rewards,
    redemptions,
    pointsConfig,
    engagementSettings,
    awardPoints,
    awardBadge,
    redeemReward,
    fulfillRedemption,
    setPointsConfig,
    setEngagementSettings,
  } = useDataStore();

  const [familyStudentId, setFamilyStudentId] = useState<string | null>(null);
  const [awardForm, setAwardForm] = useState({
    studentId: '',
    points: 10,
    reason: '',
    category: 'Conduct' as PointCategory,
  });
  const [badgeForm, setBadgeForm] = useState({ studentId: '', badgeId: 'badge-excellence', note: '' });
  const [message, setMessage] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState(pointsConfig);
  const [settings, setSettings] = useState(engagementSettings);

  const isFamily = user?.role === 'PARENT' || user?.role === 'STUDENT';
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  const scopedStudents = useMemo(() => {
    if (!user) return [];
    if (isFamily) return students.filter((s) => (user.linkedStudentIds ?? []).includes(s.id));
    return students.filter((s) => canAccessDivision(user.division, s.division));
  }, [students, user, isFamily]);

  const activeStudent = isFamily
    ? scopedStudents.find((s) => s.id === familyStudentId) ?? scopedStudents[0] ?? null
    : null;

  const myPoints = activeStudent
    ? pointsBalance(activeStudent.id, pointEntries, redemptions)
    : { earned: 0, spent: 0, balance: 0 };

  const myBadges = activeStudent
    ? studentBadges.filter((badge) => badge.studentId === activeStudent.id)
    : [];
  const myEntries = activeStudent
    ? pointEntries
        .filter((entry) => entry.studentId === activeStudent.id)
        .sort((a, b) => (a.date < b.date ? 1 : -1))
    : [];

  const leaderboard = useMemo(() => {
    const roster = isFamily && activeStudent ? students.filter((s) => s.className === activeStudent.className) : scopedStudents;
    return roster
      .map((student) => ({
        student,
        ...pointsBalance(student.id, pointEntries, redemptions),
        badgeCount: studentBadges.filter((badge) => badge.studentId === student.id).length,
      }))
      .sort((a, b) => b.balance - a.balance)
      .map((row, index) => ({ ...row, position: index + 1 }));
  }, [isFamily, activeStudent, students, scopedStudents, pointEntries, redemptions, studentBadges]);

  const myRank = leaderboard.find((row) => row.student.id === activeStudent?.id);
  const myChallengePoints = activeStudent
    ? pointEntries
        .filter((entry) => entry.studentId === activeStudent.id && entry.category === 'Challenge')
        .reduce((sum, entry) => sum + entry.points, 0)
    : 0;

  const pendingRedemptions = redemptions.filter((redemption) => redemption.status === 'Pending');

  const submitAward = (e: React.FormEvent) => {
    e.preventDefault();
    if (!awardForm.studentId || !awardForm.reason.trim() || !awardForm.points) return;
    awardPoints(awardForm.studentId, awardForm.points, awardForm.reason, awardForm.category);
    setMessage(`Awarded ${awardForm.points} points.`);
    setAwardForm({ ...awardForm, reason: '', points: pointsConfig.assignment });
  };

  const submitBadge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!badgeForm.studentId || !badgeForm.badgeId) return;
    const ok = awardBadge(badgeForm.studentId, badgeForm.badgeId, badgeForm.note || undefined);
    setMessage(ok ? 'Badge awarded.' : 'That student already has this badge.');
    setBadgeForm({ ...badgeForm, note: '' });
  };

  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setPointsConfig(config);
    setEngagementSettings(settings);
    setMessage('Points and activity schedules updated.');
    setShowSettings(false);
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-brand-ink">Points, badges & rewards</h1>
          <p className="mt-1 text-sm text-slate-500">
            Recognising consistency, improvement, effort, participation and good conduct — not only the highest scores.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setConfig(pointsConfig);
              setSettings(engagementSettings);
              setShowSettings(true);
            }}
            className="btn-outline !py-2.5 text-[13px]"
          >
            <Settings2 className="h-4 w-4" /> Points &amp; schedules
          </button>
        )}
      </div>

      {isFamily && scopedStudents.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {scopedStudents.map((student) => (
            <button
              key={student.id}
              type="button"
              onClick={() => setFamilyStudentId(student.id)}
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
        <button
          type="button"
          onClick={() => setMessage('')}
          className="flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-left text-[12px] font-semibold text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4" /> {message} <span className="ml-auto text-[10px] font-medium text-emerald-600">Tap to dismiss</span>
        </button>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isFamily ? (
          <>
            <Summary icon={<Coins className="h-5 w-5" />} label="Points balance" value={myPoints.balance} hint={`${myPoints.earned} earned · ${myPoints.spent} redeemed`} tone="gold" />
            <Summary icon={<Medal className="h-5 w-5" />} label="Class position" value={myRank ? ordinal(myRank.position) : '—'} hint={`${activeStudent?.className ?? ''} leaderboard`} tone="sky" />
            <Summary icon={<Award className="h-5 w-5" />} label="Badges earned" value={myBadges.length} hint={`Of ${badges.length} possible badges`} tone="emerald" />
            <Summary icon={<Star className="h-5 w-5" />} label="Challenge points" value={myChallengePoints} hint="Learning challenges this term" tone="red" />
          </>
        ) : (
          <>
            <Summary icon={<Coins className="h-5 w-5" />} label="Points awarded" value={pointEntries.reduce((n, p) => n + p.points, 0)} hint={`${pointEntries.length} entries`} tone="gold" />
            <Summary icon={<Award className="h-5 w-5" />} label="Badges awarded" value={studentBadges.length} hint={`${badges.length} badge types`} tone="emerald" />
            <Summary icon={<Gift className="h-5 w-5" />} label="Pending rewards" value={pendingRedemptions.length} hint={`${rewards.reduce((n, r) => n + r.stock, 0)} items in stock`} tone="red" />
            <Summary icon={<Users className="h-5 w-5" />} label="Students engaged" value={new Set(pointEntries.map((p) => p.studentId)).size} hint="With at least one point" tone="ink" />
          </>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel title="Points leaderboard" description={isFamily ? 'Your class, ranked by current points balance.' : 'Students in your division, ranked by current points balance.'} bodyClassName="p-0">
          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50">
                <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">Pos</th>
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Class</th>
                  <th className="px-3 py-2.5">Badges</th>
                  <th className="px-4 py-2.5 text-right">Points</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.map((row) => (
                  <tr key={row.student.id} className={cn('border-t border-black/5', row.student.id === activeStudent?.id && 'bg-brand-gold/10')}>
                    <td className="px-4 py-2.5">
                      <span className={cn('font-bold', row.position <= 3 ? 'text-brand-gold-dark' : 'text-slate-400')}>{ordinal(row.position)}</span>
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-brand-ink">{fullName(row.student)}</td>
                    <td className="px-3 py-2.5 text-slate-500">{row.student.className}</td>
                    <td className="px-3 py-2.5 text-slate-500">{row.badgeCount}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-brand-ink">{row.balance}</td>
                  </tr>
                ))}
                {leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">No students in scope.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="space-y-5">
          <Panel title="Achievement badges" description="Badges recognise effort, improvement, consistency and conduct.">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {badges.map((badge) => {
                const earned = myBadges.some((item) => item.badgeId === badge.id) || !isFamily;
                return (
                  <div
                    key={badge.id}
                    className={cn(
                      'flex items-start gap-3 rounded-xl border p-3',
                      earned ? 'border-brand-gold/40 bg-brand-cream/60' : 'border-black/5 bg-slate-50 opacity-60',
                    )}
                  >
                    <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', earned ? 'bg-brand-gold/25 text-brand-gold-dark' : 'bg-slate-200 text-slate-400')}>
                      <Icon name={badge.icon} className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold text-brand-ink">{badge.name}</p>
                      <p className="mt-0.5 text-[10px] leading-4 text-slate-500">{badge.description}</p>
                      {isFamily && (
                        <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          {earned ? `Earned ${formatDate(myBadges.find((item) => item.badgeId === badge.id)?.date ?? new Date().toISOString())}` : 'Not yet earned'}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          {isFamily ? (
            <Panel title="Rewards store" description="Redeem points for approved rewards. The school fulfils every request.">
              <div className="space-y-2.5">
                {rewards.map((reward) => {
                  const affordable = myPoints.balance >= reward.cost && reward.stock > 0;
                  const redeemed = redemptions.filter((item) => item.studentId === activeStudent?.id && item.rewardId === reward.id);
                  return (
                    <div key={reward.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 p-3">
                      <div>
                        <p className="text-[12px] font-bold text-brand-ink">{reward.name}</p>
                        <p className="text-[10px] text-slate-500">{reward.description}</p>
                        <p className="mt-0.5 text-[10px] font-semibold text-slate-400">{reward.stock} left · {redeemed.length} redeemed</p>
                      </div>
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => {
                          if (!activeStudent) return;
                          const ok = redeemReward(activeStudent.id, reward.id);
                          setMessage(ok ? `Redeemed ${reward.name}. The school will prepare it for you.` : 'Not enough points or out of stock.');
                        }}
                        className={cn(
                          'rounded-lg px-3 py-1.5 text-[10px] font-bold',
                          affordable ? 'bg-brand-red text-white hover:bg-brand-red-dark' : 'cursor-not-allowed bg-slate-100 text-slate-400',
                        )}
                      >
                        {reward.cost} pts
                      </button>
                    </div>
                  );
                })}
              </div>
              {myEntries.length > 0 && (
                <div className="mt-4 border-t border-black/5 pt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Recent points</p>
                  <div className="mt-2 space-y-1.5">
                    {myEntries.slice(0, 5).map((entry) => (
                      <div key={entry.id} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate text-slate-600">{entry.reason}</span>
                        <span className="shrink-0 font-bold text-emerald-600">+{entry.points}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>
          ) : (
            <>
              <Panel title="Award points" description="Recognise effort, improvement, participation and conduct.">
                <form onSubmit={submitAward} className="space-y-3">
                  <Field label="Student" required>
                    <select value={awardForm.studentId} onChange={(e) => setAwardForm({ ...awardForm, studentId: e.target.value })} className={fieldClass}>
                      <option value="">Select a student</option>
                      {scopedStudents.map((student) => (
                        <option key={student.id} value={student.id}>{fullName(student)} · {student.className}</option>
                      ))}
                    </select>
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Points" required>
                      <input type="number" min={1} value={awardForm.points} onChange={(e) => setAwardForm({ ...awardForm, points: Math.max(1, Number(e.target.value)) })} className={fieldClass} />
                    </Field>
                    <Field label="Category">
                      <select value={awardForm.category} onChange={(e) => setAwardForm({ ...awardForm, category: e.target.value as PointCategory })} className={fieldClass}>
                        {categories.map((category) => (
                          <option key={category} value={category}>{category}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <Field label="Reason" required>
                    <input value={awardForm.reason} onChange={(e) => setAwardForm({ ...awardForm, reason: e.target.value })} className={fieldClass} placeholder="e.g. Outstanding improvement in mathematics" />
                  </Field>
                  <button type="submit" className="btn-primary w-full !py-2.5 text-[12px]">
                    <Coins className="h-4 w-4" /> Award points
                  </button>
                </form>
              </Panel>

              <Panel title="Award a badge" description="Badges appear on the student's profile and dashboard.">
                <form onSubmit={submitBadge} className="space-y-3">
                  <Field label="Student" required>
                    <select value={badgeForm.studentId} onChange={(e) => setBadgeForm({ ...badgeForm, studentId: e.target.value })} className={fieldClass}>
                      <option value="">Select a student</option>
                      {scopedStudents.map((student) => (
                        <option key={student.id} value={student.id}>{fullName(student)} · {student.className}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Badge" required>
                    <select value={badgeForm.badgeId} onChange={(e) => setBadgeForm({ ...badgeForm, badgeId: e.target.value })} className={fieldClass}>
                      {badges.map((badge) => (
                        <option key={badge.id} value={badge.id}>{badge.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Note">
                    <input value={badgeForm.note} onChange={(e) => setBadgeForm({ ...badgeForm, note: e.target.value })} className={fieldClass} placeholder="Why is this badge being awarded?" />
                  </Field>
                  <button type="submit" className="btn-dark w-full !py-2.5 text-[12px]">
                    <Award className="h-4 w-4" /> Award badge
                  </button>
                </form>
              </Panel>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Panel title="How points are earned" description="The school administrator can adjust every value.">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              { label: 'Daily assignment', value: pointsConfig.assignment },
              { label: '100% in a quiz', value: pointsConfig.perfectQuiz },
              { label: 'Reading challenge', value: pointsConfig.readingChallenge },
              { label: 'Learning challenge win', value: pointsConfig.competitionWin },
              { label: '7-day learning streak', value: pointsConfig.weeklyStreak },
              { label: 'All weekly assignments', value: pointsConfig.allAssignments },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3 rounded-xl border border-black/5 p-3">
                <span className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <Sparkles className="h-3.5 w-3.5 text-brand-gold-dark" /> {row.label}
                </span>
                <span className="text-[12px] font-bold text-brand-ink">{row.value} pts</span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-500">
            Parents can monitor points, badges, reading participation and assignment completion from their own account.
            Every award is recorded in the student's termly profile.
          </div>
        </Panel>

        <Panel title="Activity schedule" description="Digital activities are scheduled so they complement, not overwhelm, the school day.">
          <div className="space-y-2.5">
            {Object.entries(engagementSettings).map(([key, value]) => (
              <div key={key} className="rounded-xl border border-black/5 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {key === 'weeklyQuiz'
                    ? 'Weekly quiz'
                    : key === 'readingClub'
                      ? 'Reading club & library'
                      : key === 'kingdomBuilders'
                        ? 'Kingdom Builders'
                        : key === 'tutor'
                          ? 'AI tutor'
                          : key === 'competitions'
                            ? 'Inter-class competition'
                            : 'Daily assignments'}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-brand-ink">{value}</p>
              </div>
            ))}
          </div>
          {isFamily && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/portal/assignments" className="btn-outline !py-2 text-[11px]">Assignments</Link>
              <Link to="/portal/quiz" className="btn-outline !py-2 text-[11px]">Weekly quiz</Link>
              <Link to="/portal/reading" className="btn-outline !py-2 text-[11px]">Reading club</Link>
            </div>
          )}
        </Panel>
      </div>

      {!isFamily && pendingRedemptions.length > 0 && (
        <Panel title="Reward redemptions" description="Approve and prepare redeemed rewards for students." bodyClassName="p-0">
          <div className="divide-y divide-black/5">
            {pendingRedemptions.map((redemption) => {
              const student = students.find((s) => s.id === redemption.studentId);
              const reward = rewards.find((r) => r.id === redemption.rewardId);
              return (
                <div key={redemption.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-[12px] font-bold text-brand-ink">{student ? fullName(student) : 'Student'} — {reward?.name ?? 'Reward'}</p>
                    <p className="text-[10px] text-slate-400">{redemption.cost} points · requested {formatDate(redemption.date)}</p>
                  </div>
                  <button type="button" onClick={() => fulfillRedemption(redemption.id)} className="btn-dark !px-3 !py-2 text-[11px]">
                    Mark fulfilled
                  </button>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      <Modal open={showSettings} onClose={() => setShowSettings(false)} title="Points and activity schedules" description="Configure how the engagement programme runs across the school." wide>
        <form onSubmit={saveSettings} className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-bold text-brand-ink">Points per activity</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ['assignment', 'Daily assignment'],
                ['perfectQuiz', '100% in a quiz'],
                ['readingChallenge', 'Reading challenge'],
                ['competitionWin', 'Learning challenge win'],
                ['weeklyStreak', '7-day learning streak'],
                ['allAssignments', 'All weekly assignments'],
              ] as const).map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    type="number"
                    min={0}
                    value={config[key]}
                    onChange={(e) => setConfig({ ...config, [key]: Math.max(0, Number(e.target.value)) })}
                    className={fieldClass}
                  />
                </Field>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-bold text-brand-ink">Activity schedule</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {([
                ['assignments', 'Daily assignments'],
                ['weeklyQuiz', 'Weekly quiz window'],
                ['readingClub', 'Reading club & library'],
                ['tutor', 'AI tutor availability'],
                ['competitions', 'Inter-class competition'],
                ['kingdomBuilders', 'Kingdom Builders'],
              ] as const).map(([key, label]) => (
                <Field key={key} label={label}>
                  <input
                    value={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                    className={fieldClass}
                  />
                </Field>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-black/5 pt-4">
            <button type="button" onClick={() => setShowSettings(false)} className="btn-outline !py-2.5 text-[13px]">Cancel</button>
            <button type="submit" className="btn-primary !py-2.5 text-[13px]">Save settings</button>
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
