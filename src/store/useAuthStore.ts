import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { bootstrapData, resetDataToSeed, setSyncMode } from '@/lib/dataSync';
import { bootstrapPlatform, disablePlatformSync } from '@/lib/platformSync';
import { bootstrapEntitlements, resetEntitlements } from '@/lib/entitlementSync';

export type Role =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'ADMIN_PRIMARY'
  | 'ADMIN_SECONDARY'
  | 'SOFTWARE_OWNER'
  | 'REGISTRAR'
  | 'TEACHER'
  | 'STUDENT'
  | 'PARENT'
  | 'ACCOUNTANT'
  | 'LIBRARIAN'
  | 'APPLICANT';

export type Division = 'NURSERY_PRIMARY' | 'HIGH_SCHOOL' | 'ALL';

export interface PortalUser {
  id: string;
  /** Original portal/demo id; teacher class assignments are stored under it. */
  legacyId?: string;
  name: string;
  email: string;
  role: Role;
  roleLabel: string;
  division: Division;
  phone?: string;
  /** Formal title/salutation used when addressing the person, e.g. "Mrs.". */
  salutation?: string;
  title?: string;
  avatarUrl?: string;
  signatureUrl?: string;
  linkedStudentIds?: string[];
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'School Owner',
  ADMIN: 'School Administrator',
  ADMIN_PRIMARY: 'Primary School Admin',
  ADMIN_SECONDARY: 'Secondary School Admin',
  SOFTWARE_OWNER: 'Software Owner',
  REGISTRAR: 'Registrar',
  TEACHER: 'Teacher',
  STUDENT: 'Student',
  PARENT: 'Parent / Guardian',
  ACCOUNTANT: 'Accountant',
  LIBRARIAN: 'Librarian',
  APPLICANT: 'Applicant',
};

export const DIVISION_LABELS: Record<Division, string> = {
  NURSERY_PRIMARY: 'Nursery & Primary',
  HIGH_SCHOOL: 'International High School',
  ALL: 'All Divisions',
};

/** Demo accounts. These mirror the Supabase Auth users with the same emails and
 *  are used as a graceful fallback when the network or Supabase is unavailable. */
