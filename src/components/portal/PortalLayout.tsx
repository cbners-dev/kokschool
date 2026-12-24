import { Suspense, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  Bot,
  Building2,
  CalendarCheck2,
  CalendarDays,
  Church,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  Globe,
  IdCard,
  LayoutDashboard,
  LibraryBig,
  ListChecks,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  Swords,
  Tags,
  Timer,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  CreditCard,
  X,
  ExternalLink,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  WifiOff,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { NotificationBell } from '@/components/portal/NotificationBell';
import { SaveToast } from '@/components/portal/SaveToast';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { cn } from '@/lib/cn';
import { buildNotifications, type NotificationItem } from '@/lib/notifications';
import { useNotificationReads } from '@/lib/notificationReads';
import { useAuthStore, ROLE_LABELS, DIVISION_LABELS, type Role } from '@/store/useAuthStore';
import { currentSession, currentTerm, useDataStore } from '@/store/useDataStore';
import { canAccessFeature, type Feature } from '@/lib/access';
import { useActiveDivision } from '@/lib/division';
import { DivisionSwitch } from '@/components/portal/DivisionSwitch';
import { useEntitlementStore } from '@/store/useEntitlementStore';

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  feature: Feature;
  end?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const dashboard: NavItem = { label: 'Dashboard', to: '/portal', icon: LayoutDashboard, feature: 'dashboard', end: true };
const admissions: NavItem = { label: 'Admissions', to: '/portal/admissions', icon: ClipboardList, feature: 'admissions' };
const students: NavItem = { label: 'My Students', to: '/portal/students', icon: Users, feature: 'students' };
const fees: NavItem = { label: 'Fees & Payments', to: '/portal/fees', icon: Wallet, feature: 'fees' };
const paymentApprovals: NavItem = { label: 'Payment Approvals', to: '/portal/payment-approvals', icon: ClipboardCheck, feature: 'fee-approvals' };
const feeCategories: NavItem = { label: 'Fee Categories', to: '/portal/fee-categories', icon: Tags, feature: 'fee-categories' };
const feeAnalytics: NavItem = { label: 'Fee Analytics', to: '/portal/fee-analytics', icon: BarChart3, feature: 'fee-analytics' };
const idCards: NavItem = { label: 'ID Cards', to: '/portal/id-cards', icon: IdCard, feature: 'id-cards' };
const paymentSettings: NavItem = { label: 'Payment Settings', to: '/portal/payment-settings', icon: CreditCard, feature: 'payment-settings' };
const subscription: NavItem = { label: 'Subscription', to: '/portal/subscription', icon: CreditCard, feature: 'subscription' };
const library: NavItem = { label: 'Digital Library', to: '/portal/library', icon: LibraryBig, feature: 'library' };
const results: NavItem = { label: 'Results', to: '/portal/results', icon: FileBarChart2, feature: 'results' };
const attendance: NavItem = { label: 'Attendance', to: '/portal/attendance', icon: CalendarCheck2, feature: 'attendance' };
const lms: NavItem = { label: 'Learning', to: '/portal/lms', icon: BookOpenCheck, feature: 'lms' };
const timetable: NavItem = { label: 'Timetable', to: '/portal/timetable', icon: CalendarDays, feature: 'timetable' };
const announcements: NavItem = { label: 'Announcements', to: '/portal/announcements', icon: Megaphone, feature: 'announcements' };
const messages: NavItem = { label: 'Enquiries', to: '/portal/messages', icon: MessageSquare, feature: 'messages' };
const team: NavItem = { label: 'People Management', to: '/portal/team', icon: UserCog, feature: 'team' };
const website: NavItem = { label: 'Website Content', to: '/portal/website', icon: Globe, feature: 'website' };
const profile: NavItem = { label: 'My Profile', to: '/portal/profile', icon: Settings, feature: 'profile' };
const assignments: NavItem = { label: 'Assignments', to: '/portal/assignments', icon: ListChecks, feature: 'assignments' };
const quizzes: NavItem = { label: 'Weekly Quiz', to: '/portal/quiz', icon: Timer, feature: 'quizzes' };
const achievements: NavItem = { label: 'Points & Rewards', to: '/portal/achievements', icon: Award, feature: 'achievements' };
const reading: NavItem = { label: 'Reading Club', to: '/portal/reading', icon: BookOpen, feature: 'reading' };
const tutor: NavItem = { label: 'AI Tutor', to: '/portal/tutor', icon: Bot, feature: 'tutor' };
const competitions: NavItem = { label: 'Competitions', to: '/portal/competitions', icon: Swords, feature: 'competitions' };
const kingdom: NavItem = { label: 'Kingdom Builders', to: '/portal/kingdom-builders', icon: Church, feature: 'kingdom' };
const progress: NavItem = { label: 'Progress Tracker', to: '/portal/progress', icon: TrendingUp, feature: 'progress' };
const academics: NavItem = { label: 'Academics', to: '/portal/academic-settings', icon: BookOpen, feature: 'academics' };

/* Software owner console — platform controls live outside the school menus. */
const platformOverview: NavItem = { label: 'Platform Overview', to: '/portal', icon: LayoutDashboard, feature: 'platform', end: true };
const platformSchools: NavItem = { label: 'Schools Management', to: '/portal/platform/schools', icon: Building2, feature: 'platform' };
const platformFeatures: NavItem = { label: 'Feature Access', to: '/portal/platform/features', icon: ShieldCheck, feature: 'platform' };
const platformSubscriptions: NavItem = { label: 'Subscriptions', to: '/portal/platform/subscriptions', icon: Wallet, feature: 'platform' };
const platformPaystack: NavItem = { label: 'Paystack Setup', to: '/portal/platform/paystack', icon: CreditCard, feature: 'platform' };
const platformAudit: NavItem = { label: 'Audit Logs', to: '/portal/platform/audit', icon: ScrollText, feature: 'platform' };
const platformSettings: NavItem = { label: 'Platform Settings', to: '/portal/platform/settings', icon: Settings, feature: 'platform' };

const MOBILE_SHORT_LABELS: Record<string, string> = {
  Dashboard: 'Home',
  'Fees & Payments': 'Fees',
  'Payment Approvals': 'Approvals',
  'ID Cards': 'ID Cards',
  'Points & Rewards': 'Rewards',
  'Progress Tracker': 'Progress',
  'Weekly Quiz': 'Quiz',
  'Digital Library': 'Library',
  Assignments: 'Tasks',
  Announcements: 'News',
  'Reading Club': 'Reading',
  'Kingdom Builders': 'Kingdom',
};

const shortLabel = (label: string) => MOBILE_SHORT_LABELS[label] ?? label;

/** Four primary destinations per role, shown in the mobile bottom tab bar. */
function mobileTabsFor(role: Role): NavItem[] {
  switch (role) {
    case 'SOFTWARE_OWNER':
      return [platformOverview, platformSchools, platformFeatures, platformSubscriptions];
    case 'SUPER_ADMIN':
    case 'ADMIN':
    case 'ADMIN_PRIMARY':
    case 'ADMIN_SECONDARY':
      return [dashboard, admissions, students, fees];
    case 'REGISTRAR':
      return [dashboard, admissions, students, announcements];
    case 'ACCOUNTANT':
      return [dashboard, fees, students, announcements];
    case 'LIBRARIAN':
      return [dashboard, library, reading, announcements];
    case 'TEACHER':
      return [dashboard, assignments, quizzes, students];
    case 'PARENT':
      return [dashboard, progress, results, fees];
    case 'STUDENT':
      return [dashboard, assignments, quizzes, progress];
    default:
      return [dashboard, profile];
  }
}

function rawNavFor(role: Role): NavGroup[] {
  switch (role) {
    case 'SOFTWARE_OWNER':
      return [
        { label: 'Overview', items: [platformOverview] },
        { label: 'Schools', items: [platformSchools, platformFeatures, platformSubscriptions] },
        { label: 'Billing', items: [platformPaystack] },
        { label: 'Governance', items: [platformAudit, platformSettings] },
        { label: 'Account', items: [profile] },
      ];
    case 'SUPER_ADMIN':
    case 'ADMIN':
    case 'ADMIN_PRIMARY':
    case 'ADMIN_SECONDARY':
      return [
        { label: 'Overview', items: [dashboard] },
        { label: 'School Operations', items: [admissions, students, fees, paymentApprovals, feeAnalytics, feeCategories, idCards] },
        { label: 'Academics', items: [assignments, quizzes, progress, lms, timetable, results, attendance, library, academics] },
        { label: 'Engagement', items: [achievements, reading, tutor, competitions, kingdom] },
        { label: 'Communication', items: [announcements, messages] },
        { label: 'Administration', items: [website, team, paymentSettings, subscription, profile] },
      ];
    case 'REGISTRAR':
      return [
        { label: 'Overview', items: [dashboard] },
        { label: 'Admissions', items: [admissions, students, idCards] },
        { label: 'Finance', items: [paymentApprovals, feeAnalytics, feeCategories] },
        { label: 'Academics', items: [results, progress] },
        { label: 'Communication', items: [announcements, messages] },
        { label: 'Account', items: [profile] },
      ];
    case 'ACCOUNTANT':
      return [
        { label: 'Overview', items: [dashboard] },
        { label: 'Finance', items: [fees, paymentApprovals, feeAnalytics, feeCategories, students] },
        { label: 'Communication', items: [announcements] },
        { label: 'Account', items: [profile] },
      ];
    case 'LIBRARIAN':
      return [
        { label: 'Overview', items: [dashboard] },
        { label: 'Library', items: [library, reading] },
        { label: 'Communication', items: [announcements] },
        { label: 'Account', items: [profile] },
      ];
    case 'TEACHER':
      return [
        { label: 'Overview', items: [dashboard] },
        { label: 'Teaching', items: [assignments, quizzes, progress, lms, timetable, students, results, attendance] },
        { label: 'Engagement', items: [achievements, reading, tutor, competitions, kingdom, library] },
        { label: 'Communication', items: [announcements] },
        { label: 'Account', items: [profile] },
      ];
    case 'PARENT':
      return [
        { label: 'Overview', items: [dashboard] },
        { label: 'Monitoring', items: [progress, results, attendance, timetable, fees] },
        { label: 'School Life', items: [idCards] },
        { label: 'Communication', items: [announcements] },
        { label: 'Account', items: [profile] },
      ];
    case 'STUDENT':
      return [
        { label: 'Overview', items: [dashboard] },
        { label: 'Daily Learning', items: [assignments, quizzes, lms, reading, tutor] },
        { label: 'Progress & Rewards', items: [progress, achievements, competitions, kingdom, results] },
        { label: 'School Life', items: [timetable, attendance, fees, library, idCards] },
        { label: 'Communication', items: [announcements] },
        { label: 'Account', items: [profile] },
      ];
    default:
      return [{ label: 'Overview', items: [dashboard, profile] }];
  }
}

/**
 * The single gatekeeper for navigation: every item must be allowed by the
 * shared access matrix (`canAccessFeature`), the same function that guards the
 * route. This makes it impossible for a menu to offer a page the role cannot
 * open — the previous hand-written lists drifted out of sync.
 */
function navFor(role: Role, features: readonly Feature[] | null): NavGroup[] {
  return rawNavFor(role)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessFeature(role, item.feature, features)),
    }))
    .filter((group) => group.items.length > 0);
}

