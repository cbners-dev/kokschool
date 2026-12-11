import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { PageHero } from '@/components/ui/PageHero';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { school } from '@/data/school';
import { useDataStore } from '@/store/useDataStore';
import { useSiteContentStore } from '@/store/useSiteContentStore';

const departments = [
  { icon: 'GraduationCap', title: 'Admissions', email: 'admissions@kingofkings.sch.ng', detail: 'Applications, visits and enrolment' },
  { icon: 'Wallet', title: 'Bursary', email: 'accounts@kingofkings.sch.ng', detail: 'Fees, payments and receipts' },
  { icon: 'ShieldCheck', title: 'Safeguarding', email: 'safeguarding@kingofkings.sch.ng', detail: 'Child protection concerns' },
  { icon: 'BookOpen', title: 'Academic office', email: 'academics@kingofkings.sch.ng', detail: 'Curriculum, results and transcripts' },
];

const empty = { name: '', email: '', phone: '', subject: '', message: '' };

export default function ContactPage() {
  const submitEnquiry = useDataStore((s) => s.submitEnquiry);
  const settings = useSiteContentStore((s) => s.content.settings);
  const contact = {
    ...school.contact,
    phone: settings.phone,
    email: settings.email,
    admissionsEmail: settings.admissionsEmail,
    address: settings.address,
    hours: settings.hours,
  };
  const [form, setForm] = useState(empty);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.subject.trim() || !form.message.trim()) {
      setError('Please complete your name, email, subject and message.');
      return;
    }
    submitEnquiry(form);
    setSent(true);
    setForm(empty);
    setError('');
  };

  return (
    <>
      <PageHero
        eyebrow="Contact Us"
        title="We'd love to hear from you"
        subtitle="Whether you are enquiring about admissions, planning a visit or need support, our team is here to help."
        crumb={[{ label: 'Contact' }]}
        accent="gold"
      >
        <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="btn-gold">
          <Icon name="Phone" className="h-4 w-4" /> Call the school
        </a>
        <Link to="/admissions#apply" className="btn border border-white/25 bg-white/5 text-white hover:bg-white/10">
          Apply online
        </Link>
      </PageHero>

      <section className="py-14 sm:py-20">
        <div className="container-site grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: 'MapPin', title: 'Visit us', lines: [contact.address] },
            { icon: 'Phone', title: 'Call us', lines: [contact.phone, contact.hours] },
            { icon: 'Mail', title: 'Email us', lines: [contact.email, contact.admissionsEmail] },
            { icon: 'Clock', title: 'Office hours', lines: [contact.hours, 'Saturday: by appointment'] },
          ].map((c, i) => (
            <Reveal key={c.title} delay={i * 0.05}>
              <div className="card h-full p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-gold/15 text-brand-gold-dark">
                  <Icon name={c.icon} className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-sm font-bold text-brand-ink">{c.title}</h2>
                <div className="mt-2 space-y-1">
                  {c.lines.map((line) => (
                    <p key={line} className="text-[13px] leading-6 text-slate-600">{line}</p>
                  ))}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-brand-cream/60 py-14 sm:py-20">
        <div className="container-site grid gap-10 lg:grid-cols-[1fr_1.1fr]">
          <Reveal>
            <SectionHeading
              eyebrow="Get in touch"
              title="Send us a message"
              intro="Complete the form and the right team will respond within one working day. For urgent safeguarding concerns, please call the school directly."
            />
            <div className="mt-8 space-y-3">
              {departments.map((d) => (
                <div key={d.title} className="flex items-center gap-3 rounded-xl border border-black/5 bg-white p-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-red/10 text-brand-red">
                    <Icon name={d.icon} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-brand-ink">{d.title}</p>
                    <p className="text-[11px] text-slate-400">{d.detail}</p>
                  </div>
                  <a href={`mailto:${d.email}`} className="ml-auto shrink-0 text-[11px] font-semibold text-brand-red hover:underline">
                    Email
                  </a>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.08}>
            {sent ? (
              <div className="card p-8 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <Icon name="Check" className="h-7 w-7" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold text-brand-ink">Message received</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-slate-600">
                  Thank you for contacting King of Kings. Our team will respond to you shortly.
                </p>
                <button type="button" onClick={() => setSent(false)} className="btn-outline mt-6">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="card p-6 sm:p-8">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">Your name <span className="text-brand-red">*</span></span>
                    <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">Email <span className="text-brand-red">*</span></span>
                    <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">Phone</span>
                    <input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">Subject <span className="text-brand-red">*</span></span>
                    <input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Admission enquiry — Primary 2" className={inputClass} />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">Message <span className="text-brand-red">*</span></span>
                    <textarea rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={inputClass} />
                  </label>
                </div>
                {error && <p className="mt-4 rounded-xl bg-brand-red/5 px-3.5 py-2.5 text-xs font-medium text-brand-red">{error}</p>}
                <button type="submit" className="btn-primary mt-5 w-full sm:w-auto">
                  Send message <Icon name="ArrowRight" className="h-4 w-4" />
                </button>
              </form>
            )}
          </Reveal>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="container-site">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-brand-ink p-8 text-white sm:p-12">
              <div className="absolute inset-0 crest-grid opacity-40" />
              <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-red/25 blur-3xl" />
              <div className="relative grid gap-8 lg:grid-cols-2 lg:items-center">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-gold">Campus visits</p>
                  <h2 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">Come and see King of Kings</h2>
                  <p className="mt-3 max-w-lg text-sm leading-7 text-white/65">
                    The best way to understand our school is to visit. Book a guided tour, meet our teachers and see our
                    learning spaces in action.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link to="/admissions#apply" className="btn-gold">Start an application</Link>
                    <a href={`mailto:${contact.admissionsEmail}?subject=Campus%20tour%20request`} className="btn border border-white/20 bg-white/5 text-white hover:bg-white/10">
                      Request a tour
                    </a>
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <div className="flex items-center gap-2 text-brand-gold">
                    <Icon name="MapPin" className="h-5 w-5" />
                    <p className="text-sm font-bold text-white">Main campus</p>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-white/70">{contact.address}</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-brand-gold hover:underline"
                  >
                    Open in Google Maps <Icon name="ArrowRight" className="h-4 w-4" />
                  </a>
                  <div className="mt-5 h-32 rounded-xl border border-white/10 bg-[radial-gradient(circle_at_30%_40%,rgba(254,209,4,0.25),transparent_45%),radial-gradient(circle_at_70%_60%,rgba(238,1,1,0.22),transparent_45%)]" />
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

const inputClass =
  'w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-brand-ink outline-none transition-colors placeholder:text-slate-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/15';