export interface DemoAccount {
  email: string;
  password: string;
  user: PortalUser;
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    email: 'admin@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-admin',
      name: 'Mrs. Adaeze Okafor',
      email: 'admin@kingofkings.sch.ng',
      role: 'ADMIN',
      roleLabel: ROLE_LABELS.ADMIN,
      division: 'ALL',
      title: 'School Administrator',
      phone: '+234 803 000 0001',
    },
  },
  {
    email: 'primaryadmin@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-primary-admin',
      name: 'Mrs. Chinedu Okafor',
      email: 'primaryadmin@kingofkings.sch.ng',
      role: 'ADMIN_PRIMARY',
      roleLabel: ROLE_LABELS.ADMIN_PRIMARY,
      division: 'NURSERY_PRIMARY',
      title: 'Primary School Administrator',
      phone: '+234 803 000 0008',
    },
  },
  {
    email: 'secondaryadmin@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-secondary-admin',
      name: 'Mr. Adebola Adeyemi',
      email: 'secondaryadmin@kingofkings.sch.ng',
      role: 'ADMIN_SECONDARY',
      roleLabel: ROLE_LABELS.ADMIN_SECONDARY,
      division: 'HIGH_SCHOOL',
      title: 'Secondary School Administrator',
      phone: '+234 803 000 0009',
    },
  },
  {
    email: 'primaryteacher1@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-primary-teacher1',
      name: 'Mrs. Funmi Adeyemi',
      email: 'primaryteacher1@kingofkings.sch.ng',
      role: 'TEACHER',
      roleLabel: ROLE_LABELS.TEACHER,
      division: 'NURSERY_PRIMARY',
      title: 'Class Teacher',
      phone: '+234 803 003 0011',
    },
  },
  {
    email: 'primaryteacher2@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-primary-teacher2',
      name: 'Mr. Segun Olamide',
      email: 'primaryteacher2@kingofkings.sch.ng',
      role: 'TEACHER',
      roleLabel: ROLE_LABELS.TEACHER,
      division: 'NURSERY_PRIMARY',
      title: 'Class Teacher',
      phone: '+234 803 003 0012',
    },
  },
  {
    email: 'secondaryteacher1@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-secondary-teacher1',
      name: 'Mrs. Chioma Nwosu',
      email: 'secondaryteacher1@kingofkings.sch.ng',
      role: 'TEACHER',
      roleLabel: ROLE_LABELS.TEACHER,
      division: 'HIGH_SCHOOL',
      title: 'Head of Mathematics',
      phone: '+234 803 003 0013',
    },
  },
  {
    email: 'secondaryteacher2@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-secondary-teacher2',
      name: 'Mr. Emeka Okoro',
      email: 'secondaryteacher2@kingofkings.sch.ng',
      role: 'TEACHER',
      roleLabel: ROLE_LABELS.TEACHER,
      division: 'HIGH_SCHOOL',
      title: 'Head of English',
      phone: '+234 803 003 0014',
    },
  },
  {
    email: 'registrar@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-registrar',
      name: 'Mr. Samuel Eze',
      email: 'registrar@kingofkings.sch.ng',
      role: 'REGISTRAR',
      roleLabel: ROLE_LABELS.REGISTRAR,
      division: 'ALL',
      title: 'Admissions Registrar',
      phone: '+234 803 000 0002',
    },
  },
  {
    email: 'accountant@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-accountant',
      name: 'Mrs. Blessing Adeyemi',
      email: 'accountant@kingofkings.sch.ng',
      role: 'ACCOUNTANT',
      roleLabel: ROLE_LABELS.ACCOUNTANT,
      division: 'ALL',
      title: 'Bursar',
      phone: '+234 803 000 0003',
    },
  },
  {
    email: 'primaryaccountant@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-primary-accountant',
      name: 'Mrs. Funmi Okafor',
      email: 'primaryaccountant@kingofkings.sch.ng',
      role: 'ACCOUNTANT',
      roleLabel: ROLE_LABELS.ACCOUNTANT,
      division: 'NURSERY_PRIMARY',
      title: 'Primary Bursar',
      phone: '+234 803 003 0015',
    },
  },
  {
    email: 'secondaryaccountant@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-secondary-accountant',
      name: 'Mr. Kunle Adeyemi',
      email: 'secondaryaccountant@kingofkings.sch.ng',
      role: 'ACCOUNTANT',
      roleLabel: ROLE_LABELS.ACCOUNTANT,
      division: 'HIGH_SCHOOL',
      title: 'Secondary Bursar',
      phone: '+234 803 003 0016',
    },
  },
  {
    email: 'teacher@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-teacher',
      name: 'Mr. Daniel Mbah',
      email: 'teacher@kingofkings.sch.ng',
      role: 'TEACHER',
      roleLabel: ROLE_LABELS.TEACHER,
      division: 'HIGH_SCHOOL',
      title: 'Head of Science',
      phone: '+234 803 000 0004',
    },
  },
  {
    email: 'librarian@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-librarian',
      name: 'Miss Grace Nwosu',
      email: 'librarian@kingofkings.sch.ng',
      role: 'LIBRARIAN',
      roleLabel: ROLE_LABELS.LIBRARIAN,
      division: 'ALL',
      title: 'School Librarian',
      phone: '+234 803 000 0005',
    },
  },
  {
    email: 'parent@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-parent',
      name: 'Mr. & Mrs. Ibrahim',
      email: 'parent@kingofkings.sch.ng',
      role: 'PARENT',
      roleLabel: ROLE_LABELS.PARENT,
      division: 'ALL',
      title: 'Parent',
      linkedStudentIds: ['kok-1002', 'kok-1008'],
      phone: '+234 803 000 0006',
    },
  },
  {
    email: 'student@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-student',
      name: 'Chidera Ibrahim',
      email: 'student@kingofkings.sch.ng',
      role: 'STUDENT',
      roleLabel: ROLE_LABELS.STUDENT,
      division: 'HIGH_SCHOOL',
      title: 'SSS 2 Student',
      linkedStudentIds: ['kok-1002'],
      phone: '+234 803 000 0007',
    },
  },
  {
    email: 'primarystudent@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-primary-student',
      name: 'Khalid Ibrahim',
      email: 'primarystudent@kingofkings.sch.ng',
      role: 'STUDENT',
      roleLabel: ROLE_LABELS.STUDENT,
      division: 'NURSERY_PRIMARY',
      title: 'Primary 4 Student',
      linkedStudentIds: ['kok-1008'],
      phone: '+234 803 000 0010',
    },
  },
  {
    email: 'secondarystudent@kingofkings.sch.ng',
    password: 'kok1234',
    user: {
      id: 'usr-secondary-student',
      name: 'Chidera Ibrahim',
      email: 'secondarystudent@kingofkings.sch.ng',
      role: 'STUDENT',
      roleLabel: ROLE_LABELS.STUDENT,
      division: 'HIGH_SCHOOL',
      title: 'SSS 2 Student',
      linkedStudentIds: ['kok-1002'],
      phone: '+234 803 000 0011',
    },
  },
  {
    email: 'owner@kingofkings.software',
    password: 'kok1234',
    user: {
      id: 'usr-owner',
      name: 'Software Platform Owner',
      email: 'owner@kingofkings.software',
      role: 'SOFTWARE_OWNER',
      roleLabel: ROLE_LABELS.SOFTWARE_OWNER,
      division: 'ALL',
      title: 'Platform Owner',
      phone: '+234 803 000 0001',
    },
  },
];