export function PortalLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const features = useEntitlementStore((s) => s.features);
  const { division: activeDivision } = useActiveDivision();
  const enquiries = useDataStore((s) => s.enquiries);
  const announcements = useDataStore((s) => s.announcements);
  const students = useDataStore((s) => s.students);
  const applications = useDataStore((s) => s.applications);
  const assignments = useDataStore((s) => s.assignments);
  const submissions = useDataStore((s) => s.submissions);
  const quizzes = useDataStore((s) => s.quizzes);
  const quizAttempts = useDataStore((s) => s.quizAttempts);
  const results = useDataStore((s) => s.results);
  const platformSettings = useDataStore((s) => s.platformSettings);
  const session = platformSettings?.currentSession || currentSession;
  const term = platformSettings?.currentTerm || currentTerm;
  const { readIds, markRead, markAllRead } = useNotificationReads(user?.id);
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  if (!user) return null;

  const groups = navFor(user.role, features);
  // The software owner sits above the schools; school-level notifications do
  // not apply to that console.
  const notifications =
    user.role === 'SOFTWARE_OWNER'
      ? []
      : buildNotifications({
          role: user.role,
          division: activeDivision,
          linkedStudentIds: user.linkedStudentIds,
          students,
          announcements,
          assignments,
          submissions,
          quizzes,
          quizAttempts,
          results,
          enquiries,
          applications,
          currentSession: session,
          currentTerm: term,
        });
  const unreadNotifications = notifications.filter((item) => !readIds.includes(item.id));
  const badges: Record<string, number> = {};
  for (const item of unreadNotifications) {
    badges[item.href] = (badges[item.href] ?? 0) + 1;
  }

  const handleLogout = () => {
    logout();
    navigate('/portal/login');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside
        className="fixed inset-y-0 left-0 z-40 hidden w-[264px] flex-col border-r border-white/5 bg-brand-ink text-white transition-transform duration-200 lg:flex"
        style={{ transform: sidebarCollapsed ? 'translateX(-264px)' : 'translateX(0)' }}
      >
        <SidebarBody groups={groups} user={user} onLogout={handleLogout} badges={badges} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-brand-ink/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[280px] flex-col bg-brand-ink text-white shadow-2xl">
            <div className="absolute right-3 top-3 z-10">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 hover:bg-white/10"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarBody groups={groups} user={user} onLogout={handleLogout} badges={badges} />
          </aside>
        </div>
      )}

      <div
        className={cn(
          'transition-[padding] duration-200',
          sidebarCollapsed ? 'lg:pl-0' : 'lg:pl-[264px]',
        )}
      >
        <Topbar
          onMenu={() => setMobileOpen(true)}
          notifications={notifications}
          readIds={readIds}
          onRead={(id) => markRead([id])}
          onMarkAllRead={markAllRead}
          setSidebarCollapsed={setSidebarCollapsed}
          sidebarCollapsed={sidebarCollapsed}
        />
        <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-8 lg:pt-8">
          {!online && (
            <div
              className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800"
              role="status"
              aria-live="polite"
            >
              <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-bold">You are offline</p>
                <p className="mt-0.5 leading-5 text-amber-700">
                  Previously viewed learning material and saved assignment drafts are still available. New
                  submissions, messages and payments will sync when the connection returns.
                </p>
              </div>
            </div>
          )}
          <Suspense
            fallback={
              <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-brand-red/20 border-t-brand-red motion-safe:animate-spin" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
        <footer className="mx-auto flex w-full max-w-7xl flex-col items-center gap-2 px-4 pb-24 text-center text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:text-left lg:px-8 lg:pb-8">
          <p>
            © {new Date().getFullYear()} King of Kings International City Schools
            <span className="hidden sm:inline"> — </span>
            <span className="block sm:inline">Digital School Platform</span>
          </p>
          <p>Division: {user.role === 'SOFTWARE_OWNER' ? 'Platform-wide' : DIVISION_LABELS[activeDivision]}</p>
        </footer>
      </div>

      <MobileTabBar
        role={user.role}
        badges={badges}
        onMore={() => setMobileOpen(true)}
        moreOpen={mobileOpen}
      />

      <SaveToast />
    </div>
  );
}

