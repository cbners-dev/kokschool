import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { canAccessFeature, type Feature } from '@/lib/access';
import { FEATURE_META } from '@/lib/plans';
import { useAuthStore, type Role } from '@/store/useAuthStore';
import { useEntitlementStore } from '@/store/useEntitlementStore';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/portal/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/portal/login" replace state={{ from: location.pathname }} />;
  }
  if (!roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <span className="inline-flex rounded-full bg-brand-red/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-red">
          Access restricted
        </span>
        <h1 className="mt-4 font-display text-2xl font-bold text-brand-ink">You don't have access to this page</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Your account role does not include this section. If you believe this is a mistake, contact the school
          administrator.
        </p>
        <Link to="/portal" className="btn-primary mt-6">
          Back to dashboard
        </Link>
      </div>
    );
  }
  return <>{children}</>;
}

/** Route guard that checks both the role permission matrix and the school's
 *  effective subscription plan (plan defaults + platform-owner overrides). */
export function RequireFeature({ feature, children }: { feature: Feature; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const features = useEntitlementStore((s) => s.features);
  const schools = useEntitlementStore((s) => s.schools);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/portal/login" replace state={{ from: location.pathname }} />;
  }
  if (canAccessFeature(user.role, feature, features)) {
    return <>{children}</>;
  }

  const roleAllows = canAccessFeature(user.role, feature, null);
  const planBlocked = roleAllows && Array.isArray(features) && !features.includes(feature);
  const title = FEATURE_META[feature]?.label ?? 'This section';
  const planNames = [...new Set(schools.map((school) => school.plan))].join(' / ');

  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span className="inline-flex rounded-full bg-brand-red/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-red">
        {planBlocked ? 'Not in school plan' : 'Access restricted'}
      </span>
      <h1 className="mt-4 font-display text-2xl font-bold text-brand-ink">
        {planBlocked
          ? `${title} isn't included in your school's plan`
          : "You don't have access to this page"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">
        {planBlocked
          ? `Your school is on the ${planNames || 'current'} plan, which does not include ${title}. Ask your school administrator or the platform owner to upgrade the plan or enable this feature for your school.`
          : 'Your account role does not include this section. If you believe this is a mistake, contact the school administrator.'}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link to="/portal" className="btn-primary">
          Back to dashboard
        </Link>
        {planBlocked && canAccessFeature(user.role, 'subscription', features) && (
          <Link to="/portal/subscription" className="btn-outline">
            View subscription
          </Link>
        )}
      </div>
    </div>
  );
}
