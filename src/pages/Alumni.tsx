import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { alumniContent } from '@/data/school';
import { useDataStore } from '@/store/useDataStore';

export default function AlumniPage() {
  const submitEnquiry = useDataStore((s) => s.submitEnquiry);
  const [form, setForm] = useState({ name: '', email: '', year: '', message: '' });
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    submitEnquiry({
      name: form.name,
      email: form.email,
      subject: `Alumni registration${form.year ? ` — Class of ${form.year}` : ''}`,
      message: form.message || 'I would like to join the King of Kings alumni register.',
    });
    setSent(true);
    setForm({ name: '', email: '', year: '', message: '' });
  };

  return (
    <>
      <PageHero
        eyebrow="Alumni"
        title="Once a King of Kings student, always family"
        subtitle={alumniContent.intro}
        crumb={[{ label: 'Alumni' }]}
      >
        <a href="#register" className="btn-gold">
          Join the alumni register
          <Icon name="ArrowRight" className="h-4 w-4" />
        </a>
        <Link to="/contact" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
          Contact the school
        </Link>
      </PageHero>

      <section className="py-14 sm:py-20">
        <div className="container-site grid gap-10 lg:grid-cols-[1fr_0.9fr]">
          <Reveal>
            <SectionHeading
              eyebrow="Stay connected"
              title="A lifelong community"
              intro="Our alumni go on to universities, careers and leadership roles around the world — and they remain part of the King of Kings story."
            />
            <div className="prose-kok mt-6">
              <p>
                The King of Kings Alumni Network exists to keep former students connected to the school and to each
                other. Whether you graduated last year or many years ago, there is a place for you here.
              </p>
              <p>
                Alumni are invited to mentor current students, speak at career events, support school projects and join
                us for celebrations throughout the year.
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {alumniContent.benefits.map((b) => (
                <div key={b} className="flex items-start gap-2.5 rounded-xl border border-black/5 bg-white p-4">
                  <Icon name="Check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span className="text-[13px] leading-6 text-slate-600">{b}</span>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            <div className="space-y-4">
              <div className="rounded-2xl bg-brand-ink p-7 text-white">
                <div className="flex items-center gap-3">
                  <Icon name="Briefcase" className="h-6 w-6 text-brand-gold" />
                  <h2 className="font-display text-xl font-bold text-brand-gold">Career & university support</h2>
                </div>
                <ul className="mt-4 space-y-2.5">
                  {alumniContent.career.map((c) => (
                    <li key={c} className="flex items-start gap-2 text-[13px] leading-6 text-white/70">
                      <Icon name="ArrowRight" className="mt-1 h-3.5 w-3.5 shrink-0 text-brand-gold" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-black/5 bg-brand-cream p-7">
                <div className="flex items-center gap-3">
                  <Icon name="Users" className="h-6 w-6 text-brand-red" />
                  <h2 className="font-display text-xl font-bold text-brand-ink">Mentor a student</h2>
                </div>
                <p className="mt-3 text-[13px] leading-6 text-slate-600">
                  Share your experience and help a current student take their next step. We welcome alumni from every
                  career path.
                </p>
                <Link to="/contact" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-brand-red hover:underline">
                  Offer to mentor <Icon name="ArrowRight" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="register" className="scroll-mt-28 bg-slate-50 py-14 sm:py-20">
        <div className="container-site max-w-3xl">
          <Reveal>
            <SectionHeading
              eyebrow="Alumni Register"
              title="Update your details"
              intro="Add yourself to the alumni register so we can keep you informed about events, news and opportunities."
              align="center"
            />
          </Reveal>

          <Reveal delay={0.06}>
            {sent ? (
              <div className="card mt-8 p-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <Icon name="Check" className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-display text-2xl font-bold text-brand-ink">You're on the list</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-slate-600">
                  Thank you for reconnecting with King of Kings. The alumni team will be in touch.
                </p>
              </div>
            ) : (
              <form onSubmit={submit} className="card mt-8 grid gap-4 p-6 sm:grid-cols-2 sm:p-8">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">Full name <span className="text-brand-red">*</span></span>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">Email <span className="text-brand-red">*</span></span>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">Graduation year</span>
                  <input value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="e.g. 2022" className={inputClass} />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold text-slate-600">What are you doing now?</span>
                  <textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="University, career, achievements..." className={inputClass} />
                </label>
                <div className="sm:col-span-2">
                  <button type="submit" className="btn-primary w-full sm:w-auto">
                    Join the register <Icon name="ArrowRight" className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}
          </Reveal>
        </div>
      </section>
    </>
  );
}

const inputClass =
  'w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-brand-ink outline-none transition-colors placeholder:text-slate-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/15';