function MobileTabBar({
  role,
  badges,
  onMore,
  moreOpen,
}: {
  role: Role;
  badges: Record<string, number>;
  onMore: () => void;
  moreOpen: boolean;
}) {
  const features = useEntitlementStore((s) => s.features);
  const tabs = mobileTabsFor(role).filter((item) => canAccessFeature(role, item.feature, features));

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-18px_rgba(0,0,0,0.35)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex max-w-lg items-stretch px-1">
        {tabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                'relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold transition-colors',
                isActive ? 'text-brand-red' : 'text-slate-500 hover:text-brand-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
                    isActive ? 'bg-brand-red/10' : 'bg-transparent',
                  )}
                >
                  <item.icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.2 : 1.9} />
                </span>
                <span className="max-w-full truncate leading-none">{shortLabel(item.label)}</span>
                {(badges[item.to] ?? 0) > 0 && (
                  <span className="absolute right-2 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-red px-1 text-[9px] font-extrabold text-white">
                    {badges[item.to]}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}

        <button
          type="button"
          onClick={onMore}
          aria-expanded={moreOpen}
          aria-label="Open full menu"
          className={cn(
            'relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-bold transition-colors',
            moreOpen ? 'text-brand-red' : 'text-slate-500 hover:text-brand-ink',
          )}
        >
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-lg transition-colors',
              moreOpen ? 'bg-brand-red/10' : 'bg-transparent',
            )}
          >
            <Menu className="h-[19px] w-[19px]" strokeWidth={1.9} />
          </span>
          <span className="leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}

