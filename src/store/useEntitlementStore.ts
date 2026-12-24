import { create } from 'zustand';
import type { Feature, PlatformPlan } from '@/lib/plans';

export interface EntitlementSchool {
  id: string;
  name: string;
  shortName: string;
  division: string;
  adminEmail: string;
  plan: PlatformPlan;
  subscription: string;
  active: boolean;
  features: Feature[];
}

export type EntitlementSource = 'pending' | 'remote' | 'local' | 'owner' | 'none';

interface EntitlementState {
  loaded: boolean;
  source: EntitlementSource;
  schools: EntitlementSchool[];
  /** Union of effective features across every school bound to the signed-in
   *  user. `null` means "unresolved" and falls back to role permissions only. */
  features: Feature[] | null;
  setResolved: (payload: {
    source: Exclude<EntitlementSource, 'pending'>;
    schools: EntitlementSchool[];
    features: Feature[] | null;
  }) => void;
  reset: () => void;
}

export const useEntitlementStore = create<EntitlementState>((set) => ({
  loaded: false,
  source: 'pending',
  schools: [],
  features: null,
  setResolved: ({ source, schools, features }) =>
    set({ loaded: true, source, schools, features }),
  reset: () =>
    set({
      loaded: false,
      source: 'pending',
      schools: [],
      features: null,
    }),
}));
