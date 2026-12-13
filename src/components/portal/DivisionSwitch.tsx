import { useActiveDivision } from '@/lib/division';
import { cn } from '@/lib/cn';

export function DivisionSwitch({
  inverse = false,
  className,
}: {
  inverse?: boolean;
  className?: string;
}) {
  const { division, canSwitch, setDivision } = useActiveDivision();

  if (!canSwitch) return null;

  return (
    <div
      role="group"
      aria-label="View division"
      className={cn(
        'inline-flex items-center gap-1 rounded-xl p-1',
        inverse ? 'bg-white/5' : 'border border-black/10 bg-white',
        className,
      )}
    >
      {(['NURSERY_PRIMARY', 'HIGH_SCHOOL'] as const).map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => setDivision(option)}
          aria-pressed={division === option}
          className={cn(
            'rounded-lg px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide transition-colors',
            division === option
              ? inverse
                ? 'bg-brand-gold text-brand-ink'
                : 'bg-brand-ink text-white'
              : inverse
                ? 'text-white/60 hover:text-white'
                : 'text-slate-500 hover:text-brand-ink',
          )}
        >
          {option === 'NURSERY_PRIMARY' ? 'Primary' : 'Secondary'}
        </button>
      ))}
    </div>
  );
}