function SidebarBody({
  groups,
  user,
  onLogout,
  badges,
}: {
  groups: NavGroup[];
  user: NonNullable<ReturnType<typeof useAuthStore.getState>['user']>;
  onLogout: () => void;
  badges: Record<string, number>;
}) {
  const location = useLocation();
  const { division: activeDivision, canSwitch } = useActiveDivision();
  const storageKey = `kok:portal-nav:${user.role}`;

  const pinnedItem = groups
    .flatMap((g) => g.items)
    .find(
      (item) =>
        item.feature === 'dashboard' ||
        (user.role === 'SOFTWARE_OWNER' && item.feature === 'platform' && item.to === '/portal'),
    );
  const otherGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) =>
        pinnedItem
          ? !(item.to === pinnedItem.to && item.feature === pinnedItem.feature)
          : true,
      ),
    }))
    .filter((g) => g.items.length > 0);

  const activeGroup = otherGroups.find((g) =>
    g.items.some((i) => location.pathname === i.to || location.pathname.startsWith(`${i.to}/`)),
  )?.label;

  const [openGroups, setOpenGroups] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const saved = raw ? (JSON.parse(raw) as unknown) : null;
      if (Array.isArray(saved)) {
        const valid = saved.filter((v): v is string => typeof v === 'string' && otherGroups.some((g) => g.label === v));
        if (valid.length > 0) return valid;
      }
    } catch {
      /* ignore */
    }
    // The owner console has only a handful of groups; show them all so the
    // platform sections are discoverable on first visit.
    if (user.role === 'SOFTWARE_OWNER') return otherGroups.map((g) => g.label);
    // School administrators need the Subscription page discoverable without
    // hunting through a collapsed group.
    if (activeGroup) return [activeGroup];
    const administration = otherGroups.find((g) => g.label === 'Administration');
    return administration ? [administration.label] : [];
  });

  // Keep the active route's group open (and persisted) when navigating.
  useEffect(() => {
    if (!activeGroup) return;
    setOpenGroups((prev) => (prev.includes(activeGroup) ? prev : [...prev, activeGroup]));
  }, [activeGroup]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(openGroups));
    } catch {
      /* ignore */
    }
  }, [openGroups, storageKey]);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => (prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]));
  };

  return (
    <>
      <div className="flex h-[72px] shrink-0 items-center overflow-hidden border-b border-white/5 px-5">
        <Logo showText inverse imgClassName="p-0.5" />
      </div>

      <div className="border-b border-white/5 px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/30">Signed in as</p>
        <p className="mt-1 truncate text-sm font-bold text-white">{user.name}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-brand-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-gold">
            {ROLE_LABELS[user.role]}
          </span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/60">
            {user.role === 'SOFTWARE_OWNER' ? 'Platform' : DIVISION_LABELS[activeDivision]}
          </span>
        </div>
        {canSwitch && user.role !== 'SOFTWARE_OWNER' && (
          <div className="mt-3">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/30">Viewing school</p>
            <DivisionSwitch inverse className="w-full justify-center" />
          </div>
        )}
      </div>

      {/* Primary overview stays pinned while the rest of the menu scrolls. */}
      {pinnedItem && (
        <div className="shrink-0 border-b border-white/5 px-3 py-3">
          <NavLink
            to={pinnedItem.to}
            end={pinnedItem.end}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors',
                isActive ? 'bg-brand-red text-white shadow-brand' : 'text-white/65 hover:bg-white/5 hover:text-white',
              )
            }
          >
            <pinnedItem.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
            <span className="flex-1">{pinnedItem.label}</span>
            {(badges[pinnedItem.to] ?? 0) > 0 && (
              <span className="rounded-full bg-brand-gold px-1.5 py-0.5 text-[10px] font-extrabold text-brand-ink">
                {badges[pinnedItem.to]}
              </span>
            )}
          </NavLink>
        </div>
      )}

      <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-4" aria-label="Portal navigation">
        {otherGroups.map((group) => {
          const open = openGroups.includes(group.label);
          const groupHasActive = group.items.some(
            (i) => location.pathname === i.to || location.pathname.startsWith(`${i.to}/`),
          );
          return (
            <div key={group.label} className="rounded-lg">
              <button
                type="button"
                onClick={() => toggleGroup(group.label)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-[0.16em] transition-colors',
                  groupHasActive ? 'text-white/50' : 'text-white/30 hover:bg-white/5 hover:text-white/60',
                )}
                aria-expanded={open}
              >
                <span className="flex-1 text-left">{group.label}</span>
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
              </button>
              {open && (
                <div className="mt-1 space-y-0.5">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors',
                          isActive
                            ? 'bg-brand-red text-white shadow-brand'
                            : 'text-white/65 hover:bg-white/5 hover:text-white',
                        )
                      }
                    >
                      <item.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
                      <span className="flex-1">{item.label}</span>
                      {(badges[item.to] ?? 0) > 0 && (
                        <span className="rounded-full bg-brand-gold px-1.5 py-0.5 text-[10px] font-extrabold text-brand-ink">
                          {badges[item.to]}
                        </span>
                      )}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 space-y-1 border-t border-white/5 p-3">
        <a
          href="/"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold text-white/60 transition-colors hover:bg-white/5 hover:text-white"
        >
          <ExternalLink className="h-[18px] w-[18px]" strokeWidth={1.9} />
          Visit public website
        </a>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-semibold text-white/60 transition-colors hover:bg-brand-red/20 hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.9} />
          Sign out
        </button>
      </div>
    </>
  );
}

