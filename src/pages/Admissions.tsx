import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ApplicationForm } from '@/components/admissions/ApplicationForm';
import { admissionRequirements, admissionSteps, divisions, faqs } from '@/data/school';

export default function AdmissionsPage() {
  return (
    <>
      <PageHero
        eyebrow="Admissions"
        title="Begin your child's King of Kings journey"
        subtitle="We admit children into the Nursery and Primary School and the International High School. Our admissions process is straightforward, personal and designed to help you choose the right class for your child."
        crumb={[{ label: 'Admissions' }]}
      >
        <a href="#apply" className="btn-gold">
          Apply online
          <Icon name="ArrowRight" className="h-4 w-4" />
        </a>
        <Link to="/contact" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
          Speak to admissions
        </Link>
      </PageHero>

      {/* Division entry cards */}
      <section className="py-14 sm:py-16">
        <div className="container-site grid gap-5 md:grid-cols-2">
          {divisions.map((d, i) => (
            <Reveal key={d.slug} delay={i * 0.06}>
              <div className="card flex h-full flex-col p-6 sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-brand-gold/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-brand-gold-dark">
                    {d.levels}
                  </span>
                  <Icon name="GraduationCap" className="h-6 w-6 text-brand-red" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-brand-ink">{d.name}</h3>
                <p className="mt-2 flex-1 text-[13px] leading-6 text-slate-600">{d.summary}</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a href="#apply" className="text-[13px] font-bold text-brand-red hover:underline">
                    Apply for this division
                  </a>
                  <Link to={`/${d.slug}`} className="text-[13px] font-semibold text-slate-500 hover:text-brand-red">
                    Learn more
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Process */}
      <section className="bg-brand-cream/60 py-16 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              eyebrow="How to Apply"
              title="Five simple steps"
              intro="Our admissions team supports you at every stage, from your first enquiry to your child's first day."
            />
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            {admissionSteps.map((s, i) => (
              <Reveal key={s.step} delay={i * 0.05}>
                <div className="relative h-full rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-red text-sm font-extrabold text-white">
                    {s.step}
                  </span>
                  <h3 className="mt-4 text-sm font-bold text-brand-ink">{s.title}</h3>
                  <p className="mt-1.5 text-[12px] leading-5 text-slate-500">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Requirements + fees */}
      <section className="py-16 sm:py-20">
        <div className="container-site grid gap-10 lg:grid-cols-2">
          <Reveal>
            <SectionHeading eyebrow="Checklist" title="What you'll need" />
            <ul className="mt-6 space-y-3">
              {admissionRequirements.map((r) => (
                <li key={r} className="flex items-start gap-2.5 text-[13px] leading-6 text-slate-600">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                    <Icon name="Check" className="h-3 w-3" />
                  </span>
                  {r}
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">
              The full document checklist is confirmed by the admissions team after your application is received.
              Additional documents may be requested depending on the class.
            </p>
          </Reveal>

          <Reveal delay={0.08}>
            <SectionHeading eyebrow="Fees" title="Transparent school fees" />
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-brand-ink">Application & acceptance</h3>
                <p className="mt-1.5 text-[13px] leading-6 text-slate-600">
                  A non-refundable application fee applies. Successful applicants pay an acceptance fee to secure a
                  place. Current amounts are confirmed by the admissions office.
                </p>
              </div>
              <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-brand-ink">Tuition & other charges</h3>
                <p className="mt-1.5 text-[13px] leading-6 text-slate-600">
                  Tuition is billed per term and may include development levies, examination fees and optional services
                  such as transport. A full, current fee schedule is available from the school office.
                </p>
              </div>
              <div className="rounded-2xl bg-brand-ink p-5 text-white">
                <h3 className="text-sm font-bold text-brand-gold">Payments & receipts</h3>
                <p className="mt-1.5 text-[13px] leading-6 text-white/70">
                  Once enrolled, parents can view balances, pay securely online and download receipts through the Parent
                  Portal.
                </p>
                <Link to="/portal/login" className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-brand-gold hover:underline">
                  Open the Parent Portal
                  <Icon name="ArrowRight" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Apply form */}
      <section id="apply" className="scroll-mt-28 bg-slate-50 py-16 sm:py-20">
        <div className="container-site grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <SectionHeading
              eyebrow="Online Application"
              title="Apply in a few minutes"
              intro="Complete the form to start your application. You will receive a reference number and our team will be in touch."
            />
            <div className="mt-6 space-y-3 text-[13px] text-slate-600">
              <p className="flex items-center gap-2">
                <Icon name="ShieldCheck" className="h-4 w-4 text-emerald-600" />
                Your information is handled securely and confidentially.
              </p>
              <p className="flex items-center gap-2">
                <Icon name="Clock" className="h-4 w-4 text-brand-red" />
                Applications are reviewed within a few working days.
              </p>
              <p className="flex items-center gap-2">
                <Icon name="Phone" className="h-4 w-4 text-brand-gold-dark" />
                Prefer to talk? Call the admissions office.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <ApplicationForm />
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 sm:py-20">
        <div className="container-site max-w-4xl">
          <Reveal>
            <SectionHeading eyebrow="FAQ" title="Admissions questions" align="center" />
          </Reveal>
          <div className="mt-8 space-y-3">
            {faqs.map((f, i) => (
              <Reveal key={f.q} delay={i * 0.04}>
                <details className="group card overflow-hidden p-0">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 text-sm font-bold text-brand-ink">
                    {f.q}
                    <Icon name="ChevronDown" className="h-4 w-4 shrink-0 text-brand-red transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="border-t border-black/5 px-5 py-4 text-[13px] leading-6 text-slate-600">{f.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
