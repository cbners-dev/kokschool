import { Mail, MailOpen, Phone, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useDataStore } from '@/store/useDataStore';
import { Badge, Panel, fieldClass } from '@/components/portal/ui';
import { cn } from '@/lib/cn';

export default function PortalMessages() {
  const { enquiries, markRead } = useDataStore();
  const [selectedId, setSelectedId] = useState<string | null>(enquiries[0]?.id ?? null);
  const [search, setSearch] = useState('');

  const visible = useMemo(
    () =>
      enquiries.filter((e) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return `${e.name} ${e.email} ${e.subject}`.toLowerCase().includes(q);
      }),
    [enquiries, search],
  );

  const selected = enquiries.find((e) => e.id === selectedId) ?? visible[0] ?? null;
  const unread = enquiries.filter((e) => !e.read).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Website enquiries</h1>
        <p className="mt-1 text-sm text-slate-500">
          {unread > 0 ? `${unread} unread message${unread === 1 ? '' : 's'}` : 'All messages read'} from the public contact form.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[0.9fr_1.4fr]">
        <Panel bodyClassName="p-0">
          <div className="border-b border-black/5 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search enquiries" className={`${fieldClass} pl-10`} />
            </div>
          </div>
          <div className="max-h-[560px] divide-y divide-black/5 overflow-y-auto">
            {visible.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => {
                  setSelectedId(e.id);
                  markRead(e.id);
                }}
                className={cn(
                  'block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50',
                  selected?.id === e.id && 'bg-brand-cream/60',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs font-bold text-brand-ink">{e.name}</span>
                  {!e.read && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-red" />}
                </div>
                <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">{e.subject}</p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {new Date(e.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </button>
            ))}
            {visible.length === 0 && <p className="p-8 text-center text-xs text-slate-400">No enquiries found.</p>}
          </div>
        </Panel>

        {selected ? (
          <Panel>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge tone={selected.read ? 'slate' : 'brand'}>{selected.read ? 'Read' : 'Unread'}</Badge>
                <h2 className="mt-3 font-display text-xl font-bold text-brand-ink">{selected.subject}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  From <strong className="text-brand-ink">{selected.name}</strong> ·{' '}
                  {new Date(selected.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </div>
              <div className="flex gap-2">
                <a href={`mailto:${selected.email}?subject=Re: ${encodeURIComponent(selected.subject)}`} className="btn-primary !px-3 !py-2 text-[12px]">
                  <Mail className="h-3.5 w-3.5" /> Reply
                </a>
                <button type="button" onClick={() => markRead(selected.id)} className="btn-outline !px-3 !py-2 text-[12px]">
                  <MailOpen className="h-3.5 w-3.5" /> Mark read
                </button>
              </div>
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="whitespace-pre-line text-[13px] leading-7 text-slate-600">{selected.message}</p>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <a href={`mailto:${selected.email}`} className="flex items-center gap-2.5 rounded-xl border border-black/5 p-3.5 text-xs font-medium text-slate-600 hover:border-brand-red/30">
                <Mail className="h-4 w-4 text-brand-red" /> {selected.email}
              </a>
              {selected.phone ? (
                <a href={`tel:${selected.phone.replace(/\s/g, '')}`} className="flex items-center gap-2.5 rounded-xl border border-black/5 p-3.5 text-xs font-medium text-slate-600 hover:border-brand-red/30">
                  <Phone className="h-4 w-4 text-brand-red" /> {selected.phone}
                </a>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-black/5 p-3.5 text-xs text-slate-400">
                  <Phone className="h-4 w-4" /> No phone provided
                </div>
              )}
            </div>
          </Panel>
        ) : (
          <Panel>
            <p className="py-16 text-center text-sm text-slate-400">Select an enquiry to read it.</p>
          </Panel>
        )}
      </div>
    </div>
  );
}