const titleMap: Array<{ match: string; title: string; subtitle: string }> = [
  { match: '/portal/admissions', title: 'Admissions', subtitle: 'Applications, assessments and offers' },
  { match: '/portal/students', title: 'Students', subtitle: 'Student directory and records' },
  { match: '/portal/fees', title: 'Fees & Payments', subtitle: 'Balances, arrears and receipts' },
  { match: '/portal/fee-analytics', title: 'Fee Analytics', subtitle: 'Collection analysis by category, class and term' },
  { match: '/portal/fee-categories', title: 'Fee Categories', subtitle: 'Published fee schedule by division' },
  { match: '/portal/library', title: 'Digital Library', subtitle: 'Books, e-resources and past questions' },
  { match: '/portal/lms', title: 'Learning Management', subtitle: 'Notes, videos, assignments and assessments' },
  { match: '/portal/timetable', title: 'Timetable', subtitle: 'Weekly class and teaching schedule' },
  { match: '/portal/results', title: 'Results', subtitle: 'Continuous assessment and examinations' },
  { match: '/portal/attendance', title: 'Attendance', subtitle: 'Daily attendance and punctuality' },
  { match: '/portal/announcements', title: 'Announcements', subtitle: 'School notices and updates' },
  { match: '/portal/messages', title: 'Enquiries', subtitle: 'Messages from the public website' },
  { match: '/portal/website', title: 'Website Content', subtitle: 'News, events, gallery and site details' },
  { match: '/portal/team', title: 'People Management', subtitle: 'Manage students, parents, staff and teachers' },
  { match: '/portal/profile', title: 'My Profile', subtitle: 'Your account details' },
  { match: '/portal/assignments', title: 'Assignments', subtitle: 'Daily class work, submissions and feedback' },
  { match: '/portal/quiz', title: 'Weekly Quiz', subtitle: 'Friday challenge, scores and rankings' },
  { match: '/portal/achievements', title: 'Points & Rewards', subtitle: 'Points, badges and redeemable rewards' },
  { match: '/portal/reading', title: 'Reading Club', subtitle: 'Weekend reading and comprehension challenges' },
  { match: '/portal/tutor', title: 'AI Tutor', subtitle: 'Personal study coach with child-safety controls' },
  { match: '/portal/competitions', title: 'Competitions', subtitle: 'Termly inter-class academic challenge' },
  { match: '/portal/kingdom-builders', title: 'Kingdom Builders', subtitle: 'Devotionals, Bible knowledge and character' },
  { match: '/portal/progress', title: 'Progress Tracker', subtitle: 'Performance charts, class position and report cards' },
  { match: '/portal/platform/schools', title: 'Schools Management', subtitle: 'Activate tenants, maintenance and Paystack environments' },
  { match: '/portal/platform/features', title: 'Feature Access', subtitle: 'Plan features and per-school overrides' },
  { match: '/portal/platform/subscriptions', title: 'Subscriptions', subtitle: 'Software billing from schools to the platform owner' },
  { match: '/portal/platform/paystack', title: 'Paystack Setup', subtitle: 'Owner and school payment credentials' },
  { match: '/portal/platform/audit', title: 'Audit Logs', subtitle: 'Every platform-level action' },
  { match: '/portal/platform/settings', title: 'Platform Settings', subtitle: 'Owner contact details and demo data' },
  { match: '/portal/subscription', title: 'Subscription', subtitle: "Your school's software plan, invoices and renewal" },
  { match: '/portal', title: 'Dashboard', subtitle: 'A live overview of your school' },
];

