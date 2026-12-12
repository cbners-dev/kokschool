import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { divisions } from '@/data/school';
import { useDataStore, type DivisionKey } from '@/store/useDataStore';

type FormState = {
  division: string;
  classApplyingFor: string;
  surname: string;
  firstName: string;
  otherNames: string;
  gender: string;
  dateOfBirth: string;
  parentName: string;
  relationship: string;
  email: string;
  phone: string;
  address: string;
  previousSchool: string;
  notes: string;
};

const initialState: FormState = {
  division: 'nursery-primary',
  classApplyingFor: '',
  surname: '',
  firstName: '',
  otherNames: '',
  gender: '',
  dateOfBirth: '',
  parentName: '',
  relationship: '',
  email: '',
  phone: '',
  address: '',
  previousSchool: '',
  notes: '',
};

const classesByDivision: Record<string, string[]> = {
  'nursery-primary': ['Nursery 1', 'Nursery 2', 'Kindergarten', 'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
  'high-school': ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'],
};

export function ApplicationForm() {
  const submitApplication = useDataStore((s) => s.submitApplication);
  const [form, setForm] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ reference: string; savedLocally: boolean } | null>(null);

  const set = (key: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.classApplyingFor) next.classApplyingFor = 'Select the class you are applying for.';
    if (!form.surname.trim()) next.surname = 'Surname is required.';
    if (!form.firstName.trim()) next.firstName = 'First name is required.';
    if (!form.gender) next.gender = 'Select a gender.';
    if (!form.dateOfBirth) next.dateOfBirth = 'Date of birth is required.';
    if (!form.parentName.trim()) next.parentName = 'Parent/guardian name is required.';
    if (!form.email.trim()) next.email = 'Email is required.';
    else if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address.';
    if (!form.phone.trim()) next.phone = 'Phone number is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      const first = document.querySelector('[data-error="true"]');
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    const division: DivisionKey =
      form.division === 'high-school' ? 'HIGH_SCHOOL' : 'NURSERY_PRIMARY';

    const reference = submitApplication({
      surname: form.surname,
      firstName: form.firstName,
      otherNames: form.otherNames,
      division,
      classApplyingFor: form.classApplyingFor,
      gender: form.gender,
      dateOfBirth: form.dateOfBirth,
      parentName: form.parentName,
      relationship: form.relationship,
      email: form.email,
      phone: form.phone,
      address: form.address,
      previousSchool: form.previousSchool,
      notes: form.notes,
    });

    // Supabase receives applications centrally via the anon insert policy.
    // We only warn if there is no backend configured at all.
    const hasBackend = Boolean(import.meta.env.VITE_SUPABASE_URL || import.meta.env.VITE_FIREBASE_PROJECT_ID);
    let savedLocally = !hasBackend;

    if (import.meta.env.VITE_FIREBASE_PROJECT_ID && !import.meta.env.VITE_SUPABASE_URL) {
      try {
        const [{ db }, { addDoc, collection }] = await Promise.all([
          import('@/config/firebase'),
          import('firebase/firestore'),
        ]);
        if (db) {
          await addDoc(collection(db, 'admissionApplications'), {
            ...form,
            reference,
            status: 'Pending',
            submittedAt: new Date().toISOString(),
          });
          savedLocally = false;
        }
      } catch {
        /* keep savedLocally so the family is warned */
      }
    }

    setResult({ reference, savedLocally });
    setSubmitting(false);
  };

  if (result) {
    return (
      <div className="card p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <Icon name="Check" className="h-7 w-7" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-brand-ink">Application received</h3>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-7 text-slate-600">
          Thank you. Your application reference is{' '}
          <strong className="font-mono text-brand-red">{result.reference}</strong>. Our admissions team will contact you
          using the details you provided.
        </p>
        {result.savedLocally && (
          <p className="mx-auto mt-4 max-w-lg rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-700">
            We could not confirm the school server received this application. Please contact the admissions office with
            your reference number so they can assist you.
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn-outline" onClick={() => { setResult(null); setForm(initialState); }}>
            Submit another application
          </button>
          <a href={`mailto:admissions@kingofkings.sch.ng?subject=Admission application ${result.reference}`} className="btn-primary">
            Email admissions
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="card p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="School division" required error={errors.division} className="sm:col-span-2">
          <select value={form.division} onChange={set('division')} className={inputClass}>
            {divisions.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Class applying for" required error={errors.classApplyingFor}>
          <select value={form.classApplyingFor} onChange={set('classApplyingFor')} className={inputClass}>
            <option value="">Select class</option>
            {(classesByDivision[form.division] ?? []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Gender" required error={errors.gender}>
          <select value={form.gender} onChange={set('gender')} className={inputClass}>
            <option value="">Select gender</option>
            <option>Female</option>
            <option>Male</option>
          </select>
        </Field>

        <Field label="Child's surname" required error={errors.surname}>
          <input value={form.surname} onChange={set('surname')} className={inputClass} autoComplete="off" />
        </Field>

        <Field label="Child's first name" required error={errors.firstName}>
          <input value={form.firstName} onChange={set('firstName')} className={inputClass} autoComplete="off" />
        </Field>

        <Field label="Other names" error={errors.otherNames}>
          <input value={form.otherNames} onChange={set('otherNames')} className={inputClass} autoComplete="off" />
        </Field>

        <Field label="Date of birth" required error={errors.dateOfBirth}>
          <input type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} className={inputClass} />
        </Field>

        <Field label="Parent / guardian name" required error={errors.parentName}>
          <input value={form.parentName} onChange={set('parentName')} className={inputClass} autoComplete="name" />
        </Field>

        <Field label="Relationship to child" error={errors.relationship}>
          <select value={form.relationship} onChange={set('relationship')} className={inputClass}>
            <option value="">Select relationship</option>
            <option>Mother</option>
            <option>Father</option>
            <option>Guardian</option>
            <option>Other</option>
          </select>
        </Field>

        <Field label="Email address" required error={errors.email}>
          <input type="email" value={form.email} onChange={set('email')} className={inputClass} autoComplete="email" />
        </Field>

        <Field label="Phone number" required error={errors.phone}>
          <input type="tel" value={form.phone} onChange={set('phone')} className={inputClass} autoComplete="tel" placeholder="+234..." />
        </Field>

        <Field label="Home address" error={errors.address} className="sm:col-span-2">
          <input value={form.address} onChange={set('address')} className={inputClass} autoComplete="street-address" />
        </Field>

        <Field label="Previous school (if any)" error={errors.previousSchool} className="sm:col-span-2">
          <input value={form.previousSchool} onChange={set('previousSchool')} className={inputClass} />
        </Field>

        <Field label="Anything else we should know?" error={errors.notes} className="sm:col-span-2">
          <textarea value={form.notes} onChange={set('notes')} rows={3} className={inputClass} />
        </Field>
      </div>

      <div className="mt-6 flex flex-col items-start justify-between gap-4 border-t border-black/5 pt-5 sm:flex-row sm:items-center">
        <p className="max-w-md text-xs leading-5 text-slate-500">
          By submitting, you confirm that the information provided is accurate. Required supporting documents will be
          requested by the admissions team after this initial application.
        </p>
        <button type="submit" disabled={submitting} className="btn-primary shrink-0">
          {submitting ? 'Submitting…' : 'Submit application'}
          <Icon name="ArrowRight" className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}

const inputClass =
  'w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm text-brand-ink outline-none transition-colors placeholder:text-slate-300 focus:border-brand-red focus:ring-2 focus:ring-brand-red/15';

function Field({
  label,
  required,
  error,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn('block', className)} data-error={error ? 'true' : undefined}>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label} {required && <span className="text-brand-red">*</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-[11px] font-medium text-brand-red">{error}</span>}
    </label>
  );
}
