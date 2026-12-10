import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { galleryCategories } from '@/data/school';
import { cn } from '@/lib/cn';

const tiles = [
  { category: 'School environment', icon: 'School', tone: 'dark' },
  { category: 'Classrooms', icon: 'BookOpen', tone: 'gold' },
  { category: 'Teaching & learning', icon: 'Microscope', tone: 'light' },
  { category: 'Nursery & Kindergarten', icon: 'Sparkles', tone: 'red' },
  { category: 'Primary school', icon: 'Palette', tone: 'light' },
  { category: 'High school', icon: 'GraduationCap', tone: 'dark' },
  { category: 'Sports', icon: 'Trophy', tone: 'red' },
  { category: 'Cultural activities', icon: 'Music', tone: 'gold' },
  { category: 'Excursions', icon: 'Bus', tone: 'light' },
  { category: 'Graduation', icon: 'Award', tone: 'dark' },
  { category: 'Awards & achievements', icon: 'Trophy', tone: 'gold' },
  { category: 'Special events', icon: 'Calendar', tone: 'light' },
];

export default function GalleryPage() {
  const [active, setActive] = useState<string>('All');
  const filtered = useMemo(
    () => (active === 'All' ? tiles : tiles.filter((t) => t.category === active)),
    [active],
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
            {['All', ...galleryCategories].map((c) => (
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
            {filtered.map((t, i) => (
              <Reveal key={t.category} delay={(i % 6) * 0.04}>
                <button
                  type="button"
                  className={cn(
                    'group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-2xl p-6 text-left transition-transform duration-300 hover:-translate-y-1',
                    t.tone === 'dark' && 'bg-brand-ink text-white',
                    t.tone === 'gold' && 'bg-brand-gold text-brand-ink',
                    t.tone === 'red' && 'bg-brand-red text-white',
                    t.tone === 'light' && 'border border-black/5 bg-brand-cream text-brand-ink',
                  )}
                >
                  <div className="absolute inset-0 crest-grid opacity-30" />
                  <div className={cn('absolute -right-8 -top-8 h-32 w-32 rounded-full blur-xl', t.tone === 'dark' ? 'bg-brand-red/25' : 'bg-black/5')} />
                  <Icon
                    name={t.icon}
                    className={cn('relative mb-3 h-8 w-8', t.tone === 'dark' || t.tone === 'red' ? 'text-brand-gold' : 'text-brand-red')}
                  />
                  <span className="relative text-sm font-bold">{t.category}</span>
                  <span className="relative mt-1 text-[11px] font-medium uppercase tracking-wider opacity-60">
                    Photo & video gallery
                  </span>
                </button>
              </Reveal>
            ))}
          </div>

          <p className="mt-8 rounded-xl bg-slate-50 p-4 text-center text-xs leading-5 text-slate-500">
            Gallery media will be managed from the school administration dashboard. All images of pupils are published
            only with appropriate parental consent.
          </p>
        </div>
      </section>
    </>
  );
}
