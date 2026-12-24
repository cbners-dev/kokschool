import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Division, Role } from '@/store/useAuthStore';

export type DivisionKey = Exclude<Division, 'ALL'>;

export type ApplicationStatus =
  | 'Pending'
  | 'Under Review'
  | 'Assessment'
  | 'Offered'
  | 'Accepted'
  | 'Declined';

export interface PromotionHistoryEntry {
  session: string;
  at: string;
  fromClass: string;
  toClass: string;
  fromDivision: DivisionKey;
  toDivision: DivisionKey;
  outcome: 'Promoted' | 'Graduated';
  by?: string;
  byEmail?: string;
}

export interface Student {
  id: string;
  admissionNo: string;
  firstName: string;
  surname: string;
  middleName?: string;
  gender: 'Female' | 'Male';
  division: DivisionKey;
  className: string;
  arm?: string;
  session?: string;
  termOfAdmission?: string;
  dateOfBirth?: string;
  address?: string;
  previousSchool?: string;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  medicalNotes?: string;
  status: 'Active' | 'Graduated' | 'Transferred' | 'Withdrawn' | 'Suspended';
  feesTotal: number;
  feesPaid: number;
  enrolledAt: string;
  /** Audit trail of end-of-session class promotions performed in the portal. */
  promotionHistory?: PromotionHistoryEntry[];
  lastPromotedSession?: string;
  lastPromotionAt?: string;
  graduatedAt?: string;
}

export type MaterialType = 'Note' | 'Video' | 'Assignment' | 'Quiz' | 'Practice Test' | 'CBT';

export interface LearningMaterial {
  id: string;
  title: string;
  description: string;
  type: MaterialType;
  subject: string;
  className: string;
  division: DivisionKey;
  dueDate?: string;
  link?: string;
  author: string;
  createdAt: string;
}

export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';

export interface TimetableSlot {
  id: string;
  division: DivisionKey;
  className: string;
  day: Weekday;
  start: string;
  end: string;
  subject: string;
  teacher: string;
  room: string;
}

/* ----------------------- student engagement & learning ---------------------- */

export type QuestionType =
  | 'Multiple choice'
  | 'True or false'
  | 'Fill in the gap'
  | 'Short answer'
  | 'Calculation'
  | 'Essay';

export interface LearningQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options?: string[];
  answer?: string;
  marks: number;
}

export interface Assignment {
  id: string;
  title: string;
  instructions: string;
  subject: string;
  className: string;
  division: DivisionKey;
  teacher: string;
  publishedAt: string;
  dueDate: string;
  points: number;
  questions: LearningQuestion[];
  allowFileUpload?: boolean;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  submittedAt: string;
  answers: Record<string, string>;
  fileName?: string;
  score?: number;
  feedback?: string;
  gradedAt?: string;
}

export interface WeeklyQuiz {
  id: string;
  title: string;
  weekLabel: string;
  subject: string;
  className: string;
  division: DivisionKey;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  passMark: number;
  published: boolean;
  questions: LearningQuestion[];
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  studentId: string;
  startedAt: string;
  submittedAt: string;
  timeSpentSeconds: number;
  answers: Record<string, string>;
  score: number;
  total: number;
}

/** A Computer-Based Test configured by a teacher or administrator. */
export interface CbtTest {
  id: string;
  title: string;
  subject: string;
  className: string;
  division: DivisionKey;
  session: string;
  term: string;
  opensAt: string;
  closesAt: string;
  durationMinutes: number;
  passMark: number;
  attemptsAllowed: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showScoreImmediately: boolean;
  instructions: string;
  published: boolean;
  createdBy: string;
  createdAt: string;
  questions: LearningQuestion[];
}

export interface CbtAttempt {
  id: string;
  testId: string;
  studentId: string;
  startedAt: string;
  submittedAt: string;
  timeSpentSeconds: number;
  answers: Record<string, string>;
  score: number;
  total: number;
}

export type ReadingCategory =
  | 'African folktale'
  | 'Educational story'
  | 'Moral instruction'
  | 'Science & discovery'
  | 'General knowledge'
  | 'Christian literature'
  | 'Comprehension';

export interface ReadingResource {
  id: string;
  title: string;
  author: string;
  category: ReadingCategory;
  division: DivisionKey;
  format: 'Text' | 'PDF' | 'Audio' | 'Video';
  summary: string;
  content: string;
  link?: string;
  points: number;
  weekend: boolean;
  questions: LearningQuestion[];
}

export interface ReadingSubmission {
  id: string;
  resourceId: string;
  studentId: string;
  submittedAt: string;
  answers: Record<string, string>;
  score: number;
  total: number;
}

export type PointCategory =
  | 'Assignment'
  | 'Quiz'
  | 'Reading'
  | 'Challenge'
  | 'Streak'
  | 'Conduct'
  | 'Admin';

export interface PointEntry {
  id: string;
  studentId: string;
  points: number;
  reason: string;
  category: PointCategory;
  date: string;
}

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  tone: string;
}

export interface StudentBadge {
  id: string;
  studentId: string;
  badgeId: string;
  date: string;
  note?: string;
}

export interface Reward {
  id: string;
  name: string;
  description: string;
  cost: number;
  stock: number;
}

export interface RewardRedemption {
  id: string;
  studentId: string;
  rewardId: string;
  cost: number;
  date: string;
  status: 'Pending' | 'Fulfilled';
}

export interface PointsConfig {
  assignment: number;
  perfectQuiz: number;
  readingChallenge: number;
  competitionWin: number;
  weeklyStreak: number;
  allAssignments: number;
}

export type FeeCategoryType = 'tuition' | 'exam' | 'library' | 'activity' | 'boarding' | 'other';

export interface FeeCategory {
  id: string;
  name: string;
  type: FeeCategoryType;
  division?: DivisionKey;
  className?: string;
  amount: number;
  isActive: boolean;
  description?: string;
  /** Minimum % of this category's amount the student must have paid (overall) before result access is allowed. */
  resultGatePercent?: number;
}

export interface Competition {
  id: string;
  title: string;
  term: string;
  description: string;
  rules: string;
  subjects: string[];
  classes: string[];
  opensAt: string;
  status: 'Announced' | 'In progress' | 'Completed';
  prize: string;
  prepMaterials?: string;
}

export interface CompetitionScore {
  id: string;
  competitionId: string;
  className: string;
  division: DivisionKey;
  score: number;
  recordedAt: string;
}

export interface Devotional {
  id: string;
  date: string;
  title: string;
  verseRef: string;
  verse: string;
  body: string;
  reflection: string;
  prayer: string;
  division: DivisionKey | 'ALL';
}

export interface CharacterChallenge {
  id: string;
  title: string;
  description: string;
  weekLabel: string;
  dueDate: string;
  points: number;
  division: DivisionKey | 'ALL';
}

export interface CharacterEntry {
  id: string;
  challengeId: string;
  studentId: string;
  response: string;
  submittedAt: string;
}

export interface CharacterNomination {
  id: string;
  studentId: string;
  teacher: string;
  note: string;
  points: number;
  date: string;
}

export interface EngagementSettings {
  assignments: string;
  weeklyQuiz: string;
  readingClub: string;
  tutor: string;
  competitions: string;
  kingdomBuilders: string;
}

export interface TeacherAssignment {
  userId: string;
  className?: string;
  classNames?: string[];
  subjects?: string[];
}

export interface PortalPerson {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'ADMIN_PRIMARY' | 'ADMIN_SECONDARY' | 'REGISTRAR' | 'ACCOUNTANT' | 'LIBRARIAN' | 'TEACHER' | 'PARENT' | 'STUDENT';
  division: DivisionKey | 'ALL';
  title?: string;
  /** How the person is formally addressed, e.g. "Mr.", "Mrs.", "Dr." */
  salutation?: string;
  phone?: string;
  linkedStudentIds?: string[];
  active?: boolean;
}

export type PaymentGatewayMode = 'test' | 'live';

export interface PaymentPublicConfig {
  provider: 'paystack';
  mode: PaymentGatewayMode;
  testPublicKey: string;
  livePublicKey: string;
  enabled: boolean;
}

export interface PlatformSettings {
  currentSession: string;
  currentTerm: string;
  sessionHistory: { session: string; term: string }[];
}

export interface AdmissionApplication {
  id: string;
  reference: string;
  surname: string;
  firstName: string;
  otherNames?: string;
  division: DivisionKey;
  classApplyingFor: string;
  gender: string;
  dateOfBirth: string;
  parentName: string;
  relationship?: string;
  email: string;
  phone: string;
  address?: string;
  previousSchool?: string;
  notes?: string;
  status: ApplicationStatus;
  submittedAt: string;
}

export interface Payment {
  id: string;
  studentId: string;
  studentName: string;
  amount: number;
  method: 'Paystack' | 'Bank Transfer' | 'Cash' | 'POS';
  reference: string;
  term: string;
  date: string;
  /** ISO timestamp when an online payment was verified (Paystack). */
  verifiedAt?: string;
  /** Payment gateway used, when applicable. */
  gateway?: 'paystack';
  /** POS terminal identifier, when the payment was made at a terminal. */
  terminalId?: string;
  /** Fee category this payment is allocated to (for per-category result gating). */
  categoryId?: string;
  categoryName?: string;
  /** Name of the uploaded payment evidence (e.g. a receipt or transfer screenshot). */
  evidenceName?: string;
  /** Private storage path of the uploaded evidence in the payment-evidence bucket. */
  evidencePath?: string;
  /** MIME type of the uploaded evidence file. */
  evidenceMime?: string;
  /** Size in bytes of the uploaded evidence file. */
  evidenceSize?: number;
  /** ISO timestamp for manual (staff-recorded) payments. */
  recordedAt?: string;
  /** Staff member who recorded the payment. */
  recordedBy?: string;
}

export type ManualPaymentMethod = 'Bank Transfer' | 'Cash';

export type PaymentApprovalStatus = 'Pending' | 'Approved' | 'Rejected';

export interface ApprovalSigner {
  name: string;
  email?: string;
  role: Role;
  division?: Division;
}

export interface PaymentApproval {
  id: string;
  /** Generated request reference shown to the family and used on the receipt. */
  reference: string;
  studentId: string;
  studentName: string;
  className: string;
  division: DivisionKey;
  amount: number;
  method: ManualPaymentMethod;
  term: string;
  note?: string;
  evidenceName: string;
  evidencePath: string;
  evidenceMime?: string;
  evidenceSize?: number;
  status: PaymentApprovalStatus;
  submittedBy: string;
  submittedByEmail?: string;
  submittedByRole?: Role;
  submittedAt: string;
  /** Final binding approval: any authorised staff account's approval is valid. */
  approvedAt?: string;
  approvedBy?: string;
  approvedByEmail?: string;
  approvedByRole?: Role;
  /** Legacy accountant/bursar and concerned-staff sign-off fields retained for
   *  requests created before single-approval was introduced. */
  accountantApprovedAt?: string;
  accountantApprovedBy?: string;
  accountantApprovedEmail?: string;
  staffApprovedAt?: string;
  staffApprovedBy?: string;
  staffApprovedRole?: Role;
  staffApprovedEmail?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectedByEmail?: string;
  rejectedByRole?: Role;
  rejectionReason?: string;
  /** Set when the request has been posted to the payments ledger. */
  paymentId?: string;
  paymentReference?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface ApprovalActionResult {
  ok: boolean;
  error?: string;
  completed?: boolean;
  approval?: PaymentApproval;
}

export type AnnouncementCategory =
  | 'General notice'
  | 'Examination timetable'
  | 'School event'
  | 'Resumption'
  | 'Holiday'
  | 'Competition'
  | 'Excursion'
  | 'Academic achievement';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: 'Everyone' | 'Parents' | 'Students' | 'Staff';
  division: Division;
  /** Optional class targeting, e.g. "SSS 2". Leave blank for the whole division. */
  className?: string;
  category?: AnnouncementCategory;
  date: string;
  author: string;
}

export interface LibraryResource {
  id: string;
  title: string;
  author: string;
  type: 'Book' | 'E-book' | 'Journal' | 'Past Questions' | 'Video';
  subject: string;
  division: DivisionKey;
  copies: number;
  available: number;
}

export interface SubjectResult {
  subject: string;
  /** Legacy single-CA score (kept for backward compatibility). */
  ca?: number;
  ca1?: number;
  ca2?: number;
  ca3?: number;
  exam: number;
}

export function subjectCA(result: SubjectResult): number {
  if (result.ca1 != null || result.ca2 != null || result.ca3 != null) {
    return (result.ca1 ?? 0) + (result.ca2 ?? 0) + (result.ca3 ?? 0);
  }
  return result.ca ?? 0;
}

export function subjectTotal(result: SubjectResult): number {
  return subjectCA(result) + (result.exam ?? 0);
}

export interface TermResult {
  id: string;
  studentId: string;
  session: string;
  term: string;
  className: string;
  subjects: SubjectResult[];
  /** When the result was released to the family, used by notifications. */
  publishedAt?: string;
}

export interface AttendanceRecord {
  studentId: string;
  present: number;
  absent: number;
  late: number;
  total: number;
}

export interface Enquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  createdAt: string;
  read: boolean;
}

/**
 * Student ids must be unique across every division, including rows this
 * signed-in staff member cannot see. Sequential ids derived from the visible
 * list can collide with a hidden row; the resulting Supabase upsert is then
 * treated as an update and rejected by row-level security.
 */
function makeStudentId(usedIds: Set<string>): string {
  let id = '';
  do {
    const stamp = Date.now().toString(36);
    const random = Math.random().toString(36).slice(2, 8);
    id = `kok-${stamp}-${random}`;
  } while (usedIds.has(id));
  return id;
}

/** Prefix printed on every pupil admission number. */
const ADMISSION_PREFIX = 'KKIC';
/** Older prefixes still counted when picking the next sequence, so existing
 *  admission numbers never collide with newly generated ones. */
const LEGACY_ADMISSION_PREFIXES = ['KOK'];

function formatAdmissionNo(year: number, sequence: number): string {
  return `${ADMISSION_PREFIX}/${year}/${String(sequence).padStart(3, '0')}`;
}

/** Next unused current-year admission sequence among the visible students. */
function nextAdmissionSequence(students: Student[], year: number): number {
  const prefixes = [ADMISSION_PREFIX, ...LEGACY_ADMISSION_PREFIXES].map((code) => `${code}/${year}/`);
  let max = 0;
  for (const student of students) {
    const prefix = prefixes.find((candidate) => student.admissionNo.startsWith(candidate));
    if (!prefix) continue;
    const suffix = Number(student.admissionNo.slice(prefix.length));
    if (Number.isFinite(suffix) && suffix > max) max = suffix;
  }
  return max + 1;
}

