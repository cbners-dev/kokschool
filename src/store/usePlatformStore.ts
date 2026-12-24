import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  persistAudit,
  persistClearSchoolFeatureOverrides,
  persistInvoice,
  persistResetPlatform,
  persistSchool,
  persistSchoolDelete,
  persistSchoolFeatureOverride,
  persistSchoolKeys,
  persistSettings,
} from '@/lib/platformSync';
import {
  featureLabel,
  PLAN_PRICES,
  type Feature,
  type PlatformPlan,
} from '@/lib/plans';

export { PLAN_PRICES };
export type { PlatformPlan };

/** Platform-level (software owner) data. This is intentionally separate from the
 *  school dataset in `useDataStore`: the owner bills schools for the software,
 *  not for pupil fees, so the two ledgers must never be mixed. */

export type SubscriptionStatus = 'Active' | 'Trial' | 'Past due' | 'Suspended';
export type PaystackMode = 'test' | 'live';

/** Official school contact details. Used for the owner account
 *  settings and as the default for every enrolled school. */
export const OFFICIAL_CONTACT = {
  phone: '+2349137159116',
  address:
    'King of Kings International City Schools, Hallelujah Area, Ilupeju Community, Ikere Ekiti, Ekiti State, Nigeria',
};
export type InvoiceStatus = 'Paid' | 'Pending' | 'Failed';

export interface PlatformSchool {
  id: string;
  name: string;
  shortName: string;
  division: string;
  adminName: string;
  adminEmail: string;
  phone: string;
  address: string;
  plan: PlatformPlan;
  subscription: SubscriptionStatus;
  monthlyFee: number;
  studentCount: number;
  active: boolean;
  maintenance: boolean;
  paystackMode: PaystackMode;
  lastPaymentAt: string;
  nextRenewal: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  scope: string;
  tone: 'emerald' | 'red' | 'sky' | 'amber';
}

export interface PlatformInvoice {
  id: string;
  schoolId: string;
  schoolName: string;
  amount: number;
  period: string;
  reference: string;
  status: InvoiceStatus;
  paidAt: string;
}

export interface PaystackKeys {
  mode: PaystackMode;
  testPublic: string;
  testSecret: string;
  livePublic: string;
  liveSecret: string;
}

export interface PlatformSettings extends PaystackKeys {
  supportEmail: string;
  supportPhone: string;
  address: string;
  notice: string;
}

export type SchoolPaystackKeys = Omit<PaystackKeys, 'mode'>;

export interface NewSchoolInput {
  name: string;
  shortName: string;
  division: string;
  adminName: string;
  adminEmail: string;
  phone?: string;
  address?: string;
  plan: PlatformPlan;
  monthlyFee: number;
  studentCount: number;
}

const emptySchoolKeys: SchoolPaystackKeys = {
  testPublic: '',
  testSecret: '',
  livePublic: '',
  liveSecret: '',
};

const today = () => new Date().toISOString().slice(0, 10);
const addMonths = (months: number) => {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return date.toISOString().slice(0, 10);
};

