import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function SectionHeading({
  eyebrow,
  title,
  intro,
  align = 'left',
  tone = 'light',
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  intro?: ReactNode;
  align?: 'left' | 'center';
  tone?: 'light' | 'dark';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'max-w-3xl',
        align === 'center' && 'mx-auto text-center',
        className,
      )}
    >
      {eyebrow && <span className="section-eyebrow">{eyebrow}</span>}
      <h2
        className={cn(
          'heading-display mt-4 text-3xl leading-tight sm:text-4xl lg:text-[2.6rem]',
          tone === 'dark' && 'text-white',
        )}
      >
        {title}
      </h2>
      {intro && (
        <p
          className={cn(
            'mt-4 text-[15px] leading-7 sm:text-base',
            tone === 'dark' ? 'text-white/70' : 'text-slate-600',
          )}
        >
          {intro}
        </p>
      )}
    </div>
  );
}
