import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Logo } from '@/components/brand/Logo';
import { Icon } from '@/components/ui/Icon';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { cn } from '@/lib/cn';
import { school } from '@/data/school';
import { useSiteContentStore } from '@/store/useSiteContentStore';

const primaryLinks = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Admissions', href: '/admissions' },
  { label: 'School Life', href: '/gallery' },
  { label: 'News & Events', href: '/news' },
  { label: 'Contact', href: '/contact' },
];

const divisionLinks = [
  { label: 'Nursery & Primary School', href: '/nursery-primary', desc: 'Nursery 1 – Primary 6' },
  { label: 'International High School', href: '/high-school', desc: 'JSS 1 – SSS 3' },
];

export function SiteHeader() {
  const settings = useSiteContentStore((s) => s.content.settings);
  const contact = {
    ...school.contact,
    phone: settings.phone,
    email: settings.email,
    admissionsEmail: settings.admissionsEmail,
    address: settings.address,
    hours: settings.hours,
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [schoolsOpen, setSchoolsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setSchoolsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock body scroll while the full-screen mobile menu is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-50">
      {/* Utility bar */}
      <div className="hidden bg-brand-ink text-white/80 md:block">
        <div className="container-site flex h-9 items-center justify-between text-[11px] font-medium">
          <div className="flex items-center gap-5">
            <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="flex items-center gap-1.5 hover:text-brand-gold">
              <Icon name="Phone" className="h-3.5 w-3.5 text-brand-gold" />
              {contact.phone}
            </a>
            <a href={`mailto:${contact.email}`} className="flex items-center gap-1.5 hover:text-brand-gold">
              <Icon name="Mail" className="h-3.5 w-3.5 text-brand-gold" />
              {contact.email}
            </a>
          </div>
          <div className="flex items-center gap-5">
            <span className="flex items-center gap-1.5">
              <Icon name="Clock" className="h-3.5 w-3.5 text-brand-gold" />
              {contact.hours}
            </span>
            <Link to="/portal/login" className="flex items-center gap-1.5 font-semibold text-brand-gold hover:text-white">
              <Icon name="ShieldCheck" className="h-3.5 w-3.5" />
              Parent & Staff Portal
            </Link>
          </div>
        </div>
      </div>

      {/* Main nav */}
      <div
        className={cn(
          'border-b bg-white/95 backdrop-blur transition-shadow duration-200',
          scrolled ? 'border-black/5 shadow-[0_8px_30px_-18px_rgba(0,0,0,0.45)]' : 'border-transparent',
        )}
      >
        <div className="container-site flex h-[72px] items-center justify-between gap-4">
          <Logo showText />

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
            {primaryLinks.slice(0, 2).map((link) => (
              <NavItem key={link.href} {...link} />
            ))}

            <div className="relative" onMouseEnter={() => setSchoolsOpen(true)} onMouseLeave={() => setSchoolsOpen(false)}>
              <button
                type="button"
                className={cn(
                  'flex items-center gap-1 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors',
                  schoolsOpen || location.pathname.includes('nursery') || location.pathname.includes('high-school')
                    ? 'text-brand-red'
                    : 'text-slate-700 hover:text-brand-red',
                )}
                aria-expanded={schoolsOpen}
                onClick={() => setSchoolsOpen((v) => !v)}
              >
                Our Schools
                <Icon name="ChevronDown" className={cn('h-3.5 w-3.5 transition-transform', schoolsOpen && 'rotate-180')} />
              </button>
              {schoolsOpen && (
                <div className="absolute left-0 top-full w-[320px] pt-2">
                  <div className="overflow-hidden rounded-2xl border border-black/5 bg-white p-2 shadow-2xl">
                    {divisionLinks.map((d) => (
                      <Link
                        key={d.href}
                        to={d.href}
                        className="flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-brand-cream"
                      >
                        <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-brand-gold/20 text-brand-red">
                          <Icon name="GraduationCap" className="h-4 w-4" />
                        </span>
                        <span>
                          <span className="block text-sm font-bold text-brand-ink">{d.label}</span>
                          <span className="block text-xs text-slate-500">{d.desc}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {primaryLinks.slice(2).map((link) => (
              <NavItem key={link.href} {...link} />
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <ThemeToggle />
            <Link to="/admissions#apply" className="btn-primary !px-4 !py-2.5 text-[13px]">
              Apply for Admission
              <Icon name="ArrowRight" className="h-4 w-4" />
            </Link>
            <Link to="/portal/login" className="btn-outline !px-4 !py-2.5 text-[13px]">
              Portal
            </Link>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-black/10 text-brand-ink"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
            >
              <Icon name={mobileOpen ? 'X' : 'Menu'} className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu — full-screen sheet */}
      {mobileOpen && (
        <div className="fixed inset-x-0 bottom-0 top-[72px] z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Site menu">
          <div
            className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative max-h-full overflow-y-auto border-b border-black/5 bg-white shadow-2xl">
            <div className="container-site space-y-1 py-4 pb-8">
              {primaryLinks.slice(0, 2).map((link) => (
                <MobileLink key={link.href} {...link} />
              ))}
              <div className="rounded-xl bg-brand-cream/70 p-2">
                <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-brand-red">
                  Our Schools
                </p>
                {divisionLinks.map((d) => (
                  <MobileLink key={d.href} {...d} />
                ))}
              </div>
              {primaryLinks.slice(2).map((link) => (
                <MobileLink key={link.href} {...link} />
              ))}

              <div className="grid grid-cols-2 gap-2 pt-3">
                <Link to="/admissions#apply" className="btn-primary !px-3 text-[13px]">
                  Apply
                </Link>
                <Link to="/portal/login" className="btn-outline !px-3 text-[13px]">
                  Portal
                </Link>
              </div>

              <div className="mt-2 grid gap-2 rounded-xl border border-black/5 p-3 sm:grid-cols-2">
                <a
                  href={`tel:${contact.phone.replace(/\s/g, '')}`}
                  className="flex items-center gap-2 text-[12px] font-semibold text-slate-600"
                >
                  <Icon name="Phone" className="h-4 w-4 text-brand-red" />
                  {contact.phone}
                </a>
                <a
                  href={`mailto:${contact.email}`}
                  className="flex items-center gap-2 break-all text-[12px] font-semibold text-slate-600"
                >
                  <Icon name="Mail" className="h-4 w-4 shrink-0 text-brand-red" />
                  {contact.email}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function NavItem({ label, href }: { label: string; href: string }) {
  return (
    <NavLink
      to={href}
      end={href === '/'}
      className={({ isActive }) =>
        cn(
          'rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors',
          isActive ? 'text-brand-red' : 'text-slate-700 hover:text-brand-red',
        )
      }
    >
      {label}
    </NavLink>
  );
}

function MobileLink({ label, href }: { label: string; href: string }) {
  return (
    <NavLink
      to={href}
      end={href === '/'}
      className={({ isActive }) =>
        cn(
          'flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold transition-colors',
          isActive ? 'bg-brand-red/5 text-brand-red' : 'text-slate-700 hover:bg-slate-50',
        )
      }
    >
      {label}
      <Icon name="ArrowRight" className="h-4 w-4 opacity-40" />
    </NavLink>
  );
}