const seedSchools: PlatformSchool[] = [
  {
    id: 'ssch-kok-primary',
    name: 'King of Kings Nursery & Primary School',
    shortName: 'KOK Primary',
    division: 'Nursery & Primary',
    adminName: 'Mrs. Chinedu Okafor',
    adminEmail: 'primaryadmin@kingofkings.sch.ng',
    phone: OFFICIAL_CONTACT.phone,
    address: OFFICIAL_CONTACT.address,
    plan: 'Premium',
    subscription: 'Active',
    monthlyFee: 180000,
    studentCount: 420,
    active: true,
    maintenance: false,
    paystackMode: 'live',
    lastPaymentAt: '2026-12-01',
    nextRenewal: '2027-01-01',
  },
  {
    id: 'ssch-kok-high',
    name: 'King of Kings International High School',
    shortName: 'KOK High School',
    division: 'High School',
    adminName: 'Mr. Adebola Adeyemi',
    adminEmail: 'secondaryadmin@kingofkings.sch.ng',
    phone: OFFICIAL_CONTACT.phone,
    address: OFFICIAL_CONTACT.address,
    plan: 'Premium',
    subscription: 'Active',
    monthlyFee: 180000,
    studentCount: 610,
    active: true,
    maintenance: false,
    paystackMode: 'live',
    lastPaymentAt: '2026-12-01',
    nextRenewal: '2027-01-01',
  },
  {
    id: 'ssch-grace-haven',
    name: 'Grace Haven Academy',
    shortName: 'Grace Haven',
    division: 'Nursery & Primary',
    adminName: 'Mrs. Ifeoma Peters',
    adminEmail: 'admin@gracehaven.edu.ng',
    phone: OFFICIAL_CONTACT.phone,
    address: OFFICIAL_CONTACT.address,
    plan: 'Starter',
    subscription: 'Trial',
    monthlyFee: 90000,
    studentCount: 182,
    active: true,
    maintenance: false,
    paystackMode: 'test',
    lastPaymentAt: '2026-11-18',
    nextRenewal: '2027-01-18',
  },
  {
    id: 'ssch-sunrise',
    name: 'Sunrise International School',
    shortName: 'Sunrise Intl',
    division: 'High School',
    adminName: 'Mr. Daniel Audu',
    adminEmail: 'admin@sunriseschool.ng',
    phone: OFFICIAL_CONTACT.phone,
    address: OFFICIAL_CONTACT.address,
    plan: 'Starter',
    subscription: 'Active',
    monthlyFee: 90000,
    studentCount: 244,
    active: true,
    maintenance: false,
    paystackMode: 'live',
    lastPaymentAt: '2026-12-04',
    nextRenewal: '2027-01-04',
  },
  {
    id: 'ssch-cornerstone',
    name: 'Cornerstone College',
    shortName: 'Cornerstone',
    division: 'High School',
    adminName: 'Mrs. Bisi Lawal',
    adminEmail: 'bursar@cornerstone.edu.ng',
    phone: OFFICIAL_CONTACT.phone,
    address: OFFICIAL_CONTACT.address,
    plan: 'Basic',
    subscription: 'Past due',
    monthlyFee: 45000,
    studentCount: 96,
    active: true,
    maintenance: false,
    paystackMode: 'test',
    lastPaymentAt: '2026-10-29',
    nextRenewal: '2026-11-29',
  },
  {
    id: 'ssch-royal',
    name: 'Royal Ambassadors School',
    shortName: 'Royal Ambassadors',
    division: 'Nursery & Primary',
    adminName: 'Pastor Emmanuel Udoh',
    adminEmail: 'admin@royalambassadors.sch.ng',
    phone: OFFICIAL_CONTACT.phone,
    address: OFFICIAL_CONTACT.address,
    plan: 'Basic',
    subscription: 'Suspended',
    monthlyFee: 45000,
    studentCount: 61,
    active: false,
    maintenance: true,
    paystackMode: 'test',
    lastPaymentAt: '2026-09-12',
    nextRenewal: '2026-10-12',
  },
];

const seedSchoolKeys: Record<string, SchoolPaystackKeys> = {
  'ssch-kok-primary': {
    testPublic: 'pk_test_kokprimary_demo_1122',
    testSecret: 'sk_test_kokprimary_demo_3344',
    livePublic: 'pk_live_kokprimary_demo_5566',
    liveSecret: 'sk_live_kokprimary_demo_7788',
  },
  'ssch-kok-high': {
    testPublic: 'pk_test_kokhigh_demo_2233',
    testSecret: 'sk_test_kokhigh_demo_4455',
    livePublic: 'pk_live_kokhigh_demo_6677',
    liveSecret: 'sk_live_kokhigh_demo_8899',
  },
  'ssch-sunrise': {
    testPublic: 'pk_test_sunrise_demo_9012',
    testSecret: 'sk_test_sunrise_demo_3456',
    livePublic: 'pk_live_sunrise_demo_7890',
    liveSecret: 'sk_live_sunrise_demo_2345',
  },
};

const seedAudit: AuditEntry[] = [
  {
    id: 'aud-1',
    at: '2026-12-14T08:42:00.000Z',
    actor: 'Mayowa Bamise',
    action: 'Signed in to the platform console',
    scope: 'Platform',
    tone: 'sky',
  },
  {
    id: 'aud-2',
    at: '2026-12-13T16:05:00.000Z',
    actor: 'Mayowa Bamise',
    action: 'Recorded subscription payment of ₦180,000',
    scope: 'KOK High School',
    tone: 'emerald',
  },
  {
    id: 'aud-3',
    at: '2026-12-12T11:18:00.000Z',
    actor: 'Mayowa Bamise',
    action: 'Turned maintenance mode off',
    scope: 'Grace Haven Academy',
    tone: 'amber',
  },
  {
    id: 'aud-4',
    at: '2026-12-11T09:31:00.000Z',
    actor: 'Mayowa Bamise',
    action: 'Switched school Paystack to live mode',
    scope: 'Sunrise International School',
    tone: 'sky',
  },
  {
    id: 'aud-5',
    at: '2026-12-09T14:52:00.000Z',
    actor: 'Mayowa Bamise',
    action: 'Suspended school access for non-payment',
    scope: 'Royal Ambassadors School',
    tone: 'red',
  },
];

