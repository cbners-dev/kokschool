import { ShieldCheck, UserCog } from 'lucide-react';
import { useDataStore } from '@/store/useDataStore';
import { DEMO_ACCOUNTS, DIVISION_LABELS, ROLE_LABELS } from '@/store/useAuthStore';
import { Badge, Panel } from '@/components/portal/ui';

const permissions = [
  { area: 'Admissions', admin: true, registrar: true, accountant: false, librarian: false, teacher: false },
  { area: 'Student records', admin: true, registrar: true, accountant: true, librarian: false, teacher: true },
  { area: 'Fees & payments', admin: true, registrar: false, accountant: true, librarian: false, teacher: false },
  { area: 'Results', admin: true, registrar: true, accountant: false, librarian: false, teacher: true },
  { area: 'Attendance', admin: true, registrar: false, accountant: false, librarian: false, teacher: true },
  { area: 'Library', admin: true, registrar: false, accountant: false, librarian: true, teacher: false },
  { area: 'Announcements', admin: true, registrar: true, accountant: false, librarian: false, teacher: true },
];

export default function PortalTeam() {
  const { students } = useDataStore();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Team & roles</h1>
        <p className="mt-1 text-sm text-slate-500">
          Portal access is scoped by role and division, so staff only see the students and records they are responsible
          for.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Portal users', value: DEMO_ACCOUNTS.length },
          { label: 'Students on roll', value: students.length },
          { label: 'Divisions', value: 2 },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{s.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-brand-ink">{s.value}</p>
          </div>
        ))}
      </div>

      <Panel title="Portal users" description="Demo accounts available on this deployment" action={<UserCog className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Division scope</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_ACCOUNTS.map((account) => (
                <tr key={account.user.id} className="border-t border-black/5">
                  <td className="px-4 py-3">
                    <span className="font-bold text-brand-ink">{account.user.name}</span>
                    <span className="block text-[10px] text-slate-400">{account.user.title}</span>
                  </td>
                  <td className="px-4 py-3"><Badge tone="gold">{ROLE_LABELS[account.user.role]}</Badge></td>
                  <td className="px-4 py-3 text-slate-500">{DIVISION_LABELS[account.user.division]}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{account.email}</td>
                  <td className="px-4 py-3"><Badge tone="emerald">Active</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Role permissions" description="What each staff role can access in the portal" action={<ShieldCheck className="h-4 w-4 text-slate-400" />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-center text-xs">
            <thead className="bg-slate-50">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3 text-left">Area</th>
                <th className="px-3 py-3">Admin</th>
                <th className="px-3 py-3">Registrar</th>
                <th className="px-3 py-3">Accountant</th>
                <th className="px-3 py-3">Librarian</th>
                <th className="px-3 py-3">Teacher</th>
              </tr>
            </thead>
            <tbody>
              {permissions.map((p) => (
                <tr key={p.area} className="border-t border-black/5">
                  <td className="px-4 py-2.5 text-left font-medium text-brand-ink">{p.area}</td>
                  {[p.admin, p.registrar, p.accountant, p.librarian, p.teacher].map((allowed, i) => (
                    <td key={i} className="px-3 py-2.5">
                      <span className={allowed ? 'font-bold text-emerald-600' : 'text-slate-300'}>{allowed ? 'Yes' : '—'}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="rounded-2xl border border-brand-gold/40 bg-brand-cream p-5">
        <h2 className="text-sm font-bold text-brand-ink">Division-scoped administration</h2>
        <p className="mt-1.5 text-[13px] leading-6 text-slate-600">
          A Head of Nursery &amp; Primary or Head of High School can be given an <strong>ADMIN</strong> account scoped to
          their division. They see admissions, students, fees and results for their division only — while the whole-school
          administrator retains access to both. This is a KOK enhancement not present in the base EduMachine system.
        </p>
      </div>
    </div>
  );
}
