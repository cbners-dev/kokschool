import type { Role } from '@/store/useAuthStore';

/**
 * Single source of truth for who can see which portal feature.
 *
 * The navigation, the route guards and the dashboard cards all read from this
 * matrix, so a role can never be shown a shortcut that its route would reject.
 * Supabase Row Level Security remains the real enforcement layer; this module
 * only decides what the interface offers.
 */

export const FEATURES = [
  'dashboard',
  'admissions',
  'students',
  'fees',
  'fee-categories',
  'library',
  'lms',
  'timetable',
  'results',
  'attendance',
  'announcements',
  'messages',
  'team',
  'website',
  'profile',
  'assignments',
  'quizzes',
  'achievements',
  'reading',
  'tutor',
  'competitions',
  'kingdom',
  'progress',
  'payment-settings',
] as const;

export type Feature = (typeof FEATURES)[number];

const ADMIN_FEATURES: Feature[] = [...FEATURES.filter((f) => f !== 'payment-settings'), 'fee-categories'];

const REGISTRAR_FEATURES: Feature[] = [
  'dashboard',
  'admissions',
  'students',
  'results',
  'progress',
  'announcements',
  'messages',
  'profile',
  'fee-categories',
];

const ACCOUNTANT_FEATURES: Feature[] = [
  'dashboard',
  'students',
  'fees',
  'fee-categories',
  'announcements',
  'profile',
];

const TEACHER_FEATURES: Feature[] = [
  'dashboard',
  'students',
  'library',
  'lms',
  'timetable',
  'results',
  'attendance',
  'announcements',
  'profile',
  'assignments',
  'quizzes',
  'achievements',
  'reading',
  'competitions',
  'kingdom',
  'progress',
];

const LIBRARIAN_FEATURES: Feature[] = [
  'dashboard',
  'library',
  'announcements',
  'profile',
  'reading',
];

const PARENT_FEATURES: Feature[] = [
  'dashboard',
  'fees',
  'library',
  'lms',
  'timetable',
  'results',
  'attendance',
  'announcements',
  'profile',
  'assignments',
  'quizzes',
  'achievements',
  'reading',
  'tutor',
  'competitions',
  'kingdom',
  'progress',
];

/** Students get the learning experience but fee balances belong to the parent. */
const STUDENT_FEATURES: Feature[] = PARENT_FEATURES.filter((feature) => feature !== 'fees');

const SUPER_ADMIN_FEATURES: Feature[] = [...ADMIN_FEATURES, 'payment-settings'];

export const ROLE_FEATURES: Record<Role, Feature[]> = {
  SUPER_ADMIN: SUPER_ADMIN_FEATURES,
  ADMIN: ADMIN_FEATURES,
  ADMIN_PRIMARY: ADMIN_FEATURES,
  ADMIN_SECONDARY: ADMIN_FEATURES,
  REGISTRAR: REGISTRAR_FEATURES,
  ACCOUNTANT: ACCOUNTANT_FEATURES,
  LIBRARIAN: LIBRARIAN_FEATURES,
  TEACHER: TEACHER_FEATURES,
  PARENT: PARENT_FEATURES,
  STUDENT: STUDENT_FEATURES,
  APPLICANT: ['dashboard', 'profile'],
};

const ROLE_ORDER: Role[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'ADMIN_PRIMARY',
  'ADMIN_SECONDARY',
  'REGISTRAR',
  'ACCOUNTANT',
  'LIBRARIAN',
  'TEACHER',
  'PARENT',
  'STUDENT',
  'APPLICANT',
];

export function canAccessFeature(role: Role | undefined, feature: Feature): boolean {
  if (!role) return false;
  return ROLE_FEATURES[role]?.includes(feature) ?? false;
}

export function rolesFor(feature: Feature): Role[] {
  return ROLE_ORDER.filter((role) => canAccessFeature(role, feature));
}

export function isAdminRole(role: Role | undefined): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'ADMIN_PRIMARY' || role === 'ADMIN_SECONDARY';
}

export function isStaffRole(role: Role | undefined): boolean {
  return Boolean(role) && role !== 'PARENT' && role !== 'STUDENT' && role !== 'APPLICANT';
}

/** Staff capability checks used to show or hide write actions in the UI. */
export function canManage(role: Role | undefined, area: Feature): boolean {
  if (!role) return false;
  if (area === 'payment-settings') return role === 'SUPER_ADMIN';
  if (isAdminRole(role)) return true;
  switch (area) {
    case 'admissions':
    case 'messages':
      return role === 'REGISTRAR';
    case 'fees':
    case 'fee-categories':
      return role === 'ACCOUNTANT';
    case 'students':
      return role === 'REGISTRAR';
    case 'library':
      return role === 'LIBRARIAN';
    case 'reading':
      return role === 'LIBRARIAN' || role === 'TEACHER';
    case 'announcements':
      return role === 'REGISTRAR' || role === 'TEACHER';
    case 'lms':
    case 'timetable':
    case 'results':
    case 'attendance':
    case 'assignments':
    case 'quizzes':
    case 'achievements':
    case 'competitions':
    case 'kingdom':
    case 'progress':
      return role === 'TEACHER';
    case 'website':
    case 'team':
      return false;
    default:
      return false;
  }
}

/** Human-readable staff matrix rendered on the Team & roles page. */
export const STAFF_PERMISSION_ROWS: Array<{
  area: string;
  description: string;
  allowed: Role[];
}> = [
  {
    area: 'Website content',
    description: 'News, events, gallery, testimonials and site details',
    allowed: rolesFor('website'),
  },
  {
    area: 'Admissions pipeline',
    description: 'Applications, assessments and offers',
    allowed: rolesFor('admissions'),
  },
  {
    area: 'Student records',
    description: 'Directory and pupil profiles',
    allowed: rolesFor('students'),
  },
  {
    area: 'Fees & payments',
    description: 'Balances, arrears and receipts',
    allowed: rolesFor('fees'),
  },
  {
    area: 'Results',
    description: 'Continuous assessment and report cards',
    allowed: rolesFor('results'),
  },
  {
    area: 'Attendance',
    description: 'Daily registers and punctuality',
    allowed: rolesFor('attendance'),
  },
  {
    area: 'Learning (LMS)',
    description: 'Notes, videos, assignments and quizzes',
    allowed: rolesFor('lms'),
  },
  {
    area: 'Digital library',
    description: 'Catalogue, loans and reading club',
    allowed: rolesFor('library'),
  },
  {
    area: 'Announcements',
    description: 'School notices and updates',
    allowed: rolesFor('announcements'),
  },
  {
    area: 'Enquiries',
    description: 'Messages from the public website',
    allowed: rolesFor('messages'),
  },
  {
    area: 'Team & roles',
    description: 'Portal users, divisions and permissions',
    allowed: rolesFor('team'),
  },
];