const seedInvoices: PlatformInvoice[] = [
  {
    id: 'inv-1',
    schoolId: 'ssch-kok-primary',
    schoolName: 'King of Kings Nursery & Primary School',
    amount: 180000,
    period: 'December 2026',
    reference: 'KOK-SUB-6F2A',
    status: 'Paid',
    paidAt: '2026-12-01',
  },
  {
    id: 'inv-2',
    schoolId: 'ssch-kok-high',
    schoolName: 'King of Kings International High School',
    amount: 180000,
    period: 'December 2026',
    reference: 'KOK-SUB-7C41',
    status: 'Paid',
    paidAt: '2026-12-01',
  },
  {
    id: 'inv-3',
    schoolId: 'ssch-sunrise',
    schoolName: 'Sunrise International School',
    amount: 90000,
    period: 'December 2026',
    reference: 'KOK-SUB-3B8E',
    status: 'Paid',
    paidAt: '2026-12-04',
  },
  {
    id: 'inv-4',
    schoolId: 'ssch-grace-haven',
    schoolName: 'Grace Haven Academy',
    amount: 90000,
    period: 'November 2026',
    reference: 'KOK-SUB-1A6D',
    status: 'Paid',
    paidAt: '2026-11-18',
  },
];

const seedSettings: PlatformSettings = {
  mode: 'live',
  testPublic: 'pk_test_kok_owner_demo_9f2a',
  testSecret: 'sk_test_kok_owner_demo_7c41',
  livePublic: 'pk_live_kok_owner_demo_3b8e',
  liveSecret: 'sk_live_kok_owner_demo_1a6d',
  supportEmail: 'support@kingofkings.software',
  supportPhone: OFFICIAL_CONTACT.phone,
  address: OFFICIAL_CONTACT.address,
  notice: '',
};

interface PlatformState {
  schools: PlatformSchool[];
  audit: AuditEntry[];
  invoices: PlatformInvoice[];
  settings: PlatformSettings;
  schoolKeys: Record<string, SchoolPaystackKeys>;
  /** Explicit per-school feature overrides: schoolId -> feature -> enabled.
   *  Missing entries mean "follow the school's plan". */
  featureOverrides: Record<string, Record<string, boolean>>;
  addSchool: (input: NewSchoolInput) => void;
  updateSchool: (id: string, patch: Partial<PlatformSchool>) => void;
  deleteSchool: (id: string) => void;
  toggleSchoolActive: (id: string) => void;
  toggleMaintenance: (id: string) => void;
  setSubscription: (id: string, status: SubscriptionStatus) => void;
  setSchoolPaystackMode: (id: string, mode: PaystackMode) => void;
  updateSchoolPaystackKeys: (id: string, patch: Partial<SchoolPaystackKeys>) => void;
  setSchoolFeatureOverride: (schoolId: string, feature: Feature, enabled: boolean | null) => void;
  clearSchoolFeatureOverrides: (schoolId: string) => void;
  recordPayment: (id: string, amount?: number) => void;
  recordSubscriptionPayment: (
    id: string,
    input: {
      amount?: number;
      actor?: string;
      reference?: string;
      period?: string;
      nextRenewal?: string;
    },
  ) => PlatformInvoice | null;
  updateSettings: (patch: Partial<PlatformSettings>) => void;
  resetPlatform: () => void;
}

const timestamp = () => new Date().toISOString();
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'school';

let seedSnapshot: {
  schools: PlatformSchool[];
  audit: AuditEntry[];
  invoices: PlatformInvoice[];
  settings: PlatformSettings;
  schoolKeys: Record<string, SchoolPaystackKeys>;
  featureOverrides: Record<string, Record<string, boolean>>;
} | null = null;

function snapshot() {
  if (!seedSnapshot) {
    seedSnapshot = {
      schools: seedSchools.map((s) => ({ ...s })),
      audit: seedAudit.map((a) => ({ ...a })),
      invoices: seedInvoices.map((i) => ({ ...i })),
      settings: { ...seedSettings },
      schoolKeys: Object.fromEntries(
        Object.entries(seedSchoolKeys).map(([id, keys]) => [id, { ...keys }]),
      ),
      featureOverrides: {},
    };
  }
  return seedSnapshot;
}

