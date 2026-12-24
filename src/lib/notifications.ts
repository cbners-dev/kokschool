import type { Division, Role } from '@/store/useAuthStore';
import type {
  AdmissionApplication,
  Announcement,
  Assignment,
  AssignmentSubmission,
  Enquiry,
  QuizAttempt,
  Student,
  TermResult,
  WeeklyQuiz,
} from '@/store/useDataStore';
import { isAdminRole } from './access';
import { divisionForClass, formatDate, formatDateTime, quizStatus } from './engagement';

export type NotificationCategory =
  | 'assignment'
  | 'quiz'
  | 'result'
  | 'announcement'
  | 'enquiry'
  | 'admission'
  | 'marking';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href: string;
  at: string;
  tone: 'gold' | 'red' | 'emerald' | 'sky' | 'slate';
}

export interface NotificationInput {
  role: Role;
  division: Division;
  linkedStudentIds?: string[];
  students: Student[];
  announcements: Announcement[];
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  quizzes: WeeklyQuiz[];
  quizAttempts: QuizAttempt[];
  results: TermResult[];
  enquiries: Enquiry[];
  applications: AdmissionApplication[];
  currentSession?: string;
  currentTerm?: string;
  now?: number;
}

const DAY = 86_400_000;

function isRecent(value: string, now: number, days = 30): boolean {
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time <= now + DAY && now - time <= days * DAY;
}

/** Results do not always carry a publish date, so fall back to the start of
 *  the term they belong to when ordering the feed. */
function termStart(session: string, term: string, fallback: number): string {
  const [first, second] = session.split('/').map(Number);
  const month = term === 'First Term' ? 8 : term === 'Second Term' ? 0 : term === 'Third Term' ? 3 : NaN;
  if (!Number.isFinite(first) || !Number.isFinite(second) || Number.isNaN(month)) {
    return new Date(fallback).toISOString();
  }
  const year = term === 'First Term' ? first : second;
  return new Date(year, month, 1).toISOString();
}

/** Short, human-friendly age used by the bell panel. */
export function relativeTime(value: string, now = Date.now()): string {
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return '';
  const diff = now - time;
  const future = diff < 0;
  const minutes = Math.max(1, Math.round(Math.abs(diff) / 60_000));

  if (minutes < 60) return future ? `in ${minutes}m` : `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return future ? `in ${hours}h` : `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return future ? `in ${days}d` : `${days}d ago`;
  return formatDate(value);
}

/**
 * Builds the signed-in user's notification feed from data the portal already
 * holds. Nothing new is stored: the feed is derived from assignments, quizzes,
 * announcements, enquiries and marking queues, and read receipts live on the
 * device (see `src/lib/notificationReads.ts`).
 */
