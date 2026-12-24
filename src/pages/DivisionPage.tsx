import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero, ContactPill } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { divisionDetails, type DivisionDetail } from '@/data/divisionDetails';
import { cn } from '@/lib/cn';

export function DivisionPage({ slug }: { slug: DivisionDetail['slug'] }) {
  const d = divisionDetails[slug];
  const gold = d.accent === 'gold';

  return (
    <>
      <PageHero
        eyebrow={d.levels}
        title={d.name}
        subtitle={d.overview[0]}
        crumb={[{ label: 'Our Schools' }, { label: d.shortName }]}
        accent={d.accent}
      >
        <Link to="/admissions#apply" className={gold ? 'btn-gold' : 'btn-primary'}>
          Apply for {d.shortName}
          <Icon name="ArrowRight" className="h-4 w-4" />
        </Link>
        <Link to="/contact" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
          Book a visit
        </Link>
        <ContactPill icon="Users">{d.ages}</ContactPill>
      </PageHero>

      {/* Welcome + overview */}
      <section className="py-10 sm:py-14">
        <div className="container-site grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal>
            <div>
              <SectionHeading eyebrow="Welcome" title={`A message from the ${d.welcome.role}`} />
              <div className="prose-kok mt-6">
                {d.welcome.message.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              <div className="mt-6 flex items-center gap-3 border-t border-black/5 pt-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-gold/20 text-brand-gold-dark">
                  <Icon name="GraduationCap" className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-brand-ink">{d.welcome.name}</p>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{d.welcome.role}</p>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="rounded-2xl bg-brand-ink p-7 text-white">
              <h2 className="font-display text-xl font-bold text-brand-gold">At a glance</h2>
              <dl className="mt-5 space-y-4">
                <GlanceRow label="Levels" value={d.levels} />
                <GlanceRow label="Age range" value={d.ages} />
                <GlanceRow label="Pathway" value={slug === 'nursery-primary' ? 'Nursery → Primary 6' : 'JSS 1 → SSS 3'} />
                <GlanceRow label="Curriculum" value="Nigerian national curriculum with international best practice" />
              </dl>
              <div className="mt-6 flex flex-wrap gap-2">
                {['Small classes', 'Caring teachers', 'Character formation', 'Digital learning'].map((tag) => (
                  <span key={tag} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold text-white/70">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Overview */}
      <section className="bg-brand-cream/60 py-10 sm:py-14">
        <div className="container-site">
          <Reveal>
            <SectionHeading eyebrow="About the school" title={`Inside ${d.shortName}`} />
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {d.overview.map((p, i) => (
              <Reveal key={p} delay={i * 0.06}>
                <div className="card h-full p-6">
                  <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg text-sm font-bold', gold ? 'bg-brand-gold/20 text-brand-gold-dark' : 'bg-brand-red/10 text-brand-red')}>
                    0{i + 1}
                  </span>
                  <p className="mt-4 text-[13px] leading-6 text-slate-600">{p}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Curriculum */}
      <section className="py-10 sm:py-14">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              eyebrow="Curriculum"
              title="What our learners study"
              intro="A broad, balanced and well-sequenced curriculum that builds knowledge, skills and understanding year on year."
            />
          </Reveal>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {d.curriculum.map((group, i) => (
              <Reveal key={group.title} delay={i * 0.05}>
                <div className="card h-full p-6">
                  <div className="flex items-center gap-3">
                    <span className={cn('flex h-9 w-9 items-center justify-center rounded-lg', gold ? 'bg-brand-gold/20 text-brand-gold-dark' : 'bg-brand-red/10 text-brand-red')}>
                      <Icon name="BookOpen" className="h-4 w-4" />
                    </span>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-brand-ink">{group.title}</h3>
                  </div>
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-[13px] leading-5 text-slate-600">
                        <Icon name="Check" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Approach */}
      <section className="bg-brand-ink py-12 text-white sm:py-16">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              eyebrow="Our Approach"
              title="How we teach and learn"
              tone="dark"
              intro="We combine strong teaching with practical experience, pastoral care and modern tools to help every learner succeed."
            />
          </Reveal>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {d.approach.map((a, i) => (
              <Reveal key={a.title} delay={i * 0.05}>
                <div className="h-full rounded-2xl border border-white/10 bg-white/5 p-6 transition-colors hover:border-brand-gold/40">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold">
                    <Icon name={a.icon} className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{a.title}</h3>
                  <p className="mt-2 text-[13px] leading-6 text-white/60">{a.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Co-curricular + assessment/facilities */}
      <section className="py-10 sm:py-14">
        <div className="container-site grid gap-10 lg:grid-cols-2">
          <Reveal>
            <SectionHeading eyebrow="Beyond the classroom" title="Co-curricular life" />
            <div className="mt-6 flex flex-wrap gap-2">
              {d.cocurricular.map((c) => (
                <span key={c} className="rounded-full border border-black/5 bg-slate-50 px-3.5 py-2 text-[13px] font-medium text-slate-600">
                  {c}
                </span>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <SectionHeading eyebrow="Assessment" title="How progress is measured" />
            <ul className="mt-6 space-y-3">
              {d.assessment.map((a) => (
                <li key={a} className="flex gap-2.5 text-[13px] leading-6 text-slate-600">
                  <Icon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  {a}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <div className="container-site mt-10">
          <Reveal>
            <SectionHeading eyebrow="Facilities" title="A learning environment built for success" />
          </Reveal>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {d.facilities.map((f, i) => (
              <Reveal key={f} delay={i * 0.04}>
                <div className="flex items-center gap-2.5 rounded-xl border border-black/5 bg-white p-4 text-[13px] font-medium text-slate-600 shadow-sm">
                  <Icon name="School" className={cn('h-4 w-4 shrink-0', gold ? 'text-brand-gold-dark' : 'text-brand-red')} />
                  {f}
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-10 sm:pb-14">
        <div className="container-site">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-brand-cream px-6 py-12 sm:px-12">
              <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-gold/30 blur-3xl" />
              <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
                <div>
                  <h2 className="heading-display text-2xl sm:text-3xl">Ready to join {d.shortName}?</h2>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
                    Start an online application today or speak with our admissions team about the right class for your
                    child.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link to="/admissions#apply" className="btn-primary">
                    Apply now
                    <Icon name="ArrowRight" className="h-4 w-4" />
                  </Link>
                  <Link to="/contact" className="btn-outline">
                    Contact admissions
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

function GlanceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3 last:border-0 last:pb-0">
      <dt className="text-xs font-semibold uppercase tracking-wider text-white/40">{label}</dt>
      <dd className="text-right text-[13px] font-medium text-white/80">{value}</dd>
    </div>
  );
}
