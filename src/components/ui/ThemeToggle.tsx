import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useThemeStore } from '@/store/useThemeStore';

/**
 * Day / night switch used in the public header, portal top bar and login page.
 * It reflects the currently applied theme and persists the choice.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useThemeStore((state) => state.theme);
  const toggle = useThemeStore((state) => state.toggle);
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to day mode' : 'Switch to night mode';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      className={cn(
        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/10 text-slate-500 transition-colors hover:border-brand-red/30 hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red focus-visible:ring-offset-2',
        className,
      )}
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}