interface DataState {
  students: Student[];
  applications: AdmissionApplication[];
  payments: Payment[];
  paymentApprovals: PaymentApproval[];
  announcements: Announcement[];
  resources: LibraryResource[];
  results: TermResult[];
  attendance: AttendanceRecord[];
  enquiries: Enquiry[];
  materials: LearningMaterial[];
  timetable: TimetableSlot[];
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  quizzes: WeeklyQuiz[];
  quizAttempts: QuizAttempt[];
  cbtTests: CbtTest[];
  cbtAttempts: CbtAttempt[];
  readingResources: ReadingResource[];
  readingSubmissions: ReadingSubmission[];
  pointEntries: PointEntry[];
  badges: BadgeDefinition[];
  studentBadges: StudentBadge[];
  rewards: Reward[];
  redemptions: RewardRedemption[];
  pointsConfig: PointsConfig;
  competitions: Competition[];
  competitionScores: CompetitionScore[];
  feeCategories: FeeCategory[];
  devotionals: Devotional[];
  characterChallenges: CharacterChallenge[];
  characterEntries: CharacterEntry[];
  characterNominations: CharacterNomination[];
  engagementSettings: EngagementSettings;
  teacherAssignments: TeacherAssignment[];
  people: PortalPerson[];
  /** Signature data URLs keyed by staff account legacy id, shareable so report cards print the right signer. */
  staffSignatures: Record<string, string>;
  paymentPublicConfig: PaymentPublicConfig;
  platformSettings: PlatformSettings;
  setTeacherAssignments: (items: TeacherAssignment[]) => void;
  upsertTeacherAssignment: (item: TeacherAssignment) => void;
  upsertPerson: (data: PortalPerson) => void;
  removePerson: (id: string) => void;
  setStaffSignature: (userId: string, signatureUrl: string | undefined) => void;
  setPaymentPublicConfig: (config: PaymentPublicConfig) => void;
  submitApplication: (
    data: Omit<AdmissionApplication, 'id' | 'reference' | 'status' | 'submittedAt'> & {
      reference?: string;
    },
  ) => string;
  submitEnquiry: (data: Omit<Enquiry, 'id' | 'createdAt' | 'read'>) => void;
  setApplicationStatus: (id: string, status: ApplicationStatus) => void;
  addStudent: (data: Omit<Student, 'id' | 'admissionNo' | 'feesPaid' | 'enrolledAt'>) => void;
  addStudents: (rows: Array<Omit<Student, 'id' | 'admissionNo' | 'feesPaid' | 'enrolledAt'>>) => void;
  updateStudent: (id: string, data: Partial<Omit<Student, 'id' | 'admissionNo' | 'enrolledAt'>>) => void;
  removeStudent: (id: string) => void;
  recordPayment: (data: {
    studentId: string;
    amount: number;
    method: Payment['method'];
    term: string;
    reference?: string;
    categoryId?: string;
    categoryName?: string;
    evidenceName?: string;
    evidencePath?: string;
    evidenceMime?: string;
    evidenceSize?: number;
    terminalId?: string;
    recordedBy?: string;
  }) => void;
  submitPaymentApproval: (data: {
    studentId: string;
    amount: number;
    method: ManualPaymentMethod;
    term: string;
    reference?: string;
    note?: string;
    evidenceName: string;
    evidencePath: string;
    evidenceMime?: string;
    evidenceSize?: number;
    submittedBy: string;
    submittedByEmail?: string;
    submittedByRole?: Role;
  }) => PaymentApproval | null;
  approvePaymentApproval: (
    id: string,
    signer: ApprovalSigner,
  ) => ApprovalActionResult;
  rejectPaymentApproval: (
    id: string,
    reviewer: ApprovalSigner,
    reason?: string,
  ) => ApprovalActionResult;
  addAnnouncement: (data: Omit<Announcement, 'id' | 'date'>) => void;
  removeAnnouncement: (id: string) => void;
  addFeeCategory: (data: Omit<FeeCategory, 'id'>) => number;
  updateFeeCategory: (id: string, data: Partial<Omit<FeeCategory, 'id'>>) => number;
  removeFeeCategory: (id: string) => number;
  /** Replace every student's annual bill with the total of active categories
   *  that apply to them (optional boarding excluded). Returns students changed. */
  recalculateStudentFees: () => number;
  addResource: (data: Omit<LibraryResource, 'id'>) => void;
  removeResource: (id: string) => void;
  borrowResource: (id: string) => boolean;
  recordAttendance: (studentId: string, status: 'present' | 'absent' | 'late') => void;
  addMaterial: (data: Omit<LearningMaterial, 'id' | 'createdAt'>) => void;
  removeMaterial: (id: string) => void;
  upsertTermResult: (data: { studentId: string; session: string; term: string; className: string; subjects: SubjectResult[]; published?: boolean }) => void;
  addTimetableSlot: (data: Omit<TimetableSlot, 'id'>) => void;
  removeTimetableSlot: (id: string) => void;
  addAssignment: (data: Omit<Assignment, 'id' | 'publishedAt'>) => void;
  removeAssignment: (id: string) => void;
  submitAssignment: (data: {
    assignmentId: string;
    studentId: string;
    answers: Record<string, string>;
    fileName?: string;
  }) => AssignmentSubmission | null;
  gradeSubmission: (id: string, score: number, feedback: string) => void;
  addQuiz: (data: Omit<WeeklyQuiz, 'id'>) => void;
  removeQuiz: (id: string) => void;
  submitQuizAttempt: (data: {
    quizId: string;
    studentId: string;
    answers: Record<string, string>;
    startedAt: string;
    timeSpentSeconds: number;
  }) => QuizAttempt | null;
  addCbtTest: (data: Omit<CbtTest, 'id' | 'createdAt'>) => void;
  updateCbtTest: (id: string, data: Partial<Omit<CbtTest, 'id' | 'createdAt'>>) => void;
  removeCbtTest: (id: string) => void;
  submitCbtAttempt: (data: {
    testId: string;
    studentId: string;
    answers: Record<string, string>;
    startedAt: string;
    timeSpentSeconds: number;
  }) => CbtAttempt | null;
  addReadingResource: (data: Omit<ReadingResource, 'id'>) => void;
  removeReadingResource: (id: string) => void;
  submitReadingChallenge: (data: {
    resourceId: string;
    studentId: string;
    answers: Record<string, string>;
  }) => ReadingSubmission | null;
  awardPoints: (studentId: string, points: number, reason: string, category?: PointCategory) => void;
  awardBadge: (studentId: string, badgeId: string, note?: string) => boolean;
  redeemReward: (studentId: string, rewardId: string) => boolean;
  fulfillRedemption: (id: string) => void;
  setPointsConfig: (config: PointsConfig) => void;
  addCompetition: (data: Omit<Competition, 'id'>) => void;
  recordCompetitionScore: (data: Omit<CompetitionScore, 'id' | 'recordedAt'>) => void;
  submitCharacterChallenge: (data: {
    challengeId: string;
    studentId: string;
    response: string;
  }) => CharacterEntry | null;
  nominateCharacter: (data: Omit<CharacterNomination, 'id' | 'date'>) => void;
  addDevotional: (data: Omit<Devotional, 'id'>) => void;
  removeDevotional: (id: string) => void;
  addCharacterChallenge: (data: Omit<CharacterChallenge, 'id'>) => void;
  removeCharacterChallenge: (id: string) => void;
  setEngagementSettings: (settings: EngagementSettings) => void;
  markRead: (id: string) => void;
}

// Current academic session/term are stored in the portal platform settings
// and can be updated by SUPER_ADMIN (or SOFTWARE_OWNER with platform access).
// They default to the 2026/2027 academic year, First Term, but are read from
// Supabase `platform_settings` on boot so admins can change them from the UI.
export const currentSession = '2026/2027';
export const currentTerm = 'First Term';

const DAY_MS = 86_400_000;
const dateOffset = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);
const dateTimeOffset = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();

const seedStudents: Student[] = [
  {
    id: 'kok-1001',
    admissionNo: 'KKIC/2024/001',
    firstName: 'Zara',
    surname: 'Okafor',
    gender: 'Female',
    division: 'NURSERY_PRIMARY',
    className: 'Primary 3',
    arm: 'Gold',
    session: '2024/2025',
    termOfAdmission: 'First Term',
    dateOfBirth: '2016-01-19',
    address: '3 Bourdillon Road, Ikoyi, Lagos',
    previousSchool: 'King of Kings Nursery School',
    guardianName: 'Mrs. Adaeze Okafor',
    guardianEmail: 'adaeze.okafor@example.com',
    guardianPhone: '+234 803 111 0001',
    emergencyContactName: 'Mr. Chinedu Okafor',
    emergencyContactPhone: '+234 803 111 0101',
    medicalNotes: 'No known allergies.',
    status: 'Active',
    feesTotal: 320000,
    feesPaid: 320000,
    enrolledAt: '2024-09-09',
  },
  {
    id: 'kok-1002',
    admissionNo: 'KKIC/2023/014',
    firstName: 'Chidera',
    surname: 'Ibrahim',
    middleName: 'Chukwuemeka',
    gender: 'Male',
    division: 'HIGH_SCHOOL',
    className: 'SSS 2',
    arm: 'Science A',
    session: '2023/2024',
    termOfAdmission: 'First Term',
    dateOfBirth: '2010-05-14',
    address: '18 Oniru Estate, Lekki, Lagos',
    previousSchool: 'Crescent Hall School',
    guardianName: 'Mr. & Mrs. Ibrahim',
    guardianEmail: 'parent@kingofkings.sch.ng',
    guardianPhone: '+234 803 000 0006',
    emergencyContactName: 'Mrs. Halima Ibrahim',
    emergencyContactPhone: '+234 803 000 0006',
    medicalNotes: 'Mild asthma — inhaler held by the school nurse.',
    status: 'Active',
    feesTotal: 450000,
    feesPaid: 300000,
    enrolledAt: '2023-09-11',
  },
  {
    id: 'kok-1003',
    admissionNo: 'KKIC/2025/032',
    firstName: 'Amara',
    surname: 'Nwosu',
    gender: 'Female',
    division: 'NURSERY_PRIMARY',
    className: 'Nursery 2',
    guardianName: 'Mrs. Grace Nwosu',
    guardianEmail: 'grace.nwosu@example.com',
    guardianPhone: '+234 803 111 0003',
    status: 'Active',
    feesTotal: 260000,
    feesPaid: 260000,
    enrolledAt: '2025-09-08',
  },
  {
    id: 'kok-1004',
    admissionNo: 'KKIC/2022/006',
    firstName: 'Tobi',
    surname: 'Adeyemi',
    gender: 'Male',
    division: 'HIGH_SCHOOL',
    className: 'JSS 3',
    guardianName: 'Mrs. Blessing Adeyemi',
    guardianEmail: 'blessing.adeyemi@example.com',
    guardianPhone: '+234 803 111 0004',
    status: 'Active',
    feesTotal: 380000,
    feesPaid: 180000,
    enrolledAt: '2022-09-12',
  },
  {
    id: 'kok-1005',
    admissionNo: 'KKIC/2025/041',
    firstName: 'Halima',
    surname: 'Bello',
    gender: 'Female',
    division: 'NURSERY_PRIMARY',
    className: 'Primary 1',
    guardianName: 'Mr. Musa Bello',
    guardianEmail: 'musa.bello@example.com',
    guardianPhone: '+234 803 111 0005',
    status: 'Active',
    feesTotal: 300000,
    feesPaid: 150000,
    enrolledAt: '2025-09-08',
  },
  {
    id: 'kok-1006',
    admissionNo: 'KKIC/2021/003',
    firstName: 'Emeka',
    surname: 'Eze',
    gender: 'Male',
    division: 'HIGH_SCHOOL',
    className: 'SSS 3',
    guardianName: 'Mr. Samuel Eze',
    guardianEmail: 'samuel.eze@example.com',
    guardianPhone: '+234 803 111 0006',
    status: 'Active',
    feesTotal: 470000,
    feesPaid: 470000,
    enrolledAt: '2021-09-13',
  },
  {
    id: 'kok-1007',
    admissionNo: 'KKIC/2024/022',
    firstName: 'Similoluwa',
    surname: 'Ade',
    gender: 'Female',
    division: 'NURSERY_PRIMARY',
    className: 'Primary 5',
    guardianName: 'Mrs. Funke Ade',
    guardianEmail: 'funke.ade@example.com',
    guardianPhone: '+234 803 111 0007',
    status: 'Active',
    feesTotal: 330000,
    feesPaid: 330000,
    enrolledAt: '2024-09-09',
  },
  {
    id: 'kok-1008',
    admissionNo: 'KKIC/2024/027',
    firstName: 'Khalid',
    surname: 'Ibrahim',
    gender: 'Male',
    division: 'NURSERY_PRIMARY',
    className: 'Primary 4',
    arm: 'Gold',
    session: '2024/2025',
    termOfAdmission: 'First Term',
    dateOfBirth: '2016-02-08',
    address: '18 Oniru Estate, Lekki, Lagos',
    previousSchool: 'Little Stars Montessori',
    guardianName: 'Mr. & Mrs. Ibrahim',
    guardianEmail: 'parent@kingofkings.sch.ng',
    guardianPhone: '+234 803 000 0006',
    emergencyContactName: 'Mrs. Halima Ibrahim',
    emergencyContactPhone: '+234 803 000 0006',
    medicalNotes: 'No known allergies.',
    status: 'Active',
    feesTotal: 330000,
    feesPaid: 200000,
    enrolledAt: '2024-09-09',
  },
  {
    id: 'kok-1009',
    admissionNo: 'KKIC/2023/019',
    firstName: 'Ngozi',
    surname: 'Chukwu',
    gender: 'Female',
    division: 'HIGH_SCHOOL',
    className: 'JSS 1',
    guardianName: 'Mrs. Chioma Chukwu',
    guardianEmail: 'chioma.chukwu@example.com',
    guardianPhone: '+234 803 111 0009',
    status: 'Active',
    feesTotal: 360000,
    feesPaid: 360000,
    enrolledAt: '2023-09-11',
  },
  {
    id: 'kok-1010',
    admissionNo: 'KKIC/2025/048',
    firstName: 'David',
    surname: 'Okon',
    gender: 'Male',
    division: 'NURSERY_PRIMARY',
    className: 'Kindergarten',
    guardianName: 'Mr. Peter Okon',
    guardianEmail: 'peter.okon@example.com',
    guardianPhone: '+234 803 111 0010',
    status: 'Active',
    feesTotal: 280000,
    feesPaid: 0,
    enrolledAt: '2025-09-08',
  },
  {
    id: 'kok-1011',
    admissionNo: 'KKIC/2022/011',
    firstName: 'Rukayat',
    surname: 'Yusuf',
    gender: 'Female',
    division: 'HIGH_SCHOOL',
    className: 'SSS 1',
    guardianName: 'Alhaji Yusuf',
    guardianEmail: 'yusuf@example.com',
    guardianPhone: '+234 803 111 0011',
    status: 'Active',
    feesTotal: 420000,
    feesPaid: 250000,
    enrolledAt: '2022-09-12',
  },
  {
    id: 'kok-1012',
    admissionNo: 'KKIC/2025/052',
    firstName: 'Ifeanyi',
    surname: 'Mba',
    gender: 'Male',
    division: 'NURSERY_PRIMARY',
    className: 'Primary 2',
    guardianName: 'Mrs. Uche Mba',
    guardianEmail: 'uche.mba@example.com',
    guardianPhone: '+234 803 111 0012',
    status: 'Active',
    feesTotal: 310000,
    feesPaid: 310000,
    enrolledAt: '2025-09-08',
  },
  {
    id: 'kok-1013',
    admissionNo: 'KKIC/2024/017',
    firstName: 'Farouk',
    surname: 'Adebayo',
    gender: 'Male',
    division: 'HIGH_SCHOOL',
    className: 'SSS 2',
    arm: 'Science A',
    guardianName: 'Mrs. Ronke Adebayo',
    guardianEmail: 'ronke.adebayo@example.com',
    guardianPhone: '+234 803 111 0013',
    status: 'Active',
    feesTotal: 450000,
    feesPaid: 450000,
    enrolledAt: '2024-09-09',
  },
  {
    id: 'kok-1014',
    admissionNo: 'KKIC/2024/018',
    firstName: 'Michelle',
    surname: 'Okafor',
    gender: 'Female',
    division: 'HIGH_SCHOOL',
    className: 'SSS 2',
    arm: 'Science A',
    guardianName: 'Mr. Emeka Okafor',
    guardianEmail: 'emeka.okafor@example.com',
    guardianPhone: '+234 803 111 0014',
    status: 'Active',
    feesTotal: 450000,
    feesPaid: 300000,
    enrolledAt: '2024-09-09',
  },
  {
    id: 'kok-1015',
    admissionNo: 'KKIC/2024/031',
    firstName: 'Damilola',
    surname: 'Salami',
    gender: 'Female',
    division: 'NURSERY_PRIMARY',
    className: 'Primary 4',
    arm: 'Gold',
    guardianName: 'Mrs. Yemi Salami',
    guardianEmail: 'yemi.salami@example.com',
    guardianPhone: '+234 803 111 0015',
    status: 'Active',
    feesTotal: 330000,
    feesPaid: 330000,
    enrolledAt: '2024-09-09',
  },
];

