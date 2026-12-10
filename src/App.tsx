import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { PortalLayout } from '@/components/portal/PortalLayout';
import { RequireAuth, RequireRole } from '@/components/portal/Guards';
import { RouteFallback } from '@/components/ui/RouteFallback';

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
const PortalLibrary = lazy(() => import('@/pages/portal/Library'));
const PortalLms = lazy(() => import('@/pages/portal/Lms'));
const PortalTimetable = lazy(() => import('@/pages/portal/Timetable'));
const PortalResults = lazy(() => import('@/pages/portal/Results'));
const PortalAttendance = lazy(() => import('@/pages/portal/Attendance'));
const PortalAnnouncements = lazy(() => import('@/pages/portal/Announcements'));
const PortalMessages = lazy(() => import('@/pages/portal/Messages'));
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
          <Route
            path="admissions"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'REGISTRAR']}>
                <PortalAdmissions />
              </RequireRole>
            }
          />
          <Route
            path="students"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'REGISTRAR', 'ACCOUNTANT', 'TEACHER']}>
                <PortalStudents />
              </RequireRole>
            }
          />
          <Route
            path="fees"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'ACCOUNTANT', 'PARENT', 'STUDENT']}>
                <PortalFees />
              </RequireRole>
            }
          />
          <Route path="library" element={<PortalLibrary />} />
          <Route path="lms" element={<PortalLms />} />
          <Route
            path="assignments"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'PARENT', 'STUDENT']}>
                <PortalAssignments />
              </RequireRole>
            }
          />
          <Route
            path="quiz"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'PARENT', 'STUDENT']}>
                <PortalQuizzes />
              </RequireRole>
            }
          />
          <Route
            path="achievements"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'REGISTRAR', 'PARENT', 'STUDENT']}>
                <PortalAchievements />
              </RequireRole>
            }
          />
          <Route path="reading" element={<PortalReading />} />
          <Route path="tutor" element={<PortalTutor />} />
          <Route path="competitions" element={<PortalCompetitions />} />
          <Route path="kingdom-builders" element={<PortalKingdomBuilders />} />
          <Route
            path="progress"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'REGISTRAR', 'TEACHER', 'PARENT', 'STUDENT']}>
                <PortalProgress />
              </RequireRole>
            }
          />
          <Route path="timetable" element={<PortalTimetable />} />
          <Route
            path="results"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'REGISTRAR', 'TEACHER', 'PARENT', 'STUDENT']}>
                <PortalResults />
              </RequireRole>
            }
          />
          <Route
            path="attendance"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'TEACHER', 'PARENT', 'STUDENT']}>
                <PortalAttendance />
              </RequireRole>
            }
          />
          <Route path="announcements" element={<PortalAnnouncements />} />
          <Route
            path="messages"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN', 'REGISTRAR']}>
                <PortalMessages />
              </RequireRole>
            }
          />
          <Route
            path="team"
            element={
              <RequireRole roles={['SUPER_ADMIN', 'ADMIN']}>
                <PortalTeam />
              </RequireRole>
            }
          />
          <Route path="profile" element={<PortalProfile />} />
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
