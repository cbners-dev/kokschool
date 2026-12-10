import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, type Role } from '@/store/useAuthStore';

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