const seedApplications: AdmissionApplication[] = [
  {
    id: 'app-1',
    reference: 'KOK-2026-4F2AB',
    surname: 'Oladipo',
    firstName: 'Temilade',
    division: 'NURSERY_PRIMARY',
    classApplyingFor: 'Primary 1',
    gender: 'Female',
    dateOfBirth: '2020-04-12',
    parentName: 'Mrs. Kemi Oladipo',
    relationship: 'Mother',
    email: 'kemi.oladipo@example.com',
    phone: '+234 805 222 0001',
    address: '12 Adeola Odeku Street, Victoria Island',
    previousSchool: 'Little Stars Montessori',
    status: 'Under Review',
    submittedAt: '2026-11-28',
  },
  {
    id: 'app-2',
    reference: 'KOK-2026-9C1DE',
    surname: 'Balogun',
    firstName: 'Ayomide',
    division: 'HIGH_SCHOOL',
    classApplyingFor: 'JSS 1',
    gender: 'Male',
    dateOfBirth: '2015-08-03',
    parentName: 'Mr. Tunde Balogun',
    relationship: 'Father',
    email: 'tunde.balogun@example.com',
    phone: '+234 805 222 0002',
    address: '7 Oniru Estate, Lekki',
    previousSchool: 'Crescent Hall School',
    status: 'Assessment',
    submittedAt: '2026-11-30',
  },
  {
    id: 'app-3',
    reference: 'KOK-2026-71A0F',
    surname: 'Umeh',
    firstName: 'Chisom',
    division: 'NURSERY_PRIMARY',
    classApplyingFor: 'Nursery 1',
    gender: 'Female',
    dateOfBirth: '2023-01-22',
    parentName: 'Mrs. Ngozi Umeh',
    relationship: 'Mother',
    email: 'ngozi.umeh@example.com',
    phone: '+234 805 222 0003',
    address: '4 Palm Grove, Ikeja',
    status: 'Pending',
    submittedAt: '2026-12-02',
  },
  {
    id: 'app-4',
    reference: 'KOK-2026-2B8CD',
    surname: 'Ali',
    firstName: 'Fatima',
    division: 'HIGH_SCHOOL',
    classApplyingFor: 'SSS 1',
    gender: 'Female',
    dateOfBirth: '2012-06-18',
    parentName: 'Mrs. Hauwa Ali',
    relationship: 'Mother',
    email: 'hauwa.ali@example.com',
    phone: '+234 805 222 0004',
    address: '22 Gwarinpa Estate, Abuja',
    previousSchool: 'Royal International College',
    status: 'Offered',
    submittedAt: '2026-11-20',
  },
  {
    id: 'app-5',
    reference: 'KOK-2026-8EA14',
    surname: 'Ekpo',
    firstName: 'Mfon',
    division: 'NURSERY_PRIMARY',
    classApplyingFor: 'Primary 4',
    gender: 'Male',
    dateOfBirth: '2017-03-09',
    parentName: 'Mr. Ene Ekpo',
    relationship: 'Father',
    email: 'ene.ekpo@example.com',
    phone: '+234 805 222 0005',
    address: '9 Marian Road, Calabar',
    previousSchool: 'Hope Academy',
    status: 'Accepted',
    submittedAt: '2026-11-11',
  },
  {
    id: 'app-6',
    reference: 'KOK-2026-3D6GH',
    surname: 'Abiodun',
    firstName: 'Oluwaseun',
    division: 'HIGH_SCHOOL',
    classApplyingFor: 'JSS 2',
    gender: 'Male',
    dateOfBirth: '2014-12-01',
    parentName: 'Mrs. Ronke Abiodun',
    relationship: 'Mother',
    email: 'ronke.abiodun@example.com',
    phone: '+234 805 222 0006',
    address: '18 Bodija Estate, Ibadan',
    previousSchool: 'King’s College Prep',
    status: 'Declined',
    submittedAt: '2026-11-05',
  },
];

const seedPayments: Payment[] = [
  { id: 'pay-1', studentId: 'kok-1001', studentName: 'Zara Okafor', amount: 320000, method: 'Paystack', reference: 'PSK-889201', term: 'First Term', date: '2026-09-14', categoryId: 'fc-1', categoryName: 'Tuition Fee' },
  { id: 'pay-2', studentId: 'kok-1002', studentName: 'Chidera Ibrahim', amount: 150000, method: 'Bank Transfer', reference: 'TRF-551023', term: 'First Term', date: '2026-09-18', categoryId: 'fc-2', categoryName: 'Tuition Fee' },
  { id: 'pay-3', studentId: 'kok-1002', studentName: 'Chidera Ibrahim', amount: 150000, method: 'Paystack', reference: 'PSK-889455', term: 'Second Term', date: '2026-11-03', categoryId: 'fc-2', categoryName: 'Tuition Fee' },
  { id: 'pay-4', studentId: 'kok-1006', studentName: 'Emeka Eze', amount: 470000, method: 'Paystack', reference: 'PSK-890112', term: 'First Term', date: '2026-09-10', categoryId: 'fc-2', categoryName: 'Tuition Fee' },
  { id: 'pay-5', studentId: 'kok-1004', studentName: 'Tobi Adeyemi', amount: 180000, method: 'POS', reference: 'POS-210945', term: 'First Term', date: '2026-10-02', categoryId: 'fc-2', categoryName: 'Tuition Fee', terminalId: 'POS-01' },
  { id: 'pay-6', studentId: 'kok-1008', studentName: 'Khalid Ibrahim', amount: 200000, method: 'Bank Transfer', reference: 'TRF-551230', term: 'First Term', date: '2026-09-25', categoryId: 'fc-1', categoryName: 'Tuition Fee' },
  { id: 'pay-7', studentId: 'kok-1005', studentName: 'Halima Bello', amount: 150000, method: 'Cash', reference: 'CSH-003210', term: 'First Term', date: '2026-09-30', categoryId: 'fc-1', categoryName: 'Tuition Fee' },
  { id: 'pay-8', studentId: 'kok-1011', studentName: 'Rukayat Yusuf', amount: 250000, method: 'Paystack', reference: 'PSK-891004', term: 'First Term', date: '2026-09-27', categoryId: 'fc-2', categoryName: 'Tuition Fee' },
];

export const seedFeeCategories: FeeCategory[] = [
  { id: 'fc-1', name: 'Tuition Fee', type: 'tuition', division: 'NURSERY_PRIMARY', amount: 250000, isActive: true, description: 'Annual tuition fee for Nursery & Primary division' },
  { id: 'fc-2', name: 'Tuition Fee', type: 'tuition', division: 'HIGH_SCHOOL', amount: 450000, isActive: true, description: 'Annual tuition fee for High School division' },
  { id: 'fc-3', name: 'Exam Fee', type: 'exam', division: 'NURSERY_PRIMARY', amount: 15000, isActive: true, description: 'Termly examination administration fee' },
  { id: 'fc-4', name: 'Exam Fee', type: 'exam', division: 'HIGH_SCHOOL', amount: 25000, isActive: true, description: 'Termly examination administration fee' },
  { id: 'fc-5', name: 'Library Fee', type: 'library', division: 'NURSERY_PRIMARY', amount: 10000, isActive: true, description: 'Library usage and resource fee' },
  { id: 'fc-6', name: 'Library Fee', type: 'library', division: 'HIGH_SCHOOL', amount: 20000, isActive: true, description: 'Library usage and resource fee' },
  { id: 'fc-7', name: 'Activity Fee', type: 'activity', division: 'NURSERY_PRIMARY', amount: 5000, isActive: true, description: 'Co-curricular and activity fee' },
  { id: 'fc-8', name: 'Activity Fee', type: 'activity', division: 'HIGH_SCHOOL', amount: 10000, isActive: true, description: 'Co-curricular and activity fee' },
  { id: 'fc-9', name: 'Boarding Fee', type: 'boarding', division: 'HIGH_SCHOOL', amount: 300000, isActive: true, description: 'Optional boarding facility fee' },
  { id: 'fc-10', name: 'Development Levy', type: 'other', amount: 50000, isActive: true, description: 'Annual development and infrastructure levy' },
];

const seedAnnouncements: Announcement[] = [
  {
    id: 'ann-1',
    title: 'First Term examinations begin December 15',
    body: 'Examinations for both divisions start on Monday, 15 December. Please ensure your child attends school daily and has completed all outstanding assignments. Examination timetables are available in the portal.',
    audience: 'Everyone',
    division: 'ALL',
    date: '2026-12-04',
    author: 'School Administration',
  },
  {
    id: 'ann-2',
    title: 'Parent–Teacher Conference — Saturday, 13 December',
    body: 'Parents and guardians are invited to meet subject teachers on Saturday, 13 December from 10:00 AM. Booking slots will open in the portal next week.',
    audience: 'Parents',
    division: 'ALL',
    date: '2026-12-01',
    author: 'School Administration',
  },
  {
    id: 'ann-3',
    title: 'Christmas Carol & Cultural Day',
    body: 'Join us on Friday, 12 December for our annual Christmas Carol and Cultural Day in the school hall from 11:00 AM. Families are warmly welcome.',
    audience: 'Everyone',
    division: 'ALL',
    date: '2026-11-27',
    author: 'Events Committee',
  },
  {
    id: 'ann-4',
    title: 'Second term fees now due',
    body: 'Second term fees are now available in the Fees section of the portal. Early payment attracts a 2% discount until 10 January.',
    audience: 'Parents',
    division: 'ALL',
    date: '2026-11-24',
    author: 'Bursary',
  },
  {
    id: 'ann-5',
    title: 'High School science fair — call for projects',
    body: 'Students in JSS 2 – SSS 2 are invited to register projects for the inter-house science fair. Registration closes on 9 January.',
    audience: 'Students',
    division: 'HIGH_SCHOOL',
    date: '2026-11-19',
    author: 'Science Department',
  },
];

const seedResources: LibraryResource[] = [
  { id: 'res-1', title: 'New General Mathematics for SSS', author: 'M. F. Macrae', type: 'Book', subject: 'Mathematics', division: 'HIGH_SCHOOL', copies: 24, available: 11 },
  { id: 'res-2', title: 'Essential Biology for Senior Secondary', author: 'M. C. Michael', type: 'Book', subject: 'Biology', division: 'HIGH_SCHOOL', copies: 18, available: 6 },
  { id: 'res-3', title: 'Phonics and Early Reading — Teacher Guide', author: 'KOK Academic Team', type: 'E-book', subject: 'Literacy', division: 'NURSERY_PRIMARY', copies: 999, available: 999 },
  { id: 'res-4', title: 'WAEC Past Questions (2015–2025)', author: 'WAEC', type: 'Past Questions', subject: 'General', division: 'HIGH_SCHOOL', copies: 40, available: 22 },
  { id: 'res-5', title: 'Children’s Illustrated Atlas', author: 'DK Publishing', type: 'Book', subject: 'Social Studies', division: 'NURSERY_PRIMARY', copies: 12, available: 9 },
  { id: 'res-6', title: 'Introduction to Financial Accounting', author: 'A. Adeyemi', type: 'Book', subject: 'Accounting', division: 'HIGH_SCHOOL', copies: 15, available: 4 },
  { id: 'res-7', title: 'Storytime Collection — Primary Readers', author: 'Various', type: 'E-book', subject: 'English', division: 'NURSERY_PRIMARY', copies: 999, available: 999 },
  { id: 'res-8', title: 'Laboratory Safety & Practical Skills', author: 'KOK Science Dept.', type: 'Video', subject: 'Science', division: 'HIGH_SCHOOL', copies: 1, available: 1 },
];

const seedResults: TermResult[] = [
  {
    id: 'res-chidera-1',
    studentId: 'kok-1002',
    session: currentSession,
    term: currentTerm,
    className: 'SSS 2',
    publishedAt: '2026-12-04T09:00:00.000Z',
    subjects: [
      { subject: 'English Language', ca: 28, exam: 52 },
      { subject: 'Mathematics', ca: 30, exam: 58 },
      { subject: 'Physics', ca: 26, exam: 49 },
      { subject: 'Chemistry', ca: 29, exam: 55 },
      { subject: 'Biology', ca: 27, exam: 51 },
      { subject: 'Computer Science', ca: 30, exam: 60 },
      { subject: 'Civic Education', ca: 28, exam: 54 },
    ],
  },
  {
    id: 'res-zara-1',
    studentId: 'kok-1001',
    session: currentSession,
    term: currentTerm,
    className: 'Primary 3',
    publishedAt: '2026-12-04T09:00:00.000Z',
    subjects: [
      { subject: 'English Language', ca: 30, exam: 57 },
      { subject: 'Mathematics', ca: 29, exam: 55 },
      { subject: 'Basic Science', ca: 28, exam: 50 },
      { subject: 'Social Studies', ca: 30, exam: 53 },
      { subject: 'Creative Arts', ca: 30, exam: 58 },
      { subject: 'ICT', ca: 29, exam: 56 },
    ],
  },
  {
    id: 'res-khalid-1',
    studentId: 'kok-1008',
    session: currentSession,
    term: currentTerm,
    className: 'Primary 4',
    publishedAt: '2026-12-04T09:00:00.000Z',
    subjects: [
      { subject: 'English Language', ca: 27, exam: 48 },
      { subject: 'Mathematics', ca: 25, exam: 44 },
      { subject: 'Basic Science', ca: 28, exam: 47 },
      { subject: 'Social Studies', ca: 29, exam: 50 },
      { subject: 'Creative Arts', ca: 30, exam: 55 },
      { subject: 'ICT', ca: 26, exam: 46 },
    ],
  },
];

const seedAttendance: AttendanceRecord[] = seedStudents.map((s, i) => ({
  studentId: s.id,
  present: 52 + (i % 4),
  absent: 1 + (i % 3),
  late: i % 4,
  total: 58,
}));

const seedMaterials: LearningMaterial[] = [
  {
    id: 'mat-1',
    title: 'Quadratic equations — worked examples',
    description:
      'A guided set of worked examples covering factorisation, completing the square and the quadratic formula, with practice questions at the end.',
    type: 'Note',
    subject: 'Mathematics',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    link: 'https://www.khanacademy.org/math/algebra/x2f8bb11595b61c86:quadratic-functions-equations',
    author: 'Mr. Daniel Mbah',
    createdAt: '2026-11-24',
  },
  {
    id: 'mat-2',
    title: 'Photosynthesis practical write-up',
    description:
      'Complete the observation table and submit a short write-up on the effect of light intensity on the rate of photosynthesis. Submit in class on Friday.',
    type: 'Assignment',
    subject: 'Biology',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    dueDate: '2026-12-12',
    author: 'Mrs. Ifeoma Nnaji',
    createdAt: '2026-12-01',
  },
  {
    id: 'mat-3',
    title: 'Financial accounting — trial balance quiz',
    description: 'A 20-question timed quiz to revise trial balances, ledgers and the accounting equation.',
    type: 'Quiz',
    subject: 'Accounting',
    className: 'SSS 1',
    division: 'HIGH_SCHOOL',
    dueDate: '2026-12-10',
    author: 'Mr. Kunle Ajayi',
    createdAt: '2026-11-28',
  },
  {
    id: 'mat-4',
    title: 'WAEC English comprehension practice test',
    description: 'A full comprehension and summary practice paper modelled on the WAEC English Language examination.',
    type: 'Practice Test',
    subject: 'English Language',
    className: 'SSS 3',
    division: 'HIGH_SCHOOL',
    dueDate: '2026-12-18',
    author: 'Mrs. Bola Adeoye',
    createdAt: '2026-11-30',
  },
  {
    id: 'mat-5',
    title: 'Introduction to fractions',
    description: 'Short animated lesson introducing halves, quarters and thirds using everyday objects.',
    type: 'Video',
    subject: 'Mathematics',
    className: 'Primary 3',
    division: 'NURSERY_PRIMARY',
    link: 'https://www.bbc.co.uk/bitesize/topics/z1s2pv4',
    author: 'Mrs. Ngozi Eze',
    createdAt: '2026-11-20',
  },
  {
    id: 'mat-6',
    title: 'My reading journal',
    description: 'Read one story book this week and write five sentences about your favourite character in your journal.',
    type: 'Assignment',
    subject: 'Literacy',
    className: 'Primary 3',
    division: 'NURSERY_PRIMARY',
    dueDate: '2026-12-11',
    author: 'Mrs. Ngozi Eze',
    createdAt: '2026-11-26',
  },
  {
    id: 'mat-7',
    title: 'The water cycle — class notes',
    description: 'Label the stages of the water cycle and write one sentence explaining each stage.',
    type: 'Note',
    subject: 'Basic Science',
    className: 'Primary 4',
    division: 'NURSERY_PRIMARY',
    author: 'Mr. Femi Ojo',
    createdAt: '2026-11-22',
  },
  {
    id: 'mat-8',
    title: 'Phonics: long and short vowel sounds',
    description: 'Listen to the sounds and complete the matching activity with a grown-up at home.',
    type: 'Practice Test',
    subject: 'Phonics',
    className: 'Nursery 2',
    division: 'NURSERY_PRIMARY',
    dueDate: '2026-12-09',
    author: 'Miss Halima Sule',
    createdAt: '2026-11-27',
  },
];

const periods: Array<{ start: string; end: string }> = [
  { start: '08:00', end: '08:45' },
  { start: '08:50', end: '09:35' },
  { start: '09:40', end: '10:25' },
  { start: '10:45', end: '11:30' },
  { start: '11:35', end: '12:20' },
  { start: '13:10', end: '13:55' },
];

const subjectsByDivision: Record<DivisionKey, string[]> = {
  NURSERY_PRIMARY: ['Literacy', 'Numeracy', 'Basic Science', 'Social Studies', 'Creative Arts', 'ICT', 'Music', 'Physical Education'],
  HIGH_SCHOOL: ['English Language', 'Mathematics', 'Biology', 'Chemistry', 'Physics', 'Computer Science', 'Civic Education', 'Economics'],
};

