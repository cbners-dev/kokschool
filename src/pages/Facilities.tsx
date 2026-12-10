import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { facilities } from '@/data/school';

export default function FacilitiesPage() {
  return (
    <>
      <PageHero
        eyebrow="Campus & Facilities"
        title="A safe, inspiring place to learn"
        subtitle="Purposeful learning spaces, modern laboratories and safe outdoor areas support a broad and active education."
        crumb={[{ label: 'Facilities' }]}
      >
        <Link to="/gallery" className="btn-gold">
          View the gallery
        </Link>
        <Link to="/contact" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
          Book a tour
        </Link>
      </PageHero>

      <section className="py-14 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              eyebrow="Our Campus"
              title="Spaces designed for learning and wellbeing"
              intro="Each facility supports the academic, creative, physical and social development of our pupils and students."
            />
          </Reveal>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {facilities.map((f, i) => (
              <Reveal key={f.title} delay={i * 0.04}>
                <div className="card h-full p-6 transition-all hover:-translate-y-1 hover:shadow-lg">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-gold-dark">
                    <Icon name={f.icon} className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-brand-ink">{f.title}</h3>
                  <p className="mt-2 text-[13px] leading-6 text-slate-600">{f.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand-ink py-14 text-white sm:py-20">
        <div className="container-site grid gap-8 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <SectionHeading
              eyebrow="Safety & Wellbeing"
              title="A secure environment where children can thrive"
              tone="dark"
              intro="Safeguarding is everyone's responsibility. Our campus, systems and staff are committed to keeping children safe."
            />
          </Reveal>
          <Reveal delay={0.08}>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { icon: 'ShieldCheck', label: 'Controlled campus access' },
                { icon: 'HeartPulse', label: 'First-aid & pastoral care' },
                { icon: 'Users', label: 'Trained, vetted staff' },
                { icon: 'BookOpen', label: 'Clear safeguarding policies' },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-4">
                  <Icon name={s.icon} className="h-5 w-5 text-brand-gold" />
                  <span className="text-[13px] font-medium text-white/80">{s.label}</span>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="container-site">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-brand-cream px-6 py-12 text-center sm:px-12">
              <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-gold/30 blur-3xl" />
              <h2 className="heading-display relative text-2xl sm:text-3xl">See our facilities in person</h2>
              <p className="relative mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-600">
                Book a campus tour and meet the team. We would be delighted to show you around.
              </p>
              <div className="relative mt-7 flex flex-wrap justify-center gap-3">
                <Link to="/contact" className="btn-primary">
                  Book a visit
                </Link>
                <Link to="/admissions" className="btn-outline">
                  Admissions
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
