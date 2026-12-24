import { Link } from 'react-router-dom';
import { Logo } from '@/components/brand/Logo';
import { Icon } from '@/components/ui/Icon';
import { school } from '@/data/school';
import { useSiteContentStore } from '@/store/useSiteContentStore';

const quickLinks = [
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

// Never render placeholder links: only verified social profiles are shown.
const socials = school.socials.filter((s) => s.href && s.href !== '#');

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

      <div className="container-site relative py-10 lg:py-12">
        <div className="grid gap-10 text-center lg:grid-cols-12 lg:text-left">
          <div className="lg:col-span-4">
            <Logo showText inverse className="justify-center lg:justify-start" />
            <p className="mx-auto mt-5 max-w-sm text-sm leading-6 text-white/60 lg:mx-0">
              A modern international school community — King of Kings Nursery and Primary School and King of Kings
              International High School — raising confident, compassionate and capable young people.
            </p>
            {socials.length > 0 && (
              <div className="mt-6 flex justify-center gap-2 lg:justify-start">
                {socials.map((s) => (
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
            )}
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
            <FooterHeading>Portal</FooterHeading>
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
              <li className="flex justify-center gap-2.5 lg:justify-start">
                <Icon name="MapPin" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <span>{contact.address}</span>
              </li>
              <li className="flex justify-center gap-2.5 lg:justify-start">
                <Icon name="Phone" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:text-brand-gold">
                  {contact.phone}
                </a>
              </li>
              <li className="flex justify-center gap-2.5 lg:justify-start">
                <Icon name="Mail" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <a href={`mailto:${contact.email}`} className="hover:text-brand-gold">
                  {contact.email}
                </a>
              </li>
              <li className="flex justify-center gap-2.5 lg:justify-start">
                <Icon name="Clock" className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" />
                <span>{contact.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-center text-xs text-white/40 sm:flex-row sm:items-center sm:text-left">
          <p>
            © {new Date().getFullYear()} {school.name}.
            <br className="sm:hidden" /> All rights reserved.
          </p>
          <div className="flex flex-wrap justify-center gap-4 sm:justify-start">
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
