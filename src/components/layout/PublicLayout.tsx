import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { BackToTop } from '@/components/ui/BackToTop';
import { RouteFallback } from '@/components/ui/RouteFallback';

const titles: Record<string, string> = {
  '/': 'King of Kings International City Schools | Nursery & Primary · High School',
  '/about': 'About Us | King of Kings International City Schools',
  '/nursery-primary': 'Nursery & Primary School | King of Kings International City Schools',
  '/high-school': 'International High School | King of Kings International City Schools',
  '/admissions': 'Admissions | King of Kings International City Schools',
  '/gallery': 'School Life & Gallery | King of Kings International City Schools',
  '/news': 'News & Events | King of Kings International City Schools',
  '/events': 'School Calendar | King of Kings International City Schools',
  '/facilities': 'Campus & Facilities | King of Kings International City Schools',
  '/policies': 'School Policies | King of Kings International City Schools',
  '/contact': 'Contact Us | King of Kings International City Schools',
  '/alumni': 'Alumni | King of Kings International City Schools',
};

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.title = titles[pathname] ?? 'King of Kings International City Schools';
  }, [pathname]);
  return null;
}

export function PublicLayout() {
  return (
    <div id="top" className="flex min-h-screen flex-col bg-white">
      <ScrollToTop />
      <SiteHeader />
      <main className="flex-1">
        <Suspense fallback={<RouteFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
      <BackToTop />
    </div>
  );
}
