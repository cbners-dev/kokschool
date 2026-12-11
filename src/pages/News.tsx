import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useSiteContentStore } from '@/store/useSiteContentStore';

export default function NewsPage() {
  const content = useSiteContentStore((s) => s.content);
  const news = content.news
    .filter((item) => item.published)
    .sort((a, b) => b.date.localeCompare(a.date));
  // events is planned for future UI; kept in store shape only
  const [featured] = news;

  return (
    <>
      <PageHero
        eyebrow="News & Events"
        title="What's happening at King of Kings"
        subtitle="School news, achievements, announcements and upcoming events from across both divisions."
        crumb={[{ label: 'News & Events' }]}
        accent="gold"
      >
        <Link to="/contact" className="btn-gold">
          Ask about an event
        </Link>
      </PageHero>

      <section className="py-14 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading eyebrow="Latest News" title="From the school community" />
          </Reveal>

          <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <Reveal>
              <article className="card h-full overflow-hidden">
                <div className="relative flex h-56 items-center justify-center bg-brand-ink text-brand-gold">
                  <div className="absolute inset-0 crest-grid opacity-50" />
                  <Icon name="BookOpen" className="relative h-14 w-14" strokeWidth={1.2} />
                  <span className="absolute left-5 top-5 rounded-full bg-brand-gold px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-ink">
                    {featured?.title ?? 'Latest news'}
                  </span>
                </div>
                <div className="absolute inset-0 crest-grid opacity-50" />
                <p className="mt-4 text-sm text-slate-600">
                  {featured?.excerpt ?? 'No news articles are published right now. Please check back soon.'}
                </p>
              </article>
            </Reveal>

            <Reveal>
              <SectionHeading eyebrow="Calendar" title="Upcoming events" intro="Mark your calendar for these school community events." />
            </Reveal>

            <div className="mt-8 space-y-4">
              {news.map((item) => (
                <article key={item.id} className="card flex flex-col gap-4 p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-ink text-brand-gold">
                    <span className="text-2xl font-bold leading-none text-brand-gold">{new Date(item.date).getDate()}</span>
                    <span className="mt-1 text-[10px] font-bold uppercase tracking-wider">{item.date}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-600">{item.title}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{item.category}</p>
                </article>
              ))}
              {news.length === 0 && (
                <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                  No news articles are published right now. Please check back soon.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
