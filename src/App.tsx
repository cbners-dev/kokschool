import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PortalLayout } from '@/components/portal/PortalLayout';
import { RequireAuth, RequireRole } from '@/components/portal/Guards';
import { RouteFallback } from '@/components/ui/RouteFallback';
import { rolesFor } from '@/lib/access';

const HomePage = lazy(() => import('@/pages/Home'));
const AboutPage = lazy(() => import('@/pages/About'));
const AdmissionsPage = lazy(() => import('@/pages/Admissions'));
const DivisionPage = lazy(() =>
  import('@/pages/DivisionPage').then((m) => ({ default: m.DivisionPage })),
);
const GalleryPage = lazy(() => import('@/pages/Gallery'));
const NewsPage = lazy(() => import('@/pages/News'));
const EventsPage = lazy(() => import('@/pages/Events'));
const FacilitiesPage = lazy(() => import('@/pages/Facilities'));
const PoliciesPage = lazy(() => import('@/pages/Policies'));
const ContactPage = lazy(() => import('@/pages/Contact'));
const AlumniPage = lazy(() => import('@/pages/Alumni'));
const NotFound = lazy(() => import('@/pages/NotFound'));

const PortalLogin = lazy(() => import('@/pages/portal/Login'));
const PortalDashboard = lazy(() => import('@/pages/portal/Dashboard'));
const PortalAdmissions = lazy(() => import('@/pages/portal/Admissions'));
const PortalStudents = lazy(() => import('@/pages/portal/Students'));
const PortalFees = lazy(() => import('@/pages/portal/Fees'));
const PortalFeeCategories = lazy(() => import('@/pages/portal/FeeCategories'));
const PortalPaymentSettings = lazy(() => import('@/pages/portal/PaymentSettings'));
const PortalLibrary = lazy(() => import('@/pages/portal/Library'));
const PortalLms = lazy(() => import('@/pages/portal/Lms'));
const PortalTimetable = lazy(() => import('@/pages/portal/Timetable'));
const PortalResults = lazy(() => import('@/pages/portal/Results'));
const PortalAttendance = lazy(() => import('@/pages/portal/Attendance'));
const PortalAnnouncements = lazy(() => import('@/pages/portal/Announcements'));
const PortalMessages = lazy(() => import('@/pages/portal/Messages'));
const PortalWebsite = lazy(() => import('@/pages/portal/WebsiteContent'));
const PortalTeam = lazy(() => import('@/pages/portal/Team'));
const PortalProfile = lazy(() => import('@/pages/portal/Profile'));
const PortalAssignments = lazy(() => import('@/pages/portal/Assignments'));
const PortalQuizzes = lazy(() => import('@/pages/portal/Quizzes'));
const PortalAchievements = lazy(() => import('@/pages/portal/Achievements'));
const PortalReading = lazy(() => import('@/pages/portal/Reading'));
const PortalTutor = lazy(() => import('@/pages/portal/Tutor'));
const PortalCompetitions = lazy(() => import('@/pages/portal/Competitions'));
const PortalKingdomBuilders = lazy(() => import('@/pages/portal/KingdomBuilders'));
const PortalProgress = lazy(() => import('@/pages/portal/Progress'));

/** Every portal route is wrapped in the same role list used by the sidebar. */
function RoleRoute({ feature, children }: { feature: Parameters<typeof rolesFor>[0]; children: React.ReactNode }) {
  return <RequireRole roles={rolesFor(feature)}>{children}</RequireRole>;
}

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public website */}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="nursery-primary" element={<DivisionPage slug="nursery-primary" />} />
          <Route path="high-school" element={<DivisionPage slug="high-school" />} />
          <Route path="admissions" element={<AdmissionsPage />} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="news" element={<NewsPage />} />
          <Route path="events" element={<EventsPage />} />
          <Route path="facilities" element={<FacilitiesPage />} />
          <Route path="policies" element={<PoliciesPage />} />
          <Route path="contact" element={<ContactPage />} />
          <Route path="alumni" element={<AlumniPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Portal sign-in (standalone layout) */}
        <Route path="/portal/login" element={<PortalLogin />} />

        {/* Protected portal */}
        <Route
          path="/portal"
          element={
            <RequireAuth>
              <PortalLayout />
            </RequireAuth>
          }
        >
          <Route index element={<PortalDashboard />} />
          <Route path="admissions" element={<RoleRoute feature="admissions"><PortalAdmissions /></RoleRoute>} />
          <Route path="students" element={<RoleRoute feature="students"><PortalStudents /></RoleRoute>} />
          <Route path="fees" element={<RoleRoute feature="fees"><PortalFees /></RoleRoute>} />
          <Route path="fee-categories" element={<RoleRoute feature="fee-categories"><PortalFeeCategories /></RoleRoute>} />
          <Route path="payment-settings" element={<RoleRoute feature="payment-settings"><PortalPaymentSettings /></RoleRoute>} />
          <Route path="library" element={<RoleRoute feature="library"><PortalLibrary /></RoleRoute>} />
          <Route path="lms" element={<RoleRoute feature="lms"><PortalLms /></RoleRoute>} />
          <Route path="assignments" element={<RoleRoute feature="assignments"><PortalAssignments /></RoleRoute>} />
          <Route path="quiz" element={<RoleRoute feature="quizzes"><PortalQuizzes /></RoleRoute>} />
          <Route path="achievements" element={<RoleRoute feature="achievements"><PortalAchievements /></RoleRoute>} />
          <Route path="reading" element={<RoleRoute feature="reading"><PortalReading /></RoleRoute>} />
          <Route path="tutor" element={<RoleRoute feature="tutor"><PortalTutor /></RoleRoute>} />
          <Route path="competitions" element={<RoleRoute feature="competitions"><PortalCompetitions /></RoleRoute>} />
          <Route path="kingdom-builders" element={<RoleRoute feature="kingdom"><PortalKingdomBuilders /></RoleRoute>} />
          <Route path="progress" element={<RoleRoute feature="progress"><PortalProgress /></RoleRoute>} />
          <Route path="timetable" element={<RoleRoute feature="timetable"><PortalTimetable /></RoleRoute>} />
          <Route path="results" element={<RoleRoute feature="results"><PortalResults /></RoleRoute>} />
          <Route path="attendance" element={<RoleRoute feature="attendance"><PortalAttendance /></RoleRoute>} />
          <Route path="announcements" element={<RoleRoute feature="announcements"><PortalAnnouncements /></RoleRoute>} />
          <Route path="messages" element={<RoleRoute feature="messages"><PortalMessages /></RoleRoute>} />
          <Route path="website" element={<RoleRoute feature="website"><PortalWebsite /></RoleRoute>} />
          <Route path="team" element={<RoleRoute feature="team"><PortalTeam /></RoleRoute>} />
          <Route path="profile" element={<RoleRoute feature="profile"><PortalProfile /></RoleRoute>} />
          <Route
            path="*"
            element={
              <div className="py-16 text-center">
                <p className="font-display text-5xl font-bold text-brand-gold/40">404</p>
                <h1 className="mt-2 font-display text-2xl font-bold text-brand-ink">Portal page not found</h1>
                <p className="mt-2 text-sm text-slate-500">The page you requested does not exist in the portal.</p>
                <Link to="/portal" className="btn-primary mt-6">
                  Back to dashboard
                </Link>
              </div>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
}
