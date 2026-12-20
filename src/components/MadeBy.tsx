import { cn } from '@/lib/utils';

type MadeByProps = {
  /** "light" for normal pages, "dark" for charcoal surfaces like the sidebar */
  tone?: 'light' | 'dark';
  className?: string;
};

/** Small "Made by Steward" credit shown at the bottom left of every page. */
export function MadeBy({ tone = 'light', className }: MadeByProps) {
  return (
    <p
      className={cn(
        'inline-flex items-center gap-1.5 text-[11px] leading-none select-none',
        tone === 'dark' ? 'text-header-foreground/50' : 'text-muted-foreground',
        className,
      )}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
      Made by{' '}
      <span className={cn('font-semibold', tone === 'dark' ? 'text-header-foreground/80' : 'text-foreground')}>
        Steward
      </span>
    </p>
  );
}
