import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { useSiteContentStore } from '@/store/useSiteContentStore';

export default function EventsPage() {
  const events = useSiteContentStore((s) => s.content.events)
    .filter((item) => item.published)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <>
      <PageHero
        eyebrow="School Calendar"
        title="Upcoming events and important dates"
        subtitle="From open days to sports festivals and celebrations, here is what is coming up at King of Kings."
        crumb={[{ label: 'News & Events', href: '/news' }, { label: 'Events' }]}
        accent="gold"
      >
        <Link to="/contact" className="btn-gold">
          Ask about an event
        </Link>
      </PageHero>

      <section className="py-14 sm:py-20">
        <div className="container-site max-w-4xl">
          <Reveal>
            <SectionHeading
              eyebrow="Calendar"
              title="Dates for your diary"
              intro="Dates are provisional and may be adjusted. The school office can confirm final arrangements."
            />
          </Reveal>

          <div className="mt-8 space-y-4">
            {events.map((ev, i) => {
              const d = new Date(ev.date);
              return (
                <Reveal key={ev.id} delay={i * 0.05}>
                  <article className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
                    <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-ink text-white">
                      <span className="text-2xl font-extrabold leading-none text-brand-gold">{d.getDate()}</span>
                      <span className="mt-1 text-[10px] font-bold uppercase tracking-wider">
                        {d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}
                      </span>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-display text-lg font-bold text-brand-ink">{ev.title}</h3>
                      <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <Icon name="Clock" className="h-3.5 w-3.5 text-brand-red" /> {ev.time}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Icon name="MapPin" className="h-3.5 w-3.5 text-brand-red" /> {ev.location}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Icon name="Calendar" className="h-3.5 w-3.5 text-brand-red" />
                          {d.toLocaleDateString('en-GB', { weekday: 'long' })}
                        </span>
                      </p>
                      <p className="mt-2 text-[13px] leading-6 text-slate-600">{ev.description}</p>
                    </div>
                  </article>
                </Reveal>
              );
            })}
            {events.length === 0 && (
              <p className="rounded-2xl bg-brand-cream p-6 text-center text-sm text-slate-600">
                No events are published right now. Please check back soon.
              </p>
            )}
          </div>

          <div className="mt-10 rounded-2xl bg-brand-cream p-6 text-center">
            <h3 className="font-display text-lg font-bold text-brand-ink">Need the full term calendar?</h3>
            <p className="mx-auto mt-2 max-w-lg text-[13px] leading-6 text-slate-600">
              Parents can view term dates, examination schedules and announcements in the Parent Portal.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Link to="/portal/login" className="btn-primary !py-2.5 text-[13px]">
                Parent Portal
              </Link>
              <Link to="/contact" className="btn-outline !py-2.5 text-[13px]">
                Contact the office
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
