import { cn } from '@/lib/cn'

type StampTone = 'done' | 'skipped' | 'focus'

const TONES: Record<StampTone, string> = {
  done: 'border-[var(--c-mint)] text-[var(--c-mint)]',
  skipped: 'border-faint text-faint',
  focus: 'border-[var(--c-pink)] text-[var(--c-pink)]',
}

const BLEED: Record<StampTone, string> = {
  done: 'bg-[var(--c-mint)]',
  skipped: 'bg-faint',
  focus: 'bg-[var(--c-pink)]',
}

/**
 * An over-printed rubber stamp (مهر).
 *
 * Completing something used to render as `opacity: 0.55` and a strike-through —
 * the most repeated action in a daily planner giving nothing back. A stamp is the
 * mark this world already reaches for (the stylesheet named its panel entrance
 * `stamp-in` long before anything was actually stamped), and it is the ordinary
 * way a Persian document is marked finished.
 *
 * Deliberately off-register: rotated, slightly heavy, never quite square to the
 * grid it sits on.
 */
export function Stamp({
  children,
  tone = 'done',
  size = 'sm',
  /** replay the press — pass a value that changes when the state flips */
  animate = true,
  className = '',
}: {
  children: React.ReactNode
  tone?: StampTone
  size?: 'sm' | 'lg'
  animate?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'pointer-events-none relative inline-flex shrink-0 select-none items-center justify-center',
        'border-2 font-black uppercase tracking-[0.06em]',
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'border-4 px-4 py-1.5 text-lg',
        TONES[tone],
        animate && 'motion-safe:[animation:stamp-hit_0.34s_var(--ease-snap)_both]',
        !animate && '-rotate-8',
        className,
      )}
      style={{ rotate: animate ? undefined : '-8deg' }}
    >
      {/* ink pushed out past the edge on impact */}
      {animate && (
        <span
          aria-hidden
          className={cn(
            'absolute inset-0 -z-10 opacity-0 motion-safe:[animation:ink-bleed_0.5s_ease-out_both]',
            BLEED[tone],
          )}
        />
      )}
      {children}
    </span>
  )
}
