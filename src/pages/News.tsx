import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { events, news } from '@/data/school';

export default function NewsPage() {
  const [featured, ...rest] = news;

  return (
    <>
      <PageHero
        eyebrow="News & Events"
        title="What's happening at King of Kings"
        subtitle="School news, achievements, announcements and upcoming events from across both divisions."
        crumb={[{ label: 'News & Events' }]}
      />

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
                    {featured.category}
                  </span>
                </div>
                <div className="p-6">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {new Date(featured.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold leading-tight text-brand-ink">{featured.title}</h3>
                  <p className="mt-3 text-[13px] leading-6 text-slate-600">{featured.excerpt}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-bold text-brand-red">
                    Read more
                    <Icon name="ArrowRight" className="h-4 w-4" />
                  </span>
                </div>
              </article>
            </Reveal>

            <div className="space-y-4">
              {rest.map((item, i) => (
                <Reveal key={item.slug} delay={i * 0.06}>
                  <article className="card flex gap-4 p-4">
                    <div className="hidden h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-brand-cream text-brand-red sm:flex">
                      <Icon name="Award" className="h-7 w-7" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                        <span className="text-brand-red">{item.category}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-400">
                          {new Date(item.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-bold leading-6 text-brand-ink">{item.title}</h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.excerpt}</p>
                    </div>
                  </article>
                </Reveal>
              ))}

              <Reveal delay={0.2}>
                <div className="rounded-2xl bg-brand-ink p-5 text-white">
                  <p className="text-sm font-bold text-brand-gold">Stay informed</p>
                  <p className="mt-1 text-xs leading-5 text-white/60">
                    Parents receive announcements and updates through the Parent Portal and notifications.
                  </p>
                  <Link to="/portal/login" className="btn-gold mt-4 w-full !py-2.5 text-[13px]">
                    Open Parent Portal
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading eyebrow="Calendar" title="Upcoming events" intro="Mark your calendar for these school community events." />
          </Reveal>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {events.map((ev, i) => {
              const d = new Date(ev.date);
              return (
                <Reveal key={ev.title} delay={i * 0.05}>
                  <div className="card flex gap-4 p-5">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-red text-white">
                      <span className="text-xl font-extrabold leading-none">{d.getDate()}</span>
                      <span className="text-[10px] font-bold uppercase leading-none">{d.toLocaleDateString('en-GB', { month: 'short' })}</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-brand-ink">{ev.title}</h3>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <Icon name="Clock" className="h-3 w-3" /> {ev.time}
                        </span>
                        <span className="flex items-center gap-1">
                          <Icon name="MapPin" className="h-3 w-3" /> {ev.location}
                        </span>
                      </p>
                      <p className="mt-2 text-xs leading-5 text-slate-500">{ev.description}</p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">
            Event dates are provisional and may change. Confirm details with the school office.
          </p>
        </div>
      </section>
    </>
  );
}