export const usePlatformStore = create<PlatformState>()(
  persist(
    (set, get) => {
      const log = (entry: Omit<AuditEntry, 'id' | 'at' | 'actor'> & { actor?: string }) => {
        const { actor, ...rest } = entry;
        const row: AuditEntry = {
          id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          at: timestamp(),
          actor: actor ?? 'Mayowa Bamise',
          ...rest,
        };
        set({ audit: [row, ...get().audit].slice(0, 200) });
        persistAudit(row);
      };

      return {
        schools: snapshot().schools,
        audit: snapshot().audit,
        invoices: snapshot().invoices,
        settings: snapshot().settings,
        schoolKeys: snapshot().schoolKeys,
        featureOverrides: snapshot().featureOverrides,

        addSchool: (input) => {
          const id = `ssch-${slug(input.name)}-${Math.random().toString(36).slice(2, 6)}`;
          const school: PlatformSchool = {
            id,
            name: input.name,
            shortName: input.shortName || input.name,
            division: input.division,
            adminName: input.adminName,
            adminEmail: input.adminEmail,
            phone: input.phone ?? OFFICIAL_CONTACT.phone,
            address: input.address ?? OFFICIAL_CONTACT.address,
            plan: input.plan,
            subscription: 'Trial',
            monthlyFee: input.monthlyFee || PLAN_PRICES[input.plan],
            studentCount: input.studentCount || 0,
            active: true,
            maintenance: false,
            paystackMode: 'test',
            lastPaymentAt: today(),
            nextRenewal: addMonths(1),
          };
          set({
            schools: [school, ...get().schools],
            schoolKeys: { ...get().schoolKeys, [id]: { ...emptySchoolKeys } },
          });
          persistSchool(school);
          log({ action: 'Added a new school tenant', scope: school.name, tone: 'emerald' });
        },

        updateSchool: (id, patch) => {
          const current = get().schools.find((s) => s.id === id);
          if (!current) return;
          const school = { ...current, ...patch };
          const planChanged = current.plan !== school.plan;
          set({ schools: get().schools.map((s) => (s.id === id ? school : s)) });
          persistSchool(school);
          log({
            action: planChanged
              ? `Changed subscription plan from ${current.plan} to ${school.plan}`
              : 'Updated school details',
            scope: school.name,
            tone: planChanged ? 'emerald' : 'sky',
          });
        },

        deleteSchool: (id) => {
          const school = get().schools.find((s) => s.id === id);
          if (!school) return;
          const { [id]: _removed, ...remainingKeys } = get().schoolKeys;
          void _removed;
          const { [id]: _removedOverrides, ...remainingOverrides } = get().featureOverrides;
          void _removedOverrides;
          set({
            schools: get().schools.filter((s) => s.id !== id),
            schoolKeys: remainingKeys,
            featureOverrides: remainingOverrides,
            invoices: get().invoices.filter((invoice) => invoice.schoolId !== id),
          });
          persistSchoolDelete(id);
          log({ action: 'Deleted a school tenant', scope: school.name, tone: 'red' });
        },

        toggleSchoolActive: (id) => {
          const school = get().schools.find((s) => s.id === id);
          if (!school) return;
          const active = !school.active;
          const next: PlatformSchool = {
            ...school,
            active,
            subscription: active
              ? school.subscription === 'Suspended'
                ? 'Active'
                : school.subscription
              : 'Suspended',
          };
          set({ schools: get().schools.map((s) => (s.id === id ? next : s)) });
          persistSchool(next);
          log({
            action: active ? 'Activated school access' : 'Deactivated school access',
            scope: school.name,
            tone: active ? 'emerald' : 'red',
          });
        },

        toggleMaintenance: (id) => {
          const school = get().schools.find((s) => s.id === id);
          if (!school) return;
          const next = { ...school, maintenance: !school.maintenance };
          set({ schools: get().schools.map((s) => (s.id === id ? next : s)) });
          persistSchool(next);
          log({
            action: next.maintenance ? 'Turned maintenance mode on' : 'Turned maintenance mode off',
            scope: school.name,
            tone: next.maintenance ? 'amber' : 'emerald',
          });
        },

        setSubscription: (id, status) => {
          const school = get().schools.find((s) => s.id === id);
          if (!school) return;
          const next = { ...school, subscription: status };
          set({ schools: get().schools.map((s) => (s.id === id ? next : s)) });
          persistSchool(next);
          log({
            action: `Changed subscription to ${status}`,
            scope: school.name,
            tone: status === 'Active' ? 'emerald' : status === 'Suspended' ? 'red' : 'amber',
          });
        },

        setSchoolPaystackMode: (id, mode) => {
          const school = get().schools.find((s) => s.id === id);
          if (!school) return;
          const next = { ...school, paystackMode: mode };
          set({ schools: get().schools.map((s) => (s.id === id ? next : s)) });
          persistSchool(next);
          log({ action: `Switched school Paystack to ${mode} mode`, scope: school.name, tone: 'sky' });
        },

        updateSchoolPaystackKeys: (id, patch) => {
          const school = get().schools.find((s) => s.id === id);
          if (!school) return;
          const keys = { ...emptySchoolKeys, ...get().schoolKeys[id], ...patch };
          set({ schoolKeys: { ...get().schoolKeys, [id]: keys } });
          persistSchoolKeys(id, keys);
          log({ action: 'Updated school Paystack credentials', scope: school.name, tone: 'sky' });
        },

        setSchoolFeatureOverride: (schoolId, feature, enabled) => {
          const school = get().schools.find((s) => s.id === schoolId);
          if (!school) return;
          const current = { ...(get().featureOverrides[schoolId] ?? {}) };
          if (enabled === null) delete current[feature];
          else current[feature] = enabled;
          const nextOverrides = { ...get().featureOverrides };
          if (Object.keys(current).length === 0) delete nextOverrides[schoolId];
          else nextOverrides[schoolId] = current;
          set({ featureOverrides: nextOverrides });
          persistSchoolFeatureOverride(schoolId, feature, enabled);
          const label = featureLabel(feature);
          log({
            action:
              enabled === null
                ? `Reverted ${label} to the ${school.plan} plan default`
                : enabled
                  ? `Enabled ${label} for the school (${school.plan} plan)`
                  : `Removed ${label} from the school (${school.plan} plan)`,
            scope: school.name,
            tone: enabled === false ? 'amber' : 'emerald',
          });
        },

        clearSchoolFeatureOverrides: (schoolId) => {
          const school = get().schools.find((s) => s.id === schoolId);
          if (!school) return;
          const nextOverrides = { ...get().featureOverrides };
          delete nextOverrides[schoolId];
          set({ featureOverrides: nextOverrides });
          persistClearSchoolFeatureOverrides(schoolId);
          log({
            action: `Reset all feature overrides to the ${school.plan} plan defaults`,
            scope: school.name,
            tone: 'sky',
          });
        },

        recordPayment: (id, amount) => {
          get().recordSubscriptionPayment(id, { amount });
        },

        recordSubscriptionPayment: (id, input) => {
          const school = get().schools.find((s) => s.id === id);
          if (!school) return null;
          const paid = input.amount ?? school.monthlyFee;
          const invoice: PlatformInvoice = {
            id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            schoolId: school.id,
            schoolName: school.name,
            amount: paid,
            period:
              input.period ??
              new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
            reference:
              input.reference ?? `KOK-SUB-${Date.now().toString(36).toUpperCase().slice(-6)}`,
            status: 'Paid',
            paidAt: today(),
          };
          const next: PlatformSchool = {
            ...school,
            subscription: 'Active',
            lastPaymentAt: invoice.paidAt,
            nextRenewal: input.nextRenewal ?? addMonths(1),
          };
          set({
            schools: get().schools.map((s) => (s.id === id ? next : s)),
            invoices: [invoice, ...get().invoices].slice(0, 200),
          });
          persistSchool(next);
          persistInvoice(invoice);
          log({
            actor: input.actor,
            action: `Recorded subscription payment of ₦${paid.toLocaleString('en-NG')}`,
            scope: school.name,
            tone: 'emerald',
          });
          return invoice;
        },

        updateSettings: (patch) => {
          const settings = { ...get().settings, ...patch };
          set({ settings });
          persistSettings(settings);
          log({ action: 'Updated platform settings', scope: 'Platform', tone: 'sky' });
        },

        resetPlatform: () => {
          const seed = snapshot();
          set({
            schools: seed.schools.map((s) => ({ ...s })),
            audit: seed.audit.map((a) => ({ ...a })),
            invoices: seed.invoices.map((i) => ({ ...i })),
            settings: { ...seed.settings },
            schoolKeys: Object.fromEntries(
              Object.entries(seed.schoolKeys).map(([id, keys]) => [id, { ...keys }]),
            ),
            featureOverrides: Object.fromEntries(
              Object.entries(seed.featureOverrides).map(([id, map]) => [id, { ...map }]),
            ),
          });
          const current = get();
          void persistResetPlatform({
            schools: current.schools,
            audit: current.audit,
            invoices: current.invoices,
            settings: current.settings,
            schoolKeys: current.schoolKeys,
            featureOverrides: current.featureOverrides,
          });
        },
      };
    },
    { name: 'kok:platform-console-v2' },
  ),
);
