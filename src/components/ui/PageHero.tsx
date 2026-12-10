import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';

export function PageHero({
  eyebrow,
  title,
  subtitle,
  crumb,
  accent = 'red',
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  crumb?: { label: string; href?: string }[];
  accent?: 'red' | 'gold';
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-brand-ink text-white">
      <div className="absolute inset-0 crest-grid opacity-70" />
      <div
        className={cn(
          'absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl',
          accent === 'gold' ? 'bg-brand-gold/30' : 'bg-brand-red/30',
        )}
      />
      <div
        className={cn(
          'absolute -bottom-32 -left-24 h-80 w-80 rounded-full blur-3xl',
          accent === 'gold' ? 'bg-brand-red/20' : 'bg-brand-gold/20',
        )}
      />
      <div className="container-site relative py-16 sm:py-20 lg:py-24">
        {crumb && (
          <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs font-medium text-white/50" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-white">
              Home
            </Link>
            {crumb.map((c) => (
              <span key={c.label} className="flex items-center gap-2">
                <span className="text-white/25">/</span>
                {c.href ? (
                  <Link to={c.href} className="hover:text-white">
                    {c.label}
                  </Link>
                ) : (
                  <span className="text-brand-gold">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        {eyebrow && (
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/50 bg-brand-gold/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-gold">
            {eyebrow}
          </span>
        )}
        <h1 className="heading-display mt-5 max-w-4xl text-4xl leading-[1.08] text-white sm:text-5xl lg:text-6xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-5 max-w-2xl text-base leading-8 text-white/70">{subtitle}</p>
        )}
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
      <div className="h-1 w-full bg-gradient-to-r from-brand-red via-brand-gold to-brand-red" />
    </section>
  );
}

export function ContactPill({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white/80">
      <Icon name={icon} className="h-3.5 w-3.5 text-brand-gold" />
      {children}
    </span>
  );
}
