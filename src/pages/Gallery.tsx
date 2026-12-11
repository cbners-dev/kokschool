import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useSiteContentStore } from '@/store/useSiteContentStore';
import { cn } from '@/lib/cn';

const iconsByCategory: Record<string, string> = {
  'School environment': 'School',
  Classrooms: 'BookOpen',
  'Teaching & learning': 'Microscope',
  'Nursery & Kindergarten': 'Sparkles',
  'Primary school': 'Palette',
  'High school': 'GraduationCap',
  Sports: 'Trophy',
  'Cultural activities': 'Music',
  Excursions: 'Bus',
  Graduation: 'Award',
  'Awards & achievements': 'Trophy',
  'Special events': 'Calendar',
};

const tones = ['dark', 'gold', 'light', 'red'] as const;

export default function GalleryPage() {
  const published = useSiteContentStore((s) => s.content.gallery).filter((item) => item.published);
  const categories = useMemo(
    () => Array.from(new Set(published.map((item) => item.category))),
    [published],
  );
  const [active, setActive] = useState<string>('All');
  const filtered = useMemo(
    () => (active === 'All' ? published : published.filter((item) => item.category === active)),
    [active, published],
  );

  return (
    <>
      <PageHero
        eyebrow="School Life"
        title="Life at King of Kings, in pictures"
        subtitle="A glimpse of our classrooms, campus, activities and celebrations. New photographs and videos are added throughout the school year."
        crumb={[{ label: 'School Life' }]}
        accent="gold"
      >
        <Link to="/contact" className="btn-gold">
          Book a campus tour
        </Link>
        <Link to="/news" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
          News & events
        </Link>
      </PageHero>

      <section className="py-14 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              eyebrow="Gallery"
              title="Browse by category"
              intro="Photographs are published in line with our parental consent and child-protection policies."
            />
          </Reveal>

          <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-2">
            {['All', ...categories].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setActive(c)}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition-colors',
                  active === c
                    ? 'border-brand-red bg-brand-red text-white'
                    : 'border-black/10 bg-white text-slate-600 hover:border-brand-red/40 hover:text-brand-red',
                )}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((t, i) => {
              const tone = tones[i % tones.length];
              const icon = iconsByCategory[t.category] ?? 'Sparkles';
              return (
                <Reveal key={t.id} delay={(i % 6) * 0.04}>
                  <button
                    type="button"
                    className={cn(
                      'group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-2xl p-6 text-left transition-transform duration-300 hover:-translate-y-1',
                      !t.imageUrl && tone === 'dark' && 'bg-brand-ink text-white',
                      !t.imageUrl && tone === 'gold' && 'bg-brand-gold text-brand-ink',
                      !t.imageUrl && tone === 'red' && 'bg-brand-red text-white',
                      !t.imageUrl && tone === 'light' && 'border border-black/5 bg-brand-cream text-brand-ink',
                      t.imageUrl && 'bg-brand-ink text-white',
                    )}
                  >
                    {t.imageUrl ? (
                      <>
                        <img
                          src={t.imageUrl}
                          alt={t.title}
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                      </>
                    ) : (
                      <>
                        <div className="absolute inset-0 crest-grid opacity-30" />
                        <div
                          className={cn(
                            'absolute -right-8 -top-8 h-32 w-32 rounded-full blur-xl',
                            tone === 'dark' ? 'bg-brand-red/25' : 'bg-black/5',
                          )}
                        />
                      </>
                    )}
                    <Icon
                      name={icon}
                      className={cn(
                        'relative mb-3 h-8 w-8',
                        t.imageUrl || tone === 'dark' || tone === 'red' ? 'text-brand-gold' : 'text-brand-red',
                      )}
                    />
                    <span className="relative text-sm font-bold">{t.title || t.category}</span>
                    <span className="relative mt-1 text-[11px] font-medium uppercase tracking-wider opacity-70">
                      {t.caption || 'Photo & video gallery'}
                    </span>
                  </button>
                </Reveal>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <p className="mt-8 rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
              No gallery items are published for this category yet.
            </p>
          )}

          <p className="mt-8 rounded-xl bg-slate-50 p-4 text-center text-xs leading-5 text-slate-500">
            Gallery media is managed from the school administration portal, Website Content. All images of pupils are
            published only with appropriate parental consent.
          </p>
        </div>
      </section>
    </>
  );
}