interface AuthState {
  user: PortalUser | null;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  updateProfile: (updates: Partial<PortalUser>) => void;
}

const STORAGE_KEY = 'kok:portal-auth-v1';

type ProfileRow = {
  id: string;
  legacy_id: string;
  email: string;
  name: string;
  role: Role;
  division: Division;
  title: string | null;
  salutation: string | null;
  phone: string | null;
  avatar_url: string | null;
  signature_url: string | null;
  linked_student_ids: string[] | null;
};

function profileToUser(row: ProfileRow): PortalUser {
  return {
    id: row.id,
    legacyId: row.legacy_id,
    name: row.name,
    email: row.email,
    role: row.role,
    roleLabel: ROLE_LABELS[row.role] ?? 'Portal User',
    division: row.division,
    phone: row.phone ?? undefined,
    salutation: row.salutation ?? undefined,
    title: row.title ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
    signatureUrl: row.signature_url ?? undefined,
    linkedStudentIds: row.linked_student_ids ?? [],
  };
}

/** Build a usable portal user from Supabase auth metadata when the profiles
 *  row is not readable yet (e.g. right after account creation). */
function userFromAuthUser(authUser: User): PortalUser | null {
  const meta = (authUser.user_metadata ?? {}) as Partial<PortalUser> & {
    role?: Role;
    avatarUrl?: string;
    signatureUrl?: string;
    legacy_id?: string;
  };
  if (!meta.role || !authUser.email) return null;
  return {
    id: authUser.id,
    legacyId: meta.legacyId ?? meta.legacy_id,
    name: meta.name ?? authUser.email.split('@')[0],
    email: authUser.email,
    role: meta.role,
    roleLabel: ROLE_LABELS[meta.role] ?? 'Portal User',
    division: meta.division ?? 'ALL',
    salutation: meta.salutation,
    title: meta.title,
    avatarUrl: meta.avatarUrl,
    signatureUrl: meta.signatureUrl,
    phone: meta.phone,
    linkedStudentIds: meta.linkedStudentIds ?? [],
  };
}

async function fetchProfile(userId: string): Promise<PortalUser | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) {
    console.warn('[auth] could not load profile:', error.message);
    return null;
  }
  return data ? profileToUser(data as ProfileRow) : null;
}

function errorMessage(error: { message?: string } | null): string {
  const message = error?.message ?? '';
  if (/invalid login credentials/i.test(message)) {
    return 'Incorrect email or password. Use one of the demo accounts below to explore the portal.';
  }
  if (/email not confirmed/i.test(message)) {
    return 'This account has not been confirmed yet. Please contact the school administrator.';
  }
  return message || 'Unable to sign in. Please try again.';
}

/** Network/offline failures fall back to the local demo dataset. Real credential
 *  errors never do, so the Supabase project remains the source of truth. */
function isOffline(error: { message?: string; status?: number } | null): boolean {
  if (!error) return false;
  const message = error.message ?? '';
  if (/failed to fetch|network|timeout|load failed|fetch/i.test(message)) return true;
  return error.status === 0 || error.status === undefined;
}