const teachersByDivision: Record<DivisionKey, string[]> = {
  NURSERY_PRIMARY: ['Mrs. Ngozi Eze', 'Mr. Femi Ojo', 'Miss Halima Sule', 'Mrs. Kemi Balogun'],
  HIGH_SCHOOL: ['Mr. Daniel Mbah', 'Mrs. Ifeoma Nnaji', 'Mr. Kunle Ajayi', 'Mrs. Bola Adeoye'],
};

const days: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function buildTimetable(): TimetableSlot[] {
  const slots: TimetableSlot[] = [];
  const classes = [...new Set(seedStudents.map((s) => `${s.division}|${s.className}`))];
  classes.forEach((entry, classIndex) => {
    const [division, className] = entry.split('|') as [DivisionKey, string];
    days.forEach((day, dayIndex) => {
      periods.forEach((period, periodIndex) => {
        const subject = subjectsByDivision[division][(classIndex + dayIndex + periodIndex) % subjectsByDivision[division].length];
        const teacher = teachersByDivision[division][(classIndex + periodIndex) % teachersByDivision[division].length];
        slots.push({
          id: `tt-${classIndex}-${dayIndex}-${periodIndex}`,
          division,
          className,
          day,
          start: period.start,
          end: period.end,
          subject,
          teacher,
          room: `Block ${division === 'NURSERY_PRIMARY' ? 'A' : 'B'} · ${className}`,
        });
      });
    });
  });
  return slots;
}

const seedTimetable = buildTimetable();

/* --------------------- engagement & digital learning seeds -------------------- */

const seedAssignments: Assignment[] = [
  {
    id: 'asg-1',
    title: 'Quadratic equations — daily practice',
    instructions:
      'Complete every question. Show your working for calculations and submit before the deadline. You may attach a photo of your handwritten working if you prefer.',
    subject: 'Mathematics',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    teacher: 'Mr. Daniel Mbah',
    publishedAt: dateOffset(-1),
    dueDate: dateOffset(1),
    points: 10,
    allowFileUpload: true,
    questions: [
      {
        id: 'aq-1-1',
        type: 'Multiple choice',
        prompt: 'Solve x² − 5x + 6 = 0.',
        options: ['x = 2 or x = 3', 'x = −2 or x = −3', 'x = 1 or x = 6', 'x = −1 or x = −6'],
        answer: 'x = 2 or x = 3',
        marks: 2,
      },
      {
        id: 'aq-1-2',
        type: 'Calculation',
        prompt: 'Find the discriminant of x² + 4x + 1 = 0.',
        answer: '12',
        marks: 2,
      },
      {
        id: 'aq-1-3',
        type: 'Short answer',
        prompt: 'Write the quadratic formula.',
        answer: 'x = (-b ± √(b² - 4ac)) / 2a',
        marks: 2,
      },
      {
        id: 'aq-1-4',
        type: 'Essay',
        prompt: 'Describe one real-life situation where a quadratic equation can be used, and explain why.',
        marks: 5,
      },
    ],
  },
  {
    id: 'asg-2',
    title: 'Comprehension and grammar',
    instructions: 'Read the passage in your class reader and answer the questions in full sentences where required.',
    subject: 'English Language',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    teacher: 'Mrs. Bola Adeoye',
    publishedAt: dateOffset(-1),
    dueDate: dateOffset(2),
    points: 10,
    questions: [
      {
        id: 'aq-2-1',
        type: 'Multiple choice',
        prompt: 'Which word is a pronoun in the sentence: “She gave the book to Chidera”?',
        options: ['She', 'gave', 'book', 'Chidera'],
        answer: 'She',
        marks: 2,
      },
      {
        id: 'aq-2-2',
        type: 'Fill in the gap',
        prompt: 'Neither the teacher nor the students ___ ready for the assembly.',
        answer: 'were',
        marks: 2,
      },
      {
        id: 'aq-2-3',
        type: 'Short answer',
        prompt: 'Give one example of a simile and explain its effect.',
        marks: 3,
      },
      {
        id: 'aq-2-4',
        type: 'Essay',
        prompt: 'In 120–150 words, describe a person who has influenced you positively.',
        marks: 6,
      },
    ],
  },
  {
    id: 'asg-3',
    title: 'Photosynthesis practical write-up',
    instructions:
      'Use the observation table from the laboratory lesson. Write a clear method, results and conclusion. Attach a labelled diagram if you drew one.',
    subject: 'Biology',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    teacher: 'Mrs. Ifeoma Nnaji',
    publishedAt: dateOffset(-2),
    dueDate: dateOffset(1),
    points: 10,
    allowFileUpload: true,
    questions: [
      {
        id: 'aq-3-1',
        type: 'Short answer',
        prompt: 'Write the balanced word equation for photosynthesis.',
        answer: 'carbon dioxide + water → glucose + oxygen',
        marks: 3,
      },
      {
        id: 'aq-3-2',
        type: 'Multiple choice',
        prompt: 'Which gas is released during photosynthesis?',
        options: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'],
        answer: 'Oxygen',
        marks: 2,
      },
      {
        id: 'aq-3-3',
        type: 'Essay',
        prompt: 'Explain how light intensity affects the rate of photosynthesis. Refer to your results.',
        marks: 6,
      },
    ],
  },
  {
    id: 'asg-4',
    title: 'Fractions at home',
    instructions: 'Complete the questions below. For the last question, ask a grown-up to help you check your answer.',
    subject: 'Numeracy',
    className: 'Primary 4',
    division: 'NURSERY_PRIMARY',
    teacher: 'Mr. Femi Ojo',
    publishedAt: dateOffset(-1),
    dueDate: dateOffset(1),
    points: 10,
    questions: [
      {
        id: 'aq-4-1',
        type: 'Multiple choice',
        prompt: 'What is ½ of 10?',
        options: ['2', '4', '5', '10'],
        answer: '5',
        marks: 2,
      },
      {
        id: 'aq-4-2',
        type: 'Fill in the gap',
        prompt: 'One quarter of 20 is ___.',
        answer: '5',
        marks: 2,
      },
      {
        id: 'aq-4-3',
        type: 'Calculation',
        prompt: 'Add ¼ + ¼. Write your answer as a fraction.',
        answer: '1/2',
        marks: 2,
      },
      {
        id: 'aq-4-4',
        type: 'Short answer',
        prompt: 'Draw or describe how you would share 12 oranges equally among 4 friends.',
        marks: 3,
      },
    ],
  },
  {
    id: 'asg-5',
    title: 'My reading journal',
    instructions: 'Read one story book for 20 minutes and write five sentences about your favourite character.',
    subject: 'Literacy',
    className: 'Primary 4',
    division: 'NURSERY_PRIMARY',
    teacher: 'Mrs. Ngozi Eze',
    publishedAt: dateOffset(-2),
    dueDate: dateOffset(2),
    points: 10,
    questions: [
      {
        id: 'aq-5-1',
        type: 'Short answer',
        prompt: 'What is the title of the story you read?',
        marks: 2,
      },
      {
        id: 'aq-5-2',
        type: 'Essay',
        prompt: 'Write five sentences about your favourite character. What did you like about them?',
        marks: 8,
      },
    ],
  },
  {
    id: 'asg-6',
    title: 'The water cycle',
    instructions: 'Use the class notes to label the stages of the water cycle and answer the questions.',
    subject: 'Basic Science',
    className: 'Primary 3',
    division: 'NURSERY_PRIMARY',
    teacher: 'Mr. Femi Ojo',
    publishedAt: dateOffset(-1),
    dueDate: dateOffset(1),
    points: 10,
    questions: [
      {
        id: 'aq-6-1',
        type: 'Multiple choice',
        prompt: 'What happens when water is heated by the sun?',
        options: ['It freezes', 'It evaporates', 'It disappears forever', 'It turns into soil'],
        answer: 'It evaporates',
        marks: 2,
      },
      {
        id: 'aq-6-2',
        type: 'True or false',
        prompt: 'Rain, snow and hail are all forms of precipitation.',
        options: ['True', 'False'],
        answer: 'True',
        marks: 2,
      },
      {
        id: 'aq-6-3',
        type: 'Fill in the gap',
        prompt: 'Water vapour cools and turns back into liquid. This is called ___.',
        answer: 'condensation',
        marks: 2,
      },
      {
        id: 'aq-6-4',
        type: 'Short answer',
        prompt: 'Name two places where water can be stored in nature.',
        marks: 4,
      },
    ],
  },
  {
    id: 'asg-7',
    title: 'Algorithms and flowcharts',
    instructions: 'Answer the questions and submit your flowchart as a short written description.',
    subject: 'Computer Science',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    teacher: 'Mr. Kunle Ajayi',
    publishedAt: dateOffset(0),
    dueDate: dateOffset(3),
    points: 10,
    questions: [
      {
        id: 'aq-7-1',
        type: 'Multiple choice',
        prompt: 'Which symbol is used for a decision in a flowchart?',
        options: ['Rectangle', 'Diamond', 'Oval', 'Parallelogram'],
        answer: 'Diamond',
        marks: 2,
      },
      {
        id: 'aq-7-2',
        type: 'Short answer',
        prompt: 'Write an algorithm in three steps for making a cup of tea.',
        marks: 4,
      },
      {
        id: 'aq-7-3',
        type: 'Calculation',
        prompt: 'If a loop runs from 1 to 10 inclusive, how many times does it repeat?',
        answer: '10',
        marks: 2,
      },
    ],
  },
  {
    id: 'asg-8',
    title: 'Living and non-living things',
    instructions: 'Look around your home and complete the table with two living and two non-living things.',
    subject: 'Basic Science',
    className: 'Primary 4',
    division: 'NURSERY_PRIMARY',
    teacher: 'Mrs. Kemi Balogun',
    publishedAt: dateOffset(0),
    dueDate: dateOffset(1),
    points: 10,
    questions: [
      {
        id: 'aq-8-1',
        type: 'True or false',
        prompt: 'A plant is a living thing because it grows and needs water.',
        options: ['True', 'False'],
        answer: 'True',
        marks: 2,
      },
      {
        id: 'aq-8-2',
        type: 'Short answer',
        prompt: 'Name two living things and two non-living things you can see at home.',
        marks: 5,
      },
      {
        id: 'aq-8-3',
        type: 'Multiple choice',
        prompt: 'Which of these is a non-living thing?',
        options: ['Goat', 'Mango tree', 'Chair', 'Fish'],
        answer: 'Chair',
        marks: 2,
      },
    ],
  },
];

const seedSubmissions: AssignmentSubmission[] = [
  {
    id: 'sub-1',
    assignmentId: 'asg-1',
    studentId: 'kok-1013',
    submittedAt: dateOffset(-1),
    answers: {
      'aq-1-1': 'x = 2 or x = 3',
      'aq-1-2': '12',
      'aq-1-3': 'x = (-b ± √(b² - 4ac)) / 2a',
      'aq-1-4': 'Quadratic equations can model the path of a football. The height of the ball over time follows a parabola.',
    },
    score: 9,
    feedback: 'Excellent working. Remember to include units when the question gives them.',
    gradedAt: dateOffset(0),
  },
  {
    id: 'sub-2',
    assignmentId: 'asg-1',
    studentId: 'kok-1014',
    submittedAt: dateOffset(0),
    answers: {
      'aq-1-1': 'x = 2 or x = 3',
      'aq-1-2': '12',
      'aq-1-3': 'x = -b ± √(b² - 4ac) / 2a',
      'aq-1-4': 'Quadratic equations can be used to calculate areas of rectangular plots when one side is longer than the other.',
    },
  },
  {
    id: 'sub-3',
    assignmentId: 'asg-4',
    studentId: 'kok-1015',
    submittedAt: dateOffset(-1),
    answers: {
      'aq-4-1': '5',
      'aq-4-2': '5',
      'aq-4-3': '1/2',
      'aq-4-4': 'I would give each friend 3 oranges because 12 shared into 4 equal groups is 3.',
    },
    score: 9,
    feedback: 'Very good. Your sharing explanation is clear.',
    gradedAt: dateOffset(0),
  },
  {
    id: 'sub-4',
    assignmentId: 'asg-6',
    studentId: 'kok-1001',
    submittedAt: dateOffset(0),
    answers: {
      'aq-6-1': 'It evaporates',
      'aq-6-2': 'True',
      'aq-6-3': 'condensation',
      'aq-6-4': 'Rivers and lakes.',
    },
  },
];

const seedQuizzes: WeeklyQuiz[] = [
  {
    id: 'quiz-1',
    title: 'Friday Mathematics Challenge',
    weekLabel: 'Week 6',
    subject: 'Mathematics',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    opensAt: dateTimeOffset(-6),
    closesAt: dateTimeOffset(72),
    durationMinutes: 10,
    passMark: 60,
    published: true,
    questions: [
      {
        id: 'qq-1-1',
        type: 'Multiple choice',
        prompt: 'Solve 3x + 5 = 20.',
        options: ['x = 3', 'x = 5', 'x = 15', 'x = 25'],
        answer: 'x = 5',
        marks: 20,
      },
      {
        id: 'qq-1-2',
        type: 'Multiple choice',
        prompt: 'What is (−2)³?',
        options: ['−8', '−6', '6', '8'],
        answer: '−8',
        marks: 20,
      },
      {
        id: 'qq-1-3',
        type: 'True or false',
        prompt: 'The angles in a triangle add up to 180°.',
        options: ['True', 'False'],
        answer: 'True',
        marks: 20,
      },
      {
        id: 'qq-1-4',
        type: 'Fill in the gap',
        prompt: '25% of 80 is ___.',
        answer: '20',
        marks: 20,
      },
      {
        id: 'qq-1-5',
        type: 'Calculation',
        prompt: 'Solve 2x + 3 = 11.',
        answer: '4',
        marks: 20,
      },
    ],
  },
  {
    id: 'quiz-2',
    title: 'Friday Numeracy Challenge',
    weekLabel: 'Week 6',
    subject: 'Numeracy',
    className: 'Primary 4',
    division: 'NURSERY_PRIMARY',
    opensAt: dateTimeOffset(-2),
    closesAt: dateTimeOffset(96),
    durationMinutes: 8,
    passMark: 60,
    published: true,
    questions: [
      {
        id: 'qq-2-1',
        type: 'Multiple choice',
        prompt: 'What is 7 × 8?',
        options: ['48', '54', '56', '64'],
        answer: '56',
        marks: 20,
      },
      {
        id: 'qq-2-2',
        type: 'Fill in the gap',
        prompt: '100 − 37 = ___.',
        answer: '63',
        marks: 20,
      },
      {
        id: 'qq-2-3',
        type: 'Multiple choice',
        prompt: 'Which number is even?',
        options: ['13', '21', '34', '47'],
        answer: '34',
        marks: 20,
      },
      {
        id: 'qq-2-4',
        type: 'True or false',
        prompt: 'One half is greater than one quarter.',
        options: ['True', 'False'],
        answer: 'True',
        marks: 20,
      },
      {
        id: 'qq-2-5',
        type: 'Calculation',
        prompt: 'What is ¾ of 20?',
        answer: '15',
        marks: 20,
      },
    ],
  },
];

const seedQuizAttempts: QuizAttempt[] = [
  {
    id: 'qa-1',
    quizId: 'quiz-1',
    studentId: 'kok-1013',
    startedAt: dateTimeOffset(-4),
    submittedAt: dateTimeOffset(-3.9),
    timeSpentSeconds: 342,
    answers: {
      'qq-1-1': 'x = 5',
      'qq-1-2': '−8',
      'qq-1-3': 'True',
      'qq-1-4': '20',
      'qq-1-5': '4',
    },
    score: 100,
    total: 100,
  },
  {
    id: 'qa-2',
    quizId: 'quiz-1',
    studentId: 'kok-1014',
    startedAt: dateTimeOffset(-3),
    submittedAt: dateTimeOffset(-2.9),
    timeSpentSeconds: 510,
    answers: {
      'qq-1-1': 'x = 5',
      'qq-1-2': '−8',
      'qq-1-3': 'True',
      'qq-1-4': '18',
      'qq-1-5': '4',
    },
    score: 80,
    total: 100,
  },
  {
    id: 'qa-3',
    quizId: 'quiz-2',
    studentId: 'kok-1015',
    startedAt: dateTimeOffset(-1.5),
    submittedAt: dateTimeOffset(-1.4),
    timeSpentSeconds: 288,
    answers: {
      'qq-2-1': '56',
      'qq-2-2': '63',
      'qq-2-3': '34',
      'qq-2-4': 'True',
      'qq-2-5': '14',
    },
    score: 80,
    total: 100,
  },
];

