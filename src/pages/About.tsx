import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { whyChoose } from '@/data/school';
import { useSiteContentStore } from '@/store/useSiteContentStore';

const values = [
  { icon: 'Award', title: 'Excellence', body: 'We pursue high standards in learning, teaching and character — with effort and humility.' },
  { icon: 'HeartHandshake', title: 'Character', body: 'Integrity, respect, responsibility and kindness shape how we treat one another.' },
  { icon: 'Globe2', title: 'Service', body: 'We look beyond ourselves, contributing positively to our community and the wider world.' },
  { icon: 'Users', title: 'Community', body: 'Parents, pupils, staff and alumni belong to one supportive King of Kings family.' },
];

export default function AboutPage() {
  const leadership = useSiteContentStore((s) => s.content.leadership).filter((item) => item.published);
  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="One school family, two thriving divisions"
        subtitle="King of Kings International City Schools exists to provide an excellent, character-forming education that prepares children for life — not just examinations."
        crumb={[{ label: 'About' }]}
      >
        <Link to="/admissions" className="btn-gold">
          Join our community
          <Icon name="ArrowRight" className="h-4 w-4" />
        </Link>
        <Link to="/contact" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
          Visit the school
        </Link>
      </PageHero>

      <section className="py-16 sm:py-20">
        <div className="container-site grid gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <Reveal>
            <SectionHeading eyebrow="Our Story" title="Built on a simple conviction" />
            <div className="prose-kok mt-6">
              <p>
                We believe that every child is full of potential — and that the right school can help that potential
                become purpose. King of Kings International City Schools was founded to offer families a school where
                academic excellence, strong character and genuine care are not competing priorities, but one integrated
                experience.
              </p>
              <p>
                Today the school serves two divisions under one identity: <strong>King of Kings Nursery and Primary
                School</strong> and <strong>King of Kings International High School</strong>. Each has its own
                leadership, campus rhythm and age-appropriate approach, while sharing the same values, standards and
                connected digital platform.
              </p>
              <p>
                From the first day of Nursery to the final day of Senior Secondary, our aim is the same: to help young
                people grow in knowledge, confidence and character, and to leave us ready to serve and lead.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="space-y-4">
              <div className="rounded-2xl bg-brand-ink p-7 text-white">
                <h3 className="font-display text-xl font-bold text-brand-gold">Our Vision</h3>
                <p className="mt-3 text-sm leading-7 text-white/70">
                  To be a leading international school community known for academic excellence, strong character and
                  young people who make a positive difference in the world.
                </p>
              </div>
              <div className="rounded-2xl border border-black/5 bg-brand-cream p-7">
                <h3 className="font-display text-xl font-bold text-brand-red">Our Mission</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  To provide a nurturing, rigorous and future-focused education that develops the whole child —
                  academically, socially, morally and spiritually — in partnership with families.
                </p>
              </div>
              <div className="rounded-2xl border border-black/5 bg-white p-7 shadow-sm">
                <h3 className="font-display text-xl font-bold text-brand-ink">Our Philosophy</h3>
                <p className="mt-3 text-sm leading-7 text-slate-600">
                  Learning is most powerful when children feel known, safe and challenged. We combine structure with
                  curiosity, high expectations with warmth, and tradition with modern tools.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-brand-cream/60 py-16 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              eyebrow="Our Values"
              title="What we stand for"
              intro="Four values shape our culture and our daily decisions."
              align="center"
            />
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={i * 0.06}>
                <div className="card h-full p-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gold/20 text-brand-gold-dark">
                    <Icon name={v.icon} className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-brand-ink">{v.title}</h3>
                  <p className="mt-2 text-[13px] leading-6 text-slate-600">{v.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading eyebrow="Leadership" title="Messages from our school leaders" />
          </Reveal>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            {leadership.map((l, i) => (
              <Reveal key={l.role} delay={i * 0.08}>
                <figure className="card h-full p-7">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-red/10 text-brand-red">
                      <Icon name="GraduationCap" className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-brand-ink">{l.role}</p>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{l.name}</p>
                    </div>
                  </div>
                  <blockquote className="mt-5 text-[13px] leading-7 text-slate-600">“{l.message}”</blockquote>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-16 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading eyebrow="Why Families Choose Us" title="A school that knows your child" align="center" />
          </Reveal>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {whyChoose.map((item, i) => (
              <Reveal key={item.title} delay={i * 0.05}>
                <div className="flex gap-4 rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold-dark">
                    <Icon name={item.icon} className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-brand-ink">{item.title}</h3>
                    <p className="mt-1 text-[13px] leading-6 text-slate-600">{item.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="container-site">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-brand-ink px-6 py-12 text-center text-white sm:px-12">
              <div className="absolute inset-0 crest-grid opacity-40" />
              <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-brand-red/20 blur-3xl" />
              <div className="relative mx-auto max-w-2xl">
                <h2 className="heading-display text-2xl text-white sm:text-3xl">Come and see for yourself</h2>
                <p className="mt-3 text-sm leading-7 text-white/70">
                  The best way to understand King of Kings is to visit. Book a campus tour and meet our team.
                </p>
                <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                  <Link to="/contact" className="btn-gold">
                    Book a visit
                  </Link>
                  <Link to="/admissions" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
                    Admissions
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
