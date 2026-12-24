import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';

/**
 * Floating "back to top" control for the public website.
 *
 * It hangs in the bottom-right corner once the visitor scrolls past `showAt`,
 * stays fixed while they keep scrolling, and smooth-scrolls to the top.
 */
export function BackToTop({
  showAt = 280,
  className,
}: {
  showAt?: number;
  className?: string;
}) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > showAt);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [showAt]);

  return (
    <button
      type="button"
      className={cn(
        'fixed bottom-5 right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-brand-ink/95 text-brand-gold shadow-[0_12px_30px_-10px_rgba(0,0,0,0.55)] backdrop-blur transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-brand-red hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold focus-visible:ring-offset-2 sm:bottom-6 sm:right-6',
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
        className,
      )}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
    >
      <Icon name="ArrowUp" className="h-5 w-5" />
    </button>
  );
}
