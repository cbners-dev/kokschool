import type {
  DivisionKey,
  PointEntry,
  QuizAttempt,
  RewardRedemption,
  Student,
  WeeklyQuiz,
} from '@/store/useDataStore';
import { CLASSES_BY_DIVISION, HIGH_SCHOOL_CLASSES } from './classes';

export { CLASSES_BY_DIVISION } from './classes';

export const ALL_CLASSES = [
  ...CLASSES_BY_DIVISION.NURSERY_PRIMARY,
  ...CLASSES_BY_DIVISION.HIGH_SCHOOL,
];

export function levelForClass(className: string): 'nursery' | 'primary' | 'secondary' {
  const value = className.toLowerCase();
  if (
    value.startsWith('nursery') ||
    value.startsWith('kindergarten') ||
    /^kg[\s.-]*[12]?\b/.test(value)
  ) {
    return 'nursery';
  }
  if (value.startsWith('primary')) return 'primary';
  return 'secondary';
}

export function divisionForClass(className: string): DivisionKey {
  if (CLASSES_BY_DIVISION.NURSERY_PRIMARY.includes(className)) return 'NURSERY_PRIMARY';
  if (HIGH_SCHOOL_CLASSES.includes(className)) return 'HIGH_SCHOOL';
  return levelForClass(className) === 'secondary' ? 'HIGH_SCHOOL' : 'NURSERY_PRIMARY';
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function daysUntil(value: string) {
  const target = new Date(value).setHours(23, 59, 59, 999);
  return Math.ceil((target - Date.now()) / 86_400_000);
}

export function ordinal(value: number) {
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return `${value}st`;
  if (mod10 === 2 && mod100 !== 12) return `${value}nd`;
  if (mod10 === 3 && mod100 !== 13) return `${value}rd`;
  return `${value}th`;
}

/** Small deterministic shuffle so a student always gets the same order on retry. */
export function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const random = () => {
    hash += 0x6d2b79f5;
    let t = hash;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pointsBalance(
  studentId: string,
  pointEntries: PointEntry[],
  redemptions: RewardRedemption[],
) {
  const earned = pointEntries
    .filter((entry) => entry.studentId === studentId)
    .reduce((sum, entry) => sum + entry.points, 0);
  const spent = redemptions
    .filter((redemption) => redemption.studentId === studentId)
    .reduce((sum, redemption) => sum + redemption.cost, 0);
  return { earned, spent, balance: earned - spent };
}

export type QuizStatus = 'upcoming' | 'open' | 'closed';

export function quizStatus(quiz: Pick<WeeklyQuiz, 'opensAt' | 'closesAt'>, now = Date.now()): QuizStatus {
  const opens = new Date(quiz.opensAt).getTime();
  const closes = new Date(quiz.closesAt).getTime();
  if (now < opens) return 'upcoming';
  if (now > closes) return 'closed';
  return 'open';
}

export interface RankRow {
  student: Student;
  score: number;
  total: number;
  timeSpentSeconds: number;
  attempts: number;
  position: number;
}

/** Ranking for a single quiz. Students who missed it appear with a zero score. */
export function quizRanking(
  quiz: WeeklyQuiz,
  students: Student[],
  attempts: QuizAttempt[],
): RankRow[] {
  const classStudents = students.filter(
    (student) => student.className === quiz.className && student.division === quiz.division,
  );
  const rows = classStudents.map((student) => {
    const attempt = attempts.find(
      (item) => item.quizId === quiz.id && item.studentId === student.id,
    );
    return {
      student,
      score: attempt?.score ?? 0,
      total: attempt?.total ?? quiz.questions.reduce((sum, question) => sum + question.marks, 0),
      timeSpentSeconds: attempt?.timeSpentSeconds ?? 0,
      attempts: attempt ? 1 : 0,
      position: 0,
    };
  });
  rows.sort((a, b) => b.score - a.score || a.timeSpentSeconds - b.timeSpentSeconds);
  return rows.map((row, index) => ({ ...row, position: index + 1 }));
}

/** Cumulative term score: the sum of every weekly quiz attempt. */
export function termQuizRanking(
  className: string,
  division: DivisionKey,
  quizzes: WeeklyQuiz[],
  students: Student[],
  attempts: QuizAttempt[],
): RankRow[] {
  const classStudents = students.filter(
    (student) => student.className === className && student.division === division,
  );
  const quizIds = new Set(
    quizzes
      .filter((quiz) => quiz.className === className && quiz.division === division)
      .map((quiz) => quiz.id),
  );
  const rows = classStudents.map((student) => {
    const studentAttempts = attempts.filter(
      (attempt) => attempt.studentId === student.id && quizIds.has(attempt.quizId),
    );
    return {
      student,
      score: studentAttempts.reduce((sum, attempt) => sum + attempt.score, 0),
      total: studentAttempts.reduce((sum, attempt) => sum + attempt.total, 0),
      timeSpentSeconds: studentAttempts.reduce(
        (sum, attempt) => sum + attempt.timeSpentSeconds,
        0,
      ),
      attempts: studentAttempts.length,
      position: 0,
    };
  });
  rows.sort((a, b) => b.score - a.score || b.attempts - a.attempts);
  return rows.map((row, index) => ({ ...row, position: index + 1 }));
}
