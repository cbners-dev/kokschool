import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { policies } from '@/data/school';

export default function PoliciesPage() {
  return (
    <>
      <PageHero
        eyebrow="Policies & Documents"
        title="Clear policies, a safe school"
        subtitle="Our policies set out the standards, expectations and safeguards that guide life at King of Kings International City Schools."
        crumb={[{ label: 'Policies' }]}
        accent="gold"
      />

      <section className="py-14 sm:py-20">
        <div className="container-site">
          <Reveal>
            <SectionHeading
              eyebrow="Documents"
              title="School policies and handbooks"
              intro="Policy documents are published as PDFs. If you need a document in another format, please contact the school office."
            />
          </Reveal>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {policies.map((p, i) => (
              <Reveal key={p} delay={i * 0.03}>
                <div className="card flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-red/10 text-brand-red">
                      <Icon name="BookOpen" className="h-5 w-5" />
                    </span>
                    <span className="text-[13px] font-semibold text-brand-ink">{p}</span>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    PDF
                  </span>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            <Reveal>
              <div className="rounded-2xl bg-brand-ink p-6 text-white">
                <div className="flex items-center gap-3">
                  <Icon name="ShieldCheck" className="h-6 w-6 text-brand-gold" />
                  <h3 className="font-display text-lg font-bold text-brand-gold">Child safeguarding</h3>
                </div>
                <p className="mt-3 text-[13px] leading-6 text-white/70">
                  The safety and wellbeing of every child is our highest priority. Our safeguarding policy applies to
                  all staff, volunteers, visitors and contractors, and is reviewed regularly.
                </p>
                <Link to="/contact" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-brand-gold hover:underline">
                  Raise a safeguarding concern
                  <Icon name="ArrowRight" className="h-4 w-4" />
                </Link>
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <div className="card p-6">
                <div className="flex items-center gap-3">
                  <Icon name="BookOpen" className="h-6 w-6 text-brand-red" />
                  <h3 className="font-display text-lg font-bold text-brand-ink">Need a document?</h3>
                </div>
                <p className="mt-3 text-[13px] leading-6 text-slate-600">
                  Signed and current versions of all policies are available from the school office. Parents can also
                  find key documents in the Parent Portal.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link to="/contact" className="btn-outline !py-2.5 text-[13px]">
                    Contact the office
                  </Link>
                  <Link to="/portal/login" className="btn-primary !py-2.5 text-[13px]">
                    Parent Portal
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
