import { Link } from 'react-router-dom';
import { Logo } from '@/components/brand/Logo';
import { Icon } from '@/components/ui/Icon';
import { school } from '@/data/school';
import { useSiteContentStore } from '@/store/useSiteContentStore';

const quickLinks = [
  { label: 'About Us', href: '/about' },
  { label: 'Admissions', href: '/admissions' },
  { label: 'School Life', href: '/gallery' },
  { label: 'News & Events', href: '/news' },
  { label: 'Facilities', href: '/facilities' },
  { label: 'Alumni', href: '/alumni' },
];

const portalLinks = [
  { label: 'Parent Portal', href: '/portal/login' },
  { label: 'Student Portal', href: '/portal/login' },
  { label: 'Staff Portal', href: '/portal/login' },
  { label: 'Apply Online', href: '/admissions#apply' },
];

export function SiteFooter() {
  const settings = useSiteContentStore((s) => s.content.settings);
  const contact = {
    ...school.contact,
    phone: settings.phone,
    email: settings.email,
    admissionsEmail: settings.admissionsEmail,
    address: settings.address,
    hours: settings.hours,
  };
  return (
    <footer className="relative overflow-hidden bg-brand-ink text-white">
      <div className="absolute inset-0 crest-grid opacity-40" />
      <div className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-brand-red/15 blur-3xl" />
      <div className="absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-brand-gold/10 blur-3xl" />

      <div className="container-site relative py-14 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Logo showText inverse />
            <p className="mt-5 max-w-sm text-sm leading-6 text-white/60">
              A modern international school community — King of Kings Nursery and Primary School and King of Kings
              International High School — raising confident, compassionate and capable young people.
            </p>
            <div className="mt-6 flex gap-2">
              {school.socials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  aria-label={s.label}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 transition-colors hover:border-brand-gold/50 hover:text-brand-gold"
                >
                  <Icon name={s.label === 'X (Twitter)' ? 'Twitter' : s.label} className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <FooterHeading>Quick Links</FooterHeading>
            <ul className="space-y-2.5">
              {quickLinks.map((l) => (
                <li key={l.href}>
                  <Link to={l.href} className="text-sm text-white/60 transition-colors hover:text-brand-gold">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <FooterHeading>Our Schools</FooterHeading>
            <ul className="space-y-3">
              <li>
                <Link to="/nursery-primary" className="group block">
                  <span className="block text-sm font-semibold text-white/80 group-hover:text-brand-gold">
                    King of Kings Nursery & Primary School
                  </span>
                  <span className="text-xs text-white/40">Nursery 1 – Primary 6</span>
                </Link>
              </li>
              <li>
                <Link to="/high-school" className="group block">
                  <span className="block text-sm font-semibold text-white/80 group-hover:text-brand-gold">
                    King of Kings International High School
                  </span>
                  <span className="text-xs text-white/40">JSS 1 – SSS 3</span>
                </Link>
              </li>
            </ul>
            <FooterHeading className="mt-6">Portal</FooterHeading>
            <ul className="space-y-2.5">
              {portalLinks.map((l) => (
                <li key={l.label}>
                  <Link to={l.href} className="text-sm text-white/60 transition-colors hover:text-brand-gold">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <FooterHeading>Contact Us</FooterHeading>
            <ul className="space-y-3 text-sm text-white/60">
              <li className="flex gap-2.5">
                <Icon name="MapPin" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <span>{contact.address}</span>
              </li>
              <li className="flex gap-2.5">
                <Icon name="Phone" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:text-brand-gold">
                  {contact.phone}
                </a>
              </li>
              <li className="flex gap-2.5">
                <Icon name="Mail" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <a href={`mailto:${contact.email}`} className="hover:text-brand-gold">
                  {contact.email}
                </a>
              </li>
              <li className="flex gap-2.5">
                <Icon name="Clock" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <span>{contact.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {school.name}. All rights reserved.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/policies" className="hover:text-brand-gold">
              School Policies
            </Link>
            <Link to="/contact" className="hover:text-brand-gold">
              Privacy & Safeguarding
            </Link>
            <a href="#top" className="hover:text-brand-gold">
              Back to top
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterHeading({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <h3 className={`mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-gold ${className}`}>{children}</h3>
  );
}