function Topbar({
  onMenu,
  notifications,
  readIds,
  onRead,
  onMarkAllRead,
  setSidebarCollapsed,
  sidebarCollapsed,
}: {
  onMenu: () => void;
  notifications: NotificationItem[];
  readIds: string[];
  onRead: (id: string) => void;
  onMarkAllRead: (ids: string[]) => void;
  setSidebarCollapsed: Dispatch<SetStateAction<boolean>>;
  sidebarCollapsed: boolean;
}) {
  const { user, logout } = useAuthStore();
  const { canSwitch } = useActiveDivision();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  if (!user) return null;
  const meta =
    [...titleMap]
      .sort((a, b) => b.match.length - a.match.length)
      .find((m) => location.pathname === m.match || location.pathname.startsWith(`${m.match}/`)) ??
    titleMap[titleMap.length - 1];
  const pageMeta =
    user.role === 'SOFTWARE_OWNER' && location.pathname === '/portal'
      ? { ...meta, title: 'Platform Overview', subtitle: 'Tenants, subscriptions and platform health' }
      : meta;

  return (
    <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-[72px] w-full max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 text-brand-ink lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-brand-ink sm:text-lg">{pageMeta.title}</h1>
          <p className="hidden truncate text-[11px] text-slate-400 sm:block">{pageMeta.subtitle}</p>
        </div>

        {canSwitch && user.role !== 'SOFTWARE_OWNER' && <DivisionSwitch className="hidden sm:inline-flex" />}

        <ThemeToggle />

        {/* Sidebar collapse button */}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((v) => !v)}
          className="hidden h-10 w-10 items-center justify-center rounded-xl border border-black/10 text-slate-500 transition-colors hover:border-brand-red/30 hover:text-brand-ink lg:flex"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
        </button>

        <NotificationBell
          items={notifications}
          readIds={readIds}
          onRead={onRead}
          onMarkAllRead={onMarkAllRead}
        />

        <div className="relative" ref={ref}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2 rounded-xl border border-black/10 py-1.5 pl-1.5 pr-2 transition-colors hover:border-brand-red/30"
            aria-expanded={menuOpen}
          >
            <img
              src={user?.avatarUrl || '/brand/avatar-placeholder.svg'}
              alt={user?.name}
              className="h-7 w-7 shrink-0 rounded-lg object-cover"
            />
            <span className="hidden text-left sm:block">
              <span className="block max-w-[130px] truncate text-[12px] font-bold text-brand-ink">{user.name}</span>
              <span className="block text-[10px] font-medium text-slate-400">{ROLE_LABELS[user.role]}</span>
            </span>
            <ChevronDown className={cn('h-3.5 w-3.5 text-slate-400 transition-transform', menuOpen && 'rotate-180')} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-xl border border-black/5 bg-white p-1.5 shadow-xl">
              <div className="border-b border-black/5 px-3 py-2.5">
                <p className="truncate text-xs font-bold text-brand-ink">{user.name}</p>
                <p className="truncate text-[11px] text-slate-400">{user.email}</p>
              </div>
              <Link
                to="/portal/profile"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-50"
              >
                <Settings className="h-4 w-4" /> My profile
              </Link>
              <Link
                to="/portal/announcements"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-600 hover:bg-slate-50"
              >
                <Megaphone className="h-4 w-4" /> Announcements
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/portal/login');
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-brand-red hover:bg-brand-red/5"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

