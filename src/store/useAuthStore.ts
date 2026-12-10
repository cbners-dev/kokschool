import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Role =
  | 'SUPER_ADMIN'
  | 'ADMIN'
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
  name: string;
  email: string;
  role: Role;
  roleLabel: string;
  division: Division;
  phone?: string;
  title?: string;
  linkedStudentIds?: string[];
}

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'System Administrator',
  ADMIN: 'School Administrator',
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

/** Demo accounts for evaluating the portal before Firebase is connected. */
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
];

interface AuthState {
  user: PortalUser | null;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => { success: boolean; error?: string };
  logout: () => void;
  updateProfile: (updates: Partial<PortalUser>) => void;
}

const STORAGE_KEY = 'kok:portal-auth-v1';

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      login: (identifier, password) => {
        const email = identifier.trim().toLowerCase();
        const match = DEMO_ACCOUNTS.find(
          (a) => a.email.toLowerCase() === email && a.password === password,
        );
        if (!match) {
          return {
            success: false,
            error: 'Incorrect email or password. Use one of the demo accounts below to explore the portal.',
          };
        }
        set({ user: match.user, isAuthenticated: true });
        return { success: true };
      },
      logout: () => set({ user: null, isAuthenticated: false }),
      updateProfile: (updates) => {
        const current = get().user;
        if (!current) return;
        set({ user: { ...current, ...updates } });
      },
    }),
    {
      name: STORAGE_KEY,
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    },
  ),
);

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
