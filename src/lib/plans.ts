/**
 * Subscription plans and the school portal features each plan unlocks.
 *
 * This module is the single source of truth for plan tiers, pricing and the
 * feature catalogue. Role permissions stay in `access.ts`; a portal page is
 * visible only when BOTH the signed-in role and the school's effective
 * entitlement (plan + platform-owner overrides) allow it.
 */

export const FEATURES = [
  'dashboard',
  'admissions',
  'students',
  'fees',
  'fee-approvals',
  'fee-categories',
  'fee-analytics',
  'id-cards',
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
  'cbt',
  'achievements',
  'reading',
  'tutor',
  'competitions',
  'kingdom',
  'progress',
  'academics',
  'payment-settings',
  'platform',
  'subscription',
] as const;

export type Feature = (typeof FEATURES)[number];

export const PLAN_ORDER = ['Basic', 'Starter', 'Premium', 'Professional'] as const;
export type PlatformPlan = (typeof PLAN_ORDER)[number];

/** Monthly software fee per school in Naira. */
export const PLAN_PRICES: Record<PlatformPlan, number> = {
  Basic: 45000,
  Starter: 90000,
  Premium: 180000,
  Professional: 300000,
};

export interface PlanDetails {
  name: PlatformPlan;
  price: number;
  summary: string;
  description: string;
}

export const PLAN_DETAILS: Record<PlatformPlan, PlanDetails> = {
  Basic: {
    name: 'Basic',
    price: PLAN_PRICES.Basic,
    summary: 'Core records, admissions and fee collection for small schools.',
    description:
      'Admissions, student records, fees and approvals, attendance, results, timetable, announcements, library and reading.',
  },
  Starter: {
    name: 'Starter',
    price: PLAN_PRICES.Starter,
    summary: 'Adds digital learning, assignments, quizzes and rewards.',
    description:
      'Everything in Basic plus Learning Management, assignments, weekly quizzes, CBT and the points & rewards system.',
  },
  Premium: {
    name: 'Premium',
    price: PLAN_PRICES.Premium,
    summary: 'Full enrichment suite with AI Tutor, competitions, website and team tools.',
    description:
      'Everything in Starter plus the AI Tutor, competitions, Kingdom Builders, website content management and people management.',
  },
  Professional: {
    name: 'Professional',
    price: PLAN_PRICES.Professional,
    summary: 'Complete platform for multi-campus groups with academic and payment configuration.',
    description:
      'Everything in Premium plus academic settings and payment settings for schools that manage their own academic structure and gateway configuration.',
  },
};

/** Features every school always keeps, regardless of plan or overrides. */
export const BASELINE_FEATURES: readonly Feature[] = ['dashboard', 'profile', 'subscription'];

/** Features that belong to the platform owner console and can never be sold
 *  to (or overridden on) a school tenant. */
export const PLATFORM_ONLY_FEATURES: readonly Feature[] = ['platform'];

/** School-facing features that can be enabled/disabled by plan or override. */
export const SCHOOL_FEATURES = FEATURES.filter(
  (feature) => !PLATFORM_ONLY_FEATURES.includes(feature),
);

const BASIC_FEATURES: Feature[] = [
  'dashboard',
  'profile',
  'subscription',
  'admissions',
  'students',
  'fees',
  'fee-categories',
  'fee-approvals',
  'fee-analytics',
  'id-cards',
  'timetable',
  'results',
  'attendance',
  'announcements',
  'messages',
  'library',
  'reading',
  'progress',
];

const STARTER_FEATURES: Feature[] = [
  ...BASIC_FEATURES,
  'lms',
  'assignments',
  'quizzes',
  'cbt',
  'achievements',
];

const PREMIUM_FEATURES: Feature[] = [
  ...STARTER_FEATURES,
  'team',
  'website',
  'tutor',
  'competitions',
  'kingdom',
];

const PROFESSIONAL_FEATURES: Feature[] = [
  ...PREMIUM_FEATURES,
  'academics',
  'payment-settings',
];

export const PLAN_FEATURES: Record<PlatformPlan, readonly Feature[]> = {
  Basic: BASIC_FEATURES,
  Starter: STARTER_FEATURES,
  Premium: PREMIUM_FEATURES,
  Professional: PROFESSIONAL_FEATURES,
};

export interface FeatureMeta {
  label: string;
  description: string;
  group: string;
}

