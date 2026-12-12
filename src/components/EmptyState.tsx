import type { ReactNode } from 'react'
import { Button } from './ui/primitives'
import { IconSparkle } from './icons'

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  /** each empty state names its own absence; one shared mark says nothing */
  icon?: ReactNode
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
      <span aria-hidden className="flex h-14 w-14 items-center justify-center border-2 border-accent bg-accent text-accent-ink shadow-[5px_5px_0_#000]">{icon ?? <IconSparkle width={25} height={25} />}</span>
      <p className="text-base font-black text-ink">{title}</p>
      {description && <p className="max-w-xs text-sm text-faint">{description}</p>}
      {actionLabel && onAction && (
        <Button variant="soft" size="sm" className="mt-2" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