function startSync(userId: string) {
  setSyncMode('auth');
  void bootstrapData(userId);
  // Platform tables are owner-only; this resolves to a no-op for every other
  // role and for offline/demo sign-ins.
  void bootstrapPlatform();
  // Resolve the school's plan + feature overrides for portal gating.
  void bootstrapEntitlements();
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      login: async (identifier, password) => {
        const email = identifier.trim().toLowerCase();
        const demo = DEMO_ACCOUNTS.find(
          (account) => account.email.toLowerCase() === email && account.password === password,
        );

        if (supabase) {
          const { data, error } = await supabase.auth.signInWithPassword({ email, password });
          if (!error && data.user) {
            const user = (await fetchProfile(data.user.id)) ?? userFromAuthUser(data.user) ?? demo?.user;
            if (user) {
              set({ user, isAuthenticated: true });
              startSync(user.id);
              return { success: true };
            }
          }
          // A real credential rejection must stay a rejection. Silently
          // falling back to the local demo account used to hide bad passwords
          // and send owners/staff into offline mode where their edits (such as
          // school Paystack keys) never reached Supabase.
          if (error && !isOffline(error)) {
            return { success: false, error: errorMessage(error) };
          }
          // Only a genuine network/offline failure may continue to demo mode.
          console.warn('[auth] Supabase unavailable, using offline demo mode:', error?.message);
        }

        if (demo) {
          set({ user: demo.user, isAuthenticated: true });
          setSyncMode('anon');
          disablePlatformSync();
          void bootstrapEntitlements();
          return { success: true };
        }

        return {
          success: false,
          error: 'Incorrect email or password. Use one of the demo accounts below to explore the portal.',
        };
      },
      logout: () => {
        set({ user: null, isAuthenticated: false });
        setSyncMode('anon');
        disablePlatformSync();
        resetEntitlements();
        resetDataToSeed();
        if (supabase) void supabase.auth.signOut();
      },
      updateProfile: (updates) => {
        const current = get().user;
        if (!current) return;
        const next = { ...current, ...updates };
        set({ user: next });
        if (supabase) {
          void Promise.resolve(
            supabase
              .from('profiles')
              .update({ name: next.name, title: next.title ?? null, salutation: next.salutation ?? null, phone: next.phone ?? null, avatar_url: next.avatarUrl ?? null, signature_url: next.signatureUrl ?? null })
              .eq('id', next.id),
          ).then(({ error }) => {
            if (error) console.warn('[auth] profile update failed:', error.message);
          });
        }
      },
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    },
  ),
);

/**
 * Revalidate the persisted session against Supabase on page load. A valid
 * session restores the profile and hydrates the school data; a stale one is
 * cleared so the portal can never act on an expired login.
 */
let listenerAttached = false;

export async function bootstrapAuthSession(): Promise<void> {
  if (!supabase) return;

  if (!listenerAttached) {
    listenerAttached = true;
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        useAuthStore.setState({ user: null, isAuthenticated: false });
        setSyncMode('anon');
        resetEntitlements();
        resetDataToSeed();
      }
    });
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.warn('[auth] session check failed:', error.message);
    return;
  }

  const sessionUser = data.session?.user;
  if (!sessionUser) {
    if (useAuthStore.getState().isAuthenticated) {
      useAuthStore.setState({ user: null, isAuthenticated: false });
    }
    setSyncMode('anon');
    disablePlatformSync();
    resetEntitlements();
    resetDataToSeed();
    return;
  }

  const user = (await fetchProfile(sessionUser.id)) ?? userFromAuthUser(sessionUser);
  if (!user) return;
  useAuthStore.setState({ user, isAuthenticated: true });
  startSync(sessionUser.id);
}

export function roleHome(role: Role): string {
  switch (role) {
    case 'ACCOUNTANT':
      return '/portal/fees';
    case 'LIBRARIAN':
      return '/portal/library';
    case 'REGISTRAR':
      return '/portal/admissions';
    case 'TEACHER':
      return '/portal/students';
    case 'PARENT':
    case 'STUDENT':
      return '/portal/results';
    default:
      return '/portal';
  }
}
