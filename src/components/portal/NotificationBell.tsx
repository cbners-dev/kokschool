import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  ClipboardCheck,
  ClipboardList,
  FileBarChart2,
  ListChecks,
  Megaphone,
  MessageSquare,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { relativeTime, type NotificationCategory, type NotificationItem } from '@/lib/notifications';

const ICONS: Record<NotificationCategory, LucideIcon> = {
  assignment: ListChecks,
  quiz: Timer,
  result: FileBarChart2,
  announcement: Megaphone,
  enquiry: MessageSquare,
  admission: ClipboardList,
  marking: ClipboardCheck,
};

const TONES: Record<NotificationItem['tone'], string> = {
  gold: 'bg-brand-gold/15 text-brand-gold-dark',
  red: 'bg-brand-red/10 text-brand-red',
  emerald: 'bg-emerald-50 text-emerald-700',
  sky: 'bg-sky-50 text-sky-700',
  slate: 'bg-slate-100 text-slate-600',
};

export function NotificationBell({
  items,
  readIds,
  onRead,
  onMarkAllRead,
}: {
  items: NotificationItem[];
  readIds: string[];
  onRead: (id: string) => void;
  onMarkAllRead: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const read = new Set(readIds);
  const unread = items.filter((item) => !read.has(item.id));

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openItem = (item: NotificationItem) => {
    onRead(item.id);
    setOpen(false);
    navigate(item.href);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-black/10 text-slate-500 transition-colors hover:border-brand-red/30 hover:text-brand-red"
        aria-label={`Notifications${unread.length ? `, ${unread.length} unread` : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-red px-1 text-[9px] font-extrabold text-white">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed left-1/2 top-[4.5rem] z-50 w-[min(calc(100vw-2rem),380px)] -translate-x-1/2 overflow-hidden rounded-xl border border-black/5 bg-white shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px] sm:translate-x-0"
        >
          <div className="flex items-center justify-between gap-2 border-b border-black/5 px-3.5 py-3">
            <div>
              <p className="text-[13px] font-bold text-brand-ink">Notifications</p>
              <p className="text-[10px] font-medium text-slate-400">
                {unread.length ? `${unread.length} unread` : 'All caught up'}
              </p>
            </div>
            {unread.length > 0 && (
              <button
                type="button"
                onClick={() => onMarkAllRead(unread.map((item) => item.id))}
                className="rounded-lg px-2 py-1 text-[11px] font-bold text-brand-red hover:bg-brand-red/5"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[min(70vh,420px)] overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <Bell className="h-5 w-5" />
                </span>
                <p className="text-[12px] font-semibold text-slate-500">Nothing new right now</p>
                <p className="text-[11px] text-slate-400">
                  New assignments, quizzes, results and notices will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const Icon = ICONS[item.category];
                const isUnread = !read.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openItem(item)}
                    className={cn(
                      'flex w-full items-start gap-3 border-b border-black/[0.04] px-3.5 py-3 text-left transition-colors last:border-b-0 hover:bg-slate-50',
                      isUnread && 'bg-brand-gold/[0.05]',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        TONES[item.tone],
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span
                          className={cn(
                            'min-w-0 flex-1 truncate text-[12px] text-brand-ink',
                            isUnread ? 'font-bold' : 'font-semibold',
                          )}
                        >
                          {item.title}
                        </span>
                        <span className="shrink-0 text-[10px] font-medium text-slate-400">
                          {relativeTime(item.at)}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-slate-500">{item.body}</span>
                    </span>
                    {isUnread && <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-red" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