const seedCbtTests: CbtTest[] = [
  {
    id: 'cbt-1',
    title: 'First Term Computer Science CBT',
    subject: 'Computer Science',
    className: 'SSS 2',
    division: 'HIGH_SCHOOL',
    session: '2026/2027',
    term: 'First Term',
    opensAt: dateTimeOffset(-24),
    closesAt: dateTimeOffset(24 * 14),
    durationMinutes: 30,
    passMark: 50,
    attemptsAllowed: 1,
    shuffleQuestions: true,
    shuffleOptions: true,
    showScoreImmediately: true,
    instructions:
      'Answer all questions. Each question carries equal marks. Do not refresh the page while the test is in progress.',
    published: true,
    createdBy: 'usr-teacher',
    createdAt: dateTimeOffset(-48),
    questions: [
      {
        id: 'cbt-1-q1',
        type: 'Multiple choice',
        prompt: 'Which of the following is an input device?',
        options: ['Monitor', 'Keyboard', 'Printer', 'Speaker'],
        answer: 'Keyboard',
        marks: 1,
      },
      {
        id: 'cbt-1-q2',
        type: 'Multiple choice',
        prompt: 'What does CPU stand for?',
        options: [
          'Central Processing Unit',
          'Computer Personal Unit',
          'Central Program Utility',
          'Control Processing Unit',
        ],
        answer: 'Central Processing Unit',
        marks: 1,
      },
      {
        id: 'cbt-1-q3',
        type: 'True or false',
        prompt: 'RAM is a permanent storage device.',
        options: ['True', 'False'],
        answer: 'False',
        marks: 1,
      },
    ],
  },
];

const seedCbtAttempts: CbtAttempt[] = [];

const seedReadingResources: ReadingResource[] = [
  {
    id: 'read-1',
    title: 'The Tortoise and the Drum',
    author: 'Nigerian folktale, retold by KOK',
    category: 'African folktale',
    division: 'NURSERY_PRIMARY',
    format: 'Text',
    summary: 'A clever tortoise learns that listening is better than boasting.',
    content:
      'Long ago, Tortoise found a small drum at the edge of the village. Whenever he beat the drum, delicious food appeared. Tortoise was delighted. He told every animal that he alone had magic. He refused to share the food and laughed at the hungry animals.\n\nOne evening, Tortoise beat the drum so hard that it rolled into the river. No food appeared. The animals heard Tortoise crying and came to help. They searched until they found the drum, but Tortoise had to promise to share from then on.\n\nTortoise learned that a gift is sweeter when it is shared, and that boasting can make us forget the people around us.',
    points: 10,
    weekend: true,
    questions: [
      {
        id: 'rq-1-1',
        type: 'Multiple choice',
        prompt: 'What did the drum produce when Tortoise beat it?',
        options: ['Music', 'Delicious food', 'Water', 'Gold'],
        answer: 'Delicious food',
        marks: 1,
      },
      {
        id: 'rq-1-2',
        type: 'True or false',
        prompt: 'Tortoise shared the food with the other animals from the beginning.',
        options: ['True', 'False'],
        answer: 'False',
        marks: 1,
      },
      {
        id: 'rq-1-3',
        type: 'Short answer',
        prompt: 'What lesson did Tortoise learn?',
        answer: 'A gift is sweeter when shared, and boasting is wrong.',
        marks: 2,
      },
    ],
  },
  {
    id: 'read-2',
    title: 'Why Leaves Are Green',
    author: 'KOK Science Department',
    category: 'Science & discovery',
    division: 'HIGH_SCHOOL',
    format: 'Text',
    summary: 'A short explanation of chlorophyll, light and photosynthesis.',
    content:
      'Leaves appear green because of a pigment called chlorophyll. Chlorophyll absorbs red and blue light from the sun and reflects green light back to our eyes. That reflected light is what we see.\n\nChlorophyll is essential for photosynthesis. It captures light energy, which the plant uses to combine carbon dioxide and water into glucose. Oxygen is released as a by-product. Without chlorophyll, a plant cannot make its own food efficiently.\n\nIn autumn, some trees stop producing chlorophyll. The green colour fades and other pigments, such as yellow and orange carotenoids, become visible.',
    points: 10,
    weekend: true,
    questions: [
      {
        id: 'rq-2-1',
        type: 'Multiple choice',
        prompt: 'Which pigment makes leaves green?',
        options: ['Carotene', 'Chlorophyll', 'Haemoglobin', 'Melanin'],
        answer: 'Chlorophyll',
        marks: 1,
      },
      {
        id: 'rq-2-2',
        type: 'Fill in the gap',
        prompt: 'Chlorophyll captures light energy for the process of ___.',
        answer: 'photosynthesis',
        marks: 1,
      },
      {
        id: 'rq-2-3',
        type: 'Short answer',
        prompt: 'Why do some leaves change colour in autumn?',
        answer: 'Chlorophyll production stops, revealing other pigments.',
        marks: 2,
      },
    ],
  },
  {
    id: 'read-3',
    title: 'The Good Neighbour',
    author: 'KOK Chaplaincy',
    category: 'Christian literature',
    division: 'NURSERY_PRIMARY',
    format: 'Text',
    summary: 'A story about kindness and looking after one another.',
    content:
      'Ada was walking home when she saw Mr. Musa struggling with two heavy bags of rice. Other people hurried past because they were busy. Ada remembered the story of the Good Samaritan, who stopped to help a stranger.\n\n“May I help you carry one bag?” she asked. Mr. Musa smiled and thanked her. Together they carried the bags to his door. He offered Ada a cold drink, but she said, “No thank you. I am happy I could help.”\n\nAt school the next day, Mr. Musa told the head teacher what Ada had done. Ada felt shy, but her heart was full. She learned that kindness does not need an audience.',
    points: 10,
    weekend: true,
    questions: [
      {
        id: 'rq-3-1',
        type: 'Multiple choice',
        prompt: 'Why did other people not stop to help Mr. Musa?',
        options: ['They were busy', 'They were sleeping', 'They were angry', 'They were lost'],
        answer: 'They were busy',
        marks: 1,
      },
      {
        id: 'rq-3-2',
        type: 'Short answer',
        prompt: 'What did Ada remember that encouraged her to help?',
        answer: 'The story of the Good Samaritan.',
        marks: 1,
      },
      {
        id: 'rq-3-3',
        type: 'True or false',
        prompt: 'Ada helped Mr. Musa so that she could receive a reward.',
        options: ['True', 'False'],
        answer: 'False',
        marks: 1,
      },
    ],
  },
  {
    id: 'read-4',
    title: 'Olu and the Market Day',
    author: 'KOK Literacy Team',
    category: 'Comprehension',
    division: 'HIGH_SCHOOL',
    format: 'Text',
    summary: 'A comprehension passage about responsibility, money and choices.',
    content:
      'Olu had saved for three months to buy a football. On the morning of the market, his mother asked him to buy vegetables and a new bulb for the kitchen. She gave him exactly enough money, with a little extra for transport.\n\nAt the market, Olu saw the football he had wanted. It was on sale, and the price was almost the amount in his hand. He stood still, thinking. If he bought the ball, he would not have enough for the vegetables. His mother would have to cook without them, and the kitchen would stay dark.\n\nOlu took a deep breath and bought the vegetables and the bulb. He walked home with a small amount of change and a quiet sense of peace. His mother noticed the change and smiled. “You chose well,” she said. The football could wait; responsibility could not.',
    points: 10,
    weekend: true,
    questions: [
      {
        id: 'rq-4-1',
        type: 'Multiple choice',
        prompt: 'What had Olu saved for?',
        options: ['A bicycle', 'A football', 'A book', 'A phone'],
        answer: 'A football',
        marks: 1,
      },
      {
        id: 'rq-4-2',
        type: 'Short answer',
        prompt: 'Why did Olu decide not to buy the football?',
        answer: 'He needed the money for vegetables and a bulb, and responsibility came first.',
        marks: 2,
      },
      {
        id: 'rq-4-3',
        type: 'Fill in the gap',
        prompt: 'Olu walked home with a quiet sense of ___.',
        answer: 'peace',
        marks: 1,
      },
    ],
  },
  {
    id: 'read-5',
    title: 'Kindness at Recess',
    author: 'KOK Pastoral Team',
    category: 'Moral instruction',
    division: 'NURSERY_PRIMARY',
    format: 'Text',
    summary: 'A short story about including others and doing the right thing.',
    content:
      'At recess, a new boy called Tunde stood alone by the wall. He did not know anyone and was too shy to ask to join the football game.\n\nKemi noticed him. She stopped playing and walked over. “Would you like to play with us?” she asked. Tunde looked up and nodded. Kemi introduced him to her friends, and soon Tunde was laughing with everyone.\n\nWhen the bell rang, Tunde said, “Thank you for seeing me.” Kemi realised that a small act of kindness can change someone’s whole day.',
    points: 10,
    weekend: true,
    questions: [
      {
        id: 'rq-5-1',
        type: 'Multiple choice',
        prompt: 'Why was Tunde standing alone?',
        options: ['He was tired', 'He was new and shy', 'He was ill', 'He was angry'],
        answer: 'He was new and shy',
        marks: 1,
      },
      {
        id: 'rq-5-2',
        type: 'Short answer',
        prompt: 'What did Kemi do that helped Tunde?',
        answer: 'She invited him to play and introduced him to her friends.',
        marks: 1,
      },
      {
        id: 'rq-5-3',
        type: 'True or false',
        prompt: 'A small act of kindness can change someone’s day.',
        options: ['True', 'False'],
        answer: 'True',
        marks: 1,
      },
    ],
  },
  {
    id: 'read-6',
    title: 'The Water Cycle Around Us',
    author: 'KOK Science Department',
    category: 'General knowledge',
    division: 'NURSERY_PRIMARY',
    format: 'Text',
    summary: 'A simple guide to evaporation, condensation, precipitation and collection.',
    content:
      'Water is always moving. When the sun heats water in rivers, lakes and the sea, the water turns into vapour and rises into the air. This is called evaporation.\n\nHigh in the sky, the vapour cools and forms tiny droplets. The droplets join together to make clouds. This is condensation. When the droplets become heavy, they fall as rain, hail or snow. We call this precipitation.\n\nThe water then collects in rivers, lakes and the ground, and the cycle begins again. The water we drink today may once have been part of a cloud!',
    points: 10,
    weekend: true,
    questions: [
      {
        id: 'rq-6-1',
        type: 'Multiple choice',
        prompt: 'What is it called when water turns into vapour?',
        options: ['Condensation', 'Evaporation', 'Precipitation', 'Collection'],
        answer: 'Evaporation',
        marks: 1,
      },
      {
        id: 'rq-6-2',
        type: 'Fill in the gap',
        prompt: 'Tiny droplets in the sky join together to make ___.',
        answer: 'clouds',
        marks: 1,
      },
      {
        id: 'rq-6-3',
        type: 'Short answer',
        prompt: 'Name one form of precipitation.',
        answer: 'Rain',
        marks: 1,
      },
    ],
  },
];

const seedReadingSubmissions: ReadingSubmission[] = [
  {
    id: 'rs-1',
    resourceId: 'read-1',
    studentId: 'kok-1015',
    submittedAt: dateOffset(-2),
    answers: {
      'rq-1-1': 'Delicious food',
      'rq-1-2': 'False',
      'rq-1-3': 'A gift is sweeter when shared.',
    },
    score: 4,
    total: 4,
  },
  {
    id: 'rs-2',
    resourceId: 'read-2',
    studentId: 'kok-1013',
    submittedAt: dateOffset(-1),
    answers: {
      'rq-2-1': 'Chlorophyll',
      'rq-2-2': 'photosynthesis',
      'rq-2-3': 'The chlorophyll fades and other colours show.',
    },
    score: 4,
    total: 4,
  },
];

const seedPointEntries: PointEntry[] = [
  { id: 'pt-1', studentId: 'kok-1002', points: 10, reason: 'Completed respiratory system assignment', category: 'Assignment', date: dateOffset(-12) },
  { id: 'pt-2', studentId: 'kok-1002', points: 20, reason: 'Scored 100% in a mathematics quiz', category: 'Quiz', date: dateOffset(-9) },
  { id: 'pt-3', studentId: 'kok-1002', points: 10, reason: 'Finished a weekend reading challenge', category: 'Reading', date: dateOffset(-7) },
  { id: 'pt-4', studentId: 'kok-1002', points: 30, reason: 'Maintained a 7-day learning streak', category: 'Streak', date: dateOffset(-5) },
  { id: 'pt-5', studentId: 'kok-1002', points: 15, reason: 'Won a class learning challenge', category: 'Challenge', date: dateOffset(-3) },
  { id: 'pt-6', studentId: 'kok-1002', points: 10, reason: 'Outstanding contribution in class', category: 'Conduct', date: dateOffset(-1) },
  { id: 'pt-7', studentId: 'kok-1013', points: 50, reason: 'Completed all weekly assignments', category: 'Assignment', date: dateOffset(-8) },
  { id: 'pt-8', studentId: 'kok-1013', points: 20, reason: 'Scored 100% in the Friday quiz', category: 'Quiz', date: dateOffset(-4) },
  { id: 'pt-9', studentId: 'kok-1013', points: 15, reason: 'Won the inter-house science challenge', category: 'Challenge', date: dateOffset(-2) },
  { id: 'pt-10', studentId: 'kok-1013', points: 30, reason: 'Maintained a 7-day learning streak', category: 'Streak', date: dateOffset(-1) },
  { id: 'pt-11', studentId: 'kok-1014', points: 10, reason: 'Completed a daily assignment', category: 'Assignment', date: dateOffset(-6) },
  { id: 'pt-12', studentId: 'kok-1014', points: 10, reason: 'Finished a reading challenge', category: 'Reading', date: dateOffset(-3) },
  { id: 'pt-13', studentId: 'kok-1008', points: 10, reason: 'Completed fractions practice', category: 'Assignment', date: dateOffset(-5) },
  { id: 'pt-14', studentId: 'kok-1008', points: 10, reason: 'Read a weekend story', category: 'Reading', date: dateOffset(-2) },
  { id: 'pt-15', studentId: 'kok-1015', points: 50, reason: 'Completed all weekly assignments', category: 'Assignment', date: dateOffset(-7) },
  { id: 'pt-16', studentId: 'kok-1015', points: 10, reason: 'Finished a weekend reading challenge', category: 'Reading', date: dateOffset(-2) },
  { id: 'pt-17', studentId: 'kok-1001', points: 10, reason: 'Completed water cycle assignment', category: 'Assignment', date: dateOffset(-1) },
  { id: 'pt-18', studentId: 'kok-1001', points: 10, reason: 'Read a weekend story', category: 'Reading', date: dateOffset(-4) },
];

const seedBadges: BadgeDefinition[] = [
  { id: 'badge-math', name: 'Mathematics Champion', description: 'Outstanding performance and consistency in mathematics.', icon: 'Trophy', tone: 'gold' },
  { id: 'badge-reading', name: 'Reading Champion', description: 'Completed reading challenges and inspired others to read.', icon: 'BookOpen', tone: 'sky' },
  { id: 'badge-science', name: 'Science Genius', description: 'Curiosity, practical skill and excellent science work.', icon: 'FlaskConical', tone: 'emerald' },
  { id: 'badge-assignment', name: 'Assignment Master', description: 'Submitted every assignment on time for a full week.', icon: 'Check', tone: 'brand' },
  { id: 'badge-attendance', name: 'Perfect Attendance', description: 'Present every school day for a full term.', icon: 'Calendar', tone: 'emerald' },
  { id: 'badge-improved', name: 'Most Improved Student', description: 'Remarkable academic or personal improvement.', icon: 'Sparkles', tone: 'gold' },
  { id: 'badge-explorer', name: 'Knowledge Explorer', description: 'Explored a wide range of library and discovery resources.', icon: 'Globe2', tone: 'sky' },
  { id: 'badge-consistent', name: 'Consistent Learner', description: 'Maintained a strong learning streak.', icon: 'Clock', tone: 'amber' },
  { id: 'badge-excellence', name: 'Academic Excellence', description: 'Sustained excellence across subjects.', icon: 'Award', tone: 'gold' },
  { id: 'badge-quiz', name: 'Quiz Champion', description: 'Topped the weekly quiz leaderboard.', icon: 'ShieldCheck', tone: 'brand' },
];