export const FEATURE_META: Record<Feature, FeatureMeta> = {
  dashboard: { label: 'Dashboard', description: 'Role-aware portal home and overview cards', group: 'Core' },
  profile: { label: 'My Profile', description: 'Personal account details and password', group: 'Core' },
  subscription: { label: 'Subscription & Billing', description: 'School subscription status, invoices and payment', group: 'Core' },
  admissions: { label: 'Admissions', description: 'Applications, assessments and offers', group: 'Admissions & Records' },
  students: { label: 'Students', description: 'Student directory and records', group: 'Admissions & Records' },
  'id-cards': { label: 'ID Cards', description: 'Generate and print pupil and staff identity cards', group: 'Admissions & Records' },
  attendance: { label: 'Attendance', description: 'Daily registers and punctuality', group: 'Admissions & Records' },
  results: { label: 'Results', description: 'Continuous assessment and report cards', group: 'Admissions & Records' },
  timetable: { label: 'Timetable', description: 'Weekly class and teaching schedule', group: 'Admissions & Records' },
  fees: { label: 'Fees & Payments', description: 'Balances, arrears, receipts and payment history', group: 'Finance' },
  'fee-categories': { label: 'Fee Categories', description: 'Published fee schedule by division', group: 'Finance' },
  'fee-approvals': { label: 'Payment Approvals', description: 'Review and approve manual payments', group: 'Finance' },
  'fee-analytics': { label: 'Fee Analytics', description: 'Collection analysis by category, class, term and method', group: 'Finance' },
  'payment-settings': { label: 'Payment Settings', description: 'Configure the school payment account', group: 'Finance' },
  lms: { label: 'Learning Management', description: 'Notes, videos, assignments and assessments', group: 'Learning' },
  assignments: { label: 'Assignments', description: 'Daily class work, submissions and feedback', group: 'Learning' },
  quizzes: { label: 'Weekly Quiz', description: 'Friday challenge, scores and rankings', group: 'Learning' },
  cbt: { label: 'CBT', description: 'Computer-based tests and practice', group: 'Learning' },
  library: { label: 'Digital Library', description: 'Catalogue, loans and e-resources', group: 'Learning' },
  reading: { label: 'Reading Club', description: 'Weekend reading and comprehension challenges', group: 'Learning' },
  progress: { label: 'Progress Tracker', description: 'Performance charts, class position and report cards', group: 'Learning' },
  academics: { label: 'Academic Settings', description: 'Sessions, terms, classes and subjects', group: 'Learning' },
  achievements: { label: 'Points & Rewards', description: 'Points, badges and redeemable rewards', group: 'Enrichment' },
  tutor: { label: 'AI Tutor', description: 'Personal study coach with child-safety controls', group: 'Enrichment' },
  competitions: { label: 'Competitions', description: 'Inter-class and inter-school academic challenges', group: 'Enrichment' },
  kingdom: { label: 'Kingdom Builders', description: 'Devotionals, Bible knowledge and character', group: 'Enrichment' },
  announcements: { label: 'Announcements', description: 'School notices and updates', group: 'Communication & School' },
  messages: { label: 'Enquiries', description: 'Messages from the public website', group: 'Communication & School' },
  website: { label: 'Website Content', description: 'News, events, gallery and site details', group: 'Communication & School' },
  team: { label: 'People Management', description: 'Manage students, parents, staff and teachers', group: 'Communication & School' },
  platform: { label: 'Platform Console', description: 'Software owner tenant and billing controls', group: 'Platform' },
};

export interface FeatureGroup {
  label: string;
  features: Feature[];
}

/** Grouped catalogue for the platform owner's feature access screen. */
export const FEATURE_GROUPS: FeatureGroup[] = [
  'Core',
  'Admissions & Records',
  'Finance',
  'Learning',
  'Enrichment',
  'Communication & School',
].map((label) => ({
  label,
  features: SCHOOL_FEATURES.filter((feature) => FEATURE_META[feature].group === label),
}));

export function isBaselineFeature(feature: Feature): boolean {
  return BASELINE_FEATURES.includes(feature);
}

export function featureLabel(feature: Feature): string {
  return FEATURE_META[feature]?.label ?? feature;
}

export function isPlatformPlan(value: string | null | undefined): value is PlatformPlan {
  return Boolean(value) && (PLAN_ORDER as readonly string[]).includes(value as string);
}

/**
 * Resolve the exact feature list for one school.
 *
 * `overrides` maps feature -> true (explicitly granted even if outside the plan)
 * or false (explicitly removed even if the plan includes it). Missing keys mean
 * "follow the plan". Baseline features can never be removed and platform-only
 * features can never be granted to a school.
 */
export function effectiveFeatures(
  plan: PlatformPlan,
  overrides?: Record<string, boolean> | null,
): Feature[] {
  const enabled = new Set<Feature>(PLAN_FEATURES[plan] ?? PLAN_FEATURES.Basic);
  if (overrides) {
    for (const [key, value] of Object.entries(overrides)) {
      if (!(FEATURES as readonly string[]).includes(key)) continue;
      const feature = key as Feature;
      if (PLATFORM_ONLY_FEATURES.includes(feature) || BASELINE_FEATURES.includes(feature)) continue;
      if (value) enabled.add(feature);
      else enabled.delete(feature);
    }
  }
  for (const feature of BASELINE_FEATURES) enabled.add(feature);
  return FEATURES.filter((feature) => enabled.has(feature));
}
