import type { Role } from '@/store/useAuthStore';
import { FEATURES, type Feature } from '@/lib/plans';

export { FEATURES };
export type { Feature };

/**
 * Single source of truth for who can see which portal feature.
 *
 * The navigation, the route guards and the dashboard cards all read from this
 * matrix, so a role can never be shown a shortcut that its route would reject.
 * School plan entitlements are layered on top via the optional `features`
 * argument (resolved from the school's plan + platform-owner overrides).
 * Supabase Row Level Security remains the real enforcement layer; this module
 * only decides what the interface offers.
 */

const ADMIN_FEATURES: Feature[] = [
  ...FEATURES.filter((f) => f !== 'payment-settings' && f !== 'platform'),
  'fee-categories',
];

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
  'fee-analytics',
  'fee-approvals',
  'id-cards',
];

const ACCOUNTANT_FEATURES: Feature[] = [
  'dashboard',
  'students',
  'fees',
  'fee-approvals',
  'fee-categories',
  'fee-analytics',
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
  'cbt',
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

/**
 * Parents monitor their children's progress and school life; the learning
 * experience itself belongs to students. Teachers post work, parents track
 * results, attendance, fees and schedules without being given learner tools.
 */
const PARENT_FEATURES: Feature[] = [
  'dashboard',
  'fees',
  'timetable',
  'results',
  'attendance',
  'announcements',
  'progress',
  'id-cards',
  'profile',
];

/** Students get the full learning experience and can settle their own fee
 *  balances from the portal's My Fees card (Make Payment button). */
const STUDENT_FEATURES: Feature[] = [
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
  'cbt',
  'achievements',
  'reading',
  'tutor',
  'competitions',
  'kingdom',
  'progress',
  'id-cards',
];

const SUPER_ADMIN_FEATURES: Feature[] = [...ADMIN_FEATURES, 'payment-settings', 'academics'];

/** Software owners operate above every school: platform controls only, never
 *  the schools' internal pupil fee ledger. */
const SOFTWARE_OWNER_FEATURES: Feature[] = ['platform', 'profile'];

export const ROLE_FEATURES: Record<Role, Feature[]> = {
  SUPER_ADMIN: SUPER_ADMIN_FEATURES,
  ADMIN: ADMIN_FEATURES,
  ADMIN_PRIMARY: ADMIN_FEATURES,
  ADMIN_SECONDARY: ADMIN_FEATURES,
  SOFTWARE_OWNER: SOFTWARE_OWNER_FEATURES,
  REGISTRAR: REGISTRAR_FEATURES,
  ACCOUNTANT: ACCOUNTANT_FEATURES,
  LIBRARIAN: LIBRARIAN_FEATURES,
  TEACHER: TEACHER_FEATURES,
  PARENT: PARENT_FEATURES,
  STUDENT: STUDENT_FEATURES,
  APPLICANT: ['dashboard', 'profile'],
};

const ROLE_ORDER: Role[] = [
  'SOFTWARE_OWNER',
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

export function canAccessFeature(
  role: Role | undefined,
  feature: Feature,
  features?: readonly Feature[] | null,
): boolean {
  if (!role) return false;
  const roleAllowed = ROLE_FEATURES[role]?.includes(feature) ?? false;
  if (!roleAllowed) return false;
  // Software owners operate the platform console above every school plan.
  if (role === 'SOFTWARE_OWNER') return true;
  // `null`/`undefined` means entitlements have not been resolved yet (for
  // example an offline demo session); fall back to the role matrix so the
  // portal never flashes or locks itself before the plan is known.
  if (!features) return true;
  return features.includes(feature);
}

export function rolesFor(feature: Feature, features?: readonly Feature[] | null): Role[] {
  return ROLE_ORDER.filter((role) => canAccessFeature(role, feature, features));
}

export function isAdminRole(role: Role | undefined): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'ADMIN_PRIMARY' || role === 'ADMIN_SECONDARY';
}

export function isSoftwareOwner(role: Role | undefined): boolean {
  return role === 'SOFTWARE_OWNER';
}

export function isStaffRole(role: Role | undefined): boolean {
  return Boolean(role) && role !== 'PARENT' && role !== 'STUDENT' && role !== 'APPLICANT';
}

/** Staff capability checks used to show or hide write actions in the UI. */
export function canManage(role: Role | undefined, area: Feature): boolean {
  if (!role) return false;
  if (area === 'platform') return role === 'SOFTWARE_OWNER';
  if (area === 'payment-settings') return role === 'SUPER_ADMIN' || role === 'SOFTWARE_OWNER';
  if (isAdminRole(role)) return true;
  switch (area) {
    case 'admissions':
    case 'messages':
      return role === 'REGISTRAR';
    case 'fees':
    case 'fee-categories':
      return role === 'ACCOUNTANT';
    case 'fee-approvals':
      return role === 'ACCOUNTANT' || role === 'REGISTRAR';
    case 'id-cards':
      return role === 'REGISTRAR';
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
    case 'cbt':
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
    area: 'Fee approvals',
    description: 'Accountant/bursar, school administrator or registrar can approve manual and cash payments — the first approval is final',
    allowed: rolesFor('fee-approvals'),
  },
  {
    area: 'Fee analytics',
    description: 'Collection analysis by category, class, term and method',
    allowed: rolesFor('fee-analytics'),
  },
  {
    area: 'ID cards',
    description: 'Generate and print pupil and staff identity cards',
    allowed: rolesFor('id-cards').filter((role) => role !== 'PARENT' && role !== 'STUDENT'),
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
    area: 'Learning',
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