const seedStudentBadges: StudentBadge[] = [
  { id: 'sb-1', studentId: 'kok-1002', badgeId: 'badge-science', date: dateOffset(-20), note: 'Excellent biology practical work.' },
  { id: 'sb-2', studentId: 'kok-1002', badgeId: 'badge-assignment', date: dateOffset(-12) },
  { id: 'sb-3', studentId: 'kok-1002', badgeId: 'badge-consistent', date: dateOffset(-5) },
  { id: 'sb-4', studentId: 'kok-1013', badgeId: 'badge-math', date: dateOffset(-18) },
  { id: 'sb-5', studentId: 'kok-1013', badgeId: 'badge-quiz', date: dateOffset(-4) },
  { id: 'sb-6', studentId: 'kok-1013', badgeId: 'badge-excellence', date: dateOffset(-10) },
  { id: 'sb-7', studentId: 'kok-1014', badgeId: 'badge-reading', date: dateOffset(-15) },
  { id: 'sb-8', studentId: 'kok-1014', badgeId: 'badge-explorer', date: dateOffset(-6) },
  { id: 'sb-9', studentId: 'kok-1008', badgeId: 'badge-explorer', date: dateOffset(-11) },
  { id: 'sb-10', studentId: 'kok-1008', badgeId: 'badge-improved', date: dateOffset(-4) },
  { id: 'sb-11', studentId: 'kok-1015', badgeId: 'badge-reading', date: dateOffset(-9) },
  { id: 'sb-12', studentId: 'kok-1015', badgeId: 'badge-assignment', date: dateOffset(-5) },
  { id: 'sb-13', studentId: 'kok-1001', badgeId: 'badge-attendance', date: dateOffset(-14) },
  { id: 'sb-14', studentId: 'kok-1001', badgeId: 'badge-consistent', date: dateOffset(-7) },
];

const seedRewards: Reward[] = [
  { id: 'reward-1', name: 'Exercise book set', description: 'A set of branded exercise books for the new term.', cost: 50, stock: 40 },
  { id: 'reward-2', name: 'School wristband', description: 'King of Kings branded wristband.', cost: 80, stock: 30 },
  { id: 'reward-3', name: 'Certificate of achievement', description: 'A signed certificate presented at assembly.', cost: 100, stock: 100 },
  { id: 'reward-4', name: 'Homework pass', description: 'One approved homework extension, at the teacher’s discretion.', cost: 120, stock: 20 },
  { id: 'reward-5', name: 'Lunch with the Principal', description: 'A special lunch and conversation with the school leadership.', cost: 200, stock: 8 },
];

const seedRedemptions: RewardRedemption[] = [
  { id: 'red-1', studentId: 'kok-1002', rewardId: 'reward-1', cost: 50, date: dateOffset(-6), status: 'Fulfilled' },
];

const seedPointsConfig: PointsConfig = {
  assignment: 10,
  perfectQuiz: 20,
  readingChallenge: 10,
  competitionWin: 15,
  weeklyStreak: 30,
  allAssignments: 50,
};

const seedCompetitions: Competition[] = [
  {
    id: 'comp-1',
    title: 'King of Kings Inter-Class Mathematics Challenge',
    term: currentTerm,
    description:
      'A termly academic challenge bringing classes together for a friendly test of reasoning, speed and teamwork. Each class enters a team of five, supported by their subject teacher.',
    rules:
      'Each class enters five students. There are three rounds: mental mathematics, problem solving and a team relay. No calculators in round one. Scores are recorded by the competition coordinator and published on the class leaderboard.',
    subjects: ['Mathematics', 'General Knowledge'],
    classes: ['JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'],
    opensAt: dateOffset(-3),
    status: 'In progress',
    prize: 'Class trophy, certificates and 100 engagement points for every team member.',
  },
  {
    id: 'comp-2',
    title: 'General Knowledge and Current Affairs Bowl',
    term: currentTerm,
    description:
      'Primary classes compete in a lively general knowledge bowl covering current affairs, social studies, science and Bible knowledge.',
    rules:
      'Four students per class. Questions are read by the quizmaster and each team has 30 seconds to respond. The highest cumulative score after four rounds wins.',
    subjects: ['General Knowledge', 'Current Affairs', 'Social Studies', 'Bible Knowledge'],
    classes: ['Primary 4', 'Primary 5', 'Primary 6'],
    opensAt: dateOffset(14),
    status: 'Announced',
    prize: 'Certificates and new books for the class reading corner.',
  },
];

const seedCompetitionScores: CompetitionScore[] = [
  { id: 'cs-1', competitionId: 'comp-1', className: 'SSS 3', division: 'HIGH_SCHOOL', score: 92, recordedAt: dateOffset(-1) },
  { id: 'cs-2', competitionId: 'comp-1', className: 'SSS 2', division: 'HIGH_SCHOOL', score: 88, recordedAt: dateOffset(-1) },
  { id: 'cs-3', competitionId: 'comp-1', className: 'SSS 1', division: 'HIGH_SCHOOL', score: 84, recordedAt: dateOffset(-1) },
  { id: 'cs-4', competitionId: 'comp-1', className: 'JSS 3', division: 'HIGH_SCHOOL', score: 76, recordedAt: dateOffset(-1) },
];

const seedDevotionals: Devotional[] = [
  {
    id: 'dev-1',
    date: dateOffset(0),
    title: 'A heart that listens',
    verseRef: 'James 1:19',
    verse: 'Everyone should be quick to listen, slow to speak and slow to become angry.',
    body:
      'Listening is a form of kindness. When we listen carefully, we show others that they matter. Today, practise listening without interrupting — at home, in class and with your friends. Ask a question, then wait for the whole answer before you speak.',
    reflection: 'Who is one person you can listen to more carefully today?',
    prayer: 'Lord, help me to be quick to listen and slow to speak. Teach me to value the people around me. Amen.',
    division: 'ALL',
  },
  {
    id: 'dev-2',
    date: dateOffset(-1),
    title: 'The strength of gentleness',
    verseRef: 'Proverbs 15:1',
    verse: 'A gentle answer turns away wrath, but a harsh word stirs up anger.',
    body:
      'Gentleness is not weakness. It takes strength to pause, breathe and choose a kind word when we feel upset. Think about a recent disagreement. What gentle words could have changed the conversation?',
    reflection: 'What will you do differently the next time you feel angry?',
    prayer: 'Father, give me a gentle spirit and the wisdom to choose my words carefully. Amen.',
    division: 'ALL',
  },
  {
    id: 'dev-3',
    date: dateOffset(-2),
    title: 'Doing good quietly',
    verseRef: 'Matthew 6:3–4',
    verse: 'But when you give to the needy, do not let your left hand know what your right hand is doing.',
    body:
      'Some of the best kindness is unseen. A quiet act of service — tidying a classroom, encouraging a friend, sharing a snack — can reflect a generous heart. You do not need applause to do the right thing.',
    reflection: 'What quiet act of kindness can you do this week?',
    prayer: 'Lord, help me to serve others without seeking praise. Amen.',
    division: 'ALL',
  },
];

const seedCharacterChallenges: CharacterChallenge[] = [
  {
    id: 'char-1',
    title: 'The 7-day kindness challenge',
    description:
      'Perform one intentional act of kindness each day for seven days. At the end of the week, describe what you did and what you learned.',
    weekLabel: 'Week 6',
    dueDate: dateOffset(5),
    points: 15,
    division: 'ALL',
  },
  {
    id: 'char-2',
    title: 'Honesty in small things',
    description:
      'Practise honesty for one week — return anything you find, speak truthfully, and admit mistakes quickly. Write a short reflection on how it felt.',
    weekLabel: 'Week 6',
    dueDate: dateOffset(6),
    points: 10,
    division: 'HIGH_SCHOOL',
  },
  {
    id: 'char-3',
    title: 'A helping hand at home',
    description: 'Choose one household task to do each day without being asked. Write down how your family responded.',
    weekLabel: 'Week 6',
    dueDate: dateOffset(7),
    points: 10,
    division: 'NURSERY_PRIMARY',
  },
];

const seedCharacterEntries: CharacterEntry[] = [
  {
    id: 'ce-1',
    challengeId: 'char-1',
    studentId: 'kok-1002',
    response:
      'On Monday I helped a junior student carry her books. On Tuesday I shared my lunch with a classmate who forgot his. I learned that small actions make me feel happier too.',
    submittedAt: dateOffset(-2),
  },
];

const seedCharacterNominations: CharacterNomination[] = [
  {
    id: 'cn-1',
    studentId: 'kok-1002',
    teacher: 'Mrs. Ifeoma Nnaji',
    note: 'Chidera quietly helped a new student settle into the science class and checked on him at break time.',
    points: 10,
    date: dateOffset(-3),
  },
  {
    id: 'cn-2',
    studentId: 'kok-1008',
    teacher: 'Mr. Femi Ojo',
    note: 'Khalid returned a lost pencil case and encouraged a classmate who was struggling with fractions.',
    points: 10,
    date: dateOffset(-2),
  },
];

const seedEngagementSettings: EngagementSettings = {
  assignments: 'Daily — published by subject teachers before 4:00 PM',
  weeklyQuiz: 'Every Friday after school — 4:00 PM to 6:00 PM',
  readingClub: 'Weekends and school holidays',
  tutor: 'Available throughout the week, with child-safety controls',
  competitions: 'Once every term — announced at the start of term',
  kingdomBuilders: 'Weekly devotionals and character challenges',
};

const seedEnquiries: Enquiry[] = [
  {
    id: 'enq-1',
    name: 'Mrs. Titilayo Ajayi',
    email: 'titilayo.ajayi@example.com',
    phone: '+234 802 777 1212',
    subject: 'Admission enquiry — Primary 2',
    message:
      'Good day. We are relocating to Lagos and would like to know if there are spaces in Primary 2 for the coming term. Thank you.',
    createdAt: '2026-12-05',
    read: false,
  },
];

/** Pristine demo dataset. Used to seed Supabase once and to reset the browser
 *  after sign-out so one account's data never leaks into the next session. */
export const seedPaymentApprovals: PaymentApproval[] = [];

export const SEED_COLLECTIONS = {
  students: seedStudents,
  applications: seedApplications,
  payments: seedPayments,
  paymentApprovals: seedPaymentApprovals,
  announcements: seedAnnouncements,
  resources: seedResources,
  results: seedResults,
  attendance: seedAttendance,
  enquiries: seedEnquiries,
  materials: seedMaterials,
  timetable: seedTimetable,
  assignments: seedAssignments,
  submissions: seedSubmissions,
  quizzes: seedQuizzes,
  quizAttempts: seedQuizAttempts,
  cbtTests: seedCbtTests,
  cbtAttempts: seedCbtAttempts,
  readingResources: seedReadingResources,
  readingSubmissions: seedReadingSubmissions,
  pointEntries: seedPointEntries,
  badges: seedBadges,
  studentBadges: seedStudentBadges,
  rewards: seedRewards,
  redemptions: seedRedemptions,
  competitions: seedCompetitions,
  competitionScores: seedCompetitionScores,
  devotionals: seedDevotionals,
  characterChallenges: seedCharacterChallenges,
  characterEntries: seedCharacterEntries,
  characterNominations: seedCharacterNominations,
  feeCategories: seedFeeCategories,
} as const;

export const seedPaymentPublicConfig: PaymentPublicConfig = {
  provider: 'paystack',
  mode: 'test',
  testPublicKey: '',
  livePublicKey: '',
  enabled: false,
};

export const seedPlatformSettings: PlatformSettings = {
  currentSession: '2026/2027',
  currentTerm: 'First Term',
  sessionHistory: [{ session: '2026/2027', term: 'First Term' }],
};

