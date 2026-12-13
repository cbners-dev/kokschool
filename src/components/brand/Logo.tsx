import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

export function Logo({
  className,
  imgClassName,
  showText = false,
  inverse = false,
}: {
  className?: string;
  imgClassName?: string;
  showText?: boolean;
  inverse?: boolean;
}) {
  return (
    <Link to="/" className={cn('flex min-w-0 max-w-full items-center gap-3', className)} aria-label="King of Kings International City Schools — home">
      <span className="logo-chip flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-black/5">
        <img
          src="/brand/kok-logo-256.png"
          alt="King of Kings International City Schools crest"
          className={cn('h-full w-full object-contain p-0.5', imgClassName)}
        />
      </span>
      {showText && (
        <span className="min-w-0 flex-1 overflow-hidden">
          <span
            className={cn(
              'block truncate font-display text-[15px] font-bold leading-tight sm:text-base',
              inverse ? 'text-white' : 'text-brand-ink',
            )}
          >
            King of Kings
          </span>
          <span
            className={cn(
              'block truncate text-[9px] font-semibold uppercase tracking-[0.08em] sm:text-[9px] sm:tracking-[0.1em]',
              inverse ? 'text-brand-gold' : 'text-brand-red',
            )}
          >
            International City Schools
          </span>
        </span>
      )}
    </Link>
  );
}
