import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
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
      <div className="container-site relative py-10 sm:py-12 lg:py-14">
        {crumb && (
          <nav className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-white/50" aria-label="Breadcrumb">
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
        <h1 className="heading-display mt-4 max-w-4xl text-4xl leading-[1.08] text-white sm:text-5xl lg:text-6xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-4 max-w-2xl text-base leading-8 text-white/70">{subtitle}</p>
        )}
        {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
      </div>
      <div className="h-1 w-full bg-gradient-to-r from-brand-red via-brand-gold to-brand-red" />
    </section>
  );
}

interface ContactPillProps {
  icon: string;
  label?: string;
  children?: React.ReactNode;
}

export function ContactPill({ icon, label, children }: ContactPillProps) {
  return (
    <div className="flex items-center gap-2">
      <Icon name={icon} className="h-4 w-4" />
      {label ? (
        <span className="text-sm font-medium text-white/90">{label}</span>
      ) : (
        <span className="text-[10px] text-white/50">{icon}</span>
      )}
      {children ? (
        <span className="text-sm font-medium text-white/90 ml-2">{children}</span>
      ) : (
        <span className="text-[10px] text-white/50 ml-2" />
      )}
    </div>
  );
}

export function PageHeroSlider({
  slides,
  autoPlay = true,
  interval = 5000,
}: {
  slides: Array<{
    title: string;
    subtitle?: string;
    accent?: 'red' | 'gold';
    className?: string;
    children?: React.ReactNode;
    crumbs?: Array<{ label: string; href?: string }>;
    eyebrow?: string;
    bgImage?: string; // Optional background image URL
  }>;
  autoPlay?: boolean;
  interval?: number;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!autoPlay || slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((i) => (i + 1) % slides.length);
    }, interval);
    return () => clearInterval(timer);
  }, [autoPlay, interval, slides.length]);

  return (
    <section className="relative min-h-[360px] overflow-hidden bg-brand-ink text-white sm:min-h-[420px] lg:min-h-[460px]">
      <div className="absolute inset-0 crest-grid opacity-70" />
      {slides.map((slide, i) => {
        const isActive = activeIndex === i;
        return (
          <div
            key={i}
            className={cn(
              'absolute inset-0 flex items-center transition-opacity',
              isActive && 'opacity-100',
              !isActive && 'opacity-0',
              'duration-1000',
            )}
          >
            <div className="absolute inset-0 crest-grid opacity-70" />
            <div
              className={cn(
                'absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl',
                slide.accent === 'gold' ? 'bg-brand-gold/30' : 'bg-brand-red/30',
              )}
            />
            <div
              className={cn(
                'absolute -bottom-32 -left-24 h-80 w-80 rounded-full blur-3xl',
                slide.accent === 'gold' ? 'bg-brand-red/20' : 'bg-brand-gold/20',
              )}
            />
            <div className="container-site relative py-10 sm:py-12 lg:py-14" style={slide.bgImage ? { backgroundImage: `url('${slide.bgImage}')`, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' } : undefined}>
              {slide.crumbs && (
                <nav className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-white/50" aria-label="Breadcrumb">
                  <Link to="/" className="hover:text-white">Home</Link>
                  {slide.crumbs.map((c) => (
                    <span key={c.label} className="flex items-center gap-2">
                      <span className="text-white/25">/</span>
                      {c.href ? (
                        <Link to={c.href} className="hover:text-white">
                          {c.label}
                        </Link>
                      ) : (
                        <span className="text-brand-gold">{c.label}</span>
                      )}</span>
                  ))}
                </nav>
              )}
              {slide.eyebrow && (
                <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/50 bg-brand-gold/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-gold">
                  {slide.eyebrow}
                </span>
              )}
              <h1 className="heading-display mt-4 max-w-4xl text-4xl leading-[1.08] text-white sm:text-5xl lg:text-6xl">
                {slide.title}
              </h1>
              {slide.subtitle && (
                <p className="mt-4 max-w-2xl text-base leading-8 text-white/70">{slide.subtitle}</p>
              )}
              {slide.children && <div className="mt-6 flex flex-wrap gap-3">{slide.children}</div>}
            </div>
            <div className="h-1 w-full bg-gradient-to-r from-brand-red via-brand-gold to-brand-red" />
          </div>
        );
      })}
      {/* Navigation dots */}
      {slides.length > 1 && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              className={cn(
                'rounded-full w-3 h-3 bg-white/30 transition-colors hover:bg-brand-gold/50 focus:outline-none focus:ring-2 focus:ring-brand-gold/50',
                activeIndex === i && 'bg-brand-gold',
              )}
              onClick={() => setActiveIndex(i)}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}