export function buildNotifications(input: NotificationInput): NotificationItem[] {
  const now = input.now ?? Date.now();
  const isFamily = input.role === 'PARENT' || input.role === 'STUDENT';
  const linked = new Set(input.linkedStudentIds ?? []);
  const familyStudents = input.students.filter((student) => linked.has(student.id));
  const classes = new Set(familyStudents.map((student) => student.className));
  const divisionVisible = (value: string) =>
    input.division === 'ALL' || value === 'ALL' || value === input.division;

  const items: NotificationItem[] = [];
  const push = (item: NotificationItem) => items.push(item);

  if (isFamily) {
    // Learning alerts belong to students; parents are notified about results
    // and announcements and monitor learning through the progress tracker.
    if (input.role === 'STUDENT') {
      for (const assignment of input.assignments) {
        if (!classes.has(assignment.className) || !divisionVisible(assignment.division)) continue;
        if (!isRecent(assignment.publishedAt, now)) continue;
        const classStudents = familyStudents.filter((student) => student.className === assignment.className);
        const allSubmitted =
          classStudents.length > 0 &&
          classStudents.every((student) =>
            input.submissions.some(
              (submission) => submission.assignmentId === assignment.id && submission.studentId === student.id,
            ),
          );
        if (allSubmitted) continue;
        const due = new Date(assignment.dueDate).getTime();
        const overdue = Number.isFinite(due) && due < now;
        push({
          id: `assignment:${assignment.id}`,
          category: 'assignment',
          title: `New ${assignment.subject} assignment`,
          body: `${assignment.title} · ${overdue ? 'overdue' : `due ${formatDate(assignment.dueDate)}`}`,
          href: '/portal/assignments',
          at: assignment.publishedAt,
          tone: overdue ? 'red' : 'gold',
        });
      }

      for (const quiz of input.quizzes) {
        if (!quiz.published || !classes.has(quiz.className) || !divisionVisible(quiz.division)) continue;
        const status = quizStatus(quiz, now);
        if (status === 'closed') continue;
        const classStudents = familyStudents.filter((student) => student.className === quiz.className);
        const allAttempted =
          classStudents.length > 0 &&
          classStudents.every((student) =>
            input.quizAttempts.some((attempt) => attempt.quizId === quiz.id && attempt.studentId === student.id),
          );
        if (allAttempted) continue;
        push({
          id: `quiz:${quiz.id}`,
          category: 'quiz',
          title: status === 'open' ? `Quiz open now: ${quiz.title}` : `Quiz upcoming: ${quiz.title}`,
          body:
            status === 'open'
              ? `Closes ${formatDateTime(quiz.closesAt)} · ${quiz.durationMinutes} minutes`
              : `Opens ${formatDateTime(quiz.opensAt)} · ${quiz.durationMinutes} minutes`,
          href: '/portal/quiz',
          at: quiz.opensAt,
          tone: status === 'open' ? 'emerald' : 'sky',
        });
      }
    }

    if (typeof input.currentSession === 'string' && typeof input.currentTerm === 'string') {
      for (const result of input.results) {
        if (!linked.has(result.studentId)) continue;
        if (result.session !== input.currentSession || result.term !== input.currentTerm) continue;
        if (!divisionVisible(divisionForClass(result.className))) continue;
        push({
          id: `result:${result.id}`,
          category: 'result',
          title: `${result.term} result is ready`,
          body: `${result.className} · ${result.subjects.length} subjects`,
          href: '/portal/results',
          at: result.publishedAt ?? termStart(result.session, result.term, now),
          tone: 'emerald',
        });
      }
    }

    for (const notice of input.announcements) {
      if (!isRecent(notice.date, now)) continue;
      if (!divisionVisible(notice.division)) continue;
      const audience = input.role === 'PARENT' ? 'Parents' : 'Students';
      if (notice.audience !== 'Everyone' && notice.audience !== audience) continue;
      if (notice.className && !classes.has(notice.className)) continue;
      push({
        id: `announcement:${notice.id}`,
        category: 'announcement',
        title: notice.title,
        body: `${notice.category ?? 'School notice'} · ${notice.author}`,
        href: '/portal/announcements',
        at: notice.date,
        tone: 'gold',
      });
    }
  } else {
    const canReview = isAdminRole(input.role) || input.role === 'REGISTRAR';
    const canMark = isAdminRole(input.role) || input.role === 'TEACHER';

    if (canReview) {
      for (const enquiry of input.enquiries) {
        if (enquiry.read || !isRecent(enquiry.createdAt, now)) continue;
        push({
          id: `enquiry:${enquiry.id}`,
          category: 'enquiry',
          title: `New enquiry: ${enquiry.subject}`,
          body: `${enquiry.name} · ${enquiry.email}`,
          href: '/portal/messages',
          at: enquiry.createdAt,
          tone: 'sky',
        });
      }

      for (const application of input.applications) {
        if (application.status !== 'Pending' || !isRecent(application.submittedAt, now)) continue;
        if (!divisionVisible(application.division)) continue;
        push({
          id: `admission:${application.id}`,
          category: 'admission',
          title: `New application: ${application.firstName} ${application.surname}`,
          body: `${application.classApplyingFor} · ${application.reference}`,
          href: '/portal/admissions',
          at: application.submittedAt,
          tone: 'emerald',
        });
      }
    }

    if (canMark) {
      const byAssignment = new Map<string, AssignmentSubmission[]>();
      for (const submission of input.submissions) {
        if (typeof submission.score === 'number') continue;
        const assignment = input.assignments.find((row) => row.id === submission.assignmentId);
        if (!assignment || !divisionVisible(assignment.division)) continue;
        const list = byAssignment.get(assignment.id) ?? [];
        list.push(submission);
        byAssignment.set(assignment.id, list);
      }
      for (const [assignmentId, list] of byAssignment) {
        const assignment = input.assignments.find((row) => row.id === assignmentId);
        if (!assignment) continue;
        const latest = list.reduce(
          (max, submission) => Math.max(max, new Date(submission.submittedAt).getTime()),
          0,
        );
        push({
          id: `marking:${assignmentId}`,
          category: 'marking',
          title: `Awaiting marking: ${assignment.title}`,
          body: `${list.length} submission${list.length === 1 ? '' : 's'} · ${assignment.className}`,
          href: '/portal/assignments',
          at: new Date(latest).toISOString(),
          tone: 'red',
        });
      }
    }

    for (const quiz of input.quizzes) {
      if (!quiz.published || !divisionVisible(quiz.division)) continue;
      if (quizStatus(quiz, now) !== 'open') continue;
      push({
        id: `quiz:${quiz.id}`,
        category: 'quiz',
        title: `Quiz open: ${quiz.title}`,
        body: `${quiz.className} · closes ${formatDateTime(quiz.closesAt)}`,
        href: '/portal/quiz',
        at: quiz.opensAt,
        tone: 'emerald',
      });
    }

    for (const notice of input.announcements) {
      if (!isRecent(notice.date, now, 14)) continue;
      if (!divisionVisible(notice.division)) continue;
      if (notice.audience !== 'Everyone' && notice.audience !== 'Staff') continue;
      push({
        id: `announcement:${notice.id}`,
        category: 'announcement',
        title: notice.title,
        body: `${notice.category ?? 'Staff notice'} · ${notice.author}`,
        href: '/portal/announcements',
        at: notice.date,
        tone: 'gold',
      });
    }
  }

  const seen = new Set<string>();
  return items
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return Number.isFinite(new Date(item.at).getTime());
    })
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 24);
}