export const seedPeople: PortalPerson[] = [
  { id: 'usr-admin', name: 'Dr. (Mrs.) Elizabeth Ogunleye', email: 'admin@kingofkings.sch.ng', role: 'ADMIN', division: 'ALL', title: 'Proprietress / Administrator', salutation: 'Dr. (Mrs.)', active: true },
  { id: 'usr-admin-primary', name: 'Mrs. Grace Adeyemi', email: 'primaryadmin@kingofkings.sch.ng', role: 'ADMIN_PRIMARY', division: 'NURSERY_PRIMARY', title: 'Head, Nursery & Primary', salutation: 'Mrs.', active: true },
  { id: 'usr-admin-secondary', name: 'Mr. Samuel Okonkwo', email: 'secondaryadmin@kingofkings.sch.ng', role: 'ADMIN_SECONDARY', division: 'HIGH_SCHOOL', title: 'Principal, High School', salutation: 'Mr.', active: true },
  { id: 'usr-teacher-pri-1', name: 'Mrs. Adaeze Nwosu', email: 'teacher@kingofkings.sch.ng', role: 'TEACHER', division: 'HIGH_SCHOOL', title: 'Class Teacher, JSS 2', salutation: 'Mrs.', active: true },
  { id: 'usr-teacher-pri-2', name: 'Mrs. Folake Adebayo', email: 'primaryteacher1@kingofkings.sch.ng', role: 'TEACHER', division: 'NURSERY_PRIMARY', title: 'Class Teacher, Primary 3', salutation: 'Mrs.', active: true },
  { id: 'usr-teacher-pri-3', name: 'Mr. Tunde Bakare', email: 'primaryteacher2@kingofkings.sch.ng', role: 'TEACHER', division: 'NURSERY_PRIMARY', title: 'Class Teacher, Primary 5', salutation: 'Mr.', active: true },
  { id: 'usr-teacher-sec-2', name: 'Mr. Emeka Obi', email: 'secondaryteacher2@kingofkings.sch.ng', role: 'TEACHER', division: 'HIGH_SCHOOL', title: 'Subject Teacher', salutation: 'Mr.', active: true },
  { id: 'usr-teacher-sec-3', name: 'Ms. Blessing Eze', email: 'secondaryteacher3@kingofkings.sch.ng', role: 'TEACHER', division: 'HIGH_SCHOOL', title: 'Subject Teacher', salutation: 'Ms.', active: true },
  { id: 'usr-registrar', name: 'Mr. Tunde Bakare', email: 'registrar@kingofkings.sch.ng', role: 'REGISTRAR', division: 'ALL', title: 'Admissions & Records', salutation: 'Mr.', active: true },
  { id: 'usr-accountant', name: 'Mrs. Funke Adebayo', email: 'accountant@kingofkings.sch.ng', role: 'ACCOUNTANT', division: 'ALL', title: 'Bursar / Accounts', salutation: 'Mrs.', active: true },
  { id: 'usr-accountant-pri', name: 'Mr. Kunle Afolabi', email: 'accountant.primary@kingofkings.sch.ng', role: 'ACCOUNTANT', division: 'NURSERY_PRIMARY', title: 'Bursar, Nursery & Primary', salutation: 'Mr.', active: true },
  { id: 'usr-accountant-sec', name: 'Mrs. Ngozi Emenike', email: 'accountant.secondary@kingofkings.sch.ng', role: 'ACCOUNTANT', division: 'HIGH_SCHOOL', title: 'Bursar, High School', salutation: 'Mrs.', active: true },
  { id: 'usr-librarian', name: 'Mrs. Bisi Olatunji', email: 'librarian@kingofkings.sch.ng', role: 'LIBRARIAN', division: 'ALL', title: 'Librarian', salutation: 'Mrs.', active: true },
  { id: 'usr-parent', name: 'Mrs. Folake Adeyemi', email: 'parent@kingofkings.sch.ng', role: 'PARENT', division: 'ALL', title: 'Parent / Guardian', salutation: 'Mrs.', linkedStudentIds: ['kok-1002', 'kok-1008'], active: true },
  { id: 'usr-student', name: 'Chiamaka Adeyemi', email: 'student@kingofkings.sch.ng', role: 'STUDENT', division: 'HIGH_SCHOOL', title: 'Student, SSS 2', linkedStudentIds: ['kok-1002'], active: true },
];
const seedTeacherAssignments: TeacherAssignment[] = [
  { userId: 'usr-primary-teacher1', className: 'Primary 3', classNames: ['Primary 3'], subjects: [] },
  { userId: 'usr-primary-teacher2', className: 'Primary 4', classNames: ['Primary 4'], subjects: [] },
  { userId: 'usr-secondary-teacher1', classNames: ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'], subjects: ['Mathematics'] },
  { userId: 'usr-secondary-teacher2', classNames: ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'], subjects: ['English Language'] },
  { userId: 'usr-teacher', classNames: ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'], subjects: ['Basic Science', 'Biology', 'Physics', 'Chemistry', 'Computer Science'] },
];

export const SEED_SETTINGS = {
  pointsConfig: seedPointsConfig,
  engagementSettings: seedEngagementSettings,
  paymentPublicConfig: seedPaymentPublicConfig,
  platformSettings: seedPlatformSettings,
  teacherAssignments: seedTeacherAssignments,
  people: seedPeople,
};

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      students: seedStudents,
      applications: seedApplications,
      payments: seedPayments,
      paymentApprovals: seedPaymentApprovals,
      announcements: seedAnnouncements,
      feeCategories: seedFeeCategories,
      resources: seedResources,
      results: seedResults,
      attendance: seedAttendance,
      materials: seedMaterials,
      timetable: seedTimetable,
      assignments: seedAssignments,
      submissions: seedSubmissions,
      quizzes: seedQuizzes,
      quizAttempts: seedQuizAttempts,
      cbtTests: seedCbtTests,
      cbtAttempts: seedCbtAttempts,
      readingResources: seedReadingResources,
      readingSubmissions: seedReadingSubmissions,
      pointEntries: seedPointEntries,
      badges: seedBadges,
      studentBadges: seedStudentBadges,
      rewards: seedRewards,
      redemptions: seedRedemptions,
      pointsConfig: seedPointsConfig,
      competitions: seedCompetitions,
      competitionScores: seedCompetitionScores,
      devotionals: seedDevotionals,
      characterChallenges: seedCharacterChallenges,
      characterEntries: seedCharacterEntries,
      characterNominations: seedCharacterNominations,
      engagementSettings: seedEngagementSettings,
      teacherAssignments: seedTeacherAssignments,
      people: JSON.parse(JSON.stringify(seedPeople)) as PortalPerson[],
      paymentPublicConfig: seedPaymentPublicConfig,
      platformSettings: seedPlatformSettings,
      staffSignatures: {},
      setStaffSignature: () => {},
      setTeacherAssignments: (items) => set({ teacherAssignments: items }),
      upsertTeacherAssignment: (item) =>
        set({
          teacherAssignments: (() => {
            const rest = get().teacherAssignments.filter((t) => t.userId !== item.userId);
            return [...rest, item];
          })(),
        }),
      upsertPerson: (data) => {
        const list = get().people;
        const idx = list.findIndex((p) => p.id === data.id || p.email.toLowerCase() === data.email.toLowerCase());
        if (idx === -1) { set({ people: [data, ...list] }); return; }
        const next = [...list];
        next[idx] = { ...next[idx], ...data };
        set({ people: next });
      },
      removePerson: (id) => set({ people: get().people.filter((p) => p.id !== id) }),
      setPaymentPublicConfig: (config) => set({ paymentPublicConfig: config }),
      enquiries: seedEnquiries,
      submitApplication: (data) => {
        const reference =
          data.reference ?? `KOK-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
        const application: AdmissionApplication = {
          ...data,
          id: `app-${Date.now()}`,
          reference,
          status: 'Pending',
          submittedAt: new Date().toISOString().slice(0, 10),
        };
        set({ applications: [application, ...get().applications] });
        return reference;
      },
      submitEnquiry: (data) => {
        const enquiry: Enquiry = {
          ...data,
          id: `enq-${Date.now()}`,
          createdAt: new Date().toISOString().slice(0, 10),
          read: false,
        };
        set({ enquiries: [enquiry, ...get().enquiries] });
      },
      setApplicationStatus: (id, status) =>
        set({
          applications: get().applications.map((a) => (a.id === id ? { ...a, status } : a)),
        }),
      addStudent: (data) => {
        const existing = get().students;
        const usedIds = new Set(existing.map((s) => s.id));
        const usedAdmissions = new Set(existing.map((s) => s.admissionNo));
        const year = new Date().getFullYear();
        let sequence = nextAdmissionSequence(existing, year);
        let admissionNo = '';
        do {
          admissionNo = formatAdmissionNo(year, sequence);
          sequence += 1;
        } while (usedAdmissions.has(admissionNo));
        const student: Student = {
          ...data,
          id: makeStudentId(usedIds),
          admissionNo,
          feesPaid: 0,
          enrolledAt: new Date().toISOString().slice(0, 10),
        };
        set({ students: [student, ...existing] });
      },
      addStudents: (rows) => {
        if (rows.length === 0) return;
        const existing = get().students;
        const usedIds = new Set(existing.map((s) => s.id));
        const usedAdmissions = new Set(existing.map((s) => s.admissionNo));
        const year = new Date().getFullYear();
        const enrolledAt = new Date().toISOString().slice(0, 10);
        let sequence = nextAdmissionSequence(existing, year);
        const added: Student[] = rows.map((data) => {
          // Ids must not depend on how many rows this signed-in user can see:
          // division staff cannot see the other division, and reusing a hidden
          // row's id makes the Supabase upsert fail RLS as an update.
          const id = makeStudentId(usedIds);
          usedIds.add(id);
          let admissionNo = '';
          do {
            admissionNo = formatAdmissionNo(year, sequence);
            sequence += 1;
          } while (usedAdmissions.has(admissionNo));
          usedAdmissions.add(admissionNo);
          return { ...data, id, admissionNo, feesPaid: 0, enrolledAt };
        });
        set({ students: [...added, ...existing] });
      },
      updateStudent: (id, data) => set({ students: get().students.map((s) => (s.id === id ? { ...s, ...data } : s)) }),
      removeStudent: (id) => set({ students: get().students.filter((s) => s.id !== id) }),
      recordPayment: ({ studentId, amount, method, term, reference, categoryId, categoryName, evidenceName, evidencePath, evidenceMime, evidenceSize, terminalId, recordedBy }: {
        studentId: string;
        amount: number;
        method: Payment['method'];
        term: string;
        reference?: string;
        categoryId?: string;
        categoryName?: string;
        evidenceName?: string;
        evidencePath?: string;
        evidenceMime?: string;
        evidenceSize?: number;
        terminalId?: string;
        recordedBy?: string;
      }) => {
        const student = get().students.find((s) => s.id === studentId);
        if (!student) return;
        const ref =
          (reference ?? '').trim() ||
          `${method.slice(0, 3).toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
        if (get().payments.some((payment) => payment.reference === ref || payment.id === ref)) return;
        const payment: Payment = {
          id: ref.startsWith('pay-') ? ref : `pay-${Date.now()}`,
          studentId,
          studentName: `${student.firstName} ${student.surname}`,
          amount,
          method,
          reference: ref,
          term,
          date: new Date().toISOString().slice(0, 10),
          categoryId,
          categoryName,
          evidenceName,
          evidencePath,
          evidenceMime,
          evidenceSize,
          terminalId,
          recordedAt: new Date().toISOString(),
          recordedBy,
        };
        const nextPayments = [payment, ...get().payments];
        // Add this payment to the student's running total. Keep any opening
        // balance that is not in the ledger, but never let a stale local figure
        // overwrite payments that already exist in the ledger (that would make
        // the balance disagree with the recorded receipts).
        const previousPaid = Number.isFinite(student.feesPaid) ? student.feesPaid : 0;
        const ledgerPaid = get()
          .payments.filter((p) => p.studentId === studentId)
          .reduce((sum, p) => sum + Math.max(0, Number(p.amount) || 0), 0);
        const nextPaid = Math.max(previousPaid, ledgerPaid) + Math.max(0, amount);
        set({
          payments: nextPayments,
          students: get().students.map((s) => (s.id === studentId ? { ...s, feesPaid: nextPaid } : s)),
        });
      },
      submitPaymentApproval: ({
        studentId,
        amount,
        method,
        term,
        reference,
        note,
        evidenceName,
        evidencePath,
        evidenceMime,
        evidenceSize,
        submittedBy,
        submittedByEmail,
        submittedByRole,
      }) => {
        const student = get().students.find((s) => s.id === studentId);
        if (!student) return null;
        const stamp = Date.now().toString(36).toUpperCase();
        const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
        const ref = (reference ?? '').trim() || `KOK-REQ-${stamp}-${rand}`;
        const approval: PaymentApproval = {
          id: `pa-${Date.now()}-${rand}`,
          reference: ref,
          studentId: student.id,
          studentName: `${student.firstName} ${student.surname}`,
          className: student.className,
          division: student.division,
          amount,
          method,
          term,
          note,
          evidenceName,
          evidencePath,
          evidenceMime,
          evidenceSize,
          status: 'Pending',
          submittedBy,
          submittedByEmail,
          submittedByRole,
          submittedAt: new Date().toISOString(),
        };
        set({ paymentApprovals: [approval, ...get().paymentApprovals] });
        return approval;
      },
      approvePaymentApproval: (id, signer) => {
        const approval = get().paymentApprovals.find((a) => a.id === id);
        if (!approval) return { ok: false, error: 'Payment request not found.' };
        if (approval.status !== 'Pending') {
          return { ok: false, error: 'This payment request has already been reviewed.' };
        }
        const student = get().students.find((s) => s.id === approval.studentId);
        if (!student) return { ok: false, error: 'The student record could not be found.' };
        const role = signer.role;
        const approverRoles: Role[] = [
          'ACCOUNTANT',
          'SUPER_ADMIN',
          'ADMIN',
          'ADMIN_PRIMARY',
          'ADMIN_SECONDARY',
          'REGISTRAR',
        ];
        if (!approverRoles.includes(role)) {
          return { ok: false, error: 'Only authorised staff can approve payment requests.' };
        }
        const divisionScoped = signer.division && signer.division !== 'ALL';
        if (divisionScoped && signer.division !== student.division) {
          return { ok: false, error: 'This payment request belongs to another division.' };
        }
        if (
          get().payments.some(
            (p) => p.reference === approval.reference || p.id === approval.reference || p.id === approval.id,
          )
        ) {
          return { ok: false, error: 'A payment with this reference is already in the ledger.' };
        }

        // One approval from any authorised account is final. The ledger row and
        // the pupil's updated feesPaid are written atomically by the database
        // trigger (finalize_payment_approval) in the same transaction as this
        // approval update, then loaded fresh by refreshData.
        const now = new Date().toISOString();
        const approved: PaymentApproval = {
          ...approval,
          status: 'Approved',
          approvedAt: now,
          approvedBy: signer.name,
          approvedByEmail: signer.email,
          approvedByRole: role,
          paymentReference: approval.reference,
          reviewedAt: now,
          reviewedBy: signer.name,
        };
        set({ paymentApprovals: get().paymentApprovals.map((a) => (a.id === id ? approved : a)) });
        return { ok: true, completed: true, approval: approved };
      },
      rejectPaymentApproval: (id, reviewer, reason) => {
        const approval = get().paymentApprovals.find((a) => a.id === id);
        if (!approval) return { ok: false, error: 'Payment request not found.' };
        if (approval.status !== 'Pending') {
          return { ok: false, error: 'This payment request has already been reviewed.' };
        }
        const role = reviewer.role;
        const eligible: Role[] = [
          'SUPER_ADMIN',
          'ADMIN',
          'ADMIN_PRIMARY',
          'ADMIN_SECONDARY',
          'REGISTRAR',
          'ACCOUNTANT',
        ];
        if (!eligible.includes(role)) {
          return { ok: false, error: 'You are not allowed to review payment requests.' };
        }
        if (reviewer.division && reviewer.division !== 'ALL' && reviewer.division !== approval.division) {
          return { ok: false, error: 'This payment request belongs to another division.' };
        }
        const now = new Date().toISOString();
        const rejected: PaymentApproval = {
          ...approval,
          status: 'Rejected',
          rejectedAt: now,
          rejectedBy: reviewer.name,
          rejectedByEmail: reviewer.email,
          rejectedByRole: role,
          rejectionReason: reason?.trim() || undefined,
          reviewedAt: now,
          reviewedBy: reviewer.name,
        };
        set({ paymentApprovals: get().paymentApprovals.map((a) => (a.id === id ? rejected : a)) });
        return { ok: true, approval: rejected };
      },
      addAnnouncement: (data) => {
        const announcement: Announcement = {
          ...data,
          id: `ann-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
        };
        set({ announcements: [announcement, ...get().announcements] });
      },
      removeAnnouncement: (id) =>
        set({ announcements: get().announcements.filter((a) => a.id !== id) }),
      addFeeCategory: (data) => {
        const category: FeeCategory = {
          ...data,
          id: `fc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        };
        // A newly published category is billed to every student it applies to.
        const { students, changed } = applyCategoryDelta(get().students, null, category);
        set({ feeCategories: [category, ...get().feeCategories], students });
        return changed;
      },
      updateFeeCategory: (id, data) => {
        const current = get().feeCategories.find((category) => category.id === id);
        if (!current) return 0;
        const updated: FeeCategory = { ...current, ...data };
        // Move every affected student's bill by the difference, so an increase
        // or decrease in tuition/exam/library/etc. lands on their balance.
        const { students, changed } = applyCategoryDelta(get().students, current, updated);
        set({
          feeCategories: get().feeCategories.map((category) => (category.id === id ? updated : category)),
          students,
        });
        return changed;
      },
      removeFeeCategory: (id) => {
        const current = get().feeCategories.find((category) => category.id === id);
        if (!current) return 0;
        // Removing a category reverses the amount it had added to each bill.
        const { students, changed } = applyCategoryDelta(get().students, current, null);
        set({
          feeCategories: get().feeCategories.filter((category) => category.id !== id),
          students,
        });
        return changed;
      },
      recalculateStudentFees: () => {
        const categories = get().feeCategories;
        let changed = 0;
        const students = get().students.map((student) => {
          const total = feeScheduleTotal(categories, student);
          if (total === student.feesTotal) return student;
          changed += 1;
          return { ...student, feesTotal: total };
        });
        set({ students });
        return changed;
      },
      addResource: (data) => {
        const resource: LibraryResource = { ...data, id: `res-${Date.now()}` };
        set({ resources: [resource, ...get().resources] });
      },
      removeResource: (id) => set({ resources: get().resources.filter((r) => r.id !== id) }),
      borrowResource: (id) => {
        const resource = get().resources.find((r) => r.id === id);
        if (!resource || resource.available <= 0) return false;
        set({
          resources: get().resources.map((r) =>
            r.id === id ? { ...r, available: Math.max(0, r.available - 1) } : r,
          ),
        });
        return true;
      },
      recordAttendance: (studentId, status) => {
        const existing = get().attendance.find((a) => a.studentId === studentId);
        if (!existing) {
          set({
            attendance: [
              ...get().attendance,
              {
                studentId,
                present: status === 'present' ? 1 : 0,
                absent: status === 'absent' ? 1 : 0,
                late: status === 'late' ? 1 : 0,
                total: 1,
              },
            ],
          });
          return;
        }
        set({
          attendance: get().attendance.map((a) =>
            a.studentId === studentId
              ? {
                  ...a,
                  present: a.present + (status === 'present' ? 1 : 0),
                  absent: a.absent + (status === 'absent' ? 1 : 0),
                  late: a.late + (status === 'late' ? 1 : 0),
                  total: a.total + 1,
                }
              : a,
          ),
        });
      },
      addMaterial: (data) => {
        const material: LearningMaterial = {
          ...data,
          id: `mat-${Date.now()}`,
          createdAt: new Date().toISOString().slice(0, 10),
        };
        set({ materials: [material, ...get().materials] });
      },
      removeMaterial: (id) =>
        set({ materials: get().materials.filter((m) => m.id !== id) }),
      upsertTermResult: ({ studentId, session, term, className, subjects, published }) => {
        const existing = get().results.find(
          (r) => r.studentId === studentId && r.session === session && r.term === term,
        );
        const cleanSubjects = subjects
          .filter((s) => s.subject.trim())
          .map((s) => ({
            subject: s.subject.trim(),
            ca1: Math.max(0, Math.min(10, Number(s.ca1 ?? 0))),
            ca2: Math.max(0, Math.min(10, Number(s.ca2 ?? 0))),
            ca3: Math.max(0, Math.min(10, Number(s.ca3 ?? 0))),
            exam: Math.max(0, Math.min(70, Number(s.exam ?? 0))),
          }));
        if (existing) {
          set({
            results: get().results.map((r) =>
              r.id === existing.id
                ? {
                    ...r,
                    className,
                    subjects: cleanSubjects,
                    publishedAt: published ? (r.publishedAt ?? new Date().toISOString()) : undefined,
                  }
                : r,
            ),
          });
          return;
        }
        const result: TermResult = {
          id: `result-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          studentId,
          session,
          term,
          className,
          subjects: cleanSubjects,
          publishedAt: published ? new Date().toISOString() : undefined,
        };
        set({ results: [...get().results, result] });
      },
      addTimetableSlot: (data) =>
        set({ timetable: [...get().timetable, { ...data, id: `tt-${Date.now()}` }] }),
      removeTimetableSlot: (id) =>
        set({ timetable: get().timetable.filter((slot) => slot.id !== id) }),
      addAssignment: (data) => {
        const assignment: Assignment = {
          ...data,
          id: `asg-${Date.now()}`,
          publishedAt: dateOffset(0),
        };
        set({ assignments: [assignment, ...get().assignments] });
      },
      removeAssignment: (id) =>
        set({ assignments: get().assignments.filter((a) => a.id !== id) }),
      submitAssignment: ({ assignmentId, studentId, answers, fileName }) => {
        const existing = get().submissions.find(
          (s) => s.assignmentId === assignmentId && s.studentId === studentId,
        );
        if (existing) return null;
        const assignment = get().assignments.find((a) => a.id === assignmentId);
        if (!assignment) return null;
        const submission: AssignmentSubmission = {
          id: `sub-${Date.now()}`,
          assignmentId,
          studentId,
          submittedAt: new Date().toISOString(),
          answers,
          fileName,
        };
        const pointEntry: PointEntry = {
          id: `pt-${Date.now()}`,
          studentId,
          points: get().pointsConfig.assignment || assignment.points,
          reason: `Completed assignment: ${assignment.title}`,
          category: 'Assignment',
          date: dateOffset(0),
        };
        set({
          submissions: [submission, ...get().submissions],
          pointEntries: [pointEntry, ...get().pointEntries],
        });
        return submission;
      },
      gradeSubmission: (id, score, feedback) =>
        set({
          submissions: get().submissions.map((s) =>
            s.id === id
              ? { ...s, score, feedback, gradedAt: new Date().toISOString() }
              : s,
          ),
        }),
      addQuiz: (data) => {
        const quiz: WeeklyQuiz = { ...data, id: `quiz-${Date.now()}` };
        set({ quizzes: [quiz, ...get().quizzes] });
      },
      removeQuiz: (id) => set({ quizzes: get().quizzes.filter((q) => q.id !== id) }),
      submitQuizAttempt: ({ quizId, studentId, answers, startedAt, timeSpentSeconds }) => {
        const quiz = get().quizzes.find((q) => q.id === quizId);
        if (!quiz) return null;
        const existing = get().quizAttempts.find(
          (a) => a.quizId === quizId && a.studentId === studentId,
        );
        if (existing) return null;
        const { score, total } = autoScore(quiz.questions, answers);
        const attempt: QuizAttempt = {
          id: `qa-${Date.now()}`,
          quizId,
          studentId,
          startedAt,
          submittedAt: new Date().toISOString(),
          timeSpentSeconds,
          answers,
          score,
          total,
        };
        const perfect = total > 0 && score === total;
        const pointEntry: PointEntry | null = perfect
          ? {
              id: `pt-${Date.now()}`,
              studentId,
              points: get().pointsConfig.perfectQuiz,
              reason: `Scored 100% in ${quiz.title}`,
              category: 'Quiz',
              date: dateOffset(0),
            }
          : null;
        set({
          quizAttempts: [attempt, ...get().quizAttempts],
          pointEntries: pointEntry ? [pointEntry, ...get().pointEntries] : get().pointEntries,
        });
        return attempt;
      },
      addCbtTest: (data) => {
        const test: CbtTest = {
          ...data,
          id: `cbt-${Date.now()}`,
          createdAt: new Date().toISOString(),
        };
        set({ cbtTests: [test, ...get().cbtTests] });
      },
      updateCbtTest: (id, data) =>
        set({
          cbtTests: get().cbtTests.map((t) => (t.id === id ? { ...t, ...data } : t)),
        }),
      removeCbtTest: (id) => set({ cbtTests: get().cbtTests.filter((t) => t.id !== id) }),
      submitCbtAttempt: ({ testId, studentId, answers, startedAt, timeSpentSeconds }) => {
        const test = get().cbtTests.find((t) => t.id === testId);
        if (!test) return null;
        const prior = get().cbtAttempts.filter(
          (a) => a.testId === testId && a.studentId === studentId,
        );
        if (prior.length >= Math.max(1, test.attemptsAllowed)) return null;
        const { score, total } = autoScore(test.questions, answers);
        const attempt: CbtAttempt = {
          id: `cba-${Date.now()}`,
          testId,
          studentId,
          startedAt,
          submittedAt: new Date().toISOString(),
          timeSpentSeconds,
          answers,
          score,
          total,
        };
        const perfect = total > 0 && score === total;
        const pointEntry: PointEntry | null = perfect
          ? {
              id: `pt-${Date.now()}`,
              studentId,
              points: get().pointsConfig.perfectQuiz,
              reason: `Scored 100% in CBT: ${test.title}`,
              category: 'Quiz',
              date: dateOffset(0),
            }
          : null;
        set({
          cbtAttempts: [attempt, ...get().cbtAttempts],
          pointEntries: pointEntry ? [pointEntry, ...get().pointEntries] : get().pointEntries,
        });
        return attempt;
      },
      addReadingResource: (data) => {
        const resource: ReadingResource = { ...data, id: `read-${Date.now()}` };
        set({ readingResources: [resource, ...get().readingResources] });
      },
      removeReadingResource: (id) =>
        set({ readingResources: get().readingResources.filter((r) => r.id !== id) }),
      submitReadingChallenge: ({ resourceId, studentId, answers }) => {
        const resource = get().readingResources.find((r) => r.id === resourceId);
        if (!resource) return null;
        const existing = get().readingSubmissions.find(
          (s) => s.resourceId === resourceId && s.studentId === studentId,
        );
        if (existing) return null;
        const { score, total } = autoScore(resource.questions, answers);
        const submission: ReadingSubmission = {
          id: `rs-${Date.now()}`,
          resourceId,
          studentId,
          submittedAt: new Date().toISOString(),
          answers,
          score,
          total,
        };
        const pointEntry: PointEntry = {
          id: `pt-${Date.now()}`,
          studentId,
          points: get().pointsConfig.readingChallenge || resource.points,
          reason: `Completed reading challenge: ${resource.title}`,
          category: 'Reading',
          date: dateOffset(0),
        };
        set({
          readingSubmissions: [submission, ...get().readingSubmissions],
          pointEntries: [pointEntry, ...get().pointEntries],
        });
        return submission;
      },
      awardPoints: (studentId, points, reason, category = 'Admin') => {
        const entry: PointEntry = {
          id: `pt-${Date.now()}`,
          studentId,
          points,
          reason,
          category,
          date: dateOffset(0),
        };
        set({ pointEntries: [entry, ...get().pointEntries] });
      },
      awardBadge: (studentId, badgeId, note) => {
        const exists = get().studentBadges.some(
          (b) => b.studentId === studentId && b.badgeId === badgeId,
        );
        if (exists) return false;
        const badge: StudentBadge = {
          id: `sb-${Date.now()}`,
          studentId,
          badgeId,
          date: dateOffset(0),
          note,
        };
        set({ studentBadges: [badge, ...get().studentBadges] });
        return true;
      },
      redeemReward: (studentId, rewardId) => {
        const reward = get().rewards.find((r) => r.id === rewardId);
        if (!reward || reward.stock <= 0) return false;
        const earned = get()
          .pointEntries.filter((p) => p.studentId === studentId)
          .reduce((n, p) => n + p.points, 0);
        const spent = get()
          .redemptions.filter((r) => r.studentId === studentId)
          .reduce((n, r) => n + r.cost, 0);
        if (earned - spent < reward.cost) return false;
        const redemption: RewardRedemption = {
          id: `red-${Date.now()}`,
          studentId,
          rewardId,
          cost: reward.cost,
          date: dateOffset(0),
          status: 'Pending',
        };
        set({
          redemptions: [redemption, ...get().redemptions],
          rewards: get().rewards.map((r) =>
            r.id === rewardId ? { ...r, stock: Math.max(0, r.stock - 1) } : r,
          ),
        });
        return true;
      },
      fulfillRedemption: (id) =>
        set({
          redemptions: get().redemptions.map((redemption) =>
            redemption.id === id ? { ...redemption, status: 'Fulfilled' } : redemption,
          ),
        }),
      setPointsConfig: (config) => set({ pointsConfig: config }),
      addCompetition: (data) => {
        const competition: Competition = { ...data, id: `comp-${Date.now()}` };
        set({ competitions: [competition, ...get().competitions] });
      },
      recordCompetitionScore: (data) => {
        const score: CompetitionScore = {
          ...data,
          id: `cs-${Date.now()}`,
          recordedAt: dateOffset(0),
        };
        set({ competitionScores: [score, ...get().competitionScores] });
      },
      submitCharacterChallenge: ({ challengeId, studentId, response }) => {
        const existing = get().characterEntries.find(
          (e) => e.challengeId === challengeId && e.studentId === studentId,
        );
        const challenge = get().characterChallenges.find((c) => c.id === challengeId);
        if (existing || !challenge || !response.trim()) return null;
        const entry: CharacterEntry = {
          id: `ce-${Date.now()}`,
          challengeId,
          studentId,
          response,
          submittedAt: new Date().toISOString(),
        };
        set({ characterEntries: [entry, ...get().characterEntries] });
        get().awardPoints(studentId, challenge.points, `Completed character challenge: ${challenge.title}`, 'Conduct');
        return entry;
      },
      nominateCharacter: (data) => {
        const nomination: CharacterNomination = {
          ...data,
          id: `cn-${Date.now()}`,
          date: dateOffset(0),
        };
        set({ characterNominations: [nomination, ...get().characterNominations] });
        get().awardPoints(data.studentId, data.points, `Character recognition: ${data.note}`, 'Conduct');
      },
      addDevotional: (data) => {
        const devotional: Devotional = { ...data, id: `dev-${Date.now()}` };
        set({ devotionals: [devotional, ...get().devotionals] });
      },
      removeDevotional: (id) =>
        set({ devotionals: get().devotionals.filter((devotional) => devotional.id !== id) }),
      addCharacterChallenge: (data) => {
        const challenge: CharacterChallenge = { ...data, id: `char-${Date.now()}` };
        set({ characterChallenges: [challenge, ...get().characterChallenges] });
      },
      removeCharacterChallenge: (id) =>
        set({
          characterChallenges: get().characterChallenges.filter((challenge) => challenge.id !== id),
        }),
      setEngagementSettings: (settings) => set({ engagementSettings: settings }),
      markRead: (id) =>
        set({ enquiries: get().enquiries.map((e) => (e.id === id ? { ...e, read: true } : e)) }),
    }),
    { name: 'kok:portal-data-v1' },
  ),
);

/* ---------------------------------- helpers --------------------------------- */

export const naira = (amount: number) =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(
    amount,
  );

export const divisionName = (d: DivisionKey) =>
  d === 'NURSERY_PRIMARY' ? 'Nursery & Primary' : 'International High School';

export const fullName = (s: { firstName: string; surname: string }) => `${s.firstName} ${s.surname}`;

export function feeBalance(student: Student) {
  return Math.max(0, student.feesTotal - student.feesPaid);
}

export function feeStatus(student: Student): 'Paid' | 'Part paid' | 'Outstanding' {
  if (student.feesPaid >= student.feesTotal) return 'Paid';
  if (student.feesPaid <= 0) return 'Outstanding';
  return 'Part paid';
}

/** A category applies to a student when the division matches (or is shared)
 *  and the optional class target matches. */
function categoryApplies(category: FeeCategory, student: Student) {
  if (category.division && category.division !== student.division) return false;
  const target = (category.className ?? '').trim().toLowerCase();
  if (target && target !== student.className.trim().toLowerCase()) return false;
  return true;
}

/** Total a student should be billed from the published schedule. Optional
 *  boarding is excluded because it only applies to boarders. */
export function feeScheduleTotal(categories: FeeCategory[], student: Student) {
  return categories
    .filter((category) => category.isActive && category.type !== 'boarding' && categoryApplies(category, student))
    .reduce((sum, category) => sum + category.amount, 0);
}

/**
 * Propagate a fee-category change onto student bills.
 *
 * The schedule and the students' `feesTotal` used to be independent, so editing
 * tuition changed nothing for families. This applies only the *difference*
 * (new amount minus old amount) to every student the category covers, which
 * preserves each pupil's individual bill while making increases/decreases take
 * effect across the board.
 */
function applyCategoryDelta(
  students: Student[],
  previous: FeeCategory | null,
  next: FeeCategory | null,
): { students: Student[]; changed: number } {
  if (!previous && !next) return { students, changed: 0 };
  let changed = 0;

  const updated = students.map((student) => {
    let delta = 0;
    if (previous?.isActive && categoryApplies(previous, student)) delta -= previous.amount;
    if (next?.isActive && categoryApplies(next, student)) delta += next.amount;
    if (!delta) return student;
    changed += 1;
    return { ...student, feesTotal: Math.max(0, Math.round(student.feesTotal + delta)) };
  });

  return { students: updated, changed };
}

const normaliseAnswer = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?]+$/g, '');

/** Auto-mark objective questions; written answers are left for teacher review. */
export function autoScore(
  questions: LearningQuestion[],
  answers: Record<string, string>,
): { score: number; total: number; correct: number } {
  let score = 0;
  let total = 0;
  let correct = 0;
  for (const question of questions) {
    total += question.marks;
    const expected = question.answer;
    if (!expected) continue;
    const given = answers[question.id] ?? '';
    if (!given.trim()) continue;
    const a = normaliseAnswer(given);
    const b = normaliseAnswer(expected);
    const numericMatch =
      Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Number(a) === Number(b);
    const alternativeMatch = b.split('|').some((part) => normaliseAnswer(part) === a);
    if (a === b || numericMatch || alternativeMatch) {
      score += question.marks;
      correct += 1;
    }
  }
  return { score, total, correct };
}

export function averageScore(result: TermResult) {
  if (!result.subjects.length) return 0;
  const total = result.subjects.reduce((sum, subject) => sum + subjectTotal(subject), 0);
  return Math.round((total / result.subjects.length) * 10) / 10;
}

export function applicableFeeCategories(categories: FeeCategory[], student: Student): FeeCategory[] {
  return categories.filter((c) => {
    if (!c.isActive) return false;
    if (c.division && c.division !== student.division) return false;
    if (c.className && c.className !== student.className) return false;
    return true;
  });
}

export function resultAccessGate(
  categories: FeeCategory[],
  student: Student,
  totalPaid: number,
): { allowed: boolean; requiredPercent?: number; requiredAmount?: number; totalBilled: number; shortfall: number; gatedCategoryNames: string[] } {
  const applicable = applicableFeeCategories(categories, student);
  const totalBilled = applicable.reduce((sum, c) => sum + c.amount, 0);
  const gated = applicable.filter((c) => c.resultGatePercent != null && c.resultGatePercent > 0);
  if (gated.length === 0) {
    return { allowed: true, totalBilled, shortfall: 0, gatedCategoryNames: [] };
  }
  let totalRequired = 0;
  for (const c of gated) {
    const required = Math.round((c.amount * (c.resultGatePercent ?? 0)) / 100);
    totalRequired += required;
  }
  totalRequired = Math.min(totalRequired, totalBilled);
  const shortfall = Math.max(0, totalRequired - totalPaid);
  return {
    allowed: shortfall <= 0,
    requiredAmount: totalRequired,
    totalBilled,
    shortfall,
    gatedCategoryNames: gated.map((c) => c.name + ' (' + c.resultGatePercent + '%)'),
  };
}

export function getTeacherAssignment(
  assignments: TeacherAssignment[],
  userId: string | undefined,
  legacyId?: string,
) {
  if (!userId && !legacyId) return undefined;
  return assignments.find(
    (a) => a.userId === userId || (Boolean(legacyId) && a.userId === legacyId),
  );
}

export function teacherClassNames(assignment: TeacherAssignment | undefined): string[] {
  if (!assignment) return [];
  const names = [assignment.className, ...(assignment.classNames ?? [])].filter(Boolean) as string[];
  return [...new Set(names)];
}

export function teacherCanManageClass(assignment: TeacherAssignment | undefined, className: string, role?: string) {
  if (!assignment) return true;
  if (role === 'TEACHER' && !teacherClassNames(assignment).length) return true;
  return teacherClassNames(assignment).includes(className);
}

export function teacherSubjects(assignment: TeacherAssignment | undefined): string[] {
  return (assignment?.subjects ?? []).map((s) => s.trim()).filter(Boolean);
}

export function gradeFor(total: number): { grade: string; tone: string } {
  if (total >= 75) return { grade: 'A', tone: 'emerald' };
  if (total >= 65) return { grade: 'B', tone: 'sky' };
  if (total >= 55) return { grade: 'C', tone: 'amber' };
  if (total >= 45) return { grade: 'D', tone: 'orange' };
  if (total >= 40) return { grade: 'E', tone: 'orange' };
  return { grade: 'F', tone: 'rose' };
}

export const isStaffRole = (role: Role | undefined) =>
  role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'REGISTRAR' || role === 'ACCOUNTANT' || role === 'LIBRARIAN' || role === 'TEACHER';

/** True when a user may see data for the given division. */
export function canAccessDivision(division: Division, target: DivisionKey) {
  return division === 'ALL' || division === target;
}
