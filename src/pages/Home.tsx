import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { cn } from '@/lib/cn';
import {
  divisions,
  stats,
  whyChoose,
} from '@/data/school';
import { useSiteContentStore } from '@/store/useSiteContentStore';

const journey = [
  { label: 'Nursery', detail: 'Play, discovery & early literacy', icon: 'Sparkles' },
  { label: 'Primary', detail: 'Strong foundations & curiosity', icon: 'BookOpen' },
  { label: 'Junior Secondary', detail: 'Broad exploration & skills', icon: 'Microscope' },
  { label: 'Senior Secondary', detail: 'Focus, exams & university prep', icon: 'GraduationCap' },
];

export default function HomePage() {
  return (
    <>
      <Hero />
      <Divisions />
      <StatsBand />
      <WhyChoose />
      <Journey />
      <LifeAtSchool />
      <NewsAndEvents />
      <Testimonials />
      <FinalCTA />
    </>
  );
}

function Hero() {
  const settings = useSiteContentStore((s) => s.content.settings);
  return (
    <section className="relative overflow-hidden bg-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_10%,rgba(254,209,4,0.18),transparent_45%),radial-gradient(circle_at_10%_90%,rgba(238,1,1,0.08),transparent_45%)]" />
      <div className="container-site relative grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.15fr_0.85fr] lg:py-16">
        <div className="animate-fade-up">
          <span className="section-eyebrow">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-red" />
            {settings.heroEyebrow}
          </span>
          <h1 className="heading-display mt-6 text-4xl leading-[1.05] text-balance sm:text-5xl lg:text-[3.6rem]">
            {settings.heroTitle}
            <span className="relative ml-2 inline-block text-brand-red">
              {settings.heroAccent}
              <svg
                className="absolute -bottom-2 left-0 h-3 w-full text-brand-gold"
                viewBox="0 0 200 12"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M2 9C50 3 150 3 198 8" stroke="currentColor" strokeWidth="5" fill="none" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-[15px] leading-8 text-slate-600 sm:text-base">
            {settings.heroSubtitle}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/admissions#apply" className="btn-primary">
              Apply for Admission
              <Icon name="ArrowRight" className="h-4 w-4" />
            </Link>
            <Link to="/portal/login" className="btn-dark">
              <Icon name="Users" className="h-4 w-4" />
              Parent &amp; Student Portal
            </Link>
            <Link to="/about" className="btn-outline">
              Discover King of Kings
            </Link>
          </div>
          <dl className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-black/5 pt-6">
            {[
              { k: 'Nursery – SSS 3', v: 'One learning journey' },
              { k: '2 Divisions', v: 'One school family' },
              { k: '24/7 Portal', v: 'Parents connected' },
            ].map((item) => (
              <div key={item.k}>
                <dt className="text-sm font-bold text-brand-ink">{item.k}</dt>
                <dd className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">{item.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand-gold/30 via-brand-red/10 to-transparent blur-2xl" />
          <div className="relative overflow-hidden rounded-[2rem] border border-black/5 bg-brand-ink p-8 text-white shadow-2xl">
            <div className="absolute inset-0 crest-grid opacity-60" />
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-red/25 blur-2xl" />
            <div className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-brand-gold/20 blur-2xl" />
            <div className="relative flex flex-col items-center text-center">
              <div className="flex h-40 w-40 items-center justify-center overflow-hidden rounded-3xl bg-white p-2 shadow-xl sm:h-48 sm:w-48">
                <img
                  src="/brand/kok-logo.png"
                  alt="King of Kings International City Schools crest"
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="mt-6 font-display text-2xl font-bold text-white">King of Kings</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.28em] text-brand-gold">
                International City Schools
              </p>
              <div className="mt-6 h-px w-16 bg-white/15" />
              <p className="mt-5 max-w-[16rem] text-xs leading-6 text-white/60">
                {settings.motto}
              </p>
            </div>
          </div>

          <div className="absolute -left-4 top-8 hidden rounded-xl border border-black/5 bg-white px-3.5 py-2.5 shadow-lg sm:block">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Admissions</p>
            <p className="text-sm font-bold text-emerald-600">{settings.admissionsOpen ? 'Now Open' : 'Enquiries welcome'}</p>
          </div>
          <div className="absolute -right-3 bottom-10 hidden rounded-xl border border-black/5 bg-white px-3.5 py-2.5 shadow-lg sm:block">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Divisions</p>
            <p className="text-sm font-bold text-brand-red">Nursery – SSS 3</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Divisions() {
  return (
    <section className="bg-brand-cream/60 py-10 sm:py-14">
      <div className="container-site">
        <Reveal>
          <SectionHeading
            eyebrow="Our Schools"
            title="Choose the right starting point"
            intro="Each division has its own identity, leadership and day-to-day life — while sharing one campus community, one set of values and one connected parent portal."
            align="center"
          />
        </Reveal>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {divisions.map((d, i) => {
            const gold = d.accent === 'gold';
            return (
              <Reveal key={d.slug} delay={i * 0.08}>
                <article className="card group relative h-full overflow-hidden p-7 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl sm:p-8">
                  <div
                    className={cn(
                      'absolute inset-x-0 top-0 h-1.5',
                      gold ? 'bg-brand-gold' : 'bg-brand-red',
                    )}
                  />
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className={cn(
                        'flex h-14 w-14 items-center justify-center rounded-2xl',
                        gold ? 'bg-brand-gold/15 text-brand-gold-dark' : 'bg-brand-red/10 text-brand-red',
                      )}
                    >
                      <Icon name={gold ? 'BookOpen' : 'GraduationCap'} className="h-7 w-7" />
                    </div>
                    <span
                      className={cn(
                        'rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider',
                        gold ? 'bg-brand-gold/15 text-brand-gold-dark' : 'bg-brand-red/10 text-brand-red',
                      )}
                    >
                      {d.levels}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-2xl font-bold leading-tight text-brand-ink">{d.name}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{d.summary}</p>
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                    {d.highlights.slice(0, 4).map((h) => (
                      <li key={h} className="flex items-start gap-2 text-[13px] leading-5 text-slate-600">
                        <Icon name="Check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        {h}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link
                      to={`/${d.slug}`}
                      className={cn('btn', gold ? 'btn-gold' : 'btn-primary', '!px-4 !py-2.5 text-[13px]')}
                    >
                      Explore {d.shortName}
                      <Icon name="ArrowRight" className="h-4 w-4" />
                    </Link>
                    <Link to="/admissions" className="text-[13px] font-semibold text-slate-500 hover:text-brand-red">
                      Admissions info
                    </Link>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function StatsBand() {
  return (
    <section className="bg-brand-ink py-8">
      <div className="container-site grid grid-cols-2 gap-6 sm:grid-cols-4">
        {stats.map((s) => (
          <Reveal key={s.label} className="text-center">
            <p className="font-display text-2xl font-bold text-brand-gold sm:text-3xl">{s.value}</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/50">{s.label}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function WhyChoose() {
  const promises = [
    { icon: 'Users', title: 'Known by name', detail: 'Small classes and strong pastoral care' },
    { icon: 'Award', title: 'Challenged at the right level', detail: 'Support and stretch for every learner' },
    { icon: 'HeartHandshake', title: 'Supported to grow', detail: 'Confidence, competence and character' },
  ];

  return (
    <section className="py-10 sm:py-14">
      <div className="container-site">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Reveal>
            <SectionHeading
              eyebrow="Why King of Kings"
              title="An education that shapes the whole child"
              intro="We combine academic rigour with character formation, pastoral care and modern digital tools — so learners leave us prepared for far more than exams."
            />
          </Reveal>
          <Reveal>
            <Link to="/about" className="link-underline shrink-0 text-sm">
              Read our story
              <Icon name="ArrowRight" className="h-4 w-4" />
            </Link>
          </Reveal>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {whyChoose.map((item, i) => (
            <Reveal key={item.title} delay={i * 0.05}>
              <div className="card h-full p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold-dark">
                  <Icon name={item.icon} className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-brand-ink">{item.title}</h3>
                <p className="mt-2 text-[13px] leading-6 text-slate-600">{item.body}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <div className="relative mt-5 overflow-hidden rounded-2xl bg-brand-ink p-6 text-white sm:p-7">
            <div className="absolute inset-0 crest-grid opacity-50" />
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-red/25 blur-2xl" />
            <div className="relative grid gap-5 lg:grid-cols-[1.05fr_1fr] lg:items-center">
              <div>
                <p className="font-display text-xl font-bold text-brand-gold">Our promise</p>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-white/70">
                  Every child is known by name, challenged at the right level and supported to grow in confidence,
                  competence and character.
                </p>
              </div>
              <ul className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
                {promises.map((promise) => (
                  <li
                    key={promise.title}
                    className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5"
                  >
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-gold/15 text-brand-gold">
                      <Icon name={promise.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[12px] font-bold text-white">{promise.title}</span>
                      <span className="block text-[11px] leading-5 text-white/55">{promise.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Journey() {
  return (
    <section className="relative overflow-hidden bg-brand-cream/70 py-10 sm:py-14">
      <div className="container-site">
        <Reveal>
          <SectionHeading
            eyebrow="The Learning Journey"
            title="From first steps to final exams"
            intro="A continuous pathway from Nursery through Senior Secondary, with clear milestones at every stage."
            align="center"
          />
        </Reveal>
        <div className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="absolute left-0 right-0 top-8 hidden h-0.5 bg-gradient-to-r from-brand-gold via-brand-red to-brand-gold lg:block" />
          {journey.map((step, i) => (
            <Reveal key={step.label} delay={i * 0.08} className="relative">
              <div className="flex flex-col items-center text-center">
                <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-brand-cream bg-white text-brand-red shadow-md">
                  <Icon name={step.icon} className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-brand-ink">{step.label}</h3>
                <p className="mt-1 max-w-[12rem] text-xs leading-5 text-slate-500">{step.detail}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function LifeAtSchool() {
  const tiles = [
    { icon: 'FlaskConical', title: 'Science & labs', span: 'lg:col-span-2 lg:row-span-2', tone: 'dark' },
    { icon: 'Monitor', title: 'ICT & digital learning', span: '', tone: 'gold' },
    { icon: 'Trophy', title: 'Sports & clubs', span: '', tone: 'red' },
    { icon: 'Music', title: 'Creative arts', span: '', tone: 'light' },
    { icon: 'Library', title: 'Library & research', span: '', tone: 'light' },
  ];
  return (
    <section className="py-10 sm:py-14">
      <div className="container-site">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Reveal>
            <SectionHeading
              eyebrow="School Life"
              title="More than a classroom education"
              intro="Learning at King of Kings happens everywhere — in laboratories, on the field, on stage and in the community."
            />
          </Reveal>
          <Reveal>
            <Link to="/gallery" className="link-underline shrink-0 text-sm">
              Explore the gallery
              <Icon name="ArrowRight" className="h-4 w-4" />
            </Link>
          </Reveal>
        </div>

        <div className="mt-8 grid auto-rows-[150px] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((tile, i) => (
            <Reveal key={tile.title} delay={i * 0.05} className={tile.span}>
              <div
                className={cn(
                  'relative flex h-full min-h-[150px] flex-col justify-end overflow-hidden rounded-2xl p-6 transition-transform duration-300 hover:-translate-y-1',
                  tile.tone === 'dark' && 'bg-brand-ink text-white',
                  tile.tone === 'gold' && 'bg-brand-gold text-brand-ink',
                  tile.tone === 'red' && 'bg-brand-red text-white',
                  tile.tone === 'light' && 'border border-black/5 bg-brand-cream text-brand-ink',
                )}
              >
                <div className="absolute inset-0 crest-grid opacity-30" />
                <div
                  className={cn(
                    'absolute -right-6 -top-6 h-24 w-24 rounded-full blur-xl',
                    tile.tone === 'dark' ? 'bg-brand-red/30' : 'bg-black/5',
                  )}
                />
                <Icon
                  name={tile.icon}
                  className={cn(
                    'relative mb-3 h-7 w-7',
                    tile.tone === 'dark' || tile.tone === 'red' ? 'text-brand-gold' : 'text-brand-red',
                  )}
                />
                <p className="relative text-sm font-bold">{tile.title}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function NewsAndEvents() {
  const { news, events } = useSiteContentStore((s) => s.content);
  const publishedNews = news
    .filter((item) => item.published)
    .sort((a, b) => b.date.localeCompare(a.date));
  const publishedEvents = events
    .filter((item) => item.published)
    .sort((a, b) => a.date.localeCompare(b.date));
  return (
    <section className="bg-slate-50 py-10 sm:py-14">
      <div className="container-site">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <div className="flex items-end justify-between gap-4">
              <Reveal>
                <SectionHeading eyebrow="Latest News" title="What's happening at KOK" />
              </Reveal>
              <Reveal>
                <Link to="/news" className="link-underline hidden shrink-0 text-sm sm:inline-flex">
                  All news
                  <Icon name="ArrowRight" className="h-4 w-4" />
                </Link>
              </Reveal>
            </div>
            <div className="mt-8 space-y-4">
              {publishedNews.slice(0, 3).map((item, i) => (
                <Reveal key={item.slug} delay={i * 0.06}>
                  <Link to="/news" className="card group flex gap-4 p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg sm:p-5">
                    <div className="hidden h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-brand-ink text-brand-gold sm:flex">
                      <Icon name="BookOpen" className="h-7 w-7" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                        <span className="text-brand-red">{item.category}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-400">
                          {new Date(item.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold leading-6 text-brand-ink group-hover:text-brand-red sm:text-base">
                        {item.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{item.excerpt}</p>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>

          <div>
            <Reveal>
              <div className="rounded-2xl bg-brand-ink p-6 text-white">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-white">Upcoming Events</h2>
                  <Icon name="Calendar" className="h-5 w-5 text-brand-gold" />
                </div>
                <div className="mt-5 space-y-4">
                  {publishedEvents.slice(0, 4).map((ev) => {
                    const d = new Date(ev.date);
                    return (
                      <div key={ev.title} className="flex gap-4 border-b border-white/10 pb-4 last:border-0 last:pb-0">
                        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-gold text-brand-ink">
                          <span className="text-base font-extrabold leading-none">{d.getDate()}</span>
                          <span className="text-[9px] font-bold uppercase leading-none">
                            {d.toLocaleDateString('en-GB', { month: 'short' })}
                          </span>
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white/90">{ev.title}</p>
                          <p className="mt-0.5 text-[11px] text-white/50">
                            {ev.time} • {ev.location}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <Link to="/events" className="btn-gold mt-5 w-full !py-2.5 text-[13px]">
                  View full calendar
                </Link>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  const testimonials = useSiteContentStore((s) => s.content.testimonials).filter((item) => item.published);
  return (
    <section className="py-10 sm:py-14">
      <div className="container-site">
        <Reveal>
          <SectionHeading
            eyebrow="Parent Voices"
            title="Trusted by families"
            intro="What parents say about life and learning at King of Kings."
            align="center"
          />
        </Reveal>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {testimonials.map((t, i) => (
            <Reveal key={t.quote} delay={i * 0.06}>
              <figure className="card flex h-full flex-col p-6">
                <div className="flex gap-0.5 text-brand-gold">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Icon key={s} name="Sparkles" className="h-3.5 w-3.5 fill-current" strokeWidth={0} />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-[13px] leading-6 text-slate-600">“{t.quote}”</blockquote>
                <figcaption className="mt-5 border-t border-black/5 pt-4">
                  <p className="text-sm font-bold text-brand-ink">{t.author}</p>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{t.detail}</p>
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  const settings = useSiteContentStore((s) => s.content.settings);
  return (
    <section className="pb-10 sm:pb-14">
      <div className="container-site">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-red via-brand-red-dark to-brand-ink px-6 py-10 text-center sm:px-12 sm:py-12">
            <div className="absolute inset-0 crest-grid opacity-30" />
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-gold/30 blur-3xl" />
            <div className="relative mx-auto max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-gold">
                {settings.admissionsOpen ? 'Admissions open' : 'Admissions enquiries'}
              </span>
              <h2 className="heading-display mt-5 text-3xl leading-tight text-white sm:text-4xl">
                Give your child a place to grow
              </h2>
              <p className="mt-4 text-sm leading-7 text-white/75">
                Join a school community where academic excellence, character and care go hand in hand.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link to="/admissions#apply" className="btn-gold">
                  Start an application
                  <Icon name="ArrowRight" className="h-4 w-4" />
                </Link>
                <Link to="/contact" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
                  Book a visit
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